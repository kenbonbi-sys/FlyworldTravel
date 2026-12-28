'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { dangXuat, doiMatKhau } from '@/app/actions/tai-khoan'
import { TEN_VAI_TRO, type VaiTro } from '@/lib/co-ban'
import { HopThoai, useBao } from './khung'

export function DauTrang({ hoTen, tenDangNhap, vaiTro }: { hoTen: string; tenDangNhap: string; vaiTro: VaiTro }) {
  const [doi, datDoi] = useState(false)
  const muc = [
    { href: '/ve', ten: 'Vé xuất', hien: true },
    { href: '/cong-no', ten: 'Bảng công nợ', hien: vaiTro !== 'nhan_vien' },
    { href: '/tong-quan', ten: 'Tổng quan', hien: vaiTro !== 'nhan_vien' },
    { href: '/tai-khoan', ten: 'Quản lí Nhân sự', hien: vaiTro === 'super_admin' },
  ]
  return (
    <header className="dau-trang">
      <b>Flyworld Travel</b>
      <Menu muc={muc.filter(m => m.hien)} />
      <TaiKhoanToi hoTen={hoTen} tenDangNhap={tenDangNhap} vaiTro={vaiTro} doiMatKhau={() => datDoi(true)} />
      {doi && <DoiMatKhau tenDangNhap={tenDangNhap} dong={() => datDoi(false)} />}
    </header>
  )
}

/** Hình tròn có chữ cái đầu của tên, bấm vào thì xổ xuống thông tin và các việc của tài khoản */
function TaiKhoanToi(p: { hoTen: string; tenDangNhap: string; vaiTro: VaiTro; doiMatKhau: () => void }) {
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

  return (
    <div className="toi" ref={khung} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) datMo(false) }}>
      <button ref={nut} className="tron" aria-label={`Tài khoản ${p.hoTen}`} aria-expanded={mo} aria-controls="xo-tai-khoan" onClick={() => datMo(!mo)}>{chu}</button>
      <div id="xo-tai-khoan" className="xo" data-mo={mo ? '' : undefined} inert={!mo}>
        <div className="ai">
          <b>{p.hoTen}</b>
          <span>{TEN_VAI_TRO[p.vaiTro]}</span>
          <span>Tên đăng nhập: {p.tenDangNhap}</span>
        </div>
        <button onClick={() => { datMo(false); p.doiMatKhau() }}>Đổi mật khẩu</button>
        <form action={dangXuat}><NutDangXuat /></form>
      </div>
    </div>
  )
}

function NutDangXuat() {
  const { pending } = useFormStatus()
  return <button className="ra" disabled={pending} aria-busy={pending}>{pending ? 'Đang đăng xuất' : 'Đăng xuất'}</button>
}

/** Viên xanh nằm dưới mục đang chọn và trượt sang mục mới ngay khi bấm, không đợi trang tải xong */
function Menu({ muc }: { muc: { href: string; ten: string }[] }) {
  const p = usePathname()
  const nav = useRef<HTMLElement>(null)
  const [bam, datBam] = useState<string | null>(null)
  const [vien, datVien] = useState<{ x: number; w: number } | null>(null)
  const chon = bam ?? p

  // Trang đã đổi thì địa chỉ thật quyết định, kể cả khi người dùng bấm nút lùi của trình duyệt
  useEffect(() => datBam(null), [p])

  useLayoutEffect(() => {
    const n = nav.current!
    const do_ = () => {
      const a = n.querySelector<HTMLElement>('[data-chon]')
      datVien(a && { x: a.offsetLeft, w: a.offsetWidth })
      // Điện thoại: menu dài hơn màn hình thì cuốn mục đang chọn vào giữa
      if (a && n.scrollWidth > n.clientWidth) n.scrollTo({ left: a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' })
    }
    do_()
    // Font tải xong hay đổi cỡ màn hình thì chữ rộng hẹp khác đi, đo lại
    const r = new ResizeObserver(do_)
    r.observe(n)
    for (const a of n.querySelectorAll('a')) r.observe(a)
    return () => r.disconnect()
  }, [chon])

  return (
    <nav ref={nav} aria-label="Các trang" data-do={vien ? '' : undefined}>
      {vien && <i className="vien" aria-hidden="true" style={{ width: vien.w, transform: `translateX(${vien.x}px)` }} />}
      {muc.map(m => (
        <Link key={m.href} href={m.href} aria-current={p === m.href ? 'page' : undefined} data-chon={chon === m.href ? '' : undefined} onNavigate={() => datBam(m.href)}>
          {m.ten}
        </Link>
      ))}
    </nav>
  )
}

function DoiMatKhau({ tenDangNhap, dong }: { tenDangNhap: string; dong: () => void }) {
  const bao = useBao()
  const [loi, datLoi] = useState('')
  const [dang, datDang] = useState(false)
  return (
    <HopThoai hep dong={dong}>
      <h2>Đổi mật khẩu</h2>
      <form
        className="doc"
        onSubmit={async e => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const moi = String(f.get('moi'))
          if (moi !== f.get('lai')) return datLoi('Hai lần gõ mật khẩu mới chưa giống nhau.')
          datDang(true)
          const kq = await doiMatKhau(String(f.get('cu')), moi)
          datDang(false)
          if ('loi' in kq) return datLoi(kq.loi)
          bao('Đã đổi mật khẩu. Máy khác đang đăng nhập sẽ phải đăng nhập lại.')
          dong()
        }}
      >
        <input type="text" autoComplete="username" value={tenDangNhap} readOnly hidden />
        <label>Mật khẩu đang dùng<input name="cu" type="password" required autoComplete="current-password" /></label>
        <label>Mật khẩu mới, ít nhất 8 ký tự<input name="moi" type="password" required minLength={8} maxLength={100} autoComplete="new-password" /></label>
        <label>Gõ lại mật khẩu mới<input name="lai" type="password" required maxLength={100} autoComplete="new-password" /></label>
        <p className="ghi">Đừng dùng chung với mật khẩu Zalo, email hay ngân hàng.</p>
        <p className="bao" role="alert">{loi}</p>
        <div className="hang">
          <button className="chinh" disabled={dang} aria-busy={dang}>Đổi mật khẩu</button>
          <button type="button" onClick={dong}>Đóng</button>
        </div>
      </form>
    </HopThoai>
  )
}
