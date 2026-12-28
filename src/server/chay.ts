import 'server-only'
import { LoiNguoiDung } from './quyen'

export type Loi = { loi: string }
/** Bọc server action: lỗi do người dùng thì trả câu tiếng Việt, lỗi hệ thống thì ghi log và báo chung */
export async function chay<T>(f: () => Promise<T>): Promise<T | Loi> {
  try {
    return await f()
  } catch (e) {
    if (e instanceof LoiNguoiDung) return { loi: e.message }
    // redirect() và notFound() của Next cũng là exception, phải thả cho đi tiếp
    if (e && typeof e === 'object' && 'digest' in e && String(e.digest).startsWith('NEXT_')) throw e
    console.error(e)
    return { loi: 'Không lưu được. Kiểm tra mạng rồi thử lại.' }
  }
}
