import type { Metadata } from 'next'
import { ManVe } from '@/components/man-ve'
import { homNay, laKy, laNgay, tenKy } from '@/lib/co-ban'
import { khoangNgay } from '@/server/bang-ke'
import { soVeThang } from '@/server/bao-cao'
import { canTrang } from '@/server/phien'
import { dsChuaNote, dsNgay, dsVe, layGoiY, moiNgay, type LocVe } from '@/server/ve'

export const metadata: Metadata = { title: 'Vé xuất' }
type Q = Promise<Record<string, string | string[] | undefined>>

export default async function Page({ searchParams }: { searchParams: Q }) {
  const u = await canTrang()
  const q = await searchParams
  const s = (k: string) => (typeof q[k] === 'string' ? q[k].slice(0, 100) : '')
  const kyNay = homNay().slice(0, 7)
  const [ngay, goiY, ky, soThang] = await Promise.all([dsNgay(), layGoiY(), khoangNgay(), soVeThang(kyNay)])

  // Mở trang thì xem ngày gần nhất có vé
  const n = s('ngay')
  const loc: LocVe = {
    ngay: laNgay(n) || laKy(n) ? n : n === 'tat-ca' ? '' : (ngay.find(x => x.dong)?.ngay ?? ngay[0]?.ngay ?? ''),
    q: s('q'), cong_ty: s('cty'), loc: s('loc'), so: Math.min(2000, Math.max(50, Number(s('so')) || 50)),
  }
  const [ds, chuaNote] = await Promise.all([dsVe(loc, u), loc.loc || loc.cong_ty ? null : dsChuaNote(loc)])

  return (
    <>
      <section className="tieu-de">
        <h1>Báo cáo xuất vé</h1>
        <div className="the-so khoi-sang"><b>{soThang}</b><span>Tổng số vé đã note tháng {tenKy(kyNay)}</span></div>
      </section>
      <ManVe tenToi={u.ho_ten} goiY={goiY} loc={loc} tatCaNgay={moiNgay(loc)} ngay={[...ngay]} ds={ds} chuaNote={chuaNote} kyBangKe={ky && { tu: ky.tu, den: ky.den }} />
    </>
  )
}
