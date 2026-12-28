import type { NextRequest } from 'next/server'
import { laKy } from '@/lib/co-ban'
import { bangCongNo, tenKyFile } from '@/server/bao-cao'
import { fileCongNo } from '@/server/excel'
import { nguoiDangDung } from '@/server/phien'
import { duQuyen } from '@/server/quyen'

export async function GET(req: NextRequest) {
  const u = await nguoiDangDung()
  if (!u || !duQuyen(u, 'quan_ly')) return new Response('Không có quyền tải file này.', { status: u ? 403 : 401, headers: { 'Cache-Control': 'private, no-store' } })
  const q = req.nextUrl.searchParams
  const thang = q.get('ky') ?? ''
  const ky = laKy(thang) ? thang : ''
  const nhom = (q.get('nhom') ?? '').slice(0, 200)
  const { ve } = await bangCongNo({ ky, nhom, q: (q.get('q') ?? '').slice(0, 100) })
  const t = tenKyFile(ky)
  const ten = `CÔNG NỢ ${t}${nhom ? ` ${nhom.replace(/[^\p{L}\d ._-]/gu, '')}` : ''}.xlsx`
  const file = await fileCongNo(ve, `Công nợ ${t}`)
  return new Response(file as BodyInit, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="cong-no.xlsx"; filename*=UTF-8''${encodeURIComponent(ten)}`,
      'Cache-Control': 'private, no-store',
    },
  })
}
