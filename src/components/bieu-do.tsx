// Biểu đồ trang Tổng quan, vẽ sẵn ở server. Rê chuột hoặc dùng phím Tab tới một tháng thì hiện đủ số của tháng đó
import { tenKy, tien } from '@/lib/co-ban'
import type { Thang } from '@/server/bao-cao'

export type Net = { ten: string; lay: (x: Thang) => number }

export const gon = (n: number) => (Math.abs(n) >= 1e9 ? `${(n / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 })} tỷ` : `${(n / 1e6).toLocaleString('en-US', { maximumFractionDigits: 1 })} tr`)
const NhanThang = ({ ky }: { ky: string }) => <span className="nhan" aria-hidden="true">{ky.slice(5)}<span>/{ky.slice(2, 4)}</span></span>

/** Các mốc tròn trên trục, luôn có mốc 0 */
function chiaMoc(so: number[], khoang = 4) {
  const tren = Math.max(0, ...so)
  const duoi = Math.min(0, ...so)
  const tho = (tren - duoi || 4e6) / khoang
  const muoi = 10 ** Math.floor(Math.log10(tho))
  const buoc = [1, 2, 2.5, 5, 10].find(b => b * muoi >= tho)! * muoi
  const dau = Math.floor(duoi / buoc)
  const cuoi = Math.max(dau + 1, Math.ceil(tren / buoc))
  return Array.from({ length: cuoi - dau + 1 }, (_, i) => (cuoi - i) * buoc)
}

/** Đường cong mềm đi qua đúng từng điểm, không vọt quá điểm cao nhất hay thấp nhất. Các điểm cách đều nhau */
function duongCong(d: { x: number; y: number }[]) {
  const doc = d.slice(1).map((p, i) => (p.y - d[i].y) / (p.x - d[i].x))
  const nghieng = d.map((_, i) => {
    const [a, b] = [doc[i - 1], doc[i]]
    return a == null ? (b ?? 0) : b == null ? a : a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return d.map((p, i) => {
    if (!i) return `M${p.x},${p.y}`
    const t = d[i - 1]
    const k = (p.x - t.x) / 3
    return `C${t.x + k},${t.y + nghieng[i - 1] * k} ${p.x - k},${p.y - nghieng[i] * k} ${p.x},${p.y}`
  }).join('')
}

const Mach = ({ x, net, cao }: { x: Thang; net: Net[]; cao: number }) => (
  <span className="mach" aria-hidden="true" style={{ bottom: `calc(${100 - cao}% + 14px)` }}>
    {net.length === 1 ? tien(net[0].lay(x)) : net.map(n => <span key={n.ten}>{n.ten} <b>{tien(n.lay(x))}</b></span>)}
  </span>
)
const docThang = (x: Thang, net: Net[]) => `${tenKy(x.ky)}: ${net.map(n => `${net.length > 1 ? `${n.ten} ` : ''}${tien(n.lay(x))} đồng`).join(', ')}`

/** Một đường thì tô nền bên dưới, nhiều đường thì chỉ có nét. Tháng cuối là tháng đang xem */
export function BieuDoDuong({ thang, net, cao }: { thang: Thang[]; net: Net[]; cao: number }) {
  const moc = chiaMoc(thang.flatMap(x => net.map(n => n.lay(x))))
  const [tren, duoi] = [moc[0], moc[moc.length - 1]]
  // Chừa chỗ ở trên cho số và chấm tròn
  const y = (v: number) => 14 + ((tren - v) / (tren - duoi)) * 84
  const ve = net.map(n => thang.map((x, i) => ({ x: ((i + 0.5) / thang.length) * 100, y: y(n.lay(x)) })))
  return (
    <div className="bieu-do duong" role="list" style={{ '--cao': `${cao}px` } as React.CSSProperties}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {net.length === 1 && (
          <>
            <defs><linearGradient id="nen-duong" x2="0" y2="1"><stop stopColor="var(--muc)" stopOpacity="0.2" /><stop offset="1" stopColor="var(--muc)" stopOpacity="0.02" /></linearGradient></defs>
            <path d={`${duongCong(ve[0])}L${ve[0].at(-1)!.x},${y(0)}L${ve[0][0].x},${y(0)}Z`} fill="url(#nen-duong)" />
          </>
        )}
        {ve.map((d, i) => <path key={i} className="net" data-net={i} d={duongCong(d)} />)}
      </svg>
      {thang.map((x, i) => (
        <div key={x.ky} role="listitem" tabIndex={0} aria-label={docThang(x, net)} data-nay={i === thang.length - 1 ? '' : undefined}>
          <div className="than" aria-hidden="true">
            {ve.map((d, k) => <i key={k} className="cham" data-net={k} style={{ top: `${d[i].y}%` }} />)}
            <Mach x={x} net={net} cao={Math.min(...ve.map(d => d[i].y))} />
          </div>
          <NhanThang ky={x.ky} />
        </div>
      ))}
    </div>
  )
}

export function BieuDoCot({ thang, net, cao }: { thang: Thang[]; net: Net; cao: number }) {
  const moc = chiaMoc(thang.map(net.lay))
  const [tren, duoi] = [moc[0], moc[moc.length - 1]]
  const y = (v: number) => ((tren - v) / (tren - duoi)) * 100
  return (
    <div className="bieu-do cot" role="list" style={{ '--cao': `${cao}px` } as React.CSSProperties}>
      <div className="truc" aria-hidden="true">{moc.map(m => <span key={m} style={{ top: `${y(m)}%` }}>{m ? gon(m) : 0}</span>)}</div>
      {thang.map((x, i) => {
        const v = net.lay(x)
        return (
          <div key={x.ky} role="listitem" tabIndex={0} aria-label={docThang(x, [net])} data-nay={i === thang.length - 1 ? '' : undefined}>
            <div className="than" aria-hidden="true">
              {v !== 0 && <i className={v < 0 ? 'thanh am' : 'thanh'} style={{ top: `${y(Math.max(v, 0))}%`, height: `max(3px, ${Math.abs(y(v) - y(0))}%)` }} />}
              <Mach x={x} net={[net]} cao={y(Math.max(v, 0))} />
            </div>
            <NhanThang ky={x.ky} />
          </div>
        )
      })}
    </div>
  )
}

const kep = (pt: number) => Math.min(100, Math.max(0, pt))

/** Vòng tròn nhỏ cạnh số. Con số phần trăm luôn ghi bằng chữ ngay cạnh nên hình chỉ để nhìn */
export const Vong = ({ pt }: { pt: number }) => (
  <svg className="vong" viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
    <circle cx="22" cy="22" r="17.5" />
    {kep(pt) > 0 && <circle className="day" cx="22" cy="22" r="17.5" pathLength="100" strokeDasharray={`${kep(pt)} 100`} transform="rotate(-90 22 22)" />}
  </svg>
)

/** Đồng hồ hở ở đáy, cung dài 280 độ */
export const DongHo = ({ pt, nhan }: { pt: number; nhan: string }) => (
  <div className="dong-ho">
    <svg viewBox="0 0 160 160" aria-hidden="true">
      <g transform="rotate(130 80 80)">
        <circle cx="80" cy="80" r="68" pathLength="360" strokeDasharray="280 360" />
        {kep(pt) > 0 && <circle className="day" cx="80" cy="80" r="68" pathLength="360" strokeDasharray={`${kep(pt) * 2.8} 360`} />}
        <circle className="vach" cx="80" cy="80" r="50" pathLength="360" strokeDasharray="0.01 17.49" />
      </g>
    </svg>
    <p><span>{nhan}</span><b>{pt}%</b></p>
  </div>
)
