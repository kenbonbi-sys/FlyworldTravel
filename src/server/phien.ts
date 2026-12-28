import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import type { VaiTro } from '@/lib/co-ban'
import { db } from './db'
import { LoiNguoiDung, duQuyen, type NguoiDung } from './quyen'

// Tiền tố __Host-: trình duyệt chỉ nhận qua HTTPS, đúng tên miền này, tên miền con không ghi đè được. Máy mình chạy http nên không dùng được tiền tố
const THAT = process.env.NODE_ENV === 'production'
const COOKIE = THAT ? '__Host-flw_phien' : 'flw_phien'
const SO_NGAY = 7
export const bamMa = (ma: string) => createHash('sha256').update(ma).digest('hex')

/** Người đang đăng nhập. Tài khoản bị khóa hay phiên bị thu hồi thì mất hiệu lực ngay ở lần bấm kế tiếp */
export const nguoiDangDung = cache(async (): Promise<NguoiDung | null> => {
  const ma = (await cookies()).get(COOKIE)?.value
  if (!ma) return null
  const [u] = await db()<NguoiDung[]>`
    select u.id, u.ten_dang_nhap, u.ho_ten, u.vai_tro
    from phien p join nguoi_dung u on u.id = p.nguoi_dung_id
    where p.ma_bam = ${bamMa(ma)} and p.het_han > now() and u.khoa_luc is null`
  return u ?? null
})

/** Dùng đầu mỗi trang: chưa đăng nhập thì về trang đăng nhập, thiếu quyền thì về trang Vé xuất */
export async function canTrang(can: VaiTro = 'nhan_vien') {
  const u = await nguoiDangDung()
  if (!u) redirect('/dang-nhap')
  if (!duQuyen(u, can)) redirect('/ve')
  return u
}

/** Dùng đầu mỗi server action. Action gọi được bằng POST trực tiếp nên luôn phải kiểm tra lại quyền */
export async function canQuyen(can: VaiTro = 'nhan_vien') {
  const u = await nguoiDangDung()
  if (!u) throw new LoiNguoiDung('Phiên đăng nhập đã hết. Tải lại trang để đăng nhập.')
  if (!duQuyen(u, can)) throw new LoiNguoiDung('Tài khoản của bạn không có quyền làm việc này.')
  return u
}

export async function moPhien(nguoiDungId: number) {
  const ma = randomBytes(32).toString('base64url')
  const hetHan = new Date(Date.now() + SO_NGAY * 864e5)
  const sql = db()
  await sql`delete from phien where het_han < now()`
  await sql`insert into phien (ma_bam, nguoi_dung_id, het_han) values (${bamMa(ma)}, ${nguoiDungId}, ${hetHan})`
  ;(await cookies()).set(COOKIE, ma, {
    httpOnly: true,
    secure: THAT,
    sameSite: 'lax',
    path: '/',
    expires: hetHan,
  })
}

export async function dongPhien() {
  const kho = await cookies()
  const ma = kho.get(COOKIE)?.value
  if (ma) await db()`delete from phien where ma_bam = ${bamMa(ma)}`
  // Xóa cookie __Host- cũng phải kèm Secure và path, không thì trình duyệt bỏ qua lệnh xóa
  kho.set(COOKIE, '', { httpOnly: true, secure: THAT, sameSite: 'lax', path: '/', maxAge: 0 })
}

export async function maPhienHienTai() {
  const ma = (await cookies()).get(COOKIE)?.value
  return ma ? bamMa(ma) : ''
}
