import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { FormDangNhap } from '@/components/form-dang-nhap'
import { nguoiDangDung } from '@/server/phien'

export const metadata: Metadata = { title: 'Đăng nhập' }

export default async function Page() {
  if (await nguoiDangDung()) redirect('/ve')
  return (
    <main className="cong">
      <div>
        <div className="hieu">
          <svg viewBox="-1 -1 66 53" width="58" height="47" aria-hidden="true">
            <defs><linearGradient id="may-bay" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9a72" /><stop offset="1" stopColor="#e4532d" /></linearGradient></defs>
            <path fill="url(#may-bay)" stroke="url(#may-bay)" strokeWidth="2" strokeLinejoin="round" d="M1 26 63 1 45 42 33 37.5 18 50l4-13.5L45 16 14 31z" />
          </svg>
          <div>
            <h1>Flyworld Travel</h1>
            <p>Báo cáo xuất vé nội bộ</p>
          </div>
        </div>
        <FormDangNhap />
        <p className="chan">Dùng tài khoản do quản lý cấp.</p>
      </div>
    </main>
  )
}
