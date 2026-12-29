import { after } from 'next/server'
import { baoLoi, chepNguoiNhan } from '@/server/bao-loi'
import { chay } from '@/server/chay'
import { canQuyen } from '@/server/phien'
import { nhanMaZalo, xemZalo } from '@/server/zalo'

/** Hộp nối Zalo gọi liên tục ở đây để đợi tin có mã. Mỗi lần đợi vài giây nên không dùng server action, kẻo các nút khác phải xếp hàng */
export async function POST() {
  const kq = await chay(async () => {
    const u = await canQuyen('quan_ly')
    if (await nhanMaZalo()) after(() => chepNguoiNhan().catch(e => baoLoi('chép danh sách người nhận báo lỗi', e)))
    return xemZalo(u)
  }, 'nối Zalo')
  return Response.json(kq, { headers: { 'Cache-Control': 'private, no-store' } })
}
