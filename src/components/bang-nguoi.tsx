'use client'
import { ArrowDown, ArrowUp, ChevronsUpDown, EllipsisVertical, KeyRound, Lock, LockOpen } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { TEN_VAI_TRO, homNay, ngayVN, tenGoi, type VaiTro } from '@/lib/co-ban'
import type { TaiKhoan } from '@/server/tai-khoan'

const ngay = (d: Date) => ngayVN(homNay(new Date(d).getTime()))
const QUYEN: VaiTro[] = ['nhan_vien', 'quan_ly', 'super_admin']

/** so: thứ tự tăng dần. giam: bấm lần đầu thì xếp giảm, vì người ta muốn xem gần nhất và nhiều nhất trước */
const COT = [
  { k: 'ten', ten: 'Tên', giam: false, so: (a: TaiKhoan, b: TaiKhoan) => a.ho_ten.localeCompare(b.ho_ten, 'vi') },
  { k: 'dang-nhap', ten: 'Đăng nhập gần nhất', giam: true, so: (a: TaiKhoan, b: TaiKhoan) => Number(a.dang_nhap_cuoi ?? 0) - Number(b.dang_nhap_cuoi ?? 0) },
  { k: 'quyen', ten: 'Quyền', giam: false, so: (a: TaiKhoan, b: TaiKhoan) => QUYEN.indexOf(a.vai_tro) - QUYEN.indexOf(b.vai_tro) },
  { k: 've', ten: 'Vé tháng này', giam: true, so: (a: TaiKhoan, b: TaiKhoan) => a.ve_thang - b.ve_thang },
]

type Viec = { doiQuyen: (t: TaiKhoan, v: VaiTro) => void; datMatKhau: (t: TaiKhoan) => void; khoaMo: (t: TaiKhoan) => void }

/** Bảng tài khoản: bấm tên cột để xếp, việc của từng người nằm trong nút ba chấm cuối hàng */
export function BangNguoi({ toi, ds, tat, ...viec }: { toi: number; ds: TaiKhoan[]; tat: boolean } & Viec) {
  // Chưa bấm cột nào thì giữ thứ tự của server: quyền cao trước, đang khóa xuống cuối
  const [xep, datXep] = useState<{ k: string; giam: boolean } | null>(null)
  const cot = COT.find(c => c.k === xep?.k)
  const l = cot ? [...ds].sort((a, b) => (xep!.giam ? -1 : 1) * cot.so(a, b)) : ds
  return (
    <Table className="bang-nguoi">
      <TableHeader>
        <TableRow>
          {COT.map(c => {
            const dang = xep?.k === c.k ? xep : null
            const Mui = !dang ? ChevronsUpDown : dang.giam ? ArrowDown : ArrowUp
            return (
              <TableHead key={c.k} aria-sort={dang ? (dang.giam ? 'descending' : 'ascending') : undefined}>
                <button onClick={() => datXep({ k: c.k, giam: dang ? !dang.giam : c.giam })}>{c.ten}<Mui size={14} aria-hidden="true" /></button>
              </TableHead>
            )
          })}
          <TableHead><span className="an-chu">Việc</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {l.map(t => (
          <TableRow key={t.id} className={t.khoa ? 'dang-khoa' : undefined}>
            <TableCell>
              <div className="nguoi">
                <span className="mat-nguoi" aria-hidden="true">{tenGoi(t.ho_ten).charAt(0).toUpperCase()}</span>
                <div><b>{t.ho_ten}{t.id === toi && ' (bạn)'}</b><small>{t.ten_dang_nhap}</small></div>
              </div>
            </TableCell>
            <TableCell data-l={t.dang_nhap_cuoi ? 'Đăng nhập gần nhất' : undefined}>
              {t.dang_nhap_cuoi ? ngay(t.dang_nhap_cuoi) : <span className="mo-nhat">Chưa đăng nhập</span>}
              {t.doi_mk_luc && <small>Tự đổi mật khẩu {ngay(t.doi_mk_luc)}</small>}
            </TableCell>
            <TableCell>{TEN_VAI_TRO[t.vai_tro]}{t.khoa && <span className="bao">Đang khóa</span>}</TableCell>
            <TableCell data-l="Vé tháng này">{t.ve_thang}{t.ve_tre > 0 && <span className="bao"> · trễ {t.ve_tre}</span>}</TableCell>
            <TableCell>{t.id !== toi && <NutViec t={t} tat={tat} {...viec} />}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function NutViec({ t, tat, doiQuyen, datMatKhau, khoaMo }: { t: TaiKhoan; tat: boolean } & Viec) {
  const nut = useRef<HTMLButtonElement>(null)
  // Đợi menu đóng hẳn và con trỏ về lại nút rồi mới làm, để hộp hỏi lại đóng xong thì con trỏ cũng về đúng nút này
  const sau = useRef<(() => void) | undefined>(undefined)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={nut} variant="ghost" size="icon" disabled={tat} aria-label={`Việc với tài khoản ${t.ho_ten}`}><EllipsisVertical size={19} aria-hidden="true" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onCloseAutoFocus={e => {
        if (!sau.current) return
        e.preventDefault()
        nut.current?.focus()
        sau.current()
        sau.current = undefined
      }}>
        {!t.khoa && (
          <>
            <DropdownMenuLabel>Quyền</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={t.vai_tro} onValueChange={v => { if (v !== t.vai_tro) sau.current = () => doiQuyen(t, v as VaiTro) }}>
              {QUYEN.map(v => <DropdownMenuRadioItem key={v} value={v}>{TEN_VAI_TRO[v]}</DropdownMenuRadioItem>)}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => { sau.current = () => datMatKhau(t) }}><KeyRound size={17} aria-hidden="true" />Đặt mật khẩu mới</DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem variant={t.khoa ? undefined : 'destructive'} onSelect={() => { sau.current = () => khoaMo(t) }}>
          {t.khoa ? <LockOpen size={17} aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}{t.khoa ? 'Mở khóa' : 'Khóa tài khoản'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
