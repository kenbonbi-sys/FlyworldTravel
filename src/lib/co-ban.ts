// Hằng số, định dạng và phép tính dùng chung cho cả server lẫn trình duyệt

export const LOAI_VE = ['Đã xuất', 'Giữ chỗ', 'Đổi vé', 'Hoàn vé', 'Hành lý thêm', 'Nâng hạng', 'Bữa ăn'] as const
export type LoaiVe = (typeof LOAI_VE)[number]

export const LOAI_CHI_PHI = ['Lương', 'Mặt bằng', 'Điện nước, internet', 'Phí ngân hàng', 'Marketing', 'Tiếp khách', 'Khác'] as const

export type VaiTro = 'super_admin' | 'quan_ly' | 'nhan_vien'
export const TEN_VAI_TRO: Record<VaiTro, string> = {
  super_admin: 'Super admin',
  quan_ly: 'Quản lý',
  nhan_vien: 'Nhân viên',
}

/** Từ 15:00 ngày hôm sau (giờ Việt Nam) mới note được vé xuất hôm trước, vì lúc đó BGT mới gửi công nợ */
export const GIO_MO_NOTE = 15

export type TuyenBay = 'QN' | 'QT'

export type Ve = {
  id: number
  ngay_xuat: string
  loai: LoaiVe
  tuyen: TuyenBay
  booker: string
  cong_ty: string
  phong: string
  nguoi_dat: string
  tau: string
  hang: string
  hanh_khach: string
  so_ve: string
  code: string
  chang: string
  ngay_di: string | null
  ngay_ve: string | null
  hang_ve: string
  chuyen_bay: string
  gia_usd: number | null
  ti_gia: number | null
  gia_ban: number | null
  phi_dv: number | null
  gia_hd_bgt: number | null
  phai_tra: number | null
  phai_tra_hnh: number | null
  phai_tra_ncc: number | null
  hoa_hong: number | null
  hd_vao: string
  hd_ra: string
  nguoi_nhan: string
  ngay_nhan: string | null
  ghi_chu: string
}

/** Vé khi còn nằm trong form: ô nào cũng là chữ, tiền có thể là phép tính như 442*3 */
export type VeNhap = Partial<Record<keyof Omit<Ve, 'id' | 'tuyen'>, string>>

export type TrangThaiDC = '' | 'ok' | 'lech' | 'duyet' | 'khong' | 'cho' | 'ngoai'

/** Một chỗ khác nhau giữa vé note và bảng kê BGT */
export type Loi = {
  truong: string
  nhan: string
  ghi: string
  bgt: string
  /** Giá trị điền được thẳng vào form nếu lấy theo BGT */
  sua?: string
}

// ───────── Kiểm tra và định dạng ─────────

export const has = <T>(v: T | null | undefined | ''): v is T => v !== '' && v != null
export const dong = (s: string | null | undefined) => (s ?? '').split('\n').filter(Boolean)

export const ngayVN = (iso: string | null | undefined) => (iso ? iso.split('-').reverse().join('/') : '')
export const tien = (n: number | string | null | undefined) => (Number(n) || 0).toLocaleString('en-US')
export const tenKy = (ky: string) => `${ky.slice(5)}/${ky.slice(0, 4)}`

const LECH_VN = 7 * 36e5
/** Ngày hiện tại theo giờ Việt Nam, server ở múi giờ nào cũng đúng */
export const homNay = (now = Date.now()) => new Date(now + LECH_VN).toISOString().slice(0, 10)
export const congNgay = (iso: string, n: number) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10)
export const congThang = (ky: string, n: number) => {
  const [y, m] = ky.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}

/** 14:05 29/12/2026 theo giờ Việt Nam */
export function gioVN(luc: number) {
  const vn = new Date(luc + LECH_VN).toISOString()
  return `${vn.slice(11, 16)} ${ngayVN(vn.slice(0, 10))}`
}
/** Đã qua bao lâu, viết gọn: vừa xong, 5 phút, 3 giờ, 2 ngày, 1 tuần */
export function cachDay(luc: number, now = Date.now()) {
  const phut = Math.floor((now - luc) / 6e4)
  if (phut < 1) return 'vừa xong'
  if (phut < 60) return `${phut} phút`
  if (phut < 1440) return `${Math.floor(phut / 60)} giờ`
  const ngay = Math.floor(phut / 1440)
  return ngay < 7 ? `${ngay} ngày` : `${Math.floor(ngay / 7)} tuần`
}

export const laNgay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s)
/** Đọc ngày người dùng gõ: 27/12/2026, 27-12-26, 27122026, 27/12 (lấy năm nay). Không đọc được thì trả null */
export function docNgay(chu: string, nay = homNay()): string | null {
  const t = chu.trim()
  if (laNgay(t)) return t
  const m = /^(\d{1,2})[/\-. ](\d{1,2})(?:[/\-. ](\d{4}|\d{2}))?[/\-. ]?$/.exec(t) ?? /^(\d{2})(\d{2})(\d{4}|\d{2})?$/.exec(t)
  if (!m) return null
  const iso = `${!m[3] ? nay.slice(0, 4) : m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return laNgay(iso) ? iso : null
}
export const laKy = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s)

/** Bỏ dấu, viết hoa. Dùng để so tên và tìm kiếm */
export const boDau = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase().trim()

// ───────── Số tiền ─────────

/** 7,579,000 hoặc 7.579.000 hoặc 442.5 */
export const docSo = (t: string) =>
  /^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(t) ? +t.replace(/[.,]/g, '')
  : /^\d{1,3}(,\d{3})+\.\d+$/.test(t) ? +t.replace(/,/g, '')
  : /^\d+(\.\d+)?$/.test(t) ? +t
  : NaN

/** Tính ô tiền: nhận số hoặc phép tính như 330*4 và 128*3+148. Trống trả null, sai trả NaN */
export function tinhTien(o: string | number | null | undefined): number | null {
  const t = String(o ?? '').replace(/\s/g, '')
  if (!t) return null
  const a = t.match(/[+-]?[^+-]+/g) ?? []
  if (a.join('') !== t) return NaN
  return a.reduce((s, q) => {
    const dau = q[0] === '-' ? -1 : 1
    return s + dau * q.replace(/^[+-]/, '').split('*').reduce((m, x) => m * docSo(x), 1)
  }, 0)
}

export const hienSo = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? '' : v.toLocaleString('en-US', { maximumFractionDigits: 2 })

// ───────── Quy ước tên ─────────

const SAN_BAY_VN = new Set('SGN HAN DAD CXR PQC HPH VCA HUI DLI VII UIH THD VDH PXU BMV VCL TBB VDO DIN VCS CAH VKG'.split(' '))
export const laSanBayVN = (x: string) => SAN_BAY_VN.has(x)
export const tuyenCua = (chang: string): TuyenBay => (chang.split(/[-/]/).filter(Boolean).every(laSanBayVN) ? 'QN' : 'QT')

export const RE_LO = /^(?:pvep(?:[\s-]*(?:tp\.?\s*)?hcm)?\s*[-–,]?\s*)?l[ôo]\s*-?\s*(\d{1,3})(?![\d.,])\s*/iu
export const RE_HCM = /^pvep[\s-]*(?:tp\.?\s*)?hcm(?!\p{L})\s*/iu
/** Tên công ty về một kiểu: lô97, Lo 97 thành LÔ 97; PVEP-HCM thành PVEP HCM */
export function chuanCongTy(ten: string) {
  const t = String(ten || '').trim()
  let m = RE_LO.exec(t)
  if (m && m[0].length === t.length) return `LÔ ${+m[1]}`
  m = RE_HCM.exec(t)
  return m && m[0].length === t.length ? 'PVEP HCM' : t
}
/** Các Lô ghi riêng ở từng vé, còn công nợ thì cộng chung vào PVEP HCM. Trùng với cột nhom trong view ve_tinh */
export const nhomCongTy = (c: string) => (/^LÔ \d/.test(c) ? 'PVEP HCM' : c || 'Chưa ghi công ty')

/** Người Việt gọi nhau bằng tên, là chữ cuối của họ tên */
export const tenGoi = (hoTen: string) => hoTen.trim().split(/\s+/).at(-1) ?? ''
export const tenDangNhapTu = (t: string) => boDau(t).toLowerCase().replace(/[^a-z0-9]/g, '')

// ───────── Quy định giờ note ─────────

/** Chưa tới giờ note thì trả câu báo, được note thì trả chuỗi rỗng */
export function chuaToiGioNote(ngayXuat: string, loai: string, now = Date.now()) {
  if (!ngayXuat || loai === 'Giữ chỗ') return ''
  const mo = Date.parse(`${ngayXuat}T00:00:00+07:00`) + (24 + GIO_MO_NOTE) * 36e5
  return now < mo ? `Vé xuất ${ngayVN(ngayXuat)} thì từ ${GIO_MO_NOTE}:00 ngày ${ngayVN(homNay(mo))} mới note được.` : ''
}
/** Note sau khi hết ngày hôm sau ngày xuất thì tính là trễ */
export const quaHanNote = (ngayXuat: string, now = Date.now()) => now >= Date.parse(`${ngayXuat}T00:00:00+07:00`) + 48 * 36e5
