'use client'
import { ArrowRight, Check, Save, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { luuChiPhi, thuTien, xoaChiPhi, xoaThu } from '@/app/actions/quan-ly'
import { LOAI_CHI_PHI, hienSo, ngayVN, tenKy, tien, tinhTien } from '@/lib/co-ban'
import type { ChiPhi, CongTyNo, LanThu } from '@/server/bao-cao'
import { HopThoai, XacNhan, useBao, type TayHop } from './khung'
import { useLoc } from './man-ve'
import { OChon, ONgay, mucTu } from './o-chon'

export function ChonThang({ ky, cacKy }: { ky: string; cacKy: string[] }) {
  const { dat, dang } = useLoc()
  return (
    <OChon nhan="Tháng" style={{ flex: '0 1 220px', maxWidth: 220 }} gt={ky} tat={dang} ds={(cacKy.includes(ky) ? cacKy : [ky, ...cacKy]).map(k => ({ v: k, t: tenKy(k) }))} doi={v => dat({ ky: v })} />
  )
}

const conNo = (v: number) => (v < 0 ? `Trả dư ${tien(-v)}` : tien(v))

export function CongNoCongTy({ ky, ds, thu, homNay }: { ky: string; ds: CongTyNo[]; thu: LanThu[]; homNay: string }) {
  const bao = useBao()
  const [mo, datMo] = useState<{ ten: string; tu: Element } | null>(null)
  const chep = () => {
    const o = (s: string) => (/^[=+@-]/.test(s) ? `'${s}` : s)
    const bang = [['Công ty', 'Khách', 'Doanh thu', 'Lãi gộp', 'Đã thu', 'Còn nợ tháng này', 'Tổng nợ'], ...ds.map(c => [o(c.ten), c.khach, c.doanh_thu, c.lai, c.da_thu, c.con_no, c.tong_no])]
    navigator.clipboard.writeText(bang.map(r => r.join('\t')).join('\n')).then(() => bao(`Đã chép ${ds.length} công ty`), () => bao('Trình duyệt không cho chép.'))
  }
  const cty = mo ? ds.find(c => c.ten === mo.ten) : undefined
  return (
    <section className="dai">
      <div className="hang">
        <h2>Công nợ theo công ty, tháng {tenKy(ky)}</h2>
        {ds.length > 0 && <button onClick={chep}>Chép sang Excel</button>}
      </div>
      <table className="xep" style={{ marginTop: 12 }}>
        <thead><tr><th>Công ty</th><th className="p">Khách</th><th className="p">Doanh thu</th><th className="p">Lãi gộp</th><th className="p">Đã thu</th><th className="p">Còn nợ tháng này</th><th className="p">Tổng nợ</th><th>Thao tác</th></tr></thead>
        <tbody>
          {ds.map(c => (
            <tr key={c.ten}>
              <td data-l="Công ty"><b>{c.ten}</b>{c.gom.some(x => x !== c.ten) && <span className="phu">Gồm {c.gom.join(', ')}</span>}</td>
              <td data-l="Khách" className="p">{c.khach}</td>
              <td data-l="Doanh thu" className="p">{tien(c.doanh_thu)}</td>
              <td data-l="Lãi gộp" className={c.lai < 0 ? 'p bao' : 'p'}>{tien(c.lai)}</td>
              <td data-l="Đã thu" className="p">{c.da_thu ? tien(c.da_thu) : ''}</td>
              <td data-l="Còn nợ" className={c.con_no > 0 ? 'p bao' : 'p'}>{conNo(c.con_no)}</td>
              <td data-l="Tổng nợ" className="p">{conNo(c.tong_no)}</td>
              <td data-l="Thao tác"><button className="nho" onClick={e => datMo({ ten: c.ten, tu: e.currentTarget })}>Thu tiền</button></td>
            </tr>
          ))}
          {!ds.length && <tr><td colSpan={8} className="ghi">Chưa có vé xuất trong tháng này.</td></tr>}
        </tbody>
      </table>
      <p className="ghi" style={{ marginTop: 10 }}>Còn nợ = doanh thu - đã thu. Tổng nợ cộng cả các tháng trước.</p>
      {cty && mo && <ThuTien key={cty.ten} tu={mo.tu} ky={ky} c={cty} thu={thu.filter(t => t.cong_ty === cty.ten)} homNay={homNay} dong={() => datMo(null)} />}
    </section>
  )
}

/** Nhập số, xem lại, bấm xác nhận mới lưu */
function ThuTien({ tu, ky, c, thu, homNay, dong }: { tu: Element; ky: string; c: CongTyNo; thu: LanThu[]; homNay: string; dong: () => void }) {
  const bao = useBao()
  const hop = useRef<TayHop>(null)
  const [so, datSo] = useState('')
  const [ngay, datNgay] = useState(homNay)
  const [ghi, datGhi] = useState('')
  const [buoc, datBuoc] = useState<'nhap' | 'xem'>('nhap')
  const [xoa, datXoa] = useState<LanThu | null>(null)
  const [loi, datLoi] = useState('')
  const [dang, datDang] = useState(false)
  const t = tinhTien(so) ?? 0
  const dongBang = (a: string, b: React.ReactNode, dam = false) => <tr><td>{dam ? <b>{a}</b> : a}</td><td className="p">{dam ? <b>{b}</b> : b}</td></tr>

  return (
    <>
      <HopThoai hep x ref={hop} tu={tu} dong={dong}>
        {buoc === 'xem' ? (
          <>
            <h2>Xác nhận thu tiền</h2>
            <p style={{ fontSize: 30, fontWeight: 700, marginTop: 12 }}>{tien(t)} đồng</p>
            <table style={{ marginTop: 8 }}><tbody>
              {dongBang('Công ty', c.ten, true)}
              {dongBang('Công nợ tháng', tenKy(ky))}
              {dongBang('Ngày thu', ngayVN(ngay))}
              {ghi && dongBang('Ghi chú', ghi)}
              {dongBang('Còn nợ trước khi thu', conNo(c.con_no))}
              {dongBang('Còn nợ sau khi thu', conNo(c.con_no - t), true)}
            </tbody></table>
            {t > c.con_no && <p className="bao" style={{ marginTop: 10 }}>Số này nhiều hơn số còn nợ của tháng {tenKy(ky)}.</p>}
            {thu.some(x => x.so_tien === t && x.ngay === ngay) && <p className="bao" style={{ marginTop: 10 }}>Đã có một lần thu cùng ngày, cùng số tiền.</p>}
            <p className="bao" role="alert">{loi}</p>
            <div className="hang chan-hop">
              <button autoFocus onClick={() => datBuoc('nhap')}>Sửa lại</button>
              <button className="chinh" disabled={dang} aria-busy={dang} onClick={async () => {
                datDang(true)
                const r = await thuTien({ congTy: c.ten, ky, ngay, soTien: so, ghiChu: ghi })
                datDang(false)
                if ('loi' in r) return datLoi(r.loi)
                bao(`Đã ghi thu ${tien(t)} của ${c.ten}`)
                hop.current?.dong()
              }}>{!dang && <Check size={18} aria-hidden="true" />}Xác nhận đã thu</button>
            </div>
          </>
        ) : (
          <>
            <h2>Thu tiền {c.ten}</h2>
            <p className="ghi">Công nợ tháng {tenKy(ky)}</p>
            <table style={{ marginTop: 8 }}><tbody>
              {dongBang('Doanh thu', tien(c.doanh_thu))}
              {dongBang('Đã thu', tien(c.da_thu))}
              {dongBang('Còn nợ', conNo(c.con_no), true)}
            </tbody></table>
            {thu.length > 0 && <h3 style={{ marginTop: 16 }}>Các lần đã thu</h3>}
            {thu.map(x => (
              <div key={x.id} className="hang" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid var(--vien)' }}>
                <p><b>{tien(x.so_tien)}</b> <span className="ghi">{[ngayVN(x.ngay), x.ghi_chu, x.nguoi && `${x.nguoi} nhập`].filter(Boolean).join(', ')}</span></p>
                <button className="nho" onClick={() => { datLoi(''); datXoa(x) }}><Trash2 size={16} aria-hidden="true" />Xóa</button>
              </div>
            ))}
            <form className="doc" onSubmit={e => {
              e.preventDefault()
              if (!(t > 0) || !Number.isInteger(t)) return datLoi('Số tiền chưa đúng.')
              datLoi('')
              datBuoc('xem')
            }}>
              <label>Số tiền thu lần này<input data-dau inputMode="numeric" autoComplete="off" required value={so} onChange={e => datSo(e.target.value)} onBlur={() => t > 0 && datSo(hienSo(t))} /></label>
              <ONgay nhan="Ngày thu" batBuoc max={homNay} gt={ngay} doi={datNgay} />
              <label>Ghi chú<input maxLength={200} autoComplete="off" value={ghi} onChange={e => datGhi(e.target.value)} /></label>
              <p className="bao" role="alert">{loi}</p>
              <div className="hang chan-hop"><button className="chinh">Tiếp tục<ArrowRight size={18} aria-hidden="true" /></button></div>
            </form>
          </>
        )}
      </HopThoai>
      {xoa && (
        <XacNhan hoi={`Xóa lần thu ${tien(xoa.so_tien)} đồng ngày ${ngayVN(xoa.ngay)}?`} nut="Xóa" khong="Không xóa" bieuTuong={<Trash2 size={18} aria-hidden="true" />} xong="Đã xóa lần thu"
          dong={() => datXoa(null)} lam={async () => {
            const r = await xoaThu(xoa.id)
            if (!('loi' in r)) return
            datLoi(r.loi)
            datXoa(null)
            return false
          }} />
      )}
    </>
  )
}

export function ChiPhiCongTy({ ds, ngayMoi }: { ds: ChiPhi[]; ngayMoi: string }) {
  const [mo, datMo] = useState<{ x: ChiPhi | null; tu: Element } | null>(null)
  return (
    <section className="dai">
      <div className="hang"><h2>Chi phí công ty</h2><button className="chinh" onClick={e => datMo({ x: null, tu: e.currentTarget })}>Ghi chi phí</button></div>
      <table className="xep" style={{ marginTop: 12 }}>
        <thead><tr><th>Ngày</th><th>Loại</th><th>Nội dung</th><th className="p">Số tiền</th><th>Thao tác</th></tr></thead>
        <tbody>
          {ds.map(x => (
            <tr key={x.id}>
              <td data-l="Ngày">{ngayVN(x.ngay)}</td><td data-l="Loại">{x.loai}</td><td data-l="Nội dung">{x.noi_dung}</td>
              <td data-l="Số tiền" className="p">{tien(x.so_tien)}</td><td data-l="Thao tác"><button className="nho" onClick={e => datMo({ x, tu: e.currentTarget })}>Sửa</button></td>
            </tr>
          ))}
          {!ds.length && <tr><td colSpan={5} className="ghi">Chưa ghi chi phí nào trong tháng này.</td></tr>}
        </tbody>
      </table>
      {mo && <SuaChiPhi {...mo} ngayMoi={ngayMoi} dong={() => datMo(null)} />}
    </section>
  )
}

function SuaChiPhi({ x, tu, ngayMoi, dong }: { x: ChiPhi | null; tu: Element; ngayMoi: string; dong: () => void }) {
  const bao = useBao()
  const hop = useRef<TayHop>(null)
  const [ngay, datNgay] = useState(x?.ngay ?? ngayMoi)
  const [loai, datLoai] = useState<string>(x?.loai ?? LOAI_CHI_PHI[0])
  const [loi, datLoi] = useState('')
  const [xoa, datXoa] = useState(false)
  const [dang, datDang] = useState(false)
  return (
    <>
      <HopThoai hep x ref={hop} tu={tu} dong={dong}>
        <h2>{x ? 'Sửa chi phí' : 'Ghi chi phí'}</h2>
        <form className="doc" onSubmit={async e => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          datDang(true)
          const r = await luuChiPhi(x?.id ?? null, { ngay, loai, noiDung: String(f.get('nd') ?? ''), soTien: String(f.get('tien') ?? '') })
          datDang(false)
          if ('loi' in r) return datLoi(r.loi)
          bao('Đã lưu chi phí')
          hop.current?.dong()
        }}>
          <ONgay nhan="Ngày" batBuoc gt={ngay} doi={datNgay} />
          <OChon nhan="Loại" gt={loai} ds={mucTu(LOAI_CHI_PHI)} doi={datLoai} />
          <label>Nội dung<input name="nd" autoComplete="off" maxLength={300} defaultValue={x?.noi_dung} /></label>
          <label>Số tiền<input name="tien" inputMode="numeric" autoComplete="off" required defaultValue={x ? tien(x.so_tien) : ''} /></label>
          <p className="bao" role="alert">{loi}</p>
          <div className="hang chan-hop">
            {x && <button type="button" className="trai" onClick={() => datXoa(true)}><Trash2 size={18} aria-hidden="true" />Xóa</button>}
            <button className="chinh" disabled={dang} aria-busy={dang}>{!dang && <Save size={18} aria-hidden="true" />}{dang ? 'Đang lưu' : 'Lưu'}</button>
          </div>
        </form>
      </HopThoai>
      {xoa && x && (
        <XacNhan hoi={`Xóa chi phí ${x.noi_dung || x.loai}, ${tien(x.so_tien)} đồng?`} nut="Xóa" khong="Không xóa" bieuTuong={<Trash2 size={18} aria-hidden="true" />} xong="Đã xóa chi phí"
          dong={() => datXoa(false)} sau={() => hop.current?.dong()} lam={async () => {
            const r = await xoaChiPhi(x.id)
            if (!('loi' in r)) return
            datLoi(r.loi)
            datXoa(false)
            return false
          }} />
      )}
    </>
  )
}
