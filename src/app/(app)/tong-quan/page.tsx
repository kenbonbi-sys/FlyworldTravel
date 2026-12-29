import { Building2, ChartNoAxesColumn, CircleCheckBig, Handshake, Hourglass, Landmark, ReceiptText, TicketsPlane, Wallet, type LucideIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { BieuDoCot, BieuDoDuong, DongHo, Vong, gon } from '@/components/bieu-do'
import { ChiPhiCongTy, ChonThang, CongNoCongTy } from '@/components/tong-quan'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { XuongTongQuan } from '@/components/xuong'
import { homNay, laKy, tenKy, tien } from '@/lib/co-ban'
import { congNoCongTy, dsChiPhi, dsKy, dsThu, theoThang, tongKetThang, veTheoNhanVien, type Thang } from '@/server/bao-cao'
import { canTrang } from '@/server/phien'

export const metadata: Metadata = { title: 'Tổng quan' }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await canTrang('quan_ly')
  const q = (await searchParams).ky
  const kyNay = homNay().slice(0, 7)
  const ky = laKy(q) ? q : kyNay
  // Có key nên đổi tháng thì khung xương hiện lại, không đứng yên ở số của tháng cũ
  return <Suspense key={ky} fallback={<XuongTongQuan />}><NoiDung ky={ky} kyNay={kyNay} /></Suspense>
}

async function NoiDung({ ky, kyNay }: { ky: string; kyNay: string }) {
  const [cacKy, tk, thang, congTy, thu, nv, chiPhi] = await Promise.all([
    dsKy(kyNay), tongKetThang(ky), theoThang(ky), congNoCongTy(ky), dsThu(ky), veTheoNhanVien(ky), dsChiPhi(ky),
  ])
  const t = thang[thang.length - 1]
  const truoc = thang[thang.length - 2]
  const phanTram = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null)
  const the: { ten: string; so: number; hinh: LucideIcon; pt: number | null; cua: string }[] = [
    { ten: 'Doanh thu', so: t.doanh_thu, hinh: Wallet, pt: phanTram(t.doanh_thu, truoc.doanh_thu), cua: `so với tháng ${tenKy(truoc.ky)}` },
    { ten: 'Lãi gộp từ vé', so: t.lai_gop, hinh: TicketsPlane, pt: phanTram(t.lai_gop, t.doanh_thu), cua: 'doanh thu' },
    { ten: 'Chi phí công ty', so: t.chi_phi, hinh: ReceiptText, pt: phanTram(t.chi_phi, t.doanh_thu), cua: 'doanh thu' },
    { ten: 'Lãi sau chi phí', so: t.lai, hinh: ChartNoAxesColumn, pt: phanTram(t.lai, t.doanh_thu), cua: 'doanh thu' },
  ]
  const o: [LucideIcon, string, number][] = [
    [Landmark, 'Phải trả BGT', tk.phai_tra_bgt],
    [Handshake, 'Phải trả HNH, NCC khác', tk.phai_tra_khac],
    [CircleCheckBig, 'Đã thu tháng này', tk.da_thu],
    [Hourglass, 'Khách nợ, mọi tháng', tk.tong_no],
  ]
  const hai = [{ ten: 'Lãi gộp', lay: (x: Thang) => x.lai_gop }, { ten: 'Chi phí', lay: (x: Thang) => x.chi_phi }]
  const noNhieu = congTy.filter(c => c.tong_no > 0).slice(0, 4)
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
        <h1>Tổng quan</h1>
        <ChonThang ky={ky} cacKy={cacKy} />
      </section>
      {canh.length > 0 && <p className="bao" style={{ marginBottom: 16 }}>{canh.join(' ')}</p>}

      <div className="bang-tin">
        <div className="hang-so">
          {the.map(({ ten, so, hinh: Hinh, pt, cua }) => (
            <Card key={ten}>
              <h2><i className="o-hinh"><Hinh size={18} aria-hidden="true" /></i>{ten}</h2>
              <div><p><b>{tien(so)}</b>{pt !== null && <small>{pt}% {cua}</small>}</p>{pt !== null && <Vong pt={pt} />}</div>
            </Card>
          ))}
        </div>

        <div className="hang-doi">
          <Card><h2>Doanh thu</h2><BieuDoDuong thang={thang} net={[{ ten: 'Doanh thu', lay: x => x.doanh_thu }]} cao={200} /></Card>
          <Card><h2>Lãi sau chi phí</h2><BieuDoCot thang={thang} net={{ ten: 'Lãi sau chi phí', lay: x => x.lai }} cao={200} /></Card>
        </div>

        <div className="hang-ba">
          <Card className="ti-le">
            <h2>Tỉ lệ đã thu</h2>
            <DongHo pt={phanTram(tk.da_thu, t.doanh_thu) ?? 0} nhan="Đã thu" />
            <p className="ghi">{tien(tk.da_thu)} trong {tien(t.doanh_thu)}</p>
            <Button asChild><Link href={`/cong-no?ky=${ky}`}>Xem công nợ</Link></Button>
          </Card>
          <div className="giua">
            <div className="hang"><h2>Lãi gộp và chi phí</h2><p className="chu-giai">{hai.map((n, i) => <span key={n.ten} data-net={i}>{n.ten}</span>)}</p></div>
            <BieuDoDuong thang={thang} net={hai} cao={120} />
            <div className="hang-o">
              {o.map(([Hinh, ten, so]) => <Card key={ten}><i className="o-hinh"><Hinh size={18} aria-hidden="true" /></i><span>{ten}</span><b>{tien(so)}</b></Card>)}
            </div>
          </div>
          <div className="no-nhieu">
            <h2>Còn nợ nhiều nhất</h2>
            {noNhieu.map(c => (
              <Link key={c.ten} href={`/cong-no?ky=tat-ca&nhom=${encodeURIComponent(c.ten)}`}>
                <i className="o-hinh"><Building2 size={18} aria-hidden="true" /></i>
                <span><b>{c.ten}</b><small>{c.khach} khách</small></span>
                <span className="p"><b>{tien(c.tong_no)}</b><small>{c.con_no > 0 ? `tháng này ${gon(c.con_no)}` : 'nợ tháng trước'}</small></span>
              </Link>
            ))}
            {!noNhieu.length && <p className="ghi">Không công ty nào còn nợ.</p>}
          </div>
        </div>
      </div>

      <section className="dai">
        <h2>Từng tháng</h2>
        <Table className="xep" style={{ marginTop: 12 }}>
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
      </section>

      <CongNoCongTy ky={ky} ds={congTy} thu={[...thu]} homNay={homNay()} />

      <section className="dai">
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
      </section>

      <ChiPhiCongTy ds={[...chiPhi]} ngayMoi={ky === kyNay ? homNay() : `${ky}-01`} />
    </>
  )
}
