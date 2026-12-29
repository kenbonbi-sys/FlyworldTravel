import 'server-only'
import { refresh } from 'next/cache'
import { after } from 'next/server'
import { baoLoi } from './bao-loi'
import { kiemSaoLuu } from './sao-luu'
import { henGhiSheet } from './sheet'

/** Gọi sau mỗi lần ghi dữ liệu thành công: vẽ lại trang ngay, còn các việc phía sau thì làm khi đã trả lời người dùng */
export function daGhi() {
  refresh()
  after(() => Promise.all([henGhiSheet(), kiemSaoLuu().catch(e => baoLoi('xem bản sao lưu gần nhất', e))]))
}
