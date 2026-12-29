import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { FormDangNhap } from '@/components/form-dang-nhap'
import { BieuTuong } from '@/components/bieu-tuong'
import { Card } from '@/components/ui/card'
import { nguoiDangDung } from '@/server/phien'

export const metadata: Metadata = { title: 'Đăng nhập' }

export default async function Page() {
  if (await nguoiDangDung()) redirect('/ve')
  return (
    <main className="cong">
      <Card className="the-vao">
        <div className="hieu">
          <BieuTuong co={64} />
          <div>
            <h1>Flyworld Travel</h1>
            <p>Báo cáo xuất vé nội bộ</p>
          </div>
        </div>
        <FormDangNhap />
        <p className="chan">Dùng tài khoản do quản lý cấp.</p>
      </Card>
    </main>
  )
}
