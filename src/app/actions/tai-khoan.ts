'use server'
import { refresh } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { tenDangNhapTu } from '@/lib/co-ban'
import { chay } from '@/server/chay'
import { canQuyen, dongPhien, maPhienHienTai, moPhien } from '@/server/phien'
import * as tk from '@/server/tai-khoan'

export async function dangNhap(_: { loi: string }, f: FormData): Promise<{ loi: string }> {
  const ten = tenDangNhapTu(String(f.get('ten') ?? ''))
  const mk = String(f.get('mat_khau') ?? '').slice(0, 200)
  if (!ten || !mk) return { loi: 'Nhập tên đăng nhập và mật khẩu.' }
  // Netlify và Vercel tự đặt hai header đầu, người dùng không giả được. x-forwarded-for chỉ là phương án cuối
  const h = await headers()
  const ip = h.get('x-nf-client-connection-ip') ?? h.get('x-real-ip') ?? (h.get('x-forwarded-for') ?? '').split(',')[0].trim() ?? ''
  const kq = await chay(async () => {
    await moPhien(await tk.kiemTraDangNhap(ten, mk, ip || 'khong-ro'))
    return null
  })
  if (kq) return kq
  redirect('/ve')
}

export async function dangXuat() {
  await dongPhien()
  redirect('/dang-nhap')
}

export async function doiMatKhau(cu: string, moi: string) {
  return chay(async () => {
    const u = await canQuyen()
    await tk.doiMatKhau(u, String(cu), String(moi), await maPhienHienTai())
    return { xong: true as const }
  })
}

export async function taoTaiKhoan(hoTen: string, ten: string, vaiTro: string) {
  return chay(async () => {
    const r = await tk.taoTaiKhoan(await canQuyen('super_admin'), String(hoTen), String(ten), String(vaiTro))
    refresh()
    return r
  })
}
export async function datLaiMatKhau(id: number) {
  return chay(async () => {
    const r = await tk.datLaiMatKhau(await canQuyen('super_admin'), Number(id))
    refresh()
    return r
  })
}
export async function doiVaiTro(id: number, vaiTro: string) {
  return chay(async () => {
    await tk.doiVaiTro(await canQuyen('super_admin'), Number(id), String(vaiTro))
    refresh()
    return { xong: true as const }
  })
}
export async function khoaMo(id: number, khoa: boolean) {
  return chay(async () => {
    await tk.khoaMo(await canQuyen('super_admin'), Number(id), khoa === true)
    refresh()
    return { xong: true as const }
  })
}
