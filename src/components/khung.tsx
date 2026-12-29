'use client'
import { ChevronRight, Copy, X } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode, type Ref } from 'react'
import { Button } from '@/components/ui/button'
import { bayRa, bayVe } from './chuyen-dong'

// ───────── Thông báo ngắn ở cuối màn hình, có thể kèm nút Hoàn tác ─────────
type Bao = (chu: string, hoanTac?: () => void) => void
const NguCanhBao = createContext<Bao>(() => {})
export const useBao = () => use(NguCanhBao)

export function KhungBao({ children }: { children: ReactNode }) {
  const [tb, dat] = useState<{ chu: string; hoanTac?: () => void } | null>(null)
  const hen = useRef<ReturnType<typeof setTimeout>>(undefined)
  const bao = useCallback<Bao>((chu, hoanTac) => {
    dat({ chu, hoanTac })
    clearTimeout(hen.current)
    hen.current = setTimeout(() => dat(null), 7000)
  }, [])
  return (
    <NguCanhBao value={bao}>
      {children}
      <div role="status" aria-live="polite">
        {tb && (
          <div className="thong-bao">
            {tb.chu}
            {tb.hoanTac && (
              <Button variant="outline" size="sm" onClick={() => { tb.hoanTac!(); dat(null) }}>Hoàn tác</Button>
            )}
          </div>
        )}
      </div>
    </NguCanhBao>
  )
}

/** Hộp xổ ra dưới một nút. Bấm ra ngoài, Esc hoặc Tab ra khỏi thì tự đóng. khung đặt lên thẻ bọc cả nút lẫn hộp */
export function useXo() {
  const [mo, datMo] = useState(false)
  const boc = useRef<HTMLDivElement>(null)
  const nut = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!mo) return
    const ngoai = (e: PointerEvent) => { if (!boc.current?.contains(e.target as Node)) datMo(false) }
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      datMo(false)
      nut.current?.focus()
    }
    document.addEventListener('pointerdown', ngoai)
    document.addEventListener('keydown', phim)
    return () => {
      document.removeEventListener('pointerdown', ngoai)
      document.removeEventListener('keydown', phim)
    }
  }, [mo])
  const onBlur = (e: FocusEvent) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) datMo(false) }
  return { mo, datMo, nut, khung: { ref: boc, onBlur } }
}

/** Gọi để hộp thoại thu lại từ từ rồi mới đóng, thay vì biến mất ngay */
export type TayHop = { dong: () => void }

/**
 * Hộp thoại dựa trên <dialog> của trình duyệt: tự giữ focus, Esc để đóng.
 * tu: nút đã bấm, hộp bay ra từ nút đó và bay về khi đóng. x: có dấu X ở góc trên bên phải.
 */
export function HopThoai({ dong, hep, tu, x, ref, children }: { dong: () => void; hep?: boolean; tu?: Element | null; x?: boolean; ref?: Ref<TayHop>; children: ReactNode }) {
  const hop = useRef<HTMLDialogElement>(null)
  const dangDong = useRef(false)
  const dongEm = () => {
    if (dangDong.current || !hop.current) return
    dangDong.current = true
    bayVe(hop.current, tu, dong)
  }
  useImperativeHandle(ref, () => ({ dong: dongEm }))
  useLayoutEffect(() => {
    const d = hop.current!
    if (!d.open) d.showModal()
    // Có dấu X thì nó đứng đầu, đừng để con trỏ rơi vào đó: bấm Enter nhầm là mất phần đang gõ
    const dau = d.querySelector<HTMLElement>('[data-dau]')
    if (dau) dau.focus()
    else if (d.querySelector('.nut-x')) d.focus()
    bayRa(d, tu)
    return () => d.close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <dialog ref={hop} tabIndex={-1} className={hep ? 'hep' : undefined} onCancel={e => { e.preventDefault(); dongEm() }}>
      {x && <Button variant="ghost" size="icon" type="button" className="nut-x" aria-label="Đóng" onClick={dongEm}><X size={20} aria-hidden="true" /></Button>}
      {children}
    </dialog>
  )
}

/**
 * Hỏi lại giữa màn hình. Có xong thì làm xong hiện dấu tick một lúc rồi tự đóng và gọi sau.
 * lam trả về false nghĩa là không làm được, hộp vẫn mở.
 */
export function XacNhan(p: {
  hoi: string; nut: string; khong?: string; bieuTuong?: ReactNode; xong?: string; lam: () => Promise<void | false> | void | false; dong: () => void; sau?: () => void; children?: ReactNode
}) {
  const [buoc, datBuoc] = useState<'hoi' | 'dang' | 'xong'>('hoi')
  const hop = useRef<TayHop>(null)
  useEffect(() => {
    if (buoc !== 'xong') return
    const t = setTimeout(() => hop.current?.dong(), 1500)
    return () => clearTimeout(t)
  }, [buoc])
  return (
    <HopThoai hep ref={hop} dong={() => { p.dong(); if (buoc === 'xong') p.sau?.() }}>
      {buoc === 'xong' ? (
        <div className="hop-xong" role="status">
          <svg viewBox="0 0 72 72" width="84" height="84" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="36" cy="36" r="32" strokeWidth="4" pathLength="1" /><path d="M22 37.5 32 47.5 51 26.5" strokeWidth="5.5" pathLength="1" />
          </svg>
          <h2>{p.xong}</h2>
        </div>
      ) : (
        <>
          <h2>{p.hoi}</h2>
          {p.children}
          <div className="hang chan-hop">
            <Button variant="outline" data-dau onClick={() => hop.current?.dong()}>{p.khong ?? 'Không'}</Button>
            <Button disabled={buoc === 'dang'} aria-busy={buoc === 'dang'} onClick={async () => {
              datBuoc('dang')
              const r = await p.lam()
              datBuoc(p.xong && r !== false ? 'xong' : 'hoi')
            }}>{buoc !== 'dang' && p.bieuTuong}{p.nut}</Button>
          </div>
        </>
      )}
    </HopThoai>
  )
}

/** Nút chép: chép xong thì chính nút đó đổi thành dấu tick một lúc rồi trở lại. Chỉ khi chép không được mới hiện thông báo */
export function NutChep({ nhan, lay, chinh }: { nhan: string; lay: () => string; chinh?: boolean }) {
  const bao = useBao()
  const [roi, datRoi] = useState(false)
  const hen = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(hen.current), [])
  const chep = async () => {
    try {
      await navigator.clipboard.writeText(lay())
    } catch {
      return bao('Trình duyệt không cho chép, bôi đen rồi chép tay.')
    }
    datRoi(true)
    clearTimeout(hen.current)
    hen.current = setTimeout(() => datRoi(false), 2200)
  }
  return (
    <Button variant={chinh ? 'default' : 'outline'} type="button" className="chep" data-roi={roi ? '' : undefined} aria-label={nhan} onClick={chep}>
      <span className="truoc" aria-hidden="true"><Copy size={17} />{nhan}</span>
      <span className="sau" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m4.5 12.5 5 5 10-11" pathLength="1" /></svg>Đã chép
      </span>
      <span className="an-chu" role="status">{roi && 'Đã chép'}</span>
    </Button>
  )
}

/** Bấm để mở thêm nội dung, chiều cao giãn ra từ từ */
export function MoRa({ nhan, lop, moSan = false, children }: { nhan: string; lop?: string; moSan?: boolean; children: ReactNode }) {
  const id = useId()
  const [mo, datMo] = useState(moSan)
  return (
    <div className="mo-ra" data-mo={mo ? '' : undefined}>
      <Button variant="link" type="button" className={lop} aria-expanded={mo} aria-controls={id} onClick={() => datMo(x => !x)}><ChevronRight size={18} aria-hidden="true" />{nhan}</Button>
      <div id={id} className="mo-than" inert={!mo}><div><div className="mo-trong">{children}</div></div></div>
    </div>
  )
}
