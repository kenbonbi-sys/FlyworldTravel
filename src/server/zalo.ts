import 'server-only'
import { randomInt } from 'node:crypto'
import { cauTin, duongTin } from '@/lib/tin'
import { db } from './db'
import { LoiNguoiDung, type NguoiDung } from './quyen'
import { tinCua } from './thong-bao'

// Zalo Bot: https://bot.zaloplatforms.com/docs/. Bot miễn phí nhắn riêng được tối đa 50 người, 3.000 tin mỗi tháng.
// ZALO_BOT_API chỉ để thử với một Zalo giả trên máy
const GOC = process.env.ZALO_BOT_API ?? 'https://bot-api.zaloplatforms.com'
export const TEN_BOT = 'Bot for Flyworld'
export const coZalo = () => !!process.env.ZALO_BOT_TOKEN

type TraLoi<T> = { ok: true; result: T } | { ok: false; error_code?: number; description?: string }
/** Mã bot nằm trong địa chỉ, nên không bao giờ ghi địa chỉ hay lỗi gốc của fetch ra log */
async function goi<T>(lenh: 'getUpdates' | 'sendMessage', than: object, cho = 10_000): Promise<TraLoi<T>> {
  try {
    const r = await fetch(`${GOC}/bot${process.env.ZALO_BOT_TOKEN}/${lenh}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(than), signal: AbortSignal.timeout(cho), cache: 'no-store',
    })
    return (await r.json()) as TraLoi<T>
  } catch (e) {
    return { ok: false, description: e instanceof Error ? e.name : 'không rõ' }
  }
}
export async function gui(chatId: string, text: string) {
  const r = await goi('sendMessage', { chat_id: chatId, text: text.slice(0, 2000) })
  if (!r.ok) console.error('Zalo không nhận tin:', r.error_code ?? '', r.description ?? '')
  return r.ok
}

export type NoiZalo = { noi: boolean; ten: string; ma: string | null }
/** Đã nối chưa, chưa nối thì mã nào đang chờ nhắn. Mã hết hạn coi như không có */
export async function xemZalo(u: NguoiDung): Promise<NoiZalo> {
  const [z] = await db()<NoiZalo[]>`
    select chat_id is not null as noi, ten, case when ma_het > now() then ma end as ma from zalo where nguoi_dung_id = ${u.id}`
  return z ?? { noi: false, ten: '', ma: null }
}

// Bỏ các chữ và số dễ nhìn nhầm
const CHU = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
/** Mã sống 10 phút. Người lạ nhắn bừa cho bot thì gần như không thể trúng */
export async function taoMaZalo(u: NguoiDung): Promise<NoiZalo> {
  const ma = Array.from({ length: 6 }, () => CHU[randomInt(CHU.length)]).join('')
  await db()`
    insert into zalo (nguoi_dung_id, ma, ma_het) values (${u.id}, ${ma}, now() + interval '10 minutes')
    on conflict (nguoi_dung_id) do update set ma = excluded.ma, ma_het = excluded.ma_het`
  return xemZalo(u)
}

type SuKien = { event_name?: string; message?: { text?: string; from?: { display_name?: string; is_bot?: boolean }; chat?: { id?: string; chat_type?: string } } }
/**
 * Hỏi Zalo có ai vừa nhắn bot không, đợi tối đa vài giây. Chỉ chạy khi có người đang mở hộp nối, nên không cần mở cổng webhook ra ngoài.
 * Tin nào mang mã đang chờ thì nối đúng người có mã đó, kể cả khi người đang hỏi là người khác. Trả về có ai vừa được nối không.
 */
export async function nhanMaZalo(): Promise<boolean> {
  const r = await goi<SuKien | SuKien[]>('getUpdates', { timeout: '8' }, 12_000)
  if (!r.ok) {
    // Không ai nhắn thì Zalo cũng trả ok: false, chỉ mã bot sai mới đáng báo
    if (r.error_code === 401 || r.error_code === 403) throw new LoiNguoiDung('Mã bot Zalo không còn đúng. Chạy lại npm run noi-zalo.')
    return false
  }
  let noi = false
  for (const s of [r.result].flat()) {
    const m = s?.message
    if (s?.event_name !== 'message.text.received' || m?.chat?.chat_type !== 'PRIVATE' || !m.chat.id || m.from?.is_bot) continue
    const ma = String(m.text ?? '').toUpperCase().match(/\b[A-Z2-9]{6}\b/g)
    if (!ma) continue
    const [z] = await db()<{ ho_ten: string }[]>`
      update zalo z set chat_id = ${m.chat.id}, ten = ${String(m.from?.display_name ?? '').slice(0, 100)}, noi_luc = now(), ma = null, ma_het = null
      from nguoi_dung n where n.id = z.nguoi_dung_id and z.ma = any(${ma}) and z.ma_het > now() returning n.ho_ten`
    if (!z) continue
    noi = true
    await gui(m.chat.id, `Đã nối với tài khoản ${z.ho_ten} trên web Flyworld Travel. Đây là tin tự động: khi nhân viên tạo vé, bot sẽ nhắn ở đây.`)
  }
  return noi
}

export async function guiThuZalo(u: NguoiDung) {
  const [z] = await db()<{ chat_id: string }[]>`select chat_id from zalo where nguoi_dung_id = ${u.id} and chat_id is not null`
  if (!z) throw new LoiNguoiDung('Tài khoản này chưa nối với Zalo.')
  if (!(await gui(z.chat_id, 'Tin thử từ web Flyworld Travel. Bạn nhận được tin này là đã nối đúng.'))) throw new LoiNguoiDung('Zalo không nhận tin. Nhắn cho bot một câu rồi thử lại.')
}
export const ngatZalo = async (u: NguoiDung) => void (await db()`delete from zalo where nguoi_dung_id = ${u.id}`)

/** Nhắn cho mọi quản lý và super admin đã nối Zalo. goc: địa chỉ web để kèm link mở vé, trống thì không kèm */
export async function nhanVeMoi(ids: number[], goc: string) {
  if (!coZalo()) return
  const [t] = await tinCua(ids)
  if (!t) return
  const l = await db()<{ chat_id: string }[]>`
    select distinct z.chat_id from zalo z join nguoi_dung n on n.id = z.nguoi_dung_id
    where z.chat_id is not null and n.khoa_luc is null and n.vai_tro in ('quan_ly', 'super_admin')`
  const text = [cauTin(t), goc && goc + duongTin(t)].filter(Boolean).join('\n')
  await Promise.all(l.map(z => gui(z.chat_id, text)))
}
