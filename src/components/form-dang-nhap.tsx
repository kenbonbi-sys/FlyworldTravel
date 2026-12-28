'use client'
import { useActionState } from 'react'
import { dangNhap } from '@/app/actions/tai-khoan'

export function FormDangNhap() {
  const [kq, gui, dang] = useActionState(dangNhap, { loi: '' })
  return (
    <form action={gui}>
      <label>
        Tên đăng nhập
        <input name="ten" required maxLength={30} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus />
      </label>
      <label>
        Mật khẩu
        <input name="mat_khau" type="password" required maxLength={100} autoComplete="current-password" />
      </label>
      <button className="chinh" disabled={dang} aria-busy={dang}>{dang ? 'Đang đăng nhập' : 'Đăng nhập'}</button>
      <p className="bao" role="alert">{kq.loi}</p>
    </form>
  )
}
