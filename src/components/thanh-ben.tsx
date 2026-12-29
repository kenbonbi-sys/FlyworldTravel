'use client'
import { ChartColumn, ChevronsUpDown, KeyRound, LogOut, MessageCircle, Moon, PanelLeftClose, PanelLeftOpen, ReceiptText, TicketsPlane, Users, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync, useFormStatus } from 'react-dom'
import { BieuTuong } from '@/components/bieu-tuong'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TEN_VAI_TRO, tenGoi, type VaiTro } from '@/lib/co-ban'
import type { Nen } from '@/server/giao-dien'
import { Chuong } from './chuong'
import { dangXuat, doiMatKhau } from './goi'
import { HopThoai, useBao, useXo, type TayHop } from './khung'
import { HopZalo } from './noi-zalo'

// Nhớ bằng cookie để server vẽ đúng ngay từ đầu. Xem src/server/giao-dien.ts
const nho = (ten: string, gt: string) => { document.cookie = `${ten}=${gt}; path=/; max-age=31536000; samesite=lax` }

/** gon: tên ngắn hiện dưới biểu tượng trên điện thoại */
type Muc = { href: string; ten: string; gon: string; hinh: LucideIcon }
type Nhom = { ten: string; muc: Muc[] }

/**
 * Cụm góc phải (chuông, tài khoản) và thanh viên thuốc vắt qua mép trái tấm trắng.
 * Thanh bình thường chỉ có biểu tượng, bấm nút cuối để mở rộng ra có chữ. Màn hình nhỏ thì thanh nằm ngang dưới đáy.
 */
export function ThanhBen({ hoTen, tenDangNhap, vaiTro, rongSan, nenSan, botZalo }: { hoTen: string; tenDangNhap: string; vaiTro: VaiTro; rongSan: boolean; nenSan: Nen | null; botZalo: string | null }) {
  const [rong, datRong] = useState(rongSan)
  const [doi, datDoi] = useState(false)
  const [zalo, datZalo] = useState(false)
  const nhom: Nhom[] = [
    {
      ten: 'Quản lí công việc',
      muc: [
        { href: '/ve', ten: 'Vé xuất', gon: 'Vé xuất', hinh: TicketsPlane },
        ...(vaiTro !== 'nhan_vien'
          ? [{ href: '/cong-no', ten: 'Bảng công nợ', gon: 'Công nợ', hinh: ReceiptText }, { href: '/tong-quan', ten: 'Tổng quan', gon: 'Tổng quan', hinh: ChartColumn }]
          : []),
      ],
    },
    ...(vaiTro === 'super_admin' ? [{ ten: 'Đội nhóm', muc: [{ href: '/tai-khoan', ten: 'Quản lí Nhân sự', gon: 'Nhân sự', hinh: Users }] }] : []),
  ]

  const doiRong = (v: boolean) => {
    datRong(v)
    nho('flw_thanh', v ? 'rong' : 'gon')
  }
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      // Dùng mã phím chứ không dùng chữ, vì bộ gõ tiếng Việt có thể đổi chữ
      if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey || e.code !== 'KeyB') return
      // Chặn trình duyệt bật tắt thanh dấu trang, vốn cũng dùng phím này
      e.preventDefault()
      if (!e.repeat && !document.querySelector('dialog[open]')) doiRong(!rong)
    }
    document.addEventListener('keydown', phim)
    return () => document.removeEventListener('keydown', phim)
  }, [rong])

  const tenNut = `${rong ? 'Thu gọn' : 'Mở rộng'} menu`
  return (
    <>
      <header className="dau">
        <b className="ten-app"><BieuTuong />Flyworld Travel</b>
        <Chuong coTin={vaiTro !== 'nhan_vien'} />
        <TaiKhoanToi hoTen={hoTen} vaiTro={vaiTro} nenSan={nenSan} doiMatKhau={() => datDoi(true)} moZalo={botZalo ? () => datZalo(true) : undefined} />
      </header>
      <div className="goc"><BieuTuong co={64} /></div>
      {/* Nhân viên chỉ có một trang nên trên điện thoại không cần thanh này */}
      <aside id="thanh-ben" className="ben" data-rong={rong ? '' : undefined} data-mot={nhom[0].muc.length === 1 ? '' : undefined}>
        <DanhMuc nhom={nhom} />
        <button className="nut-thu" aria-label={tenNut} aria-expanded={rong} aria-controls="thanh-ben" aria-keyshortcuts="Control+Shift+B" data-ten={`${tenNut} (Ctrl+Shift+B)`} onClick={() => doiRong(!rong)}>
          {rong ? <PanelLeftClose size={20} strokeWidth={1.8} aria-hidden="true" /> : <PanelLeftOpen size={20} strokeWidth={1.8} aria-hidden="true" />}<span className="chu">Thu gọn</span>
        </button>
      </aside>
      {doi && <DoiMatKhau tenDangNhap={tenDangNhap} dong={() => datDoi(false)} />}
      {zalo && botZalo && <HopZalo tenBot={botZalo} dong={() => datZalo(false)} />}
    </>
  )
}

/** Miếng sáng nằm dưới mục đang chọn và trượt sang mục mới ngay khi bấm, không đợi trang tải xong */
function DanhMuc({ nhom }: { nhom: Nhom[] }) {
  const p = usePathname()
  const nav = useRef<HTMLElement>(null)
  const [bam, datBam] = useState<string | null>(null)
  const [vien, datVien] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const chon = bam ?? p

  // Trang đã đổi thì địa chỉ thật quyết định, kể cả khi người dùng bấm nút lùi của trình duyệt
  useEffect(() => datBam(null), [p])

  useLayoutEffect(() => {
    const n = nav.current!
    const do_ = () => {
      const a = n.querySelector<HTMLElement>('[data-chon]')
      datVien(a && { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight })
    }
    do_()
    const r = new ResizeObserver(do_)
    r.observe(n)
    return () => r.disconnect()
  }, [chon])

  return (
    <nav ref={nav} aria-label="Các trang" data-do={vien ? '' : undefined}>
      {vien && <i className="vien-truot" aria-hidden="true" style={{ width: vien.w, height: vien.h, transform: `translate(${vien.x}px, ${vien.y}px)` }} />}
      {nhom.map((n, i) => (
        <div key={n.ten} role="group" aria-labelledby={`nhom-${i}`}>
          <p id={`nhom-${i}`} className="nhom">{n.ten}</p>
          {n.muc.map(({ href, ten, gon, hinh: Hinh }) => (
            <Link key={href} href={href} aria-label={ten} aria-current={p === href ? 'page' : undefined} data-chon={chon === href ? '' : undefined} data-ten={ten} onNavigate={() => datBam(href)}>
              <Hinh size={20} strokeWidth={1.8} aria-hidden="true" /><span className="chu">{ten}</span><span className="gon">{gon}</span>
            </Link>
          ))}
        </div>
      ))}
    </nav>
  )
}

/** Nút gồm chữ cái đầu và tên, bấm vào thì xổ ra các việc của tài khoản */
function TaiKhoanToi(p: { hoTen: string; vaiTro: VaiTro; nenSan: Nen | null; doiMatKhau: () => void; moZalo?: () => void }) {
  const { mo, datMo, khung, nut } = useXo()
  const ten = tenGoi(p.hoTen)
  return (
    <div className="toi" {...khung}>
      <Button ref={nut} variant="outline" className="ai" aria-label={`Tài khoản ${p.hoTen}`} aria-expanded={mo} aria-controls="xo-tai-khoan" onClick={() => datMo(!mo)}>
        <span className="hinh-vuong" aria-hidden="true">{ten.charAt(0).toUpperCase()}</span>
        <span className="ten">{ten}</span><ChevronsUpDown size={15} aria-hidden="true" />
      </Button>
      <div id="xo-tai-khoan" className="xo" data-mo={mo ? '' : undefined} inert={!mo}>
        <p><b>{p.hoTen}</b><small>{TEN_VAI_TRO[p.vaiTro]}</small></p>
        <GatNen san={p.nenSan} />
        {p.moZalo && <button className="muc" onClick={() => { datMo(false); p.moZalo!() }}><MessageCircle size={17} aria-hidden="true" />Nhận tin qua Zalo</button>}
        <button className="muc" onClick={() => { datMo(false); p.doiMatKhau() }}><KeyRound size={17} aria-hidden="true" />Đổi mật khẩu</button>
        <form action={dangXuat}><NutDangXuat /></form>
      </div>
    </div>
  )
}

const NEN_MAY = '(prefers-color-scheme: dark)'
const theoMay = (goi: () => void) => {
  const m = matchMedia(NEN_MAY)
  m.addEventListener('change', goi)
  return () => m.removeEventListener('change', goi)
}

function GatNen({ san }: { san: Nen | null }) {
  const [nen, datNen] = useState(san)
  // Chưa chọn gì thì nút gạt phản ánh đúng cài đặt của máy
  const mayToi = useSyncExternalStore(theoMay, () => matchMedia(NEN_MAY).matches, () => false)
  const toi = nen ? nen === 'toi' : mayToi
  const doi = () => {
    const moi: Nen = toi ? 'sang' : 'toi'
    const lam = () => {
      document.documentElement.dataset.nen = moi
      flushSync(() => datNen(moi))
    }
    nho('flw_nen', moi)
    // Cả trang mờ dần sang nền mới. Trình duyệt cũ hoặc người tắt hiệu ứng thì đổi ngay
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(lam)
    else lam()
  }
  return <button className="muc" role="switch" aria-checked={toi} onClick={doi}><Moon size={17} aria-hidden="true" />Nền tối<i className="gat" aria-hidden="true" /></button>
}

function NutDangXuat() {
  const { pending } = useFormStatus()
  return <button className="muc ra" disabled={pending} aria-busy={pending}>{!pending && <LogOut size={17} aria-hidden="true" />}{pending ? 'Đang đăng xuất' : 'Đăng xuất'}</button>
}

function DoiMatKhau({ tenDangNhap, dong }: { tenDangNhap: string; dong: () => void }) {
  const bao = useBao()
  const hop = useRef<TayHop>(null)
  const [loi, datLoi] = useState('')
  const [dang, datDang] = useState(false)
  return (
    <HopThoai hep x ref={hop} dong={dong}>
      <h2>Đổi mật khẩu</h2>
      <form
        className="doc"
        onSubmit={async e => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const moi = String(f.get('moi'))
          if (moi !== f.get('lai')) return datLoi('Hai lần gõ mật khẩu mới chưa giống nhau.')
          datLoi('')
          datDang(true)
          const kq = await doiMatKhau(String(f.get('cu')), moi)
          datDang(false)
          if ('loi' in kq) return datLoi(kq.loi)
          bao('Đã đổi mật khẩu. Máy khác đang đăng nhập sẽ phải đăng nhập lại.')
          hop.current?.dong()
        }}
      >
        <input type="text" autoComplete="username" value={tenDangNhap} readOnly hidden />
        <Label>Mật khẩu đang dùng<Input data-dau name="cu" type="password" required autoComplete="current-password" /></Label>
        <Label>Mật khẩu mới, ít nhất 10 ký tự<Input name="moi" type="password" required minLength={10} maxLength={100} autoComplete="new-password" /></Label>
        <Label>Gõ lại mật khẩu mới<Input name="lai" type="password" required maxLength={100} autoComplete="new-password" /></Label>
        <p className="bao" role="alert">{loi}</p>
        <div className="hang chan-hop">
          <Button disabled={dang} aria-busy={dang}>{!dang && <KeyRound size={18} aria-hidden="true" />}Đổi mật khẩu</Button>
        </div>
      </form>
    </HopThoai>
  )
}
