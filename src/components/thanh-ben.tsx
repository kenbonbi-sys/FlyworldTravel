'use client'
import { ChartColumn, ChevronsUpDown, KeyRound, LogOut, Menu as BaGach, Moon, PanelLeftClose, PanelLeftOpen, ReceiptText, TicketsPlane, Users, X, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync, useFormStatus } from 'react-dom'
import { BieuTuong } from '@/components/bieu-tuong'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { TEN_VAI_TRO, type VaiTro } from '@/lib/co-ban'
import type { Nen } from '@/server/giao-dien'
import { dangXuat, doiMatKhau } from './goi'
import { HopThoai, useBao, type TayHop } from './khung'

// Nhớ bằng cookie để server vẽ đúng ngay từ đầu. Xem src/server/giao-dien.ts
const nho = (ten: string, gt: string) => { document.cookie = `${ten}=${gt}; path=/; max-age=31536000; samesite=lax` }

type Muc = { href: string; ten: string; hinh: LucideIcon }
type Nhom = { ten: string; muc: Muc[] }

/** Menu bên trái. Màn hình nhỏ thì thành ngăn kéo, mở bằng nút ba gạch ở thanh trên cùng */
export function ThanhBen({ hoTen, tenDangNhap, vaiTro, thuSan, nenSan }: { hoTen: string; tenDangNhap: string; vaiTro: VaiTro; thuSan: boolean; nenSan: Nen | null }) {
  const p = usePathname()
  const [mo, datMo] = useState(false)
  const [thu, datThu] = useState(thuSan)
  const [doi, datDoi] = useState(false)
  const nutMo = useRef<HTMLButtonElement>(null)
  const nutDong = useRef<HTMLButtonElement>(null)
  const nhom: Nhom[] = [
    {
      ten: 'Quản lí công việc',
      muc: [
        { href: '/ve', ten: 'Vé xuất', hinh: TicketsPlane },
        ...(vaiTro !== 'nhan_vien'
          ? [{ href: '/cong-no', ten: 'Bảng công nợ', hinh: ReceiptText }, { href: '/tong-quan', ten: 'Tổng quan', hinh: ChartColumn }]
          : []),
      ],
    },
    ...(vaiTro === 'super_admin' ? [{ ten: 'Đội nhóm', muc: [{ href: '/tai-khoan', ten: 'Quản lí Nhân sự', hinh: Users }] }] : []),
  ]

  const doiThu = (v: boolean) => {
    datThu(v)
    nho('flw_menu', v ? 'thu' : 'mo')
  }
  useEffect(() => {
    const phim = (e: KeyboardEvent) => {
      // Dùng mã phím chứ không dùng chữ, vì bộ gõ tiếng Việt có thể đổi chữ
      if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey || e.code !== 'KeyB') return
      // Chặn trình duyệt bật tắt thanh dấu trang, vốn cũng dùng phím này
      e.preventDefault()
      if (e.repeat || document.querySelector('dialog[open]')) return
      if (matchMedia('(min-width: 901px)').matches) doiThu(!thu)
      else datMo(!mo)
    }
    document.addEventListener('keydown', phim)
    return () => document.removeEventListener('keydown', phim)
  }, [thu, mo])

  useEffect(() => datMo(false), [p])
  useEffect(() => {
    if (!mo) return
    nutDong.current?.focus()
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      datMo(false)
      nutMo.current?.focus()
    }
    // Kéo rộng cửa sổ ra thì ngăn kéo hết tác dụng, đóng lại để trang không bị khóa cuộn
    const rong = matchMedia('(min-width: 901px)')
    const doiCo = () => rong.matches && datMo(false)
    document.addEventListener('keydown', phim)
    rong.addEventListener('change', doiCo)
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', phim)
      rong.removeEventListener('change', doiCo)
      document.documentElement.style.overflow = ''
    }
  }, [mo])

  return (
    <>
      <div className="thanh-tren">
        <Button variant="ghost" size="icon" ref={nutMo} aria-label="Mở menu" aria-expanded={mo} aria-controls="thanh-ben" onClick={() => datMo(true)}><BaGach size={22} /></Button>
        <b><BieuTuong />Flyworld Travel</b>
      </div>
      <div className="man" data-mo={mo ? '' : undefined} onClick={() => datMo(false)} />
      <aside id="thanh-ben" className="ben" data-mo={mo ? '' : undefined} data-thu={thu ? '' : undefined}>
        <div className="logo">
          <b><BieuTuong />Flyworld Travel</b>
          <Button variant="ghost" size="icon" className="nut-thu" aria-label={thu ? 'Mở rộng menu' : 'Thu gọn menu'} aria-expanded={!thu} aria-controls="thanh-ben" aria-keyshortcuts="Control+Shift+B"
            data-ten={`${thu ? 'Mở rộng' : 'Thu gọn'} (Ctrl+Shift+B)`} onClick={() => doiThu(!thu)}>
            {thu ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
          </Button>
          <Button variant="ghost" size="icon" ref={nutDong} className="nut-dong" aria-label="Đóng menu" onClick={() => { datMo(false); nutMo.current?.focus() }}><X size={20} /></Button>
        </div>
        <DanhMuc nhom={nhom} bamXong={() => datMo(false)} />
        <TaiKhoanToi hoTen={hoTen} vaiTro={vaiTro} nenSan={nenSan} doiMatKhau={() => { datMo(false); datDoi(true) }} />
      </aside>
      {doi && <DoiMatKhau tenDangNhap={tenDangNhap} dong={() => datDoi(false)} />}
    </>
  )
}

/** Miếng trắng nằm dưới mục đang chọn và trượt sang mục mới ngay khi bấm, không đợi trang tải xong */
function DanhMuc({ nhom, bamXong }: { nhom: Nhom[]; bamXong: () => void }) {
  const p = usePathname()
  const nav = useRef<HTMLElement>(null)
  const [bam, datBam] = useState<string | null>(null)
  const [vien, datVien] = useState<{ y: number; h: number } | null>(null)
  const chon = bam ?? p

  // Trang đã đổi thì địa chỉ thật quyết định, kể cả khi người dùng bấm nút lùi của trình duyệt
  useEffect(() => datBam(null), [p])

  useLayoutEffect(() => {
    const n = nav.current!
    const do_ = () => {
      const a = n.querySelector<HTMLElement>('[data-chon]')
      datVien(a && { y: a.offsetTop, h: a.offsetHeight })
    }
    do_()
    const r = new ResizeObserver(do_)
    r.observe(n)
    return () => r.disconnect()
  }, [chon])

  return (
    <nav ref={nav} aria-label="Các trang" data-do={vien ? '' : undefined}>
      {vien && <i className="vien-truot" aria-hidden="true" style={{ height: vien.h, transform: `translateY(${vien.y}px)` }} />}
      {nhom.map((n, i) => (
        <div key={n.ten} role="group" aria-labelledby={`nhom-${i}`}>
          <p id={`nhom-${i}`} className="nhom">{n.ten}</p>
          {n.muc.map(({ href, ten, hinh: Hinh }) => (
            <Link key={href} href={href} aria-current={p === href ? 'page' : undefined} data-chon={chon === href ? '' : undefined} data-ten={ten}
              onNavigate={() => { datBam(href); bamXong() }}>
              <Hinh size={19} strokeWidth={1.9} aria-hidden="true" /><span className="chu">{ten}</span>
            </Link>
          ))}
        </div>
      ))}
    </nav>
  )
}

/** Hình tròn có chữ cái đầu của tên, bấm vào thì xổ ra các việc của tài khoản */
function TaiKhoanToi(p: { hoTen: string; vaiTro: VaiTro; nenSan: Nen | null; doiMatKhau: () => void }) {
  const [mo, datMo] = useState(false)
  const khung = useRef<HTMLDivElement>(null)
  const nut = useRef<HTMLButtonElement>(null)
  // Người Việt gọi nhau bằng tên, là chữ cuối của họ tên
  const chu = (p.hoTen.trim().split(/\s+/).at(-1) ?? '').charAt(0).toUpperCase()

  useEffect(() => {
    if (!mo) return
    const ngoai = (e: PointerEvent) => { if (!khung.current?.contains(e.target as Node)) datMo(false) }
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Chỉ đóng bảng xổ, chưa đóng cả ngăn kéo
      e.stopImmediatePropagation()
      datMo(false)
      nut.current?.focus()
    }
    document.addEventListener('pointerdown', ngoai)
    document.addEventListener('keydown', phim, true)
    return () => {
      document.removeEventListener('pointerdown', ngoai)
      document.removeEventListener('keydown', phim, true)
    }
  }, [mo])

  return (
    <div className="toi" ref={khung} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) datMo(false) }}>
      <div id="xo-tai-khoan" className="xo" data-mo={mo ? '' : undefined} inert={!mo}>
        <CongTacNen san={p.nenSan} />
        <button className="muc" onClick={() => { datMo(false); p.doiMatKhau() }}><KeyRound size={17} aria-hidden="true" />Đổi mật khẩu</button>
        <form action={dangXuat}><NutDangXuat /></form>
      </div>
      <button ref={nut} className="ai" aria-label={`Tài khoản ${p.hoTen}`} aria-expanded={mo} aria-controls="xo-tai-khoan" onClick={() => datMo(!mo)}>
        <span className="tron" aria-hidden="true">{chu}</span>
        <span className="ten"><b>{p.hoTen}</b><small>{TEN_VAI_TRO[p.vaiTro]}</small></span>
        <ChevronsUpDown size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

const NEN_MAY = '(prefers-color-scheme: dark)'
const theoMay = (goi: () => void) => {
  const m = matchMedia(NEN_MAY)
  m.addEventListener('change', goi)
  return () => m.removeEventListener('change', goi)
}

function CongTacNen({ san }: { san: Nen | null }) {
  const [nen, datNen] = useState(san)
  // Chưa chọn gì thì công tắc phản ánh đúng cài đặt của máy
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
  return (
    <label>
      <Moon size={17} aria-hidden="true" />Nền tối<Switch checked={toi} onCheckedChange={doi} />
    </label>
  )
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
