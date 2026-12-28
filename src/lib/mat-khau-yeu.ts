import { boDau } from './co-ban'

const PHO_BIEN = ['password', 'matkhau', 'superadmin', 'flyworld', 'iloveyou', 'anhyeuem', 'nhanvien', 'vietnam', 'welcome', 'letmein', 'sunshine', 'quanly', 'travel', 'congty', 'qwerty', 'asdfgh', 'zxcvbn', 'dragon', 'monkey', 'admin', 'abcd', 'abc']

/** Trả câu nhắc khi mật khẩu dễ đoán, chuỗi rỗng khi dùng được */
export function matKhauYeu(mk: string, tenDangNhap: string) {
  if (mk.length < 10) return 'Mật khẩu mới cần ít nhất 10 ký tự.'
  if (mk.length > 100) return 'Mật khẩu dài quá 100 ký tự.'
  const t = boDau(mk).toLowerCase()
  if (tenDangNhap.length > 2 && t.includes(tenDangNhap)) return 'Mật khẩu không được chứa tên đăng nhập.'
  // Bỏ từ hay dùng, năm và dãy số ở hai đầu, phần còn lại mới là phần khó đoán
  const con = PHO_BIEN.reduce((s, w) => s.split(w).join(''), t).replace(/(19|20)\d\d/g, '').replace(/^\d+|\d+$/g, '')
  if (new Set(t).size < 6 || con.length < 6) return 'Mật khẩu này dễ đoán, chọn cái khác.'
  return ''
}
