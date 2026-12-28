'use client'
import { useState } from 'react'
import { datLaiMatKhau, doiVaiTro, khoaMo, taoTaiKhoan } from '@/app/actions/tai-khoan'
import { TEN_VAI_TRO, homNay, ngayVN, tenDangNhapTu, type VaiTro } from '@/lib/co-ban'
import type { TaiKhoan } from '@/server/tai-khoan'
import { XacNhan, useBao } from './khung'

const ngay = (d: Date) => ngayVN(homNay(new Date(d).getTime()))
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
          <label>Tên nhân viên
            <input required maxLength={60} autoComplete="off" placeholder="Hân" value={ten}
              onChange={e => { datTen(e.target.value); datDn(tenDangNhapTu(e.target.value)) }} />
          </label>
          <label>Tên đăng nhập
            <input required minLength={2} maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="han" value={dn}
              onChange={e => datDn(tenDangNhapTu(e.target.value))} />
          </label>
          <label>Quyền
            <select value={quyen} onChange={e => datQuyen(e.target.value as VaiTro)}>
              {(['nhan_vien', 'quan_ly', 'super_admin'] as const).map(v => <option key={v} value={v}>{TEN_VAI_TRO[v]}</option>)}
            </select>
          </label>
          <button className="chinh" disabled={dang} aria-busy={dang}>Tạo tài khoản</button>
        </form>
        <p className="ghi">
          <b>Nhân viên</b> chỉ dùng trang Vé xuất và không thấy giá phải trả BGT. <b>Quản lý</b> xem thêm Bảng công nợ và Tổng quan. <b>Super admin</b> làm được mọi việc,
          gồm cả quản lý tài khoản. Web tự đặt mật khẩu.
        </p>
        {moi && (
          <div className="khoi" role="status">
            <h3>Tài khoản của {moi.ho_ten}</h3>
            <p>Tên đăng nhập: <b>{moi.ten}</b></p>
            <p>Mật khẩu: <b style={{ fontSize: 20 }}>{moi.mk}</b></p>
            <p className="ghi">Mật khẩu chỉ hiện một lần này. Chép gửi riêng cho {moi.ho_ten}, quên thì đặt mật khẩu mới.</p>
            <div className="hang" style={{ marginTop: 10 }}>
              <button
                className="chinh"
                onClick={() =>
                  navigator.clipboard
                    .writeText(`Web Flyworld Travel: ${location.origin}\nTên đăng nhập: ${moi.ten}\nMật khẩu: ${moi.mk}`)
                    .then(() => bao('Đã chép'), () => bao('Trình duyệt không cho chép, bôi đen rồi chép tay.'))
                }
              >Chép tin gửi nhân viên</button>
              <button className="vien" onClick={() => datMoi(null)}>Ẩn đi</button>
            </div>
          </div>
        )}
      </section>

      <section className="dai">
        <h2>Tài khoản đã tạo</h2>
        <div className="ds-tk">
          {ds.map(t => (
            <div key={t.id} className={t.khoa ? 'dang-khoa' : undefined}>
              <h3>{t.ho_ten}{t.id === toi && ' (bạn)'}</h3>
              <p className="dam">{t.khoa ? <span className="bao">Đang khóa</span> : TEN_VAI_TRO[t.vai_tro]}</p>
              <p className="ghi">Tên đăng nhập: <b>{t.ten_dang_nhap}</b></p>
              <p className="ghi">
                {t.dang_nhap_cuoi ? `Đăng nhập gần nhất ${ngay(t.dang_nhap_cuoi)}` : 'Chưa đăng nhập lần nào'}
                {t.doi_mk_luc && `, tự đổi mật khẩu ngày ${ngay(t.doi_mk_luc)}`}
              </p>
              <p className="ghi">Tháng này note {t.ve_thang} vé{t.ve_tre > 0 && <span className="bao">, trễ {t.ve_tre}</span>}</p>
              {t.id !== toi && (
                <div className="hang">
                  {!t.khoa && (
                    <>
                      <select
                        aria-label={`Quyền của ${t.ho_ten}`} className="nho" style={{ width: 'auto', margin: 0 }} value={t.vai_tro} disabled={dang}
                        onChange={e => {
                          const v = e.target.value as VaiTro
                          datHoi({
                            cau: `Chuyển ${t.ho_ten} thành ${TEN_VAI_TRO[v]}?`, nut: 'Chuyển',
                            giai: v === 'nhan_vien' ? 'Người này sẽ không xem được công nợ và báo cáo nữa.' : v === 'quan_ly' ? 'Người này sẽ xem được giá phải trả BGT, công nợ và lãi.' : 'Người này sẽ có toàn quyền, kể cả khóa tài khoản người khác.',
                            lam: async () => void (await chay(() => doiVaiTro(t.id, v), `Đã chuyển ${t.ho_ten} thành ${TEN_VAI_TRO[v]}`)),
                          })
                        }}
                      >
                        {(['nhan_vien', 'quan_ly', 'super_admin'] as const).map(v => <option key={v} value={v}>{TEN_VAI_TRO[v]}</option>)}
                      </select>
                      <button className="nho" disabled={dang} onClick={() => datHoi({
                        cau: `Đặt mật khẩu mới cho ${t.ho_ten}?`, nut: 'Đặt mật khẩu mới', giai: 'Mật khẩu cũ hết dùng được, mọi máy đang đăng nhập sẽ bị thoát.',
                        lam: async () => void (await hienMatKhau(() => datLaiMatKhau(t.id)), scrollTo({ top: 0, behavior: 'smooth' })),
                      })}>Đặt mật khẩu mới</button>
                    </>
                  )}
                  <button className="nho" disabled={dang} onClick={() => t.khoa
                    ? chay(() => khoaMo(t.id, false), `Đã mở khóa ${t.ho_ten}`)
                    : datHoi({
                        cau: `Khóa tài khoản ${t.ho_ten}?`, nut: 'Khóa', giai: 'Người này bị thoát ra ngay và không đăng nhập được. Vé đã note vẫn còn nguyên.',
                        lam: async () => void (await chay(() => khoaMo(t.id, true), `Đã khóa ${t.ho_ten}`)),
                      })
                  }>{t.khoa ? 'Mở khóa' : 'Khóa'}</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
      {hoi && (
        <XacNhan hoi={hoi.cau} nut={hoi.nut} lam={hoi.lam} dong={() => datHoi(null)}>
          {hoi.giai && <p className="ghi" style={{ marginTop: 8 }}>{hoi.giai}</p>}
        </XacNhan>
      )}
    </>
  )
}
