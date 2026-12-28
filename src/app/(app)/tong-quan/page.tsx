import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BieuDoThang } from '@/components/bieu-do-thang'
import { ChiPhiCongTy, ChonThang, CongNoCongTy } from '@/components/tong-quan'
import { XuongTongQuan } from '@/components/xuong'
import { homNay, laKy, tenKy, tien } from '@/lib/co-ban'
import { congNoCongTy, dsChiPhi, dsKy, dsThu, theoThang, tongKetThang, veTheoNhanVien } from '@/server/bao-cao'
import { canTrang } from '@/server/phien'

export const metadata: Metadata = { title: 'Tổng quan' }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await canTrang('quan_ly')
  const q = (await searchParams).ky
  const kyNay = homNay().slice(0, 7)
  const ky = laKy(q) ? q : kyNay
  // Có key nên đổi tháng thì khung xương hiện lại, không đứng yên ở số của tháng cũ
  return <Suspense key={ky} fallback={<XuongTongQuan ten={`Tổng quan ${tenKy(ky)}`} />}><NoiDung ky={ky} kyNay={kyNay} /></Suspense>
}

async function NoiDung({ ky, kyNay }: { ky: string; kyNay: string }) {
  const [cacKy, tk, thang, congTy, thu, nv, chiPhi] = await Promise.all([
    dsKy(kyNay), tongKetThang(ky), theoThang(ky), congNoCongTy(ky), dsThu(ky), veTheoNhanVien(ky), dsChiPhi(ky),
  ])
  const t = thang[thang.length - 1]
  const chiSo: [number, string][] = [
    [t.doanh_thu, 'doanh thu'],
    [tk.phai_tra_bgt, 'phải trả BGT'],
    [tk.phai_tra_khac, 'phải trả HNH và NCC khác'],
    [t.lai_gop, 'lãi gộp từ vé'],
    [t.chi_phi, 'chi phí công ty'],
    [t.lai, 'lãi sau chi phí'],
    [tk.da_thu, 'đã thu cho tháng này'],
    [tk.tong_no, 'khách còn nợ, tất cả các tháng'],
  ]
  const canh = [
    tk.thieu_ban > 0 && `${tk.thieu_ban} vé chưa có giá bán, nên doanh thu và công nợ đang thiếu.`,
    tk.thieu_tra > 0 && `${tk.thieu_tra} vé chưa có giá phải trả BGT, nên lãi chưa đủ.`,
  ].filter(Boolean)
  const ngoai = [
    tk.hoa_hong !== 0 && `Hoa hồng trong tháng ${tien(tk.hoa_hong)} đồng, chưa tính vào lãi.`,
    tk.phi_bgt !== 0 && `BGT tính phí ngoài vé ${tien(tk.phi_bgt)} đồng, chưa trừ vào lãi. Nếu công ty chịu khoản này thì ghi thêm vào Chi phí.`,
  ].filter(Boolean)
  const tongNv = (f: (x: (typeof nv)[number]) => number) => nv.reduce((a, x) => a + f(x), 0)

  return (
    <>
      <section className="tieu-de">
        <h1>Tổng quan {tenKy(ky)}</h1>
        <div className="chi-so">{chiSo.map(([so, nhan]) => <div key={nhan}><b>{tien(so)}</b><span>{nhan}</span></div>)}</div>
      </section>

      <section className="dai">
        <div className="loc" style={{ marginTop: 0 }}><ChonThang ky={ky} cacKy={cacKy} /></div>
        {canh.length > 0 && <p className="bao">{canh.join(' ')}</p>}
        <h2 style={{ marginTop: 20 }}>Doanh thu, chi phí và lãi 6 tháng</h2>
        <BieuDoThang thang={thang} />
        <table className="xep" style={{ marginTop: 20 }}>
          <thead><tr><th>Tháng</th><th className="p">Doanh thu</th><th className="p">Giá vốn vé</th><th className="p">Lãi gộp</th><th className="p">Chi phí công ty</th><th className="p">Lãi sau chi phí</th></tr></thead>
          <tbody>
            {[...thang].reverse().map(x => (
              <tr key={x.ky}>
                <td data-l="Tháng"><b>{tenKy(x.ky)}</b></td>
                <td data-l="Doanh thu" className="p">{tien(x.doanh_thu)}</td>
                <td data-l="Giá vốn vé" className="p">{tien(x.gia_von)}</td>
                <td data-l="Lãi gộp" className="p">{tien(x.lai_gop)}</td>
                <td data-l="Chi phí" className="p">{tien(x.chi_phi)}</td>
                <td data-l="Lãi" className={x.lai < 0 ? 'p bao' : 'p dam'}>{tien(x.lai)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="ghi" style={{ marginTop: 10 }}>Lãi gộp = giá bán - phải trả BGT, HNH, NCC khác, chỉ tính vé đã đủ giá. {ngoai.join(' ')}</p>
      </section>

      <CongNoCongTy ky={ky} ds={congTy} thu={[...thu]} homNay={homNay()} />

      <section className="dai">
        <h2>Vé theo nhân viên, tháng {tenKy(ky)}</h2>
        <table className="xep" style={{ marginTop: 12, maxWidth: 760 }}>
          <thead><tr><th>Nhân viên</th><th className="p">Quốc tế</th><th className="p">Nội địa</th><th className="p">Tổng vé</th><th className="p">Đổi, hoàn, khác</th><th className="p">Note trễ</th></tr></thead>
          <tbody>
            {nv.map(x => (
              <tr key={x.ten}>
                <td data-l="Nhân viên"><b>{x.ten}</b></td><td data-l="Quốc tế" className="p">{x.qt}</td><td data-l="Nội địa" className="p">{x.qn}</td>
                <td data-l="Tổng vé" className="p"><b>{x.qt + x.qn}</b></td><td data-l="Khác" className="p">{x.khac || ''}</td><td data-l="Note trễ" className={x.tre ? 'p bao' : 'p'}>{x.tre || ''}</td>
              </tr>
            ))}
            {nv.length > 1 && (
              <tr className="dong-tong">
                <td data-l="">Tổng</td><td data-l="Quốc tế" className="p">{tongNv(x => x.qt)}</td><td data-l="Nội địa" className="p">{tongNv(x => x.qn)}</td>
                <td data-l="Tổng vé" className="p">{tongNv(x => x.qt + x.qn)}</td><td data-l="Khác" className="p">{tongNv(x => x.khac) || ''}</td><td data-l="Note trễ" className="p">{tongNv(x => x.tre) || ''}</td>
              </tr>
            )}
            {!nv.length && <tr><td colSpan={6} className="ghi">Chưa có vé trong tháng này.</td></tr>}
          </tbody>
        </table>
      </section>

      <ChiPhiCongTy ds={[...chiPhi]} ngayMoi={ky === kyNay ? homNay() : `${ky}-01`} />
    </>
  )
}
