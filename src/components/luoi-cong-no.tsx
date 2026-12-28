'use client'
import { Download } from 'lucide-react'
import { useRef, useState } from 'react'
import { suaO } from '@/app/actions/quan-ly'
import { hienSo, ngayVN, tenKy, tien, tinhTien } from '@/lib/co-ban'
import { COT, type DongCongNo, type TongCongNo } from '@/lib/cot-cong-no'
import { taLoi } from '@/lib/doi-chieu'
import { useBao } from './khung'
import { OTim, useLoc } from './man-ve'
import { XuongDong } from './xuong'

export function LuoiCongNo(p: {
  cacKy: string[]; cacNhom: string[]; loc: { ky: string; nhom: string; q: string; so: number }
  ve: DongCongNo[]; tong: TongCongNo & { dong: number; chua_lai: number }
}) {
  const bao = useBao()
  const { dang, cham, dat } = useLoc()
  const [o, datO] = useState<{ id: number; cot: number } | null>(null)
  const xong = useRef(false)
  const { loc, ve, tong } = p
  const q = new URLSearchParams({ ky: loc.ky, nhom: loc.nhom, q: loc.q })

  const giaTri = (v: DongCongNo, i: number) => {
    const c = COT[i]
    if (c.sua === 'chang') return v.chang
    if (c.sua === 'booker') return v.booker
    const x = c.lay(v)
    return c.kieu === 'tien' ? hienSo(x as number | null) : String(x ?? '')
  }
  const luu = async (v: DongCongNo, i: number, moi: string, ok: boolean) => {
    if (xong.current) return
    const cu = giaTri(v, i)
    const c = COT[i]
    if (ok && c.kieu === 'tien' && Number.isNaN(tinhTien(moi))) return bao(`${c.ten} chưa đúng dạng số.`)
    xong.current = true
    datO(null)
    if (!ok || moi.trim() === cu) return
    const r = await suaO(v.id, c.sua!, moi.trim())
    if ('loi' in r) return bao(r.loi)
    bao(`Đã sửa ${c.ten} của ${v.code}`, async () => { const k = await suaO(v.id, c.sua!, cu); if ('loi' in k) bao(k.loi) })
  }

  return (
    <section className="dai">
      <h2>Chi tiết từng vé</h2>
      <div className="loc">
        <label>Tháng
          <select value={loc.ky} onChange={e => dat({ ky: e.target.value || 'tat-ca', so: '' })}>
            <option value="">Tất cả</option>
            {p.cacKy.map(k => <option key={k} value={k}>{tenKy(k)}</option>)}
          </select>
        </label>
        <label>Công ty
          <select value={loc.nhom} onChange={e => dat({ nhom: e.target.value, so: '' })}>
            <option value="">Tất cả</option>
            {p.cacNhom.map(c => <option key={c}>{c}</option>)}
          </select>
        </label>
        <OTim gt={loc.q} nhan="Tìm" goi="Tên, code, số vé, hóa đơn" dat={x => dat({ q: x, so: '' })} />
        {ve.length > 0 && <a className="nut chinh" href={`/cong-no/excel?${q}`} download><Download size={18} aria-hidden="true" />Tải file Excel</a>}
      </div>
      <p className="ghi">
        Bấm vào ô để sửa, Enter để lưu, Esc để thôi. <b>{tong.dong} dòng.{tong.chua_lai > 0 && ` ${tong.chua_lai} dòng chưa tính được lãi vì thiếu giá bán hoặc giá phải trả.`}</b>
      </p>
      <div className={dang ? 'luoi dang-tai' : 'luoi'} tabIndex={0} role="region" aria-label="Bảng công nợ">
        <table>
          <thead><tr>{COT.map((c, i) => <th key={i} className={c.kieu === 'tien' ? 'p' : undefined}>{c.ten}</th>)}</tr></thead>
          <tbody>
            {cham && <XuongDong cot={COT.length} dong={Math.min(12, Math.max(4, ve.length))} />}
            {!cham && ve.length > 0 && (
              <tr className="tong">{COT.map((c, i) => <td key={i} className={c.kieu === 'tien' ? 'p' : undefined}>{i === 4 ? 'Tổng cộng' : c.tong ? tien(tong[c.tong]) : ''}</td>)}</tr>
            )}
            {!cham && ve.map(v => (
              <tr key={v.id}>
                {COT.map((c, i) => {
                  const x = c.lay(v)
                  if (o?.id === v.id && o.cot === i) {
                    const chung = {
                      autoFocus: true, defaultValue: giaTri(v, i), 'aria-label': `${c.ten} ${v.code}`,
                      onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { if (c.kieu !== 'ngay') e.target.select() },
                      onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => luu(v, i, e.target.value, true),
                      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                        if (e.key === 'Escape') luu(v, i, '', false)
                        if (e.key === 'Enter' && !(c.kieu === 'doan' && e.shiftKey)) {
                          e.preventDefault()
                          luu(v, i, e.currentTarget.value, true)
                        }
                      },
                    }
                    return <td key={i}>{c.kieu === 'doan' ? <textarea rows={2} {...chung} /> : <input type={c.kieu === 'ngay' ? 'date' : 'text'} inputMode={c.kieu === 'tien' ? 'decimal' : undefined} {...chung} />}</td>
                  }
                  const lech = v.dc_trang_thai === 'lech' ? v.dc_loi.find(e => e.truong === c.sua) : undefined
                  const lop = [c.kieu === 'tien' ? 'p' : '', lech ? 'lech' : '', c.tong === 'lai' ? 'lai' : '', c.tong === 'lai' && Number(x) < 0 ? 'bao' : ''].join(' ').trim()
                  return (
                    <td key={i} className={lop || undefined} data-sua={c.sua ? '' : undefined} title={lech ? `BGT ghi: ${lech.bgt}` : undefined}
                      onClick={c.sua ? () => { xong.current = false; datO({ id: v.id, cot: i }) } : undefined}>
                      {c.kieu === 'tien' ? hienSo(x as number | null) : c.kieu === 'ngay' ? ngayVN(x as string | null) : x}
                      {c.sua === 'ghi_chu' && v.dc_trang_thai === 'khong' && <span className="phu bao">Chưa có công nợ BGT</span>}
                      {c.sua === 'ghi_chu' && (v.dc_trang_thai === 'lech' || v.dc_trang_thai === 'duyet') &&
                        v.dc_loi.map((e, j) => <span key={j} className={v.dc_trang_thai === 'lech' ? 'phu bao' : 'phu'}>{taLoi(e)}</span>)}
                    </td>
                  )
                })}
              </tr>
            ))}
            {!cham && !ve.length && <tr><td colSpan={COT.length}>{loc.q || loc.nhom ? 'Không có vé khớp bộ lọc.' : 'Chưa có vé nào trong tháng này.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {ve.length < tong.dong && <button style={{ marginTop: 14 }} disabled={dang} aria-busy={dang} onClick={() => dat({ so: String(loc.so + 200) })}>Xem thêm</button>}
    </section>
  )
}
