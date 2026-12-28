'use client'
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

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
              <button onClick={() => { tb.hoanTac!(); dat(null) }}>Hoàn tác</button>
            )}
          </div>
        )}
      </div>
    </NguCanhBao>
  )
}

/** Hộp thoại dựa trên <dialog> của trình duyệt: tự giữ focus, Esc để đóng */
export function HopThoai({ dong, hep, children }: { dong: () => void; hep?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className={hep ? 'hep' : undefined} onCancel={e => { e.preventDefault(); dong() }}>
      {children}
    </dialog>
  )
}

export function XacNhan(p: { hoi: string; nut: string; khong?: string; lam: () => Promise<void> | void; dong: () => void; children?: ReactNode }) {
  const [dang, dat] = useState(false)
  return (
    <HopThoai hep dong={p.dong}>
      <h2>{p.hoi}</h2>
      {p.children}
      <div className="hang cuoi">
        <button autoFocus onClick={p.dong}>{p.khong ?? 'Không'}</button>
        <button className="chinh" disabled={dang} aria-busy={dang} onClick={async () => { dat(true); await p.lam(); dat(false) }}>{p.nut}</button>
      </div>
    </HopThoai>
  )
}
