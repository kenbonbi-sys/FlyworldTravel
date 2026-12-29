import 'server-only'
import type { VeTrongTin } from '@/lib/tin'
import { db } from './db'
import { duQuyen, type NguoiDung } from './quyen'

/** Một lần nhân viên bấm lưu, có thể gồm nhiều booking. id là một vé trong lần đó, luc tính bằng mili giây, moi là chưa đọc */
export type Tin = VeTrongTin & { id: number; luc: number; moi: boolean }

/** Gộp các dòng vé của một lần lưu thành một tin */
const gop = (sql: ReturnType<typeof db>) => sql`
      max(ngay_xuat) as ngay,
      coalesce(array_agg(distinct code) filter (where code <> ''), '{}') as code,
      coalesce(string_agg(distinct loai, ', ') filter (where loai <> 'Đã xuất'), '') as loai,
      coalesce(string_agg(distinct cong_ty, ', ') filter (where cong_ty <> ''), '') as cong_ty,
      coalesce(string_agg(distinct chang, ', ') filter (where chang <> ''), '') as chang`

/** Tin của những vé vừa lưu. Không phải nhân viên tạo thì trống */
export const tinCua = (ids: number[]) => {
  const sql = db()
  return sql<VeTrongTin[]>`
    select n.ho_ten as nguoi, ${gop(sql)} from ve v join nguoi_dung n on n.id = v.tao_boi and n.vai_tro = 'nhan_vien'
    where v.id = any(${ids}) and v.xoa_luc is null group by n.id, n.ho_ten`
}

/** 50 lần nhân viên note vé gần nhất, cho quản lý và super admin. Nhân viên thì luôn trống. truoc: id của một tin, chỉ lấy các tin cũ hơn nó */
export async function dsThongBao(u: NguoiDung, truoc?: number): Promise<Tin[]> {
  if (!duQuyen(u, 'quan_ly')) return []
  const sql = db()
  // Mọi dòng của một lần lưu có cùng note_luc. Vé giữ chỗ do người khác chuyển thành đã xuất cũng đổi note_luc, nhưng không phải nhân viên tạo
  const l = await sql<Tin[]>`
    with gan as (
      select v.*, n.ho_ten from ve v join nguoi_dung n on n.id = v.tao_boi and n.vai_tro = 'nhan_vien'
      where v.xoa_luc is null and (v.sua_luc is distinct from v.note_luc or v.sua_boi = v.tao_boi)
        ${truoc ? sql`and v.note_luc < (select note_luc from ve where id = ${truoc})` : sql``}
      order by v.note_luc desc limit 500
    )
    select min(id) as id, ho_ten as nguoi, extract(epoch from note_luc) * 1000 as luc,
      note_luc > (select tb_doc_het from nguoi_dung where id = ${u.id})
        and not exists (select 1 from tb_da_doc d where d.nguoi_dung_id = ${u.id} and d.note_luc = gan.note_luc) as moi, ${gop(sql)}
    from gan group by tao_boi, ho_ten, note_luc order by note_luc desc limit 50`
  return [...l]
}

/** Đánh dấu đã đọc một tin. het: đọc hết, tính tới đúng tin này, nên tin vừa tới mà người dùng chưa thấy thì vẫn là chưa đọc */
export async function docThongBao(u: NguoiDung, id: number, het = false) {
  if (!duQuyen(u, 'quan_ly')) return
  const sql = db()
  if (!het) {
    await sql`insert into tb_da_doc (nguoi_dung_id, note_luc) select ${u.id}::bigint, note_luc from ve where id = ${id} on conflict do nothing`
    return
  }
  await sql.begin(async tx => {
    await tx`update nguoi_dung set tb_doc_het = greatest(tb_doc_het, (select note_luc from ve where id = ${id})) where id = ${u.id}`
    await tx`delete from tb_da_doc d using nguoi_dung n where n.id = ${u.id} and d.nguoi_dung_id = n.id and d.note_luc <= n.tb_doc_het`
  })
}
