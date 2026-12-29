// Câu báo vé mới, dùng chung cho chuông trên web và tin nhắn Zalo
import type { LoaiVe } from './co-ban'

export type VeTrongTin = { nguoi: string; ngay: string; code: string[]; loai: string; cong_ty: string; chang: string }

const LAM: Partial<Record<LoaiVe, string>> = {
  'Giữ chỗ': 'giữ chỗ', 'Đổi vé': 'đổi vé', 'Hoàn vé': 'hoàn vé', 'Hành lý thêm': 'thêm hành lý cho vé', 'Nâng hạng': 'nâng hạng vé', 'Bữa ăn': 'thêm bữa ăn cho vé',
}
/** Lan đã [tạo vé] QPLM42 cho AN PHÁT */
export const viecTrongTin = (t: VeTrongTin) => (t.code.length > 1 ? `tạo ${t.code.length} booking` : (LAM[t.loai as LoaiVe] ?? 'tạo vé'))
export const cauTin = (t: VeTrongTin) =>
  `${t.nguoi} đã ${viecTrongTin(t)} ${t.code.join(', ')}${t.cong_ty && ` cho ${t.cong_ty}`}${t.code.length < 2 && t.chang ? `, chặng ${t.chang}` : ''}.`
/** Bấm vào tin thì mở đúng vé đó, tin nhiều vé thì mở ngày xuất */
export const duongTin = (t: VeTrongTin) => (t.code.length > 1 ? `/ve?ngay=${t.ngay}` : `/ve?ngay=tat-ca&q=${encodeURIComponent(t.code[0] ?? '')}`)
