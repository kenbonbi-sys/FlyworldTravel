// Đổi các dòng lịch sử trong database thành chữ để hiện lên màn hình
import { hienSo, ngayVN, tenKy } from './co-ban'

type Bang = 've' | 'thu_tien' | 'chi_phi'
export type DongLichSu = { id: number; bang: Bang; viec: 'sua' | 'xoa' | 'khoi_phuc'; nguoi: string; luc: number; ve: string; cu: Record<string, unknown>; moi: Record<string, unknown> }
/** viec: "sửa vé", ten: thứ bị sửa, doi: từng ô với số cũ và số mới */
export type LichSu = { id: number; nguoi: string; luc: number; viec: string; ten: string; doi: { nhan: string; cu: string; moi: string }[] }

const TEN: Record<string, string> = {
  ngay_xuat: 'Ngày xuất', loai: 'Loại', tuyen: 'Tuyến', booker: 'Booker', cong_ty: 'Công ty', phong: 'Phòng', nguoi_dat: 'Người đặt', tau: 'Tàu', hang: 'Hãng', hanh_khach: 'Hành khách',
  so_ve: 'Số vé', code: 'Code', chang: 'Chặng bay', ngay_di: 'Ngày đi', ngay_ve: 'Ngày về', hang_ve: 'Hạng vé', chuyen_bay: 'Chuyến bay', gia_usd: 'Giá bán USD', ti_gia: 'Tỉ giá', gia_ban: 'Giá bán',
  phi_dv: 'Phí dịch vụ FLW', gia_hd_bgt: 'Giá HĐ BGT', phai_tra: 'Phải trả BGT', dc_phai_tra: 'Phải trả theo bảng kê BGT', phai_tra_hnh: 'Phải trả HNH', phai_tra_ncc: 'Phải trả NCC khác', hoa_hong: 'Hoa hồng',
  hd_vao: 'HĐ vào', hd_ra: 'HĐ ra', nguoi_nhan: 'Người nhận', ngay_nhan: 'Ngày nhận', ghi_chu: 'Ghi chú', ngay: 'Ngày', noi_dung: 'Nội dung', so_tien: 'Số tiền', ky: 'Tháng công nợ',
}
// Tiền đứng trước, vì người ta mở lịch sử chủ yếu để xem giá bị đổi thế nào
const TIEN = ['gia_ban', 'phai_tra', 'dc_phai_tra', 'phai_tra_hnh', 'phai_tra_ncc', 'phi_dv', 'hoa_hong', 'gia_usd', 'ti_gia', 'gia_hd_bgt', 'so_tien']
const hang = (k: string) => (TIEN.includes(k) ? TIEN.indexOf(k) : TIEN.length)

function hien(k: string, v: unknown) {
  if (v == null || v === '') return 'trống'
  if (typeof v === 'number') return hienSo(v)
  if (k === 'ky') return tenKy(String(v))
  if (k.startsWith('ngay')) return ngayVN(String(v))
  return String(v).replace(/\n/g, ', ')
}
const VIEC = { sua: 'sửa', xoa: 'xóa', khoi_phuc: 'khôi phục' }

export function hienLichSu(d: DongLichSu): LichSu {
  const c = d.cu
  const doi = Object.keys(d.moi).sort((a, b) => hang(a) - hang(b)).map(k => ({ nhan: TEN[k] ?? k, cu: hien(k, c[k]), moi: hien(k, d.moi[k]) }))
  const chung = { id: d.id, nguoi: d.nguoi || 'Không rõ ai', luc: d.luc, doi }
  if (d.bang === 've') return { ...chung, viec: `${VIEC[d.viec]} vé`, ten: d.ve }
  // Dòng tiền đã xóa hẳn, phần còn lại nằm trong chính lịch sử
  const ten = d.viec !== 'xoa' ? '' : d.bang === 'thu_tien'
    ? `${c.cong_ty}, công nợ ${tenKy(String(c.ky))}, ${hien('so_tien', c.so_tien)}`
    : [c.loai, c.noi_dung, hien('so_tien', c.so_tien)].filter(Boolean).join(', ')
  return { ...chung, viec: `${VIEC[d.viec]} ${d.bang === 'thu_tien' ? 'tiền thu' : 'chi phí'}`, ten }
}
