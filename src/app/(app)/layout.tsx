import { DauTrang } from '@/components/dau-trang'
import { KhungBao } from '@/components/khung'
import { canTrang } from '@/server/phien'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await canTrang()
  return (
    <KhungBao>
      <DauTrang hoTen={u.ho_ten} tenDangNhap={u.ten_dang_nhap} vaiTro={u.vai_tro} />
      <main>{children}</main>
    </KhungBao>
  )
}
