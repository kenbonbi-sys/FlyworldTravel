// Kiểu dữ liệu server action trả về cho trình duyệt
import type { Loi, LoaiVe, TrangThaiDC, VeNhap } from './co-ban'

export type KhacBiet = { code: string; hanh_khach: string; khongCo: boolean; loi: Loi[] }
export type VeTrung = { id: number; ngay_xuat: string; nguoi: string }

/** thuong: lưu bình thường. xac_nhan: đã xem khác biệt và vẫn lưu. chu: super admin bỏ qua giờ note và công nợ */
export type CachLuu = 'thuong' | 'xac_nhan' | 'chu'
export type KetQuaLuu =
  | { xong: true; ids: number[]; thongBao: string; ghiChu: string }
  | { loi: string }
  | { chan: { tieuDe: string; noiDung: string; vuotDuoc: boolean } }
  | { hoi: { khac: KhacBiet[]; trung: VeTrung[] } }

export type VeHien = {
  id: number
  ngay_xuat: string
  loai: LoaiVe
  hanh_khach: string
  so_ve: string
  code: string
  hang: string
  chang: string
  ngay_di: string | null
  cong_ty: string
  phong: string
  tau: string
  gia_ban: number | null
  so_khach: number
  nguoi: string
  tre: boolean
  dc_trang_thai: TrangThaiDC
  dc_loi: Loi[]
}

export type VeNhieu = { nhap: VeNhap; boQua?: boolean }
export type KetQuaDoc =
  | { loi: string }
  | { kieu: 'mot'; nhap: VeNhap; tach: boolean; thongBao: string }
  | { kieu: 'nhieu'; ve: VeNhap[]; tong: number; boQua: number; thieuCode: number }
