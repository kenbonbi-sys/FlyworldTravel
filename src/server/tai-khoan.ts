import 'server-only'
import { homNay, type VaiTro } from '@/lib/co-ban'
import { matKhauYeu } from '@/lib/mat-khau-yeu'
import { db } from './db'
import { bamMatKhau, dungMatKhau, taoMatKhau } from './mat-khau'
import { LoiNguoiDung, type NguoiDung } from './quyen'

// Bản băm giả, để tên đăng nhập không tồn tại cũng tốn thời gian như sai mật khẩu
const GIA = 'scrypt$32768$8$3$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='

/** Đúng thì trả id. Sai quá nhiều lần trong 15 phút thì chặn tạm */
export async function kiemTraDangNhap(ten: string, mk: string, ip: string): Promise<number> {
  const sql = db()
  const khoaTen = `ten:${ten}|${ip}`
  const khoaIp = `ip:${ip}`
  const khoaChung = `ten:${ten}`
  // Ghi lần thử trước rồi mới đếm, để bắn hàng trăm yêu cầu cùng lúc cũng không lách được
  const ghi = await sql<{ id: number }[]>`insert into dang_nhap_sai (khoa) select unnest(${[khoaTen, khoaIp, khoaChung]}::text[]) returning id`
  const xoaLanNay = () => sql`delete from dang_nhap_sai where id = any(${ghi.map(g => g.id)}::bigint[])`
  const dem = await sql<{ khoa: string; n: number }[]>`
    select khoa, count(*) as n from dang_nhap_sai
    where khoa = any(${[khoaTen, khoaIp, khoaChung]}) and luc > now() - interval '15 minutes' group by khoa`
  const n = (k: string) => dem.find(d => d.khoa === k)?.n ?? 0
  if (n(khoaTen) > 6 || n(khoaIp) > 40 || n(khoaChung) > 30) {
    await xoaLanNay()
    throw new LoiNguoiDung('Sai quá nhiều lần. Đợi 15 phút rồi thử lại.')
  }

  const [u] = await sql<{ id: number; mat_khau: string; khoa_luc: Date | null }[]>`
    select id, mat_khau, khoa_luc from nguoi_dung where ten_dang_nhap = ${ten}`
  const dung = await dungMatKhau(mk, u?.mat_khau ?? GIA)
  if (!u || !dung) {
    await sql`delete from dang_nhap_sai where luc < now() - interval '1 day'`
    throw new LoiNguoiDung('Sai tên đăng nhập hoặc mật khẩu.')
  }
  await xoaLanNay()
  if (u.khoa_luc) throw new LoiNguoiDung('Tài khoản này đang bị khóa. Hỏi quản lý.')
  await sql`delete from dang_nhap_sai where khoa = ${khoaTen}`
  await sql`update nguoi_dung set dang_nhap_cuoi = now() where id = ${u.id}`
  return u.id
}

export async function doiMatKhau(u: NguoiDung, cu: string, moi: string, phienNay: string) {
  if (moi === cu) throw new LoiNguoiDung('Mật khẩu mới phải khác mật khẩu đang dùng.')
  const yeu = matKhauYeu(moi, u.ten_dang_nhap)
  if (yeu) throw new LoiNguoiDung(yeu)
  const sql = db()
  const [r] = await sql<{ mat_khau: string }[]>`select mat_khau from nguoi_dung where id = ${u.id}`
  if (!r || !(await dungMatKhau(cu, r.mat_khau))) throw new LoiNguoiDung('Mật khẩu đang dùng chưa đúng.')
  const h = await bamMatKhau(moi)
  await sql.begin(async tx => {
    await tx`update nguoi_dung set mat_khau = ${h}, doi_mk_luc = now() where id = ${u.id}`
    // Máy khác đang đăng nhập phải đăng nhập lại
    await tx`delete from phien where nguoi_dung_id = ${u.id} and ma_bam <> ${phienNay}`
  })
}

export type TaiKhoan = {
  id: number; ten_dang_nhap: string; ho_ten: string; vai_tro: VaiTro; khoa: boolean
  tao_luc: Date; dang_nhap_cuoi: Date | null; doi_mk_luc: Date | null; ve_thang: number; ve_tre: number
}
export const dsTaiKhoan = () => {
  const dau = `${homNay().slice(0, 7)}-01`
  return db()<TaiKhoan[]>`
    select n.id, n.ten_dang_nhap, n.ho_ten, n.vai_tro, n.khoa_luc is not null as khoa, n.tao_luc, n.dang_nhap_cuoi, n.doi_mk_luc,
      coalesce(v.khach, 0) as ve_thang, coalesce(v.tre, 0) as ve_tre
    from nguoi_dung n
    left join (
      select tao_boi, sum(so_khach) as khach, sum(so_khach) filter (where tre) as tre from ve_tinh
      where ngay_xuat >= ${dau} group by tao_boi
    ) v on v.tao_boi = n.id
    order by array_position(array['super_admin', 'quan_ly', 'nhan_vien'], n.vai_tro), n.khoa_luc is not null, n.ho_ten`
}

const laVaiTro = (v: string): v is VaiTro => v === 'super_admin' || v === 'quan_ly' || v === 'nhan_vien'

export async function taoTaiKhoan(u: NguoiDung, ho_ten: string, ten: string, vai_tro: string) {
  ho_ten = ho_ten.normalize('NFC').trim().slice(0, 60)
  if (!ho_ten) throw new LoiNguoiDung('Chưa ghi tên nhân viên.')
  if (!/^[a-z0-9]{2,30}$/.test(ten)) throw new LoiNguoiDung('Tên đăng nhập chỉ gồm chữ thường không dấu và số, từ 2 tới 30 ký tự.')
  if (!laVaiTro(vai_tro)) throw new LoiNguoiDung('Chọn quyền cho tài khoản.')
  const mk = taoMatKhau()
  const h = await bamMatKhau(mk)
  const [r] = await db()`
    insert into nguoi_dung (ten_dang_nhap, ho_ten, vai_tro, mat_khau, tao_boi) values (${ten}, ${ho_ten}, ${vai_tro}, ${h}, ${u.id})
    on conflict (ten_dang_nhap) do nothing returning id`
  if (!r) throw new LoiNguoiDung(`Tên đăng nhập ${ten} đã có, đặt tên khác.`)
  return { ho_ten, ten, mk }
}

async function layKhacMinh(u: NguoiDung, id: number) {
  if (id === u.id) throw new LoiNguoiDung('Không tự đổi quyền, khóa hay đặt lại mật khẩu của chính mình ở đây được.')
  const [r] = await db()<{ ho_ten: string; ten_dang_nhap: string }[]>`select ho_ten, ten_dang_nhap from nguoi_dung where id = ${id}`
  if (!r) throw new LoiNguoiDung('Không tìm thấy tài khoản này.')
  return r
}

export async function datLaiMatKhau(u: NguoiDung, id: number) {
  const r = await layKhacMinh(u, id)
  const mk = taoMatKhau()
  const h = await bamMatKhau(mk)
  await db().begin(async tx => {
    await tx`update nguoi_dung set mat_khau = ${h}, doi_mk_luc = null where id = ${id}`
    await tx`delete from phien where nguoi_dung_id = ${id}`
    await tx`delete from dang_nhap_sai where khoa like ${`ten:${r.ten_dang_nhap}%`}`
  })
  return { ho_ten: r.ho_ten, ten: r.ten_dang_nhap, mk }
}

export async function doiVaiTro(u: NguoiDung, id: number, vai_tro: string) {
  await layKhacMinh(u, id)
  if (!laVaiTro(vai_tro)) throw new LoiNguoiDung('Quyền không hợp lệ.')
  await db()`update nguoi_dung set vai_tro = ${vai_tro} where id = ${id}`
}

export async function khoaMo(u: NguoiDung, id: number, khoa: boolean) {
  await layKhacMinh(u, id)
  await db().begin(async tx => {
    await tx`update nguoi_dung set khoa_luc = ${khoa ? tx`now()` : null} where id = ${id}`
    if (khoa) await tx`delete from phien where nguoi_dung_id = ${id}`
  })
}
