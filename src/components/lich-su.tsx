import { gioVN } from '@/lib/co-ban'
import type { LichSu } from '@/lib/lich-su'

/** Các lần sửa, mới nhất ở trên. ngan: đang xem riêng một vé nên không nhắc lại tên vé */
export function DsLichSu({ ds, ngan }: { ds: LichSu[]; ngan?: boolean }) {
  return (
    <ul className="lich-su">
      {ds.map(l => (
        <li key={l.id}>
          <p><b>{l.nguoi}</b> {l.viec}{!ngan && l.ten && <> <b>{l.ten}</b></>} <time dateTime={new Date(l.luc).toISOString()}>{gioVN(l.luc)}</time></p>
          {l.doi.map(d => <p key={d.nhan} className="doi">{d.nhan}: {d.cu === 'trống' ? d.cu : <s>{d.cu}</s>} → <b>{d.moi}</b></p>)}
        </li>
      ))}
    </ul>
  )
}
