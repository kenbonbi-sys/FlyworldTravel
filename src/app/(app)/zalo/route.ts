import { chay } from '@/server/chay'
import { canQuyen } from '@/server/phien'
import { nhanMaZalo, xemZalo } from '@/server/zalo'

/** Hộp nối Zalo gọi liên tục ở đây để đợi tin có mã. Mỗi lần đợi vài giây nên không dùng server action, kẻo các nút khác phải xếp hàng */
export async function POST() {
  const kq = await chay(async () => {
    const u = await canQuyen('quan_ly')
    await nhanMaZalo()
    return xemZalo(u)
  })
  return Response.json(kq, { headers: { 'Cache-Control': 'private, no-store' } })
}
