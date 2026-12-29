'use client'
import { Eye, EyeOff } from 'lucide-react'
import { useActionState, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { rung } from './chuyen-dong'
import { dangNhap } from './goi'

export function FormDangNhap() {
  const [kq, gui, dang] = useActionState(dangNhap, { loi: '' })
  // Giữ tên lại khi gõ sai mật khẩu. Ô không có state thì React xóa trắng sau mỗi lần gửi
  const [ten, datTen] = useState('')
  const [hien, datHien] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const mk = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!kq.loi) return
    form.current?.querySelectorAll('input').forEach(rung)
    mk.current?.focus()
  }, [kq])
  return (
    <form ref={form} action={gui} onSubmit={() => datHien(false)}>
      <Label>
        Tên đăng nhập
        <Input name="ten" required maxLength={30} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus value={ten} onChange={e => datTen(e.target.value)} />
      </Label>
      <div className="o-mk">
        <Label htmlFor="mat-khau">Mật khẩu</Label>
        <Input ref={mk} id="mat-khau" name="mat_khau" type={hien ? 'text' : 'password'} required maxLength={100} autoComplete="current-password" autoCapitalize="none" spellCheck={false} />
        <Button variant="ghost" size="icon" type="button" aria-label={hien ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-controls="mat-khau" onMouseDown={e => e.preventDefault()} onClick={() => datHien(x => !x)}>
          {hien ? <EyeOff size={21} aria-hidden="true" /> : <Eye size={21} aria-hidden="true" />}
        </Button>
      </div>
      <p className="chu-loi" role="alert">{kq.loi}</p>
      <Button size="lg" className="mt-1 w-full" disabled={dang} aria-busy={dang}>{dang ? 'Đang đăng nhập' : 'Đăng nhập'}</Button>
    </form>
  )
}
