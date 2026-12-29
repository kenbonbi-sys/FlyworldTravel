'use client'
import { ArrowUp, Eraser, Save } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { chuaToiGioNote, dong as dongChu, has, hienSo, homNay, ngayVN, quaHanNote, tien, tinhTien, type Loi, type VeNhap } from '@/lib/co-ban'
import type { CachLuu, KetQuaLuu } from '@/lib/ket-qua'
import type { GoiY } from '@/server/ve'
import { rung } from './chuyen-dong'
import { CacO, KhungChuaLuu, tuTinh, useTiGia, type Truong } from './form-ve'
import { docNote, nhoCongTy, themVe, xoaVe } from './goi'
import { HopThoai, MoRa, NutChep, XacNhan, useBao, type TayHop } from './khung'
import { OGoiY, ONgay } from './o-chon'

const MAU = `CÔNG TY - người đặt - giá 1 khách (tên mình)
Đoạn vé BGT dán ở dưới

POC - 11.899 (Lan)
HDC VP - Mr An - 11.220 (Lan)
HDC TV - HD85 - Mr Bình - 442 (Lan)
PVEP - đổi vé - 1.490 (Lan)
PVEP - hoàn vé - 6.670 - phí hoàn 800 (Lan)
HDC TV - Mr Bình - hành lý 20kg - 400 (Lan)
LÔ 10 - Ms Chi - bữa ăn - 104đ (Lan)
HDC VP - Mr An - nâng hạng Business - 4.100 (Lan)
PVEP - đổi vé - gộp vé (Lan)`
const CACH_GHI = `Nội địa: 11.220 là 11,220,000 đồng. Quốc tế: 442 là USD, tiền Việt thì thêm đ: 5.600đ
Giá cả code: tổng 22.440
Đổi, mua thêm: dán đoạn có số vé mới
Hoàn vé: ghi số tiền trả khách`

const TEN: Partial<Record<Truong, string>> = {
  ngay_xuat: 'ngày xuất', cong_ty: 'công ty', hanh_khach: 'hành khách', code: 'code', chang: 'chặng', ngay_di: 'ngày đi', gia_ban: 'giá bán', ti_gia: 'tỉ giá USD',
}
const BAT_BUOC: Truong[] = ['ngay_xuat', 'cong_ty', 'hanh_khach', 'code', 'chang']
function conThieu(v: VeNhap): Truong[] {
  return (Object.keys(TEN) as Truong[]).filter(k =>
    k === 'ti_gia' ? !!v.ngay_xuat && !!v.gia_usd && !v.ti_gia : k === 'gia_ban' ? !v.gia_ban && !(v.gia_usd && !v.ti_gia) : !v[k]?.trim(),
  )
}
export type MoiVao = { luot: number; nhap: VeNhap } | null

export function NoteVe({ goiY, tenToi, moiVao, moVe, daLuu }: { goiY: GoiY; tenToi: string; moiVao: MoiVao; moVe: (id: number, tu: Element) => void; daLuu: (ngay: string) => void }) {
  const bao = useBao()
  const trang: VeNhap = { loai: 'Đã xuất', booker: tenToi }
  const [chu, datChu] = useState('')
  const [tb, datTb] = useState('')
  const [tbForm, datTbForm] = useState('')
  const [v, datV] = useState<VeNhap>(trang)
  const [tach, datTach] = useState(false)
  const [soat, datSoat] = useState(false)
  const [kq, datKq] = useState<KetQuaLuu | null>(null)
  const [nhieu, datNhieu] = useState<{ ve: VeNhap[]; tong: number; boQua: number; thieuCode: number } | null>(null)
  const [viec, datViec] = useState<'' | 'doc' | 'luu'>('')
  const dang = viec !== ''
  const [trong, datTrong] = useState(false)
  const [hoiXoa, datHoiXoa] = useState(false)
  const khung = useRef<HTMLFormElement>(null)
  const oDan = useRef<HTMLTextAreaElement>(null)
  const { tay, lay } = useTiGia(datV)
  /** Phần vừa xóa, giữ lại để bấm Hoàn tác */
  const cu = useRef<{ v: VeNhap; chu: string; tach: boolean }>(null)
  const thieu = soat ? new Set(conThieu(v)) : undefined

  const nhacThieu = (n: VeNhap) => {
    const m = conThieu(n)
    datSoat(true)
    setTimeout(() => {
      const o = m[0] ? khung.current?.querySelector<HTMLElement>(`[data-o="${m[0]}"] :is(input, textarea)`) : khung.current?.querySelector<HTMLElement>('button[data-variant="default"]')
      o?.focus()
    })
    return m.length ? `Còn thiếu: ${m.map(k => TEN[k]).join(', ')}.` : 'Đủ rồi, bấm Lưu vé.'
  }
  const canhNgay = (n: VeNhap) => {
    const c: string[] = []
    if (n.ngay_xuat) {
      const som = chuaToiGioNote(n.ngay_xuat, n.loai ?? '')
      if (n.ngay_xuat > homNay()) c.push('Ngày xuất đang sau hôm nay, kiểm tra lại.')
      else if (som) c.push(som)
      else if (n.loai === 'Đã xuất' && quaHanNote(n.ngay_xuat)) c.push('Quá hạn note, vé này ghi trễ.')
      if (n.ngay_di && n.ngay_di < n.ngay_xuat) c.push('Ngày bay trước ngày xuất, kiểm tra lại.')
    }
    return c.join(' ')
  }

  // Bấm "Note" ở một vé BGT chưa ai ghi: điền sẵn form
  useEffect(() => {
    if (!moiVao) return
    const n = { ...trang, booker: v.booker || tenToi, ...moiVao.nhap }
    tay.current = false
    datKq(null)
    datTach(false)
    datV(n)
    scrollTo({ top: 0, behavior: 'smooth' })
    datTb(`Đã điền từ bảng kê BGT. ${nhacThieu(n)}`)
    nhoCongTy(n.hanh_khach ?? '').then(r => {
      if (!('ve' in r) || !r.ve) return
      const cu = r.ve
      const day = (x: VeNhap): VeNhap => ({ ...x, cong_ty: x.cong_ty || cu.cong_ty, phong: x.phong || cu.phong, nguoi_dat: x.nguoi_dat || cu.nguoi_dat, tau: x.tau || cu.tau })
      datV(day)
      datTb(`Đã điền từ bảng kê BGT. Công ty lấy theo vé trước: ${cu.cong_ty}. ${nhacThieu(day(n))}`)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moiVao?.luot])

  const doc = async () => {
    if (!chu.trim()) {
      datTb('Chưa có note.')
      datTrong(true)
      rung(oDan.current)
      return oDan.current?.focus()
    }
    datViec('doc')
    const r = await docNote(chu)
    datViec('')
    if ('loi' in r) return datTb(r.loi)
    if (r.kieu === 'nhieu') return datNhieu(r)
    tay.current = !!r.nhap.ti_gia
    datKq(null)
    datTach(r.tach)
    const n = tuTinh({ ...trang, ngay_xuat: v.ngay_xuat, booker: v.booker, ...r.nhap }, 'gia_usd')
    datV(n)
    const tg = await lay(n)
    datTb([r.thongBao, tg.cau, canhNgay(n), nhacThieu(tg.v)].filter(Boolean).join(' '))
  }

  const doi = (k: Truong, gt: string) => {
    if (k === 'ti_gia') tay.current = !!gt.trim()
    datV(x => tuTinh({ ...x, [k]: gt }, k))
  }
  const roi = async (k: Truong) => {
    if (k !== 'ngay_xuat' && k !== 'gia_usd') return
    const t = [(await lay(v)).cau, k === 'ngay_xuat' ? canhNgay(v) : ''].filter(Boolean).join(' ')
    if (t) datTb(t)
  }
  // Bật tách thì giá tổng đổi thành giá một khách, tắt thì ngược lại
  const doiTach = (on: boolean) => {
    datTach(on)
    const n = dongChu(v.hanh_khach).length
    if (n < 2) return
    datV(x => {
      const o = { ...x }
      for (const k of ['gia_usd', 'gia_ban'] as const) {
        const t = tinhTien(o[k])
        if (t != null && Number.isFinite(t)) o[k] = on ? hienSo(k === 'gia_ban' ? Math.round(t / n) : Math.round((t / n) * 100) / 100) : hienSo(t * n)
      }
      return o
    })
    datTb(on ? `Sẽ lưu thành ${n} dòng, giá trong form là giá một khách.` : `Để chung một dòng ${n} khách, giá trong form là giá tổng.`)
  }

  const luu = async (cach: CachLuu) => {
    const m = conThieu(v).filter(k => BAT_BUOC.includes(k))
    if (m.length) return datTbForm(nhacThieu(v))
    datViec('luu')
    const r = await themVe([v], tach, cach)
    datViec('')
    if ('loi' in r) return datTbForm(r.loi)
    datTbForm('')
    if (!('xong' in r)) return datKq(r)
    bao(r.thongBao, async () => { const k = await xoaVe(r.ids); if ('loi' in k) bao(k.loi) })
    if (v.ngay_xuat) daLuu(v.ngay_xuat)
    datKq(null)
    datTach(false)
    datSoat(false)
    tay.current = false
    datV({ ...trang, booker: v.booker })
    datChu('')
    datTb(r.ghiChu)
    oDan.current?.focus()
  }

  return (
    <Card className="dai">
      <h2>Note vé mới</h2>
      <div className="khoi">
        <Label htmlFor="dan-note">Dán note</Label>
        <div className="khay">
          <div className={trong ? 'hop-note o-loi' : 'hop-note'}>
            <Textarea
              id="dan-note" ref={oDan} rows={4} value={chu} aria-invalid={trong || undefined} placeholder={'HDC VP - Mr An - 11.220 (Lan)\nĐoạn vé BGT'}
              onChange={e => { datChu(e.target.value); datTrong(false); datTb(e.target.value.trim() ? 'Xem lại rồi bấm Xác nhận.' : '') }}
              onBlur={() => datTrong(false)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); doc() } }}
            />
            <div>
              <p className={trong ? 'chu-loi' : 'ghi'} role="status">{tb}</p>
              <Button onClick={doc} disabled={dang} aria-busy={viec === 'doc'}>{viec === 'doc' ? 'Đang đọc note' : 'Xác nhận'}{viec !== 'doc' && <ArrowUp size={17} aria-hidden="true" />}</Button>
            </div>
          </div>
          <MoRa nhan="Mẫu note">
            <pre>{MAU}{'\n\n'}{CACH_GHI}</pre>
            <NutChep nhan="Chép mẫu" lay={() => MAU} />
          </MoRa>
        </div>
      </div>

      <form ref={khung} className="luoi-form" noValidate onSubmit={e => { e.preventDefault(); luu('thuong') }}>
        <CacO v={v} doi={doi} roi={roi} goiY={goiY} thieu={thieu} />
        {/* Cùng hàng với ô Ghi chú, hai nút nằm góc phải. Không đủ chỗ thì chúng tự xuống dưới ô đánh dấu */}
        <div className="rong hang cuoi-form">
          <Label className="flex min-h-10 items-center gap-2.5"><Checkbox checked={tach} onCheckedChange={x => doiTach(x === true)} />Tách từng khách, giá là giá 1 khách</Label>
          <div className="hang">
            <Button disabled={dang} aria-busy={viec === 'luu'}>{viec !== 'luu' && <Save size={18} aria-hidden="true" />}{viec === 'luu' ? 'Đang lưu' : 'Lưu vé'}</Button>
            <Button variant="outline" type="button" onClick={() => datHoiXoa(true)}><Eraser size={18} aria-hidden="true" />Xóa tất cả</Button>
          </div>
        </div>
        <p className="het bao empty:absolute" role="status">{tbForm}</p>
        {kq && (
          <KhungChuaLuu kq={kq} dang={dang} luu={luu} moVe={moVe}
            layTheoBgt={(e: Loi) => (tach && ['hanh_khach', 'so_ve'].includes(e.truong) ? bao('Đang tách nhiều khách, sửa tay ô này giúp.') : doi(e.truong as Truong, e.sua!))} />
        )}
      </form>

      {hoiXoa && (
        <XacNhan
          hoi="Xóa tất cả những gì đang nhập?" nut="Xóa tất cả" khong="Không xóa" bieuTuong={<Eraser size={18} aria-hidden="true" />} xong="Đã xóa xong" dong={() => datHoiXoa(false)}
          lam={() => {
            cu.current = { v, chu, tach }
            datV(trang)
            datChu('')
            datKq(null)
            datTach(false)
            datSoat(false)
            datTrong(false)
            datTb('')
            datTbForm('')
            tay.current = false
          }}
          sau={() => bao('Đã xóa note và form đang nhập', () => {
            const c = cu.current
            if (!c) return
            tay.current = !!c.v.ti_gia
            datV(c.v)
            datChu(c.chu)
            datTach(c.tach)
          })}
        >
          <p className="ghi" style={{ marginTop: 8 }}>Vé đã lưu vẫn còn nguyên.</p>
        </XacNhan>
      )}
      {nhieu && (
        <NhieuBooking {...nhieu} ngay={v.ngay_xuat ?? ''} booker={v.booker ?? ''} goiY={goiY} dong={ngayLuu => {
          datNhieu(null)
          if (ngayLuu) {
            daLuu(ngayLuu)
            datChu('')
            datTb('')
          }
        }} />
      )}
    </Card>
  )
}

function NhieuBooking(p: { ve: VeNhap[]; tong: number; boQua: number; thieuCode: number; ngay: string; booker: string; goiY: GoiY; dong: (ngayLuu?: string) => void }) {
  const bao = useBao()
  const hop = useRef<TayHop>(null)
  const ngayLuu = useRef<string>(undefined)
  const [ds, datDs] = useState(p.ve)
  const [ngay, datNgay] = useState(p.ngay)
  const [tg, datTg] = useState('')
  const [tb, datTb] = useState('')
  const [kq, datKq] = useState<KetQuaLuu | null>(null)
  const [dang, datDang] = useState(false)
  const coUsd = ds.some(v => has(v.gia_usd))
  const [, chuaDung] = useState<VeNhap>({})
  const { lay } = useTiGia(f => {
    const x = f({ gia_usd: '1', ngay_xuat: ngay })
    chuaDung(x)
    datTg(x.ti_gia ?? '')
  })
  const layTg = async (d: string) => {
    if (coUsd && d) datTb((await lay({ gia_usd: '1', ngay_xuat: d })).cau)
  }
  useEffect(() => {
    layTg(p.ngay)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const doi = (i: number, k: Truong, gt: string) => {
    datKq(null)
    datDs(l => l.map((v, j) => (j === i ? { ...v, [k]: gt } : v)))
  }
  const luu = async (cach: CachLuu) => {
    if (!ngay) return datTb('Chưa có ngày xuất.')
    datDang(true)
    const r = await themVe(ds.map(v => tuTinh({ ...v, ngay_xuat: ngay, booker: v.booker || p.booker, ...(v.gia_usd ? { ti_gia: tg } : {}) }, v.gia_ban ? 'code' : 'gia_usd')), false, cach)
    datDang(false)
    if ('loi' in r) return datTb(r.loi)
    if (!('xong' in r)) return datKq(r)
    bao(r.thongBao, async () => { const k = await xoaVe(r.ids); if ('loi' in k) bao(k.loi) })
    ngayLuu.current = ngay
    hop.current?.dong()
  }
  return (
    <HopThoai ref={hop} x dong={() => p.dong(ngayLuu.current)}>
      <h2>{p.tong} booking trong đoạn dán</h2>
      {p.boQua > 0 && <p className="ghi">{p.boQua} booking đã ghi hoặc đã hủy, bỏ qua.</p>}
      {p.thieuCode > 0 && <p className="bao">{p.thieuCode} note không đọc được code nên chưa có ở đây. Dán riêng từng note đó để ghi.</p>}
      <form onSubmit={e => { e.preventDefault(); luu('thuong') }}>
        <div className="loc">
          <ONgay nhan="Ngày xuất" batBuoc gt={ngay} doi={d => { datNgay(d); datKq(null); layTg(d) }} />
          {coUsd && <Label>Tỉ giá USD<Input inputMode="decimal" autoComplete="off" value={tg} onChange={e => datTg(e.target.value)} /></Label>}
        </div>
        <Table className="xep">
          <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Hành khách</TableHead><TableHead>Chặng</TableHead><TableHead>Công ty</TableHead><TableHead>Giá bán</TableHead><TableHead></TableHead></TableRow></TableHeader>
          <TableBody>
            {ds.map((v, i) => (
              <TableRow key={i}>
                <TableCell data-l="Code"><b>{v.code}</b><span className="phu">{v.loai}</span></TableCell>
                <TableCell data-l="Khách" className="nhieu-dong">{v.hanh_khach}</TableCell>
                <TableCell data-l="Chặng">{v.chang}<span className="phu">{[ngayVN(v.ngay_di), v.gia_usd && `${v.gia_usd} USD`].filter(Boolean).join(', ')}</span></TableCell>
                <TableCell data-l="Công ty"><OGoiY aria={`Công ty ${v.code}`} ds={p.goiY.cong_ty} gt={v.cong_ty ?? ''} doi={x => doi(i, 'cong_ty', x)} /></TableCell>
                <TableCell data-l="Giá bán"><Input aria-label={`Giá bán ${v.code}`} inputMode="decimal" autoComplete="off" value={v.gia_ban ?? ''}
                  placeholder={v.gia_usd && tg ? tien(Math.round((tinhTien(v.gia_usd) || 0) * (tinhTien(tg) || 0))) : ''} onChange={e => doi(i, 'gia_ban', e.target.value)} /></TableCell>
                <TableCell data-l=""><Button variant="outline" size="sm" type="button" onClick={() => { datKq(null); datDs(l => l.filter((_, j) => j !== i)) }}>Bỏ</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {kq && 'hoi' in kq ? (
          <div className="khung-bao" role="alert" style={{ marginTop: 12 }}>
            <h3>{kq.hoi.khac.length} vé khác bảng kê BGT, chưa lưu</h3>
            {kq.hoi.khac.map((k, i) => (
              <p key={i}><b>{k.code}</b> {k.khongCo ? 'BGT không có vé này' : k.loi.map(e => `${e.nhan.toLowerCase()} ghi ${e.ghi.replace(/\n/g, ', ')}, BGT là ${e.bgt.replace(/\n/g, ', ')}`).join('; ')}</p>
            ))}
            <div className="hang"><Button variant="outline" type="button" disabled={dang} onClick={() => luu('xac_nhan')}>Xác nhận lưu</Button></div>
          </div>
        ) : kq && <div style={{ marginTop: 12 }}><KhungChuaLuu kq={kq} dang={dang} luu={luu} /></div>}
        <div className="hang chan-hop">
          <span className="ghi trai" role="status">{tb}</span>
          {ds.length > 0 && <Button disabled={dang} aria-busy={dang}>{!dang && <Save size={18} aria-hidden="true" />}{dang ? 'Đang lưu' : `Lưu ${ds.length} booking`}</Button>}
        </div>
      </form>
    </HopThoai>
  )
}
