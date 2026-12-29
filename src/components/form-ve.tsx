'use client'
import { useId, useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { LOAI_VE, hienSo, ngayVN, tinhTien, type Loi, type VeNhap } from '@/lib/co-ban'
import type { CachLuu, KetQuaLuu } from '@/lib/ket-qua'
import type { GoiY } from '@/server/ve'
import { tiGia } from './goi'
import { OChon, OGoiY, ONgay, mucTu } from './o-chon'

export type Truong = keyof VeNhap
type Kieu = 'ngay' | 'loai' | 'chu' | 'tien' | 'doan' | 'rong'
const O: { k: Truong; ten: string; kieu: Kieu; goiY?: keyof GoiY }[] = [
  { k: 'ngay_xuat', ten: 'Ngày xuất', kieu: 'ngay' },
  { k: 'booker', ten: 'Booker', kieu: 'chu', goiY: 'booker' },
  { k: 'loai', ten: 'Loại', kieu: 'loai' },
  { k: 'cong_ty', ten: 'Công ty', kieu: 'chu', goiY: 'cong_ty' },
  { k: 'phong', ten: 'Phòng', kieu: 'chu', goiY: 'phong' },
  { k: 'nguoi_dat', ten: 'Người đặt', kieu: 'chu', goiY: 'nguoi_dat' },
  { k: 'tau', ten: 'Tàu', kieu: 'chu', goiY: 'tau' },
  { k: 'hang', ten: 'Hãng', kieu: 'chu' },
  { k: 'hanh_khach', ten: 'Hành khách', kieu: 'doan' },
  { k: 'so_ve', ten: 'Số vé', kieu: 'doan' },
  { k: 'code', ten: 'Code', kieu: 'chu' },
  { k: 'chang', ten: 'Chặng bay', kieu: 'chu' },
  { k: 'ngay_di', ten: 'Ngày đi', kieu: 'ngay' },
  { k: 'ngay_ve', ten: 'Ngày về', kieu: 'ngay' },
  { k: 'hang_ve', ten: 'Hạng vé', kieu: 'chu', goiY: 'hang_ve' },
  { k: 'gia_usd', ten: 'Giá bán USD', kieu: 'tien' },
  { k: 'ti_gia', ten: 'Tỉ giá', kieu: 'tien' },
  { k: 'gia_ban', ten: 'Giá bán', kieu: 'tien' },
  { k: 'ghi_chu', ten: 'Ghi chú', kieu: 'rong' },
]
const CAC_LOAI = mucTu(LOAI_VE)
const O_CHUYEN: (typeof O)[number] = { k: 'chuyen_bay', ten: 'Chuyến bay và giờ', kieu: 'rong' }

export function CacO(p: { v: VeNhap; doi: (k: Truong, gt: string) => void; roi?: (k: Truong) => void; goiY: GoiY; thieu?: Set<Truong>; coChuyenBay?: boolean }) {
  const id = useId()
  return (
    <>
      {(p.coChuyenBay ? [...O, O_CHUYEN] : O).map(o => {
        const gt = p.v[o.k] ?? ''
        const roi = () => p.roi?.(o.k)
        const chung = { id: `${id}-${o.k}`, value: gt, onBlur: roi }
        const lop = [o.kieu === 'doan' || o.kieu === 'rong' ? 'rong' : '', p.thieu?.has(o.k) ? 'thieu' : ''].join(' ').trim()
        const rieng = { nhan: o.ten, o: o.k, lop, gt, doi: (x: string) => p.doi(o.k, x) }
        if (o.kieu === 'loai') return <OChon key={o.k} {...rieng} ds={CAC_LOAI} />
        if (o.kieu === 'ngay') return <ONgay key={o.k} {...rieng} roi={roi} />
        if (o.goiY) return <OGoiY key={o.k} {...rieng} ds={p.goiY[o.goiY]} roi={roi} />
        return (
          <Label key={o.k} className={lop || undefined} data-o={o.k}>
            {o.ten}
            {o.kieu === 'doan' ? (
              <Textarea {...chung} rows={2} placeholder={`Mỗi dòng một ${o.k === 'so_ve' ? 'số vé' : 'khách'}`} onChange={e => p.doi(o.k, e.target.value)} />
            ) : (
              <Input {...chung} inputMode={o.kieu === 'tien' ? 'decimal' : undefined} autoComplete="off" onChange={e => p.doi(o.k, e.target.value)} />
            )}
          </Label>
        )
      })}
    </>
  )
}

/** Có USD và tỉ giá thì tự ra giá bán tiền Việt */
export function tuTinh(v: VeNhap, k: Truong): VeNhap {
  if (k !== 'gia_usd' && k !== 'ti_gia') return v
  const usd = tinhTien(v.gia_usd)
  const tg = tinhTien(v.ti_gia)
  return usd && tg ? { ...v, gia_ban: hienSo(Math.round(usd * tg)) } : v
}

/** Vé giá USD: tự lấy tỉ giá Vietcombank theo ngày xuất, trừ khi người ghi đã tự gõ tỉ giá */
export function useTiGia(datV: (f: (v: VeNhap) => VeNhap) => void) {
  const tay = useRef(false)
  const luot = useRef(0)
  /** Trả câu báo và vé sau khi đã điền tỉ giá */
  const lay = async (v: VeNhap): Promise<{ cau: string; v: VeNhap }> => {
    const thoi = { cau: '', v }
    if (!v.gia_usd?.trim() || tay.current) return thoi
    const ngay = v.ngay_xuat
    const l = ++luot.current
    if (!ngay) return thoi
    const kq = await tiGia(ngay)
    // Trong lúc chờ người dùng đã đổi ngày thì bỏ kết quả cũ
    if (l !== luot.current || 'loi' in kq) return thoi
    const t = kq.tiGia
    const dien = (x: VeNhap) => tuTinh({ ...x, ti_gia: t ? hienSo(t.gia) : '', gia_ban: t ? x.gia_ban : '' }, 'ti_gia')
    datV(x => (tay.current ? x : dien(x)))
    const cau = t ? `Tỉ giá ${hienSo(t.gia)}${t.nguon === 'vcb' ? ' của VCB' : ''} ngày ${ngayVN(ngay)}.` : `Chưa có tỉ giá VCB ngày ${ngayVN(ngay)}, gõ tay giúp.`
    return { cau, v: dien(v) }
  }
  return { tay, lay }
}

/** Bảng so "bạn ghi" với "BGT" */
export function BangKhac({ loi, lay }: { loi: Loi[]; lay?: (e: Loi) => void }) {
  return (
    <dl className="khac">
      {loi.map((e, i) => (
        <div key={i} style={{ display: 'contents' }}>
          <dt>{e.nhan}</dt>
          <dd><small>Bạn ghi</small>{e.ghi || 'chưa ghi'}</dd>
          <dd className="dam"><small>BGT</small>{e.bgt}</dd>
          <dd className="lay">{lay && e.sua != null && <Button variant="outline" size="sm" type="button" onClick={() => lay(e)}>Lấy theo BGT</Button>}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Khung cam hiện khi chưa lưu được: bị chặn, khác bảng kê BGT, hoặc vé đã ghi rồi */
export function KhungChuaLuu(p: {
  kq: KetQuaLuu; dang: boolean; luu: (c: CachLuu) => void; layTheoBgt?: (e: Loi) => void; moVe?: (id: number, tu: Element) => void; nut?: string
}): ReactNode {
  if ('chan' in p.kq)
    return (
      <div className="khung-bao" role="alert">
        <h3>{p.kq.chan.tieuDe}</h3>
        <p className="bao">{p.kq.chan.noiDung}</p>
        {p.kq.chan.vuotDuoc && (
          <div className="hang"><Button variant="outline" type="button" disabled={p.dang} onClick={() => p.luu('chu')}>Vẫn lưu, chỉ super admin</Button></div>
        )}
      </div>
    )
  if (!('hoi' in p.kq)) return null
  const { khac, trung } = p.kq.hoi
  // Tách nhiều khách thì cùng một chỗ sai lặp lại ở mỗi khách, chỉ hiện một lần
  const thay = new Set<string>()
  const loi = khac.flatMap(k => k.loi).filter(e => {
    const s = [e.truong, e.ghi, e.bgt].join('|')
    return !thay.has(s) && thay.add(s)
  })
  const nhieu = khac.length > 1
  return (
    <div className="khung-bao" role="alert">
      <h3>Chưa lưu: {khac.length ? 'khác bảng kê BGT' : 'vé này đã ghi rồi'}</h3>
      {trung.length > 0 && <p className="bao">Khách này với code này đang có sẵn {trung.length} dòng trên web:</p>}
      {trung.map(b => (
        <p key={b.id}>
          Ngày xuất {ngayVN(b.ngay_xuat)}{b.nguoi && `, ${b.nguoi} ghi`}{' '}
          {p.moVe && <Button variant="outline" size="sm" type="button" onClick={e => p.moVe!(b.id, e.currentTarget)}>Mở dòng cũ</Button>}
        </p>
      ))}
      {khac.some(k => k.khongCo) && <p>BGT không có vé này. Kiểm tra lại code và số vé.</p>}
      {loi.length > 0 && <BangKhac loi={loi} lay={p.layTheoBgt && (e => p.layTheoBgt!(e))} />}
      {nhieu && loi.length > 0 && <p className="ghi">Áp dụng cho {khac.length} dòng đang tách.</p>}
      <div className="hang">
        <Button type="button" disabled={p.dang} aria-busy={p.dang} onClick={() => p.luu('thuong')}>{p.nut ?? 'Lưu vé'}</Button>
        <Button variant="outline" type="button" disabled={p.dang} onClick={() => p.luu('xac_nhan')}>{khac.length ? 'Xác nhận lưu' : 'Vẫn lưu thêm'}</Button>
      </div>
    </div>
  )
}
