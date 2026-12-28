import 'server-only'
import { homNay, laNgay } from '@/lib/co-ban'
import { db } from './db'

/** Tỉ giá USD bán ra của Vietcombank theo ngày xuất. Lấy một lần rồi nhớ trong database. Không có thì trả null để người dùng gõ tay */
export async function layTiGia(ngay: string): Promise<{ gia: number; nguon: 'vcb' | 'cu' } | null> {
  if (!laNgay(ngay) || ngay > homNay()) return null
  const sql = db()
  const [co] = await sql<{ gia: number }[]>`select gia from ti_gia where ngay = ${ngay}`
  if (co) return { gia: co.gia, nguon: 'vcb' }
  try {
    const r = await fetch(`https://www.vietcombank.com.vn/api/exchangerates?date=${ngay}`, { signal: AbortSignal.timeout(6000), cache: 'no-store' })
    const d = (await r.json()) as { Date?: string; Data?: { currencyCode: string; sell: string }[] }
    const gia = Number(d.Data?.find(x => x.currencyCode === 'USD')?.sell)
    if (d.Date?.startsWith(ngay) && gia > 10_000 && gia < 100_000) {
      // Tỉ giá trong ngày còn đổi, chỉ nhớ lại khi ngày đó đã qua
      if (ngay < homNay()) await sql`insert into ti_gia (ngay, gia) values (${ngay}, ${gia}) on conflict (ngay) do nothing`
      return { gia, nguon: 'vcb' }
    }
  } catch {
    // VCB không trả lời thì dùng tỉ giá đã gõ ở vé cùng ngày
  }
  const [ve] = await sql<{ ti_gia: number }[]>`
    select ti_gia from ve where xoa_luc is null and ngay_xuat = ${ngay} and ti_gia is not null order by id desc limit 1`
  return ve ? { gia: ve.ti_gia, nguon: 'cu' } : null
}
