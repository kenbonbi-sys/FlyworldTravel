'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { dangXuat, doiMatKhau } from '@/app/actions/tai-khoan'
import { TEN_VAI_TRO, type VaiTro } from '@/lib/co-ban'
import { HopThoai, useBao } from './khung'

export function DauTrang({ hoTen, tenDangNhap, vaiTro }: { hoTen: string; tenDangNhap: string; vaiTro: VaiTro }) {
  const p = usePathname()
  const [doi, datDoi] = useState(false)
  const muc = [
    { href: '/ve', ten: 'Vé xuất', hien: true },
    { href: '/cong-no', ten: 'Bảng công nợ', hien: vaiTro !== 'nhan_vien' },
    { href: '/tong-quan', ten: 'Tổng quan', hien: vaiTro !== 'nhan_vien' },
    { href: '/tai-khoan', ten: 'Tài khoản', hien: vaiTro === 'super_admin' },
  ]
  return (
    <header className="dau-trang">
      <b>Flyworld Travel</b>
      <nav aria-label="Các trang">
        {muc.filter(m => m.hien).map(m => (
          <Link key={m.href} href={m.href} aria-current={p === m.href ? 'page' : undefined}>{m.ten}</Link>
        ))}
      </nav>
      <span className="toi" title={TEN_VAI_TRO[vaiTro]}>{hoTen}</span>
      <button className="nho" onClick={() => datDoi(true)}>Đổi mật khẩu</button>
      <form action={dangXuat}><button className="nho">Đăng xuất</button></form>
      {doi && <DoiMatKhau tenDangNhap={tenDangNhap} dong={() => datDoi(false)} />}
    </header>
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
          <button className="chinh" disabled={dang}>Đổi mật khẩu</button>
          <button type="button" onClick={dong}>Đóng</button>
        </div>
      </form>
    </HopThoai>
  )
}
