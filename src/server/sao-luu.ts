import 'server-only'
import { createHash } from 'node:crypto'
import { gunzipSync, gzipSync } from 'node:zlib'
import { homNay } from '@/lib/co-ban'
import { baoLoi, chepNguoiNhan } from './bao-loi'
import { db } from './db'
import { coKho, docKho, dsKho, ghiKho, xoaKho } from './kho'

/** Các bảng được sao lưu, theo thứ tự khôi phục: bảng được trỏ tới đứng trước */
export const BANG = ['nguoi_dung', 'bang_ke', 'bang_ke_dong', 'bang_ke_phi', 've', 'thu_tien', 'chi_phi', 'ti_gia', 'zalo', 'tb_da_doc', 'lich_su'] as const
/** Phiên đăng nhập và sổ vận hành, mất cũng không sao. Test bắt phải xếp mọi bảng vào một trong hai danh sách này */
export const KHONG_SAO_LUU = ['phien', 'dang_nhap_sai', 'loi_web', 'sao_luu', 'dong_bo', '_migrations'] as const

export type BanSao = { phien_ban: 1; luc: string; dem: Record<string, number>; bang: Record<string, Record<string, unknown>[]> }
export const moBanSao = (b: Buffer) => JSON.parse(gunzipSync(b).toString()) as BanSao

/** Chụp cả database tại đúng một thời điểm, dù lúc đó có người đang lưu vé. Để Postgres tự viết JSON nên số lẻ và giờ không bị làm tròn */
export async function chupDuLieu() {
  const l = (await db().begin('isolation level repeatable read read only', async tx => {
    const ra: { b: string; n: number; j: string }[] = []
    for (const b of BANG) ra.push({ b, ...(await tx<{ n: number; j: string }[]>`select count(*)::int as n, coalesce(json_agg(t), '[]')::text as j from ${tx(b)} t`)[0] })
    return ra
  })) as { b: string; n: number; j: string }[]
  const dem = Object.fromEntries(l.map(x => [x.b, x.n]))
  const chu = `{"phien_ban":1,"luc":"${new Date().toISOString()}","dem":${JSON.stringify(dem)},"bang":{${l.map(x => `"${x.b}":${x.j}`).join(',')}}}`
  return { dem, file: gzipSync(chu) }
}

const bam = (b: Buffer) => createHash('sha256').update(b).digest('hex')
/** Giữ 35 ngày gần nhất và ngày đầu mỗi tháng, bản cũ hơn thì xóa */
export const banCanXoa = (ten: string[], nay: string) =>
  ten.filter(t => {
    const ngay = /(\d{4}-\d{2}-\d{2})\.json\.gz$/.exec(t)?.[1]
    return !!ngay && !ngay.endsWith('-01') && (Date.parse(nay) - Date.parse(ngay)) / 864e5 > 35
  })

/** Chạy mỗi đêm. Chạy lại trong ngày thì ghi đè bản của ngày đó */
export async function saoLuu() {
  if (!coKho()) throw new Error('Chưa có kho để cất bản sao lưu')
  const nay = homNay()
  const { dem, file } = await chupDuLieu()
  const ten = `sao-luu/${nay}.json.gz`
  await ghiKho(ten, file, 'application/gzip')
  // Đọc lại từ kho rồi so, chắc chắn file cất vào mở ra được
  const lai = await docKho(ten)
  if (!lai || bam(lai) !== bam(file)) throw new Error('Bản sao lưu đọc lại không giống bản vừa ghi')
  const sql = db()
  const [truoc] = await sql<{ so_ve: number }[]>`select so_ve from sao_luu where ngay < ${nay} order by ngay desc limit 1`
  await sql`insert into sao_luu (ngay, kich_thuoc, so_ve) values (${nay}, ${file.length}, ${dem.ve})
    on conflict (ngay) do update set luc = now(), kich_thuoc = excluded.kich_thuoc, so_ve = excluded.so_ve`
  // App chỉ xóa mềm nên số dòng vé không bao giờ giảm. Giảm là có người xóa thẳng trong database
  if (truoc && dem.ve < truoc.so_ve) await baoLoi('sao lưu', new Error(`Số vé trong database giảm từ ${truoc.so_ve} xuống ${dem.ve}. Bản sao lưu cũ vẫn còn`), { gio: 12 })
  await xoaKho(banCanXoa(await dsKho('sao-luu/'), nay))
  await chepNguoiNhan()
  return { ten, dem, kichThuoc: file.length }
}

/** Lịch chạy tự hỏng thì không có lỗi nào để báo, nên mỗi lần có người lưu lại xem bản sao lưu gần nhất có cũ quá không */
export async function kiemSaoLuu() {
  if (!coKho()) return
  const [r] = await db()<{ cu: boolean }[]>`select max(luc) < now() - interval '50 hours' as cu from sao_luu`
  if (r?.cu) await baoLoi('sao lưu', new Error('Đã hơn hai ngày chưa có bản sao lưu mới'), { gio: 24 })
}
