// Mọi lệnh gửi lên server đi qua đây. Component không gọi thẳng @/app/actions, vì lệnh gửi hỏng (mất mạng, web vừa có bản mới)
// thì ném lỗi, nút sẽ xoay mãi. Ở đây lỗi thành câu báo { loi } như mọi lỗi khác.
import { unstable_isUnrecognizedActionError as khacBan } from 'next/navigation'
import * as ql from '@/app/actions/quan-ly'
import * as tk from '@/app/actions/tai-khoan'
import * as v from '@/app/actions/ve'
import * as z from '@/app/actions/zalo'

function boc<A extends unknown[], R>(lenh: (...a: A) => Promise<R>) {
  return async (...a: A): Promise<R | { loi: string }> => {
    try {
      return await lenh(...a)
    } catch (e) {
      // redirect() của Next cũng đi bằng đường ném lỗi, phải thả cho đi tiếp
      if (e && typeof e === 'object' && 'digest' in e && String(e.digest).startsWith('NEXT_')) throw e
      return { loi: khacBan(e) ? 'Web vừa có bản mới. Tải lại trang rồi thử lại.' : 'Không gửi được. Kiểm tra mạng rồi thử lại.' }
    }
  }
}

export const dangNhap = boc(tk.dangNhap)
export const doiMatKhau = boc(tk.doiMatKhau)
export const taoTaiKhoan = boc(tk.taoTaiKhoan)
export const datLaiMatKhau = boc(tk.datLaiMatKhau)
export const doiVaiTro = boc(tk.doiVaiTro)
export const khoaMo = boc(tk.khoaMo)
/** Không có chỗ hiện câu báo, nên gửi hỏng thì tải lại trang */
export const dangXuat = async () => { if (await boc(tk.dangXuat)()) location.reload() }

export const xemZalo = boc(z.xemZalo)
export const taoMaZalo = boc(z.taoMaZalo)
export const guiThuZalo = boc(z.guiThuZalo)
export const ngatZalo = boc(z.ngatZalo)

export const docNote = boc(v.docNote)
export const nhoCongTy = boc(v.nhoCongTy)
export const tiGia = boc(v.tiGia)
export const themVe = boc(v.themVe)
export const layVe = boc(v.layVe)
export const suaVe = boc(v.suaVe)
export const xoaVe = boc(v.xoaVe)
export const khoiPhucVe = boc(v.khoiPhucVe)
export const tachKhach = boc(v.tachKhach)

export const napFile = boc(ql.napFile)
export const duyetKhac = boc(ql.duyetKhac)
export const suaO = boc(ql.suaO)
export const thuTien = boc(ql.thuTien)
export const xoaThu = boc(ql.xoaThu)
export const luuChiPhi = boc(ql.luuChiPhi)
export const xoaChiPhi = boc(ql.xoaChiPhi)
