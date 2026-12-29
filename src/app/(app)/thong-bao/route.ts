import type { NextRequest } from 'next/server'
import { nguoiDangDung } from '@/server/phien'
import { duQuyen } from '@/server/quyen'
import { docThongBao, dsThongBao } from '@/server/thong-bao'

// Chuông hỏi ở đây mỗi nửa phút. Không dùng server action vì các action xếp hàng chờ nhau, sẽ làm chậm lúc lưu vé.
// Lệnh POST từ web khác đã bị src/proxy.ts chặn.
const h = { headers: { 'Cache-Control': 'private, no-store' } }
async function nguoiXem() {
  const u = await nguoiDangDung()
  return u && duQuyen(u, 'quan_ly') ? u : new Response('Không có quyền xem thông báo.', { status: u ? 403 : 401, ...h })
}

const laMa = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) > 0

/** ?truoc=id: các tin cũ hơn tin đó */
export async function GET(req: NextRequest) {
  const u = await nguoiXem()
  if (u instanceof Response) return u
  const truoc = Number(req.nextUrl.searchParams.get('truoc'))
  return Response.json(await dsThongBao(u, laMa(truoc) ? truoc : undefined), h)
}

/** Đánh dấu đã đọc: { id } là một tin, { id, het: true } là mọi tin từ tin đó trở về trước */
export async function POST(req: NextRequest) {
  const u = await nguoiXem()
  if (u instanceof Response) return u
  const than: unknown = await req.json().catch(() => null)
  const { id, het } = (than ?? {}) as { id?: unknown; het?: unknown }
  if (!laMa(id)) return new Response('Thông báo không hợp lệ.', { status: 400, ...h })
  await docThongBao(u, id, het === true)
  return new Response(null, { status: 204, ...h })
}
