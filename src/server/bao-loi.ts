import 'server-only'
import { createHash } from 'node:crypto'
import { gioVN } from '@/lib/co-ban'
import { db } from './db'
import { coKho, docKho, ghiKho } from './kho'
import { coZalo, gui } from './zalo'

/** Không phải lỗi: trang mở sẵn từ trước lần cập nhật web gọi nhầm lệnh cũ (đã được nhắc tải lại), hoặc người dùng đóng trang lúc đang tải */
const BO_QUA = /Failed to find Server Action|destination stream (errored|closed)|ResponseAborted|The (render|operation|connection) was aborted/i
const NHAN = 'bao-loi/nguoi-nhan.json'
const GIO = 36e5

/** Chỉ giữ loại lỗi và câu lỗi. Bỏ mọi địa chỉ và mã bí mật có thể dính trong câu */
export function tomTatLoi(e: unknown) {
  // Lỗi Postgres có mã riêng. Tên loại lỗi trong bản build có thể bị rút còn một chữ cái, khi đó bỏ đi
  const ma = e && typeof e === 'object' && 'severity' in e && 'code' in e ? `Database ${e.code}` : e instanceof Error && e.name.length > 3 ? e.name : 'Lỗi'
  const t = e instanceof Error ? `${ma}: ${e.message}` : String(e)
  return t.replace(/\w+:\/\/\S+/g, '[địa chỉ]').replace(/\d{6,}:[\w-]{8,}/g, '[mã]').replace(/\s+/g, ' ').trim().slice(0, 300)
}

const nguoiNhan = async () =>
  (await db()<{ chat_id: string }[]>`
    select distinct z.chat_id from zalo z join nguoi_dung n on n.id = z.nguoi_dung_id
    where z.chat_id is not null and n.khoa_luc is null and n.vai_tro = 'super_admin'`).map(x => x.chat_id)

/** Chép danh sách người nhận ra ngoài database, để database hỏng thì vẫn còn chỗ mà báo */
export async function chepNguoiNhan() {
  if (coKho()) await ghiKho(NHAN, JSON.stringify(await nguoiNhan()), 'application/json')
}

const daBao = new Map<string, number>()
/**
 * Nhắn Zalo cho super admin khi web gặp lỗi. Cùng một lỗi thì mỗi `gio` giờ nhắn một lần, và cả web không quá 10 tin mỗi giờ.
 * viec đọc nối sau chữ "khi": lưu vé, mở trang Tổng quan. Hàm này không bao giờ ném lỗi ra ngoài.
 */
export async function baoLoi(viec: string, e: unknown, { ai = '', gio = 1 } = {}) {
  try {
    console.error(`Lỗi khi ${viec}:`, e)
    const cau = tomTatLoi(e)
    if (process.env.NODE_ENV !== 'production' || !coZalo() || BO_QUA.test(cau)) return
    let chat: string[]
    let chu: string
    try {
      // Bỏ các con số, để cùng một lỗi ở hai vé khác nhau vẫn tính là một
      const ma = createHash('sha256').update(`${viec}|${cau.replace(/\d+/g, '#')}`).digest('hex').slice(0, 24)
      const [r] = await db()<{ lan: number; bao: boolean; nhieu: boolean }[]>`
        insert into loi_web (ma, viec, cau, ai) values (${ma}, ${viec}, ${cau}, ${ai})
        on conflict (ma) do update set lan = loi_web.lan + 1, cau = excluded.cau, ai = excluded.ai, cuoi = now(),
          bao_luc = case when loi_web.bao_luc < now() - ${gio} * interval '1 hour' then now() else loi_web.bao_luc end
        returning lan, bao_luc = now() as bao, (select count(*) from loi_web where bao_luc > now() - interval '1 hour') >= 10 as nhieu`
      if (!r.bao || r.nhieu) return
      chat = await nguoiNhan()
      chu = [`Web Flyworld Travel gặp lỗi khi ${viec}.`, `${ai ? `${ai} gặp lúc` : 'Lúc'} ${gioVN(Date.now())}${r.lan > 1 ? `, đã gặp ${r.lan} lần` : ''}.`, cau].join('\n')
    } catch {
      // Chính database hỏng thì không tra được gì. Lấy danh sách đã chép sẵn, và nhớ trong máy để không nhắn dồn
      if (Date.now() - (daBao.get('db') ?? 0) < GIO) return
      daBao.set('db', Date.now())
      const kho = coKho() ? await docKho(NHAN) : null
      chat = kho ? JSON.parse(kho.toString()) : []
      chu = `Web Flyworld Travel không nối được database, lúc ${gioVN(Date.now())}. Vào Supabase xem project có bị tạm dừng không.\n${cau}`
    }
    await Promise.all(chat.map(c => gui(c, chu)))
  } catch (loi) {
    console.error('Không báo được lỗi:', tomTatLoi(loi))
  }
}
