// Dựng file bảng kê theo bố cục file BGT, dùng cho dữ liệu mẫu và cho test
import * as XLSX from 'xlsx'

export type DongMau = { ngay: string; so_ct: string; t: string; ten: string; hanh_trinh?: string; ngay_bay?: string; code?: string; hoa_hong?: number; tien: number; ghi_chu?: string }
const seri = (iso: string) => Math.round((Date.parse(iso) - Date.UTC(1899, 11, 30)) / 864e5)
const dmy = (iso: string) => iso.split('-').reverse().join('/')

export function fileBangKe(o: { tu: string; den: string; dauKy?: number; dong: DongMau[]; lech?: number }) {
  const dauKy = o.dauKy ?? 0
  const cuoiKy = dauKy + o.dong.filter(d => d.t !== 'V').reduce((a, d) => a + d.tien, 0) - (o.lech ?? 0)
  const bang: unknown[][] = [
    ['BẢNG KÊ CÔNG NỢ'],
    [`From date: ${dmy(o.tu)}   To date: ${dmy(o.den)}`],
    ['Nợ ĐK', null, dauKy],
    ['Ngày CT', 'Số CT', 'T', 'Tên khách', 'Hành trình', 'Ngày bay', 'Mã ĐC', 'Hoa hồng', 'Phải thanh toán VND', 'Ghi chú'],
    [],
    ...o.dong.map(d => [seri(d.ngay), d.so_ct, d.t, d.ten, d.hanh_trinh ?? '', d.ngay_bay ?? '', d.code ?? '', d.hoa_hong ?? 0, d.tien, d.ghi_chu ?? '']),
    ['Nợ CK', null, cuoiKy],
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bang), 'BK')
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'biff8' }) as ArrayBuffer)
}
