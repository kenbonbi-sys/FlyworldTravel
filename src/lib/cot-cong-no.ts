// Các cột của Bảng công nợ, dùng chung cho lưới trên web và file Excel tải về.
// Thứ tự và tên cột giữ đúng file công nợ công ty đang dùng.
import { dong, type LoaiVe } from './co-ban'

export type DongCongNo = {
  id: number; ngay_xuat: string; loai: LoaiVe; tuyen: string; booker: string; nguoi: string; cong_ty: string; phong: string; nguoi_dat: string; tau: string
  hang: string; hanh_khach: string; so_ve: string; code: string; chang: string; ngay_di: string | null; ngay_ve: string | null; hang_ve: string
  gia_usd: number | null; ti_gia: number | null; gia_ban: number | null; phi_dv: number | null; gia_hd_bgt: number | null
  phai_tra_tinh: number | null; phai_tra_hnh: number | null; phai_tra_ncc: number | null; hoa_hong_tinh: number | null; lai: number | null
  hd_vao: string; hd_ra: string; ghi_chu: string; nguoi_nhan: string; ngay_nhan: string | null; tre: boolean
  dc_trang_thai: string; dc_loi: { truong: string; nhan: string; ghi: string; bgt: string }[]
}
export type TongCongNo = Record<'gia_ban' | 'phi_dv' | 'gia_hd_bgt' | 'phai_tra' | 'phai_tra_hnh' | 'phai_tra_ncc' | 'hoa_hong' | 'lai', number>

const DAU: Partial<Record<LoaiVe, [string, string]>> = {
  'Đổi vé': ['đổi', ' (ĐỔI VÉ)'], 'Hoàn vé': ['hoàn', ' (HOÀN VÉ)'], 'Hành lý thêm': ['HLI', ' (HÀNH LÝ THÊM)'],
  'Nâng hạng': ['nâng hạng', ' (NÂNG HẠNG)'], 'Bữa ăn': ['ăn', ' (BỮA ĂN)'], 'Giữ chỗ': ['giữ chỗ', ''],
}
/** Ô QT, QN: số khách, hoặc chữ đổi, hoàn, HLI... và trễ */
const danhDau = (v: DongCongNo): string | number => {
  const k = DAU[v.loai]?.[0]
  return v.tre ? (k ? `${k}, trễ` : 'trễ') : (k ?? dong(v.hanh_khach).length)
}

export type Cot = {
  ten: string; rong: number; kieu: 'chu' | 'doan' | 'ngay' | 'tien'
  /** Cột trong bảng ve được sửa, không có thì ô chỉ xem */
  sua?: string
  tong?: keyof TongCongNo
  lay: (v: DongCongNo) => string | number | null
}
export const COT: Cot[] = [
  { ten: 'Ngày', rong: 12, kieu: 'ngay', sua: 'ngay_xuat', lay: v => v.ngay_xuat },
  { ten: 'Booker', rong: 9, kieu: 'chu', sua: 'booker', lay: v => v.nguoi },
  { ten: 'QT', rong: 7, kieu: 'chu', lay: v => (v.tuyen === 'QT' ? danhDau(v) : '') },
  { ten: 'QN', rong: 7, kieu: 'chu', lay: v => (v.tuyen === 'QN' ? danhDau(v) : '') },
  { ten: 'Hành khách', rong: 31, kieu: 'doan', sua: 'hanh_khach', lay: v => v.hanh_khach },
  { ten: 'Hãng', rong: 7, kieu: 'chu', sua: 'hang', lay: v => v.hang },
  { ten: 'Code', rong: 11, kieu: 'chu', sua: 'code', lay: v => v.code },
  { ten: 'Số vé', rong: 17, kieu: 'doan', sua: 'so_ve', lay: v => v.so_ve },
  { ten: 'Chặng bay', rong: 23, kieu: 'chu', sua: 'chang', lay: v => v.chang + (DAU[v.loai]?.[1] ?? '') },
  { ten: 'Ngày đi', rong: 12, kieu: 'ngay', sua: 'ngay_di', lay: v => v.ngay_di },
  { ten: 'Ngày về', rong: 12, kieu: 'ngay', sua: 'ngay_ve', lay: v => v.ngay_ve },
  { ten: 'Công ty', rong: 14, kieu: 'chu', sua: 'cong_ty', lay: v => v.cong_ty },
  { ten: 'Phòng', rong: 10, kieu: 'chu', sua: 'phong', lay: v => v.phong },
  { ten: 'Người đặt', rong: 17, kieu: 'chu', sua: 'nguoi_dat', lay: v => v.nguoi_dat },
  { ten: 'Tàu', rong: 12, kieu: 'chu', sua: 'tau', lay: v => v.tau },
  { ten: 'Hạng vé', rong: 12, kieu: 'chu', sua: 'hang_ve', lay: v => v.hang_ve },
  { ten: 'Giá bán USD', rong: 12, kieu: 'tien', sua: 'gia_usd', lay: v => v.gia_usd },
  { ten: 'Tỉ giá', rong: 9, kieu: 'tien', sua: 'ti_gia', lay: v => v.ti_gia },
  { ten: 'Giá bán', rong: 15, kieu: 'tien', sua: 'gia_ban', tong: 'gia_ban', lay: v => v.gia_ban },
  { ten: 'Phí dịch vụ FLW', rong: 12, kieu: 'tien', sua: 'phi_dv', tong: 'phi_dv', lay: v => v.phi_dv },
  { ten: 'Giá hddv BGT', rong: 15, kieu: 'tien', sua: 'gia_hd_bgt', tong: 'gia_hd_bgt', lay: v => v.gia_hd_bgt },
  { ten: 'Phải trả BGT', rong: 15, kieu: 'tien', sua: 'phai_tra', tong: 'phai_tra', lay: v => v.phai_tra_tinh },
  { ten: 'phải trả hnh', rong: 13, kieu: 'tien', sua: 'phai_tra_hnh', tong: 'phai_tra_hnh', lay: v => v.phai_tra_hnh },
  { ten: 'phải trả ncc khác', rong: 17, kieu: 'tien', sua: 'phai_tra_ncc', tong: 'phai_tra_ncc', lay: v => v.phai_tra_ncc },
  { ten: 'hoa hồng', rong: 12, kieu: 'tien', sua: 'hoa_hong', tong: 'hoa_hong', lay: v => v.hoa_hong_tinh },
  { ten: 'Lợi nhuận', rong: 15, kieu: 'tien', tong: 'lai', lay: v => v.lai },
  { ten: 'Hđ vào', rong: 10, kieu: 'chu', sua: 'hd_vao', lay: v => v.hd_vao },
  { ten: 'Hđ ra', rong: 10, kieu: 'chu', sua: 'hd_ra', lay: v => v.hd_ra },
  { ten: 'Ghi chú', rong: 20, kieu: 'chu', sua: 'ghi_chu', lay: v => v.ghi_chu },
  { ten: 'Người nhận', rong: 13, kieu: 'chu', sua: 'nguoi_nhan', lay: v => v.nguoi_nhan },
  { ten: 'Ngày', rong: 12, kieu: 'ngay', sua: 'ngay_nhan', lay: v => v.ngay_nhan },
]
