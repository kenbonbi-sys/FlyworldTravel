import { KhungBao } from '@/components/khung'
import { ThanhBen } from '@/components/thanh-ben'
import { giaoDien } from '@/server/giao-dien'
import { canTrang } from '@/server/phien'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await canTrang()
  const { thu, nen } = await giaoDien()
  return (
    <KhungBao>
      <ThanhBen hoTen={u.ho_ten} tenDangNhap={u.ten_dang_nhap} vaiTro={u.vai_tro} thuSan={thu} nenSan={nen} />
      <main className="noi-dung">{children}</main>
    </KhungBao>
  )
}
