'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TEN_VAI_TRO, tenDangNhapTu, type VaiTro } from '@/lib/co-ban'
import type { TaiKhoan } from '@/server/tai-khoan'
import { BangNguoi } from './bang-nguoi'
import { datLaiMatKhau, doiVaiTro, khoaMo, taoTaiKhoan } from './goi'
import { NutChep, XacNhan, useBao } from './khung'
import { OChon } from './o-chon'

const QUYEN = (['nhan_vien', 'quan_ly', 'super_admin'] as const).map(v => ({ v, t: TEN_VAI_TRO[v] }))
type Moi = { ho_ten: string; ten: string; mk: string }

export function QuanLyTaiKhoan({ toi, ds }: { toi: number; ds: TaiKhoan[] }) {
  const bao = useBao()
  const [ten, datTen] = useState('')
  const [dn, datDn] = useState('')
  const [quyen, datQuyen] = useState<VaiTro>('nhan_vien')
  const [moi, datMoi] = useState<Moi | null>(null)
  const [dang, datDang] = useState(false)
  const [hoi, datHoi] = useState<{ cau: string; nut: string; giai?: string; lam: () => Promise<void> } | null>(null)

  const chay = async (f: () => Promise<{ loi: string } | object>, xong: string) => {
    datDang(true)
    const kq = await f()
    datDang(false)
    datHoi(null)
    if ('loi' in kq) bao(String(kq.loi))
    else if (xong) bao(xong)
    return kq
  }
  const hienMatKhau = async (f: () => Promise<{ loi: string } | Moi>) => {
    const kq = await chay(f, '')
    if ('mk' in kq) datMoi(kq as Moi)
    return !('loi' in kq)
  }

  return (
    <>
      <section className="dai">
        <h2>Tạo tài khoản</h2>
        <form
          className="loc"
          onSubmit={async e => {
            e.preventDefault()
            if (await hienMatKhau(() => taoTaiKhoan(ten, dn, quyen))) {
              datTen('')
              datDn('')
              datQuyen('nhan_vien')
            }
          }}
        >
          <Label>Tên nhân viên
            <Input required maxLength={60} autoComplete="off" placeholder="Hân" value={ten}
              onChange={e => { datTen(e.target.value); datDn(tenDangNhapTu(e.target.value)) }} />
          </Label>
          <Label>Tên đăng nhập
            <Input required minLength={2} maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="han" value={dn}
              onChange={e => datDn(tenDangNhapTu(e.target.value))} />
          </Label>
          <OChon nhan="Quyền" gt={quyen} ds={QUYEN} doi={v => datQuyen(v as VaiTro)} />
          <Button disabled={dang} aria-busy={dang}>Tạo tài khoản</Button>
        </form>
        {moi && (
          <div className="khoi ke" role="status">
            <h3>Tài khoản của {moi.ho_ten}</h3>
            <p>Tên đăng nhập: <b>{moi.ten}</b></p>
            <p>Mật khẩu: <b style={{ fontSize: 20 }}>{moi.mk}</b></p>
            <p className="ghi">Mật khẩu chỉ hiện một lần này. Chép gửi riêng cho {moi.ho_ten}, quên thì đặt mật khẩu mới.</p>
            <div className="hang" style={{ marginTop: 10 }}>
              <NutChep nhan="Chép tin gửi nhân viên" chinh lay={() => `Web Flyworld Travel: ${location.origin}\nTên đăng nhập: ${moi.ten}\nMật khẩu: ${moi.mk}`} />
              <Button variant="outline" onClick={() => datMoi(null)}>Ẩn đi</Button>
            </div>
          </div>
        )}
      </section>

      <section className="dai">
        <h2>Tài khoản đã tạo</h2>
        <BangNguoi
          toi={toi} ds={ds} tat={dang}
          doiQuyen={(t, v) => datHoi({
            cau: `Chuyển ${t.ho_ten} thành ${TEN_VAI_TRO[v]}?`, nut: 'Chuyển',
            giai: v === 'nhan_vien' ? 'Người này sẽ không xem được công nợ và báo cáo nữa.' : v === 'quan_ly' ? 'Người này sẽ xem được giá phải trả BGT, công nợ và lãi.' : 'Người này sẽ có toàn quyền, kể cả khóa tài khoản người khác.',
            lam: async () => void (await chay(() => doiVaiTro(t.id, v), `Đã chuyển ${t.ho_ten} thành ${TEN_VAI_TRO[v]}`)),
          })}
          datMatKhau={t => datHoi({
            cau: `Đặt mật khẩu mới cho ${t.ho_ten}?`, nut: 'Đặt mật khẩu mới', giai: 'Mật khẩu cũ hết dùng được, mọi máy đang đăng nhập sẽ bị thoát.',
            lam: async () => void (await hienMatKhau(() => datLaiMatKhau(t.id)), scrollTo({ top: 0, behavior: 'smooth' })),
          })}
          khoaMo={t => t.khoa
            ? chay(() => khoaMo(t.id, false), `Đã mở khóa ${t.ho_ten}`)
            : datHoi({
                cau: `Khóa tài khoản ${t.ho_ten}?`, nut: 'Khóa', giai: 'Người này bị thoát ra ngay và không đăng nhập được. Vé đã note vẫn còn nguyên.',
                lam: async () => void (await chay(() => khoaMo(t.id, true), `Đã khóa ${t.ho_ten}`)),
              })}
        />
      </section>
      {hoi && (
        <XacNhan hoi={hoi.cau} nut={hoi.nut} lam={hoi.lam} dong={() => datHoi(null)}>
          {hoi.giai && <p className="ghi" style={{ marginTop: 8 }}>{hoi.giai}</p>}
        </XacNhan>
      )}
    </>
  )
}
