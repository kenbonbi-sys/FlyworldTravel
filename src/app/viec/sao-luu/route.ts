import { handleSchedule } from '@vercel/schedules'
import { baoLoi } from '@/server/bao-loi'
import { saoLuu } from '@/server/sao-luu'
import { coSheet, ghiSheet } from '@/server/sheet'

/**
 * Việc chạy mỗi đêm, lịch khai trong vercel.json. Hàm này không có địa chỉ công khai, chỉ bộ hẹn giờ của Vercel gọi được.
 * Không trả dữ liệu gì ra ngoài, và chạy lại nhiều lần thì cũng chỉ ghi đè bản của ngày hôm đó.
 */
export const POST = handleSchedule(async () => {
  const loi: unknown[] = []
  await saoLuu().catch(async e => { loi.push(e); await baoLoi('sao lưu', e) })
  if (coSheet()) await ghiSheet().catch(async e => { loi.push(e); await baoLoi('ghi sang Google Sheet', e, { gio: 6 }) })
  // Ném ra để lịch chạy của Vercel cũng ghi nhận là hỏng
  if (loi.length) throw loi[0]
})
