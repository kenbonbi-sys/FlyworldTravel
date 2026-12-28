import { tenKy, tien } from '@/lib/co-ban'
import type { Thang } from '@/server/bao-cao'

const CAO = 170
const DEM = 22 // chỗ cho nhãn số ở đầu cột
const gon = (n: number) => (Math.abs(n) >= 1e9 ? `${(n / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 })} tỷ` : `${Math.round(n / 1e6).toLocaleString('en-US')} tr`)

/** Hai biểu đồ riêng vì doanh thu lớn hơn lãi nhiều lần, vẽ chung một trục thì cột lãi gần như biến mất */
export function BieuDoThang({ thang }: { thang: Thang[] }) {
  return (
    <div className="bieu-do">
      <Cot ten="Doanh thu theo tháng" thang={thang} lay={x => x.doanh_thu} />
      <Cot ten="Lãi sau chi phí theo tháng" thang={thang} lay={x => x.lai} />
    </div>
  )
}

function Cot({ ten, thang, lay }: { ten: string; thang: Thang[]; lay: (x: Thang) => number }) {
  const so = thang.map(lay)
  const tren = Math.max(0, ...so)
  const duoi = Math.min(0, ...so)
  const khoang = tren - duoi || 1
  const dung = CAO - DEM - (duoi < 0 ? DEM : 0)
  const goc = DEM + (tren / khoang) * dung // vị trí đường 0, tính từ trên xuống
  const lonNhat = so.indexOf(Math.max(...so))
  return (
    <figure>
      <figcaption>{ten}</figcaption>
      <div className="cot-thang" role="list">
        {thang.map((x, i) => {
          const v = so[i]
          const h = Math.max(v ? 2 : 0, (Math.abs(v) / khoang) * dung)
          // Chỉ ghi số ở tháng đang xem và tháng cao nhất, các tháng khác rê chuột để xem
          const ghi = v !== 0 && (i === so.length - 1 || i === lonNhat)
          return (
            <div key={x.ky} role="listitem" tabIndex={0} aria-label={`${tenKy(x.ky)}: ${tien(v)} đồng`}>
              <span className="mach" aria-hidden="true">{tenKy(x.ky)}: {tien(v)} đồng</span>
              <div className="than" aria-hidden="true">
                <span className="goc" style={{ top: goc }} />
                <i className={v < 0 ? 'am' : undefined} style={{ height: h, top: v < 0 ? goc + 1 : goc - h }} />
                {ghi && <span className="so" style={{ top: v < 0 ? goc + h + 3 : goc - h - 21 }}>{gon(v)}</span>}
              </div>
              <span className="nhan" aria-hidden="true">{x.ky.slice(5)}/{x.ky.slice(2, 4)}</span>
            </div>
          )
        })}
      </div>
    </figure>
  )
}
