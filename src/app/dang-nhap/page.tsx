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
        <div className="dau">
          <p>Flyworld Travel</p>
          <span className="ghi">Web nội bộ, báo cáo xuất vé</span>
        </div>
        <div className="than">
          <h1>Đăng nhập</h1>
          <p className="ghi">Dùng tên đăng nhập và mật khẩu quản lý đưa cho bạn.</p>
          <FormDangNhap />
        </div>
      </div>
    </main>
  )
}
