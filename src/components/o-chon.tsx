'use client'
// Danh sách chọn, ô có gợi ý và lịch vẽ theo giao diện của app, thay cho loại mặc định của trình duyệt.
// Phần xổ ra dùng popover nên luôn nằm trên cùng, không bị hộp thoại hay bảng cắt mất.
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { boDau, congNgay, congThang, docNgay, homNay, ngayVN } from '@/lib/co-ban'
import { rung } from './chuyen-dong'

type KhungO = { nhan?: string; aria?: string; lop?: string; style?: CSSProperties; o?: string }

/** Đặt phần xổ ra ngay dưới ô, dưới không đủ chỗ thì lật lên trên. Bấm ra ngoài thì đóng */
function useXo<N extends HTMLElement>(mo: boolean, dong: () => void, rongBangO = true) {
  const neo = useRef<N>(null)
  const xo = useRef<HTMLDivElement>(null)
  const dongLai = useEffectEvent(dong)
  useLayoutEffect(() => {
    const p = xo.current
    const n = neo.current
    if (!mo || !p || !n) return
    const dat = () => {
      const r = n.getBoundingClientRect()
      if (rongBangO) p.style.minWidth = `${r.width}px`
      p.style.removeProperty('--cao')
      const duoi = innerHeight - r.bottom - 16
      const tren = r.top - 16
      const len = p.offsetHeight > duoi && tren > duoi
      p.style.setProperty('--cao', `${Math.max(140, len ? tren : duoi)}px`)
      p.style.left = `${Math.max(8, Math.min(r.left, innerWidth - p.offsetWidth - 8))}px`
      p.style.top = `${len ? Math.max(8, r.top - 6 - p.offsetHeight) : r.bottom + 6}px`
      p.toggleAttribute('data-len', len)
    }
    p.showPopover()
    dat()
    const ngoai = (e: PointerEvent) => {
      if (!n.contains(e.target as Node) && !p.contains(e.target as Node)) dongLai()
    }
    const cuon = (e: Event) => { if (!p.contains(e.target as Node)) dat() }
    // Gõ để lọc làm danh sách ngắn lại, phải đặt lại chỗ khi đang xổ lên trên
    const doiCo = new ResizeObserver(dat)
    doiCo.observe(p)
    document.addEventListener('pointerdown', ngoai, true)
    addEventListener('scroll', cuon, true)
    addEventListener('resize', dat)
    return () => {
      doiCo.disconnect()
      document.removeEventListener('pointerdown', ngoai, true)
      removeEventListener('scroll', cuon, true)
      removeEventListener('resize', dat)
      if (p.matches(':popover-open')) p.hidePopover()
    }
  }, [mo, rongBangO])
  return { neo, xo }
}

const raNgoai = (e: FocusEvent<HTMLElement>) => !!e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)
/** Esc chỉ đóng phần xổ ra, không đóng luôn hộp thoại đang chứa nó */
const nuot = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation() }

function DanhSach({ id, xo, ds, tro, dangChon, chon, re }: {
  id: string; xo: React.RefObject<HTMLDivElement | null>; ds: readonly Muc[]; tro: number; dangChon?: string; chon: (i: number) => void; re: (i: number) => void
}) {
  // Giữ dòng đang trỏ trong tầm nhìn mà không làm cuộn cả trang
  useEffect(() => {
    const l = xo.current
    const o = l?.querySelector<HTMLElement>('[data-tro]')
    if (!l || !o) return
    if (o.offsetTop < l.scrollTop + 6) l.scrollTop = o.offsetTop - 6
    else if (o.offsetTop + o.offsetHeight > l.scrollTop + l.clientHeight - 6) l.scrollTop = o.offsetTop + o.offsetHeight - l.clientHeight + 6
  }, [tro, xo, ds])
  return (
    <div ref={xo} id={id} popover="manual" className="xo-ra" role="listbox" onMouseDown={e => e.preventDefault()}>
      {ds.map((m, i) => (
        <div key={m.v} id={`${id}-${i}`} role="option" aria-selected={m.v === dangChon} data-tro={i === tro ? '' : undefined}
          onPointerMove={() => i !== tro && re(i)} onClick={() => chon(i)}>
          {m.t}{m.v === dangChon && <Check size={17} aria-hidden="true" />}
        </div>
      ))}
    </div>
  )
}

export type Muc = { v: string; t: string }
export const mucTu = (l: readonly string[]): Muc[] => l.map(x => ({ v: x, t: x }))

/** Ô chọn một trong danh sách */
export function OChon(p: KhungO & { gt: string; ds: readonly Muc[]; doi: (v: string) => void; tat?: boolean; nho?: boolean; ten?: string }) {
  const id = useId()
  const [mo, datMo] = useState(false)
  const [daMo, datDaMo] = useState(false)
  const [tro, datTro] = useState(0)
  const go = useRef({ chu: '', luc: 0 })
  const { neo, xo } = useXo<HTMLButtonElement>(mo, () => datMo(false))
  const viTri = Math.max(0, p.ds.findIndex(m => m.v === p.gt))
  const bat = (i = viTri) => { datTro(i); datDaMo(true); datMo(true) }
  const chon = (i: number) => {
    datMo(false)
    neo.current?.focus()
    if (p.ds[i] && p.ds[i].v !== p.gt) p.doi(p.ds[i].v)
  }
  const phim = (e: KeyboardEvent) => {
    const cuoi = p.ds.length - 1
    if (e.key === 'Escape' && mo) { nuot(e); return datMo(false) }
    if (e.key === 'Tab') return datMo(false)
    if (e.key === 'Enter' || (e.key === ' ' && Date.now() - go.current.luc > 600)) { e.preventDefault(); return mo ? chon(tro) : bat() }
    const den = { ArrowDown: Math.min(cuoi, tro + 1), ArrowUp: Math.max(0, tro - 1), Home: 0, End: cuoi }[e.key]
    if (den != null) { e.preventDefault(); return mo ? datTro(den) : bat() }
    // Gõ chữ để nhảy tới dòng bắt đầu bằng chữ đó, không cần gõ dấu
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    const luc = Date.now()
    go.current = { chu: luc - go.current.luc > 600 ? e.key : go.current.chu + e.key, luc }
    const i = p.ds.findIndex(m => boDau(m.t).startsWith(boDau(go.current.chu)))
    if (i >= 0) bat(i)
    else if (!mo) bat()
  }
  return (
    <div className={['o', p.lop].filter(Boolean).join(' ')} style={p.style} data-o={p.o} onBlur={e => raNgoai(e) && datMo(false)}>
      {p.nhan && <Label id={`${id}-n`} htmlFor={id}>{p.nhan}</Label>}
      <button
        ref={neo} id={id} type="button" role="combobox" className={p.nho ? buttonVariants({ variant: 'outline', size: 'sm', className: 'o-nut nho' }) : 'o-nut o-nhap min-h-10 rounded-lg px-3 py-1.5 text-base md:text-[15px] pointer-coarse:min-h-11'} disabled={p.tat}
        aria-haspopup="listbox" aria-expanded={mo} aria-controls={`${id}-l`} aria-activedescendant={mo ? `${id}-l-${tro}` : undefined}
        aria-labelledby={p.nhan ? `${id}-n` : undefined} aria-label={p.aria} onClick={() => (mo ? datMo(false) : bat())} onKeyDown={phim}
      >
        <span>{p.ds[viTri]?.t}</span><ChevronDown size={18} aria-hidden="true" />
      </button>
      {p.ten && <input type="hidden" name={p.ten} value={p.ds[viTri]?.v ?? ''} />}
      <DanhSach id={`${id}-l`} xo={xo} ds={daMo ? p.ds : []} tro={tro} dangChon={p.ds[viTri]?.v} chon={chon} re={datTro} />
    </div>
  )
}

/** Ô gõ tự do, kèm danh sách những gì đã từng ghi */
export function OGoiY(p: KhungO & { gt: string; ds: readonly string[]; doi: (v: string) => void; roi?: () => void }) {
  const id = useId()
  const [mo, datMo] = useState(false)
  const [loc, datLoc] = useState(false)
  const [tro, datTro] = useState(-1)
  const tim = loc ? boDau(p.gt) : ''
  const ds = mo ? mucTu(p.ds.filter(x => boDau(x).includes(tim)).slice(0, 80)) : []
  const hien = mo && ds.length > 0 && !(loc && ds.length === 1 && ds[0].v === p.gt)
  const { neo, xo } = useXo<HTMLInputElement>(hien, () => datMo(false))
  const chon = (i: number) => { datMo(false); p.doi(ds[i].v); neo.current?.focus() }
  const phim = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && hien) { nuot(e); return datMo(false) }
    if (e.key === 'Tab') return datMo(false)
    if (e.key === 'Enter' && hien && tro >= 0) { e.preventDefault(); return chon(tro) }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    if (!hien) { datLoc(false); datTro(-1); return datMo(true) }
    datTro(t => (e.key === 'ArrowDown' ? Math.min(ds.length - 1, t + 1) : Math.max(0, t - 1)))
  }
  return (
    <div className={['o', p.lop].filter(Boolean).join(' ')} style={p.style} data-o={p.o} onBlur={e => { if (raNgoai(e)) datMo(false) }}>
      {p.nhan && <Label htmlFor={id}>{p.nhan}</Label>}
      <Input
        ref={neo} id={id} role="combobox" autoComplete="off" value={p.gt} aria-label={p.aria}
        aria-autocomplete="list" aria-expanded={hien} aria-controls={`${id}-l`} aria-activedescendant={hien && tro >= 0 ? `${id}-l-${tro}` : undefined}
        onChange={e => { p.doi(e.target.value); datLoc(!!e.target.value); datTro(-1); datMo(true) }}
        onClick={() => { if (!mo) { datLoc(false); datTro(-1); datMo(true) } }}
        onKeyDown={phim} onBlur={() => p.roi?.()}
      />
      <DanhSach id={`${id}-l`} xo={xo} ds={ds} tro={tro} dangChon={p.gt} chon={chon} re={datTro} />
    </div>
  )
}

const THU = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const THU_DAY = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật']
const thu = (iso: string) => (new Date(iso).getUTCDay() + 6) % 7

/** Ô ngày: gõ 27/12/2026, 27122026, 27/12 đều được, hoặc bấm chọn trên lịch. Giá trị ra vào luôn là 2026-12-27 */
export function ONgay(p: KhungO & { gt: string; doi: (iso: string) => void; roi?: () => void; max?: string; ten?: string; batBuoc?: boolean }) {
  const id = useId()
  const [mo, datMo] = useState(false)
  const [daMo, datDaMo] = useState(false)
  const [chu, datChu] = useState<string | null>(null)
  const [ky, datKy] = useState('')
  const [tro, datTro] = useState('')
  const [chonThang, datChonThang] = useState(false)
  const [luotRoi, datLuotRoi] = useState(0)
  const canFocus = useRef(false)
  const daBao = useRef(p.gt)
  const { neo, xo } = useXo<HTMLDivElement>(mo, () => datMo(false), false)
  const o = useRef<HTMLInputElement>(null)
  const nay = homNay()
  const quaHan = (iso: string) => !!p.max && iso > p.max

  // Báo "rời ô" sau khi ngày mới đã vào form, để nơi dùng đọc đúng ngày vừa chọn
  const baoRoi = useEffectEvent(() => {
    if (daBao.current === p.gt) return
    daBao.current = p.gt
    p.roi?.()
  })
  useEffect(() => { if (luotRoi) baoRoi() }, [luotRoi])
  useEffect(() => {
    if (!canFocus.current || !mo) return
    canFocus.current = false
    xo.current?.querySelector<HTMLElement>(`[data-ngay="${tro}"]`)?.focus()
  }, [tro, mo, ky, xo])

  const xemNgay = (iso: string) => { datTro(iso); datKy(iso.slice(0, 7)); datChonThang(false) }
  const bat = (vaoLich = false) => {
    canFocus.current = vaoLich
    xemNgay(p.gt || nay)
    datDaMo(true)
    datMo(true)
  }
  const lay = (iso: string) => {
    datChu(null)
    datMo(false)
    o.current?.focus()
    if (iso !== p.gt) p.doi(iso)
    datLuotRoi(x => x + 1)
  }
  /** Chốt phần đang gõ. Gõ sai thì rung và trả về ngày cũ, để chữ trên màn hình luôn đúng với cái sẽ lưu */
  const chot = () => {
    if (chu == null) return false
    const iso = chu.trim() ? docNgay(chu) : ''
    datChu(null)
    if (iso == null || quaHan(iso)) { rung(o.current); return true }
    if (iso === p.gt) return false
    p.doi(iso)
    return true
  }
  const goChu = (t: string) => {
    // Tự thêm dấu gạch khi đang gõ tới, không thêm khi đang xóa lùi
    const them = t.length > (chu ?? ngayVN(p.gt)).length && /^(\d\d|\d\d\/\d\d)$/.test(t)
    const moi = them ? `${t}/` : t
    datChu(moi)
    if (!moi.trim()) return p.doi('')
    const iso = /\d{4}$/.test(moi) && moi.replace(/\D/g, '').length >= 6 ? docNgay(moi) : null
    if (iso && !quaHan(iso)) { p.doi(iso); xemNgay(iso) }
  }
  const phimO = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && mo) { nuot(e); datMo(false) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (!mo) bat(true); else { canFocus.current = true; xemNgay(p.gt || nay); xo.current?.querySelector<HTMLElement>(`[data-ngay="${p.gt || nay}"]`)?.focus() } }
    else if (e.key === 'Enter') { datMo(false); if (chot()) e.preventDefault() }
  }
  const phimLich = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { nuot(e); datMo(false); return o.current?.focus() }
    if (chonThang || !(e.target as HTMLElement).dataset.ngay) return
    const thang = (n: number) => { const k = congThang(tro.slice(0, 7), n); const c = congNgay(`${congThang(k, 1)}-01`, -1); return `${k}-${tro.slice(8)}` > c ? c : `${k}-${tro.slice(8)}` }
    const buoc: Record<string, () => string> = {
      ArrowLeft: () => congNgay(tro, -1), ArrowRight: () => congNgay(tro, 1), ArrowUp: () => congNgay(tro, -7), ArrowDown: () => congNgay(tro, 7),
      Home: () => congNgay(tro, -thu(tro)), End: () => congNgay(tro, 6 - thu(tro)), PageUp: () => thang(-1), PageDown: () => thang(1),
    }
    const den = buoc[e.key]?.()
    if (!den) return
    e.preventDefault()
    if (quaHan(den)) return
    canFocus.current = true
    xemNgay(den)
  }

  const nam = ky.slice(0, 4)
  const dau = ky && congNgay(`${ky}-01`, -thu(`${ky}-01`))
  return (
    <div className={['o', p.lop].filter(Boolean).join(' ')} style={p.style} data-o={p.o} onBlur={e => {
      if (e.currentTarget.contains(e.relatedTarget as Node)) return
      if (e.relatedTarget) datMo(false)
      datLuotRoi(x => x + 1)
    }}>
      {p.nhan && <Label htmlFor={id}>{p.nhan}</Label>}
      <div className="o-ngay" ref={neo}>
        <Input
          ref={o} id={id} autoComplete="off" placeholder="dd/mm/yyyy" maxLength={10} required={p.batBuoc} aria-label={p.aria} aria-haspopup="dialog" aria-expanded={mo}
          value={chu ?? ngayVN(p.gt)} onChange={e => goChu(e.target.value)} onKeyDown={phimO} onBlur={chot} onClick={() => { if (!mo) bat() }}
          // Trên điện thoại thì hiện lịch, không bật bàn phím che mất lịch
          onPointerDown={e => { e.currentTarget.inputMode = e.pointerType === 'touch' ? 'none' : 'numeric' }}
        />
        <Button variant="ghost" size="icon" type="button" tabIndex={-1} aria-label="Mở lịch" onMouseDown={e => e.preventDefault()} onClick={() => { if (mo) return datMo(false); o.current?.focus(); bat() }}>
          <CalendarDays size={18} aria-hidden="true" />
        </Button>
      </div>
      {p.ten && <input type="hidden" name={p.ten} value={p.gt} />}
      <div ref={xo} popover="manual" className="xo-ra lich" role="dialog" aria-label={`Lịch ${p.nhan ?? p.aria ?? ''}`} onMouseDown={e => e.preventDefault()} onKeyDown={phimLich}>
        {daMo && ky && (
          <>
            <div className="lich-dau">
              <NutLich nhan={chonThang ? 'Năm trước' : 'Tháng trước'} bam={() => datKy(congThang(ky, chonThang ? -12 : -1))}><ChevronLeft size={19} aria-hidden="true" /></NutLich>
              <button type="button" className="lich-ten" aria-expanded={chonThang} onClick={() => datChonThang(x => !x)}>
                {chonThang ? `Năm ${nam}` : `Tháng ${Number(ky.slice(5))}, ${nam}`}<ChevronDown size={16} aria-hidden="true" />
              </button>
              <NutLich nhan={chonThang ? 'Năm sau' : 'Tháng sau'} bam={() => datKy(congThang(ky, chonThang ? 12 : 1))}><ChevronRight size={19} aria-hidden="true" /></NutLich>
            </div>
            {chonThang ? (
              <div className="lich-thang" key={nam}>
                {Array.from({ length: 12 }, (_, i) => {
                  const k = `${nam}-${String(i + 1).padStart(2, '0')}`
                  return <button key={k} type="button" disabled={quaHan(`${k}-01`)} aria-pressed={p.gt.startsWith(k)} data-nay={nay.startsWith(k) ? '' : undefined} onClick={() => { datKy(k); datChonThang(false) }}>Tháng {i + 1}</button>
                })}
              </div>
            ) : (
              <>
                <div className="lich-thu" aria-hidden="true">{THU.map(t => <span key={t}>{t}</span>)}</div>
                <div className="lich-ngay" key={ky}>
                  {Array.from({ length: 42 }, (_, i) => {
                    const d = congNgay(dau, i)
                    return (
                      <button key={d} type="button" data-ngay={d} tabIndex={d === tro ? 0 : -1} disabled={quaHan(d)} aria-label={`${THU_DAY[i % 7]}, ${ngayVN(d)}`}
                        aria-pressed={d === p.gt} aria-current={d === nay ? 'date' : undefined} data-ngoai={d.startsWith(ky) ? undefined : ''} onClick={() => lay(d)}>{Number(d.slice(8))}</button>
                    )
                  })}
                </div>
              </>
            )}
            <div className="lich-cuoi">
              {p.batBuoc ? <span /> : <button type="button" disabled={!p.gt} onClick={() => lay('')}>Xóa ngày</button>}
              <button type="button" onClick={() => lay(nay)}>Hôm nay</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
const NutLich = ({ nhan, bam, children }: { nhan: string; bam: () => void; children: ReactNode }) => <button type="button" aria-label={nhan} onClick={bam}>{children}</button>
