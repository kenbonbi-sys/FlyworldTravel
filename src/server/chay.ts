import 'server-only'
import { after } from 'next/server'
import { baoLoi } from './bao-loi'
import { nguoiDangDung } from './phien'
import { LoiNguoiDung } from './quyen'

export type Loi = { loi: string }
/** Bọc server action: lỗi do người dùng thì trả câu tiếng Việt, lỗi hệ thống thì báo Zalo cho super admin và trả câu chung. viec: đang làm gì, để ghi trong tin */
export async function chay<T>(f: () => Promise<T>, viec = 'bấm một nút trên web'): Promise<T | Loi> {
  try {
    return await f()
  } catch (e) {
    if (e instanceof LoiNguoiDung) return { loi: e.message }
    // redirect() và notFound() của Next cũng là exception, phải thả cho đi tiếp
    if (e && typeof e === 'object' && 'digest' in e && String(e.digest).startsWith('NEXT_')) throw e
    after(async () => baoLoi(viec, e, { ai: await nguoiDangDung().then(u => u?.ho_ten, () => '') }))
    return { loi: 'Không lưu được. Kiểm tra mạng rồi thử lại.' }
  }
}
