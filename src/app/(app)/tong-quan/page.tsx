import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BieuDoThang } from '@/components/bieu-do-thang'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
        <Card className="chi-so">{chiSo.map(([so, nhan]) => <div key={nhan}><b>{tien(so)}</b><span>{nhan}</span></div>)}</Card>
      </section>

      <Card className="dai">
        <div className="loc" style={{ marginTop: 0 }}><ChonThang ky={ky} cacKy={cacKy} /></div>
        {canh.length > 0 && <p className="bao">{canh.join(' ')}</p>}
        <h2 style={{ marginTop: 20 }}>Doanh thu, chi phí và lãi 6 tháng</h2>
        <BieuDoThang thang={thang} />
        <Table className="xep" style={{ marginTop: 20 }}>
          <TableHeader><TableRow><TableHead>Tháng</TableHead><TableHead className="p">Doanh thu</TableHead><TableHead className="p">Giá vốn vé</TableHead><TableHead className="p">Lãi gộp</TableHead><TableHead className="p">Chi phí công ty</TableHead><TableHead className="p">Lãi sau chi phí</TableHead></TableRow></TableHeader>
          <TableBody>
            {[...thang].reverse().map(x => (
              <TableRow key={x.ky}>
                <TableCell data-l="Tháng"><b>{tenKy(x.ky)}</b></TableCell>
                <TableCell data-l="Doanh thu" className="p">{tien(x.doanh_thu)}</TableCell>
                <TableCell data-l="Giá vốn vé" className="p">{tien(x.gia_von)}</TableCell>
                <TableCell data-l="Lãi gộp" className="p">{tien(x.lai_gop)}</TableCell>
                <TableCell data-l="Chi phí" className="p">{tien(x.chi_phi)}</TableCell>
                <TableCell data-l="Lãi" className={x.lai < 0 ? 'p bao' : 'p dam'}>{tien(x.lai)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="ghi" style={{ marginTop: 10 }}>Lãi gộp = giá bán - phải trả BGT, HNH, NCC khác, chỉ tính vé đã đủ giá. {ngoai.join(' ')}</p>
      </Card>

      <CongNoCongTy ky={ky} ds={congTy} thu={[...thu]} homNay={homNay()} />

      <Card className="dai">
        <h2>Vé theo nhân viên, tháng {tenKy(ky)}</h2>
        <Table className="xep" style={{ marginTop: 12, maxWidth: 760 }}>
          <TableHeader><TableRow><TableHead>Nhân viên</TableHead><TableHead className="p">Quốc tế</TableHead><TableHead className="p">Nội địa</TableHead><TableHead className="p">Tổng vé</TableHead><TableHead className="p">Đổi, hoàn, khác</TableHead><TableHead className="p">Note trễ</TableHead></TableRow></TableHeader>
          <TableBody>
            {nv.map(x => (
              <TableRow key={x.ten}>
                <TableCell data-l="Nhân viên"><b>{x.ten}</b></TableCell><TableCell data-l="Quốc tế" className="p">{x.qt}</TableCell><TableCell data-l="Nội địa" className="p">{x.qn}</TableCell>
                <TableCell data-l="Tổng vé" className="p"><b>{x.qt + x.qn}</b></TableCell><TableCell data-l="Khác" className="p">{x.khac || ''}</TableCell><TableCell data-l="Note trễ" className={x.tre ? 'p bao' : 'p'}>{x.tre || ''}</TableCell>
              </TableRow>
            ))}
            {nv.length > 1 && (
              <TableRow className="dong-tong">
                <TableCell data-l="">Tổng</TableCell><TableCell data-l="Quốc tế" className="p">{tongNv(x => x.qt)}</TableCell><TableCell data-l="Nội địa" className="p">{tongNv(x => x.qn)}</TableCell>
                <TableCell data-l="Tổng vé" className="p">{tongNv(x => x.qt + x.qn)}</TableCell><TableCell data-l="Khác" className="p">{tongNv(x => x.khac) || ''}</TableCell><TableCell data-l="Note trễ" className="p">{tongNv(x => x.tre) || ''}</TableCell>
              </TableRow>
            )}
            {!nv.length && <TableRow><TableCell colSpan={6} className="ghi">Chưa có vé trong tháng này.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>

      <ChiPhiCongTy ds={[...chiPhi]} ngayMoi={ky === kyNay ? homNay() : `${ky}-01`} />
    </>
  )
}
