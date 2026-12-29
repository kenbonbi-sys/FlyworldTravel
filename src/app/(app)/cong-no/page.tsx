import type { Metadata } from 'next'
import { DoiChieuBgt } from '@/components/doi-chieu-bgt'
import { MoRa } from '@/components/khung'
import { DsLichSu } from '@/components/lich-su'
import { LuoiCongNo } from '@/components/luoi-cong-no'
import { homNay, laKy, laNgay } from '@/lib/co-ban'
import { dsBangKe, khoangNgay, soNgay } from '@/server/bang-ke'
import { bangCongNo, dsKy, dsNhomCongTy } from '@/server/bao-cao'
import { layLichSu } from '@/server/lich-su'
import { canTrang } from '@/server/phien'
import { layGoiY } from '@/server/ve'

export const metadata: Metadata = { title: 'Bảng công nợ' }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await canTrang('quan_ly')
  const q = await searchParams
  const s = (k: string) => (typeof q[k] === 'string' ? q[k].slice(0, 100) : '')
  const kyNay = homNay().slice(0, 7)
  const [khoang, bangKe, cacKy, nhom, goiY] = await Promise.all([khoangNgay(), dsBangKe(), dsKy(kyNay), dsNhomCongTy(), layGoiY()])

  const n = s('ngay')
  const ngay = khoang && (laNgay(n) && n >= khoang.tu && n <= khoang.den ? n : khoang.den)
  const loc = { ky: s('ky') === 'tat-ca' ? '' : laKy(s('ky')) ? s('ky') : kyNay, nhom: s('nhom'), q: s('q'), so: Math.min(5000, Math.max(200, Number(s('so')) || 200)) }
  const [kq, bang, lichSu] = await Promise.all([ngay ? soNgay(ngay) : null, bangCongNo(loc), layLichSu()])

  return (
    <>
      <section className="tieu-de"><h1>Bảng công nợ</h1></section>
      <DoiChieuBgt khoang={khoang} ngay={ngay} kq={kq} bangKe={[...bangKe]} goiY={goiY} />
      <LuoiCongNo cacKy={cacKy} cacNhom={nhom} loc={loc} ve={[...bang.ve]} tong={bang.tong} />
      {lichSu.length > 0 && <section className="dai"><MoRa nhan="Lịch sử sửa giá, sửa vé và xóa"><DsLichSu ds={lichSu} /></MoRa></section>}
    </>
  )
}
