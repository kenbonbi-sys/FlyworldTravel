import type { NextRequest } from 'next/server'
import { baoLoi } from '@/server/bao-loi'
import { nguoiDangDung } from '@/server/phien'

/** Lỗi vẽ trang trong trình duyệt của người dùng. Lỗi ở server thì src/instrumentation.ts đã báo rồi */
export async function POST(req: NextRequest) {
  const u = await nguoiDangDung()
  if (!u) return new Response(null, { status: 401 })
  const { cau, trang } = ((await req.json().catch(() => null)) ?? {}) as { cau?: unknown; trang?: unknown }
  await baoLoi(`hiện trang ${String(trang ?? '').slice(0, 60)}`, new Error(String(cau ?? '').slice(0, 300)), { ai: u.ho_ten })
  return new Response(null, { status: 204 })
}
