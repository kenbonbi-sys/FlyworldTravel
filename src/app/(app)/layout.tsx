import { KhungBao } from '@/components/khung'
import { ThanhBen } from '@/components/thanh-ben'
import { giaoDien } from '@/server/giao-dien'
import { canTrang } from '@/server/phien'
import { duQuyen } from '@/server/quyen'
import { TEN_BOT, coZalo } from '@/server/zalo'

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await canTrang()
  const { rong, nen } = await giaoDien()
  return (
    <KhungBao>
      <ThanhBen hoTen={u.ho_ten} tenDangNhap={u.ten_dang_nhap} vaiTro={u.vai_tro} rongSan={rong} nenSan={nen} botZalo={coZalo() && duQuyen(u, 'quan_ly') ? TEN_BOT : null} />
      <main className="noi-dung">{children}</main>
    </KhungBao>
  )
}
