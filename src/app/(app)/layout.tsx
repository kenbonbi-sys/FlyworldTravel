import { cookies } from 'next/headers'
import { KhungBao } from '@/components/khung'
import { ThanhBen } from '@/components/thanh-ben'
import { canTrang } from '@/server/phien'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await canTrang()
  const thuSan = (await cookies()).get('flw_menu')?.value === 'thu'
  return (
    <KhungBao>
      <ThanhBen hoTen={u.ho_ten} tenDangNhap={u.ten_dang_nhap} vaiTro={u.vai_tro} thuSan={thuSan} />
      <main className="noi-dung">{children}</main>
    </KhungBao>
  )
}
