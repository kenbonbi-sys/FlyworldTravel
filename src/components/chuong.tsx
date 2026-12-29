'use client'
import { Armchair, Bell, Check, Clock3, Ellipsis, Luggage, Repeat2, TicketsPlane, Undo2, Utensils, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/ui/button'
import { cachDay, gioVN, homNay, tenGoi, type LoaiVe } from '@/lib/co-ban'
import { duongTin, viecTrongTin } from '@/lib/tin'
import type { Tin } from '@/server/thong-bao'
import { daiRa } from './chuyen-dong'
import { useXo } from './khung'

const NHIP = 30_000
/** Mỗi lần server trả tối đa chừng này tin, trả đủ nghĩa là có thể còn tin cũ hơn */
const MOT_LAN = 50
/** Mới mở thì chỉ hiện 5 tin, hộp cao vừa đủ. Bấm nút cuối một lần thì hộp dài ra và hiện hết */
const MO_DAU = 5

/** Huy hiệu của từng loại vé. mau: màu huy hiệu, bỏ trống là xanh */
const KIEU: Partial<Record<LoaiVe, { hinh: LucideIcon; mau?: 'xam' | 'cam' }>> = {
  'Giữ chỗ': { hinh: Clock3, mau: 'xam' },
  'Đổi vé': { hinh: Repeat2, mau: 'cam' },
  'Hoàn vé': { hinh: Undo2, mau: 'cam' },
  'Hành lý thêm': { hinh: Luggage },
  'Nâng hạng': { hinh: Armchair },
  'Bữa ăn': { hinh: Utensils },
}

/** Chuông báo vé nhân viên vừa tạo. coTin false (nhân viên) thì vẫn có chuông nhưng luôn trống và không hỏi server */
export function Chuong({ coTin }: { coTin: boolean }) {
  const { mo, datMo, khung, nut } = useXo()
  const [tin, datTin] = useState<Tin[]>([])
  const [chiMoi, datChiMoi] = useState(false)
  const [rong, datRong] = useState(false)
  const [hetCu, datHetCu] = useState(false)
  const dangGui = useRef<Promise<unknown>>(undefined)
  const dangTai = useRef(false)
  const hop = useRef<HTMLDivElement>(null)
  const moi = tin.filter(t => t.moi).length
  const loc = chiMoi ? tin.filter(t => t.moi) : tin
  const hien = rong ? loc : loc.slice(0, MO_DAU)
  const nay = homNay()
  const nhom = [
    { ten: 'Hôm nay', ds: hien.filter(t => homNay(t.luc) === nay) },
    { ten: 'Trước đó', ds: hien.filter(t => homNay(t.luc) !== nay) },
  ].filter(n => n.ds.length)

  useEffect(() => {
    if (!coTin) return
    const huy = new AbortController()
    const hoi = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        // Đợi ghi xong dấu đã đọc, không thì danh sách cũ trả về làm tin vừa đọc hiện lại là chưa đọc
        await dangGui.current
        const r = await fetch('/thong-bao', { signal: huy.signal })
        // Hết phiên hoặc vừa bị đổi quyền thì thôi hỏi
        if (r.redirected || r.status === 401 || r.status === 403) return dung()
        if (!r.ok) return
        const l: Tin[] = await r.json()
        // Các tin cũ đã bấm xem thêm thì giữ lại phía sau
        datTin(cu => (l.length < MOT_LAN ? l : [...l, ...cu.filter(t => t.luc < l[l.length - 1].luc)]))
      } catch {
        // Mất mạng thì lần sau hỏi lại
      }
    }
    // Đang mở thì chỉ hỏi một lần, để danh sách không nhảy chỗ lúc đang bấm
    const hen = mo ? undefined : setInterval(hoi, NHIP)
    const dung = () => {
      clearInterval(hen)
      document.removeEventListener('visibilitychange', hoi)
    }
    document.addEventListener('visibilitychange', hoi)
    hoi()
    return () => {
      dung()
      huy.abort()
    }
  }, [coTin, mo])

  const daDoc = (id: number, het?: true) => {
    datTin(l => l.map(t => (het || t.id === id ? { ...t, moi: false } : t)))
    // keepalive: bấm vào tin là chuyển trang ngay, lệnh vẫn phải tới nơi
    const gui = fetch('/thong-bao', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, het }) }).catch(() => {})
    dangGui.current = Promise.all([dangGui.current, gui])
  }

  const xemHet = () => {
    daiRa(hop.current!, () => flushSync(() => datRong(true)))
    // Nút vừa bấm đã biến mất, đưa con trỏ vào danh sách để phím mũi tên cuộn được ngay
    hop.current!.querySelector<HTMLElement>('.cuon-tin')?.focus({ preventScroll: true })
  }
  /** Cuộn gần tới đáy thì tự nối các tin cũ hơn vào */
  const taiCu = async (d: HTMLElement) => {
    if (!rong || chiMoi || hetCu || tin.length < MOT_LAN || dangTai.current || d.scrollHeight - d.scrollTop - d.clientHeight > 600) return
    dangTai.current = true
    try {
      const r = await fetch(`/thong-bao?truoc=${tin[tin.length - 1].id}`)
      if (!r.ok) return
      const l: Tin[] = await r.json()
      datTin(cu => [...cu, ...l.filter(t => t.luc < cu[cu.length - 1].luc)])
      datHetCu(l.length < MOT_LAN)
    } catch {
      // Mất mạng thì cuộn tiếp sẽ thử lại
    } finally {
      dangTai.current = false
    }
  }
  const bam = () => {
    if (!mo) datRong(false)
    datMo(!mo)
  }
  return (
    <div className="chuong" {...khung}>
      <Button ref={nut} variant="outline" size="icon" className="nut-chuong" aria-label={moi ? `Thông báo, ${moi} chưa đọc` : 'Thông báo'} aria-expanded={mo} aria-controls="xo-thong-bao" onClick={bam}>
        <Bell size={19} strokeWidth={1.8} aria-hidden="true" />
        {moi > 0 && <span className="so-moi" aria-hidden="true">{moi > 9 ? '9+' : moi}</span>}
      </Button>
      <div ref={hop} id="xo-thong-bao" className="xo" data-mo={mo ? '' : undefined} inert={!mo}>
        <div className="dau-tin">
          <h2>Thông báo</h2>
          {coTin && <ThemTin het={!moi} docHet={() => daDoc(tin[0].id, true)} />}
        </div>
        {coTin && (
          <div className="loc-tin" role="group" aria-label="Lọc thông báo">
            <button aria-pressed={!chiMoi} onClick={() => datChiMoi(false)}>Tất cả</button>
            <button aria-pressed={chiMoi} onClick={() => datChiMoi(true)}>Chưa đọc</button>
          </div>
        )}
        {nhom.length ? (
          <div className="cuon-tin" key={String(chiMoi)} tabIndex={-1} onScroll={e => taiCu(e.currentTarget)}>
            {nhom.map(n => (
              <section key={n.ten} aria-label={n.ten}>
                <h3>{n.ten}</h3>
                <ul>{n.ds.map(t => <li key={t.id}><MotTin t={t} bam={() => { if (t.moi) daDoc(t.id); datMo(false) }} /></li>)}</ul>
              </section>
            ))}
          </div>
        ) : <p>{chiMoi && tin.length ? 'Đã đọc hết' : 'Chưa có thông báo'}</p>}
        {loc.length > hien.length && <Button variant="outline" className="xem-cu" onClick={xemHet}>Xem thông báo trước đó</Button>}
      </div>
    </div>
  )
}

function MotTin({ t, bam }: { t: Tin; bam: () => void }) {
  const nhieu = t.code.length > 1
  const { hinh: Hinh, mau } = (!nhieu && KIEU[t.loai as LoaiVe]) || { hinh: TicketsPlane, mau: undefined }
  return (
    <Link href={duongTin(t)} prefetch={false} data-moi={t.moi ? '' : undefined} onClick={bam}>
      <span className="mat-tin" aria-hidden="true">{tenGoi(t.nguoi).charAt(0).toUpperCase()}<i data-mau={mau}><Hinh size={14} strokeWidth={2.2} /></i></span>
      <span className="chu-tin">
        <span><b>{t.nguoi}</b> đã {viecTrongTin(t)} <b>{t.code.join(', ')}</b>{t.cong_ty && <> cho <b>{t.cong_ty}</b></>}{!nhieu && t.chang && `, chặng ${t.chang}`}.</span>
        <time dateTime={new Date(t.luc).toISOString()} title={gioVN(t.luc)}>{cachDay(t.luc)}</time>
      </span>
      {t.moi && <i className="chua-doc"><span className="an-chu">Chưa đọc</span></i>}
    </Link>
  )
}

/** Nút ba chấm ở góc hộp */
function ThemTin({ het, docHet }: { het: boolean; docHet: () => void }) {
  const { mo, datMo, khung, nut } = useXo()
  return (
    <div className="them-tin" {...khung}>
      <Button ref={nut} variant="ghost" size="icon" aria-label="Tùy chọn thông báo" aria-expanded={mo} aria-controls="xo-them-tin" onClick={() => datMo(!mo)}><Ellipsis size={20} aria-hidden="true" /></Button>
      <div id="xo-them-tin" hidden={!mo}>
        <button disabled={het} onClick={() => { docHet(); datMo(false); nut.current?.focus() }}><Check size={18} aria-hidden="true" />Đánh dấu tất cả là đã đọc</button>
      </div>
    </div>
  )
}
