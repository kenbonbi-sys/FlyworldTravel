import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { fileBangKe } from '../scripts/bang-ke-mau'
import { docBangKe } from '@/lib/bang-ke'
import { cachDay, chuaToiGioNote, chuanCongTy, congThang, docNgay, gioVN, homNay, laNgay, quaHanNote, tinhTien } from '@/lib/co-ban'
import { doiChieu, type VeDoiChieu } from '@/lib/doi-chieu'
import { docSoCongNo } from '@/lib/so-cong-no'
import { docDoanDan, docNote, type NguCanh } from '@/lib/doc-note'
import { ipCua } from '@/server/ip'

it('thông báo ghi đã qua bao lâu, rê chuột thì thấy giờ Việt Nam', () => {
  const nay = Date.parse('2026-12-30T03:00:00Z')
  const truoc = (phut: number) => cachDay(nay - phut * 6e4, nay)
  expect([-1, 0.5, 1, 59.9, 60, 1439, 1440, 1440 * 6.9, 1440 * 7, 1440 * 20].map(truoc)).toEqual(['vừa xong', 'vừa xong', '1 phút', '59 phút', '1 giờ', '23 giờ', '1 ngày', '6 ngày', '1 tuần', '2 tuần'])
  expect(gioVN(nay)).toBe('10:00 30/12/2026')
})

it('địa chỉ người gọi chỉ lấy từ header do nơi chạy web tự đặt, header giả bị bỏ qua', () => {
  const h = new Headers({ 'x-forwarded-for': '6.6.6.6', 'x-nf-client-connection-ip': '7.7.7.7', 'x-real-ip': '1.2.3.4' })
  expect(ipCua(h, { VERCEL: '1' })).toBe('1.2.3.4')
  expect(ipCua(h, { NETLIFY: 'true' })).toBe('7.7.7.7')
  expect(ipCua(h, {})).toBe('may-minh')
})

describe('số tiền và ngày', () => {
  it('đọc ngày gõ tay theo thứ tự ngày, tháng, năm', () => {
    const nay = '2026-12-29'
    for (const t of ['27/12/2026', '27-12-26', '27.12.2026', '27122026', '271226', '27/12', '2712', '2026-12-27', ' 27/12/2026 ']) expect(docNgay(t, nay), t).toBe('2026-12-27')
    expect(docNgay('5/1/2027', nay)).toBe('2027-01-05')
    // 12/27 là kiểu Mỹ, không đoán ngược. Ngày không có thật cũng bỏ
    for (const t of ['12/27/2026', '31/02/2026', '32/01/2026', 'mai', '', '27', '27/12/202']) expect(docNgay(t, nay), t).toBeNull()
  })

  it('nhận số có dấu phẩy, dấu chấm và phép tính', () => {
    expect(tinhTien('7,579,000')).toBe(7579000)
    expect(tinhTien('7.579.000')).toBe(7579000)
    expect(tinhTien('128*3+148')).toBe(532)
    expect(tinhTien('')).toBeNull()
    expect(tinhTien('abc')).toBeNaN()
  })
  it('tính ngày theo giờ Việt Nam dù server chạy giờ UTC', () => {
    expect(homNay(Date.parse('2026-12-28T17:30:00Z'))).toBe('2026-12-29')
    expect(congThang('2026-12', 1)).toBe('2027-01')
    expect(laNgay('2026-02-30')).toBe(false)
  })
  it('chỉ cho note từ 15:00 hôm sau, quá hết hôm sau là trễ', () => {
    expect(chuaToiGioNote('2026-12-20', 'Đã xuất', Date.parse('2026-12-21T07:59:00Z'))).toContain('15:00 ngày 21/12/2026')
    expect(chuaToiGioNote('2026-12-20', 'Đã xuất', Date.parse('2026-12-21T08:00:00Z'))).toBe('')
    expect(chuaToiGioNote('2026-12-20', 'Giữ chỗ', Date.parse('2026-12-20T01:00:00Z'))).toBe('')
    expect(quaHanNote('2026-12-20', Date.parse('2026-12-21T16:59:00Z'))).toBe(false)
    expect(quaHanNote('2026-12-20', Date.parse('2026-12-21T17:00:00Z'))).toBe(true)
  })
  it('đưa tên công ty về một kiểu', () => {
    expect(chuanCongTy('lô97')).toBe('LÔ 97')
    expect(chuanCongTy('PVEP-HCM')).toBe('PVEP HCM')
  })
})

const nc: NguCanh = { homNay: '2026-12-28', congTy: ['AN PHÁT'], nguoiDat: [], tau: [], phong: [], tenKhach: [], veCu: [], dongBgt: [] }
describe('đọc note', () => {
  it('nội địa ghi 11.220 là 11,220,000 đồng', () => {
    const o = docNote('An Phát - Mr Bình - 11.220 (Lan)\nABC12D\nSGN-HAN 05/01\nNGUYEN VAN AN', nc)
    expect(o).toMatchObject({ cong_ty: 'AN PHÁT', nguoi_dat: 'Mr Bình', booker: 'Lan', gia_ban: 11220000, code: 'ABC12D', chang: 'SGN-HAN', ngay_di: '2027-01-05', hanh_khach: 'NGUYEN VAN AN' })
  })
  it('quốc tế ghi 442 là USD', () => {
    expect(docNote('AN PHÁT - 442 (Lan)\nABC12D\nSGN-SIN 05/01\nNGUYEN VAN AN', nc)).toMatchObject({ gia_usd: 442 })
  })
  it('hai khách hai số vé thì tách mỗi khách một dòng', () => {
    const o = docNote('AN PHÁT - tổng 22.440 (Lan)\n1. NGUYEN/AN MR 2. TRAN/BINH MS\nVN 250 Y 05JAN 2 SGNHAN HK2 0900 1110\n738-1112223334\n738-1112223335\nCODE ABC12D', nc)
    expect(o).toMatchObject({ tach: true, gia_ban: 11220000, hanh_khach: 'NGUYEN AN\nTRAN BINH', so_ve: '7381112223334\n7381112223335' })
  })
  it('báo số note không có code thay vì âm thầm bỏ qua', () => {
    const kq = docDoanDan('AN PHÁT - 1.000 (Lan)\nABC12D SGN-HAN\n\nAN PHÁT - 2.000 (Lan)\nXYZ34E SGN-HAN\n\nAN PHÁT - 3.000 (Lan)\nSGN-DAD', nc)
    expect(kq).toMatchObject({ kieu: 'nhieu', thieuCode: 1 })
    expect(kq.kieu === 'nhieu' && kq.ve.map(v => v.code)).toEqual(['ABC12D', 'XYZ34E'])
  })
})

describe('sổ công nợ của công ty', () => {
  const file = (dong: unknown[][]) => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Ngày', 'Booker', 'QT', 'QN', 'Hành khách', 'Hãng', 'Code', 'Số vé', 'Chặng bay', 'Ngày đi', 'Công ty', 'Giá bán', 'Phải trả BGT'], ...dong]), 'Công nợ')
    return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer)
  }
  const nam = new Date().getFullYear()
  it('đọc loại vé, vé trễ, ô ngày gộp và đếm dòng thiếu', () => {
    const s = docSoCongNo(file([
      [`16/12/${nam}`, 'Lan', '', 'trễ', 'Khach Mot', 'VJ', 'zz11a2', 'ZZ11A2', 'SGN-HAN', `17/12/${nam}`, 'lô 97', 2000000, 1800000],
      [null, 'Lan', '', 'đổi', 'KHACH HAI', 'VN', 'YY22B3', '738-1', 'SGN-HAN (ĐỔI VÉ)', `17/12/${nam}`, 'PVEP-HCM', '1,500,000', 1500000],
      [null, 'Lan', 1, '', '', 'VN', 'KHONG1', '', 'SGN-SIN', '', 'X', 1, 1],
    ]))!
    expect(s.boQua).toBe(1)
    expect(s.ve).toMatchObject([
      { ngay_xuat: `${nam}-12-16`, loai: 'Đã xuất', tre: true, code: 'ZZ11A2', cong_ty: 'LÔ 97', gia_ban: 2000000, phai_tra: 1800000 },
      { ngay_xuat: `${nam}-12-16`, loai: 'Đổi vé', tre: false, chang: 'SGN-HAN', cong_ty: 'PVEP HCM', gia_ban: 1500000 },
    ])
  })
  it('không nhầm bảng kê BGT với sổ công nợ', () => {
    const bgt = fileBangKe({ tu: '2026-12-01', den: '2026-12-02', dong: [{ ngay: '2026-12-01', so_ct: 'A', t: 'S', ten: 'B', tien: 1 }] })
    expect(docSoCongNo(bgt)).toBeNull()
    expect(docBangKe(file([]))).toBeNull()
  })
})

const ve = (o: Partial<VeDoiChieu>): VeDoiChieu => ({
  id: 1, ngay_xuat: '2026-12-10', loai: 'Đã xuất', hanh_khach: 'NGUYEN VAN AN', so_ve: '7381112223334', code: 'ABC12D', chang: 'SGN-HAN',
  ngay_di: '2027-01-05', ngay_ve: null, phai_tra: null, gia_ban: 5000000, ...o,
})
describe('bảng kê và đối chiếu', () => {
  const bk = docBangKe(
    fileBangKe({
      tu: '2026-12-01', den: '2026-12-27', dauKy: 1_000_000,
      dong: [
        { ngay: '2026-12-10', so_ct: '738-1112223334', t: 'S', ten: 'NGUYEN/VAN AN MR', hanh_trinh: 'SGNVNHAN', ngay_bay: '05/01/2027', code: 'ABC12D', hoa_hong: 50000, tien: 4_500_000 },
        { ngay: '2026-12-11', so_ct: 'VJAQWE34R', t: 'S', ten: 'TRAN/THI BINH MS+LE/CUONG MR', hanh_trinh: 'SGNDAD', ngay_bay: '08/01/2027', code: 'QWE34R', tien: 3_000_000 },
        { ngay: '2026-12-12', so_ct: '738-5556667778', t: 'V', ten: 'PHAM/DUNG MR', hanh_trinh: 'SGN-HAN', code: 'HUY12V', tien: 0 },
        { ngay: '2026-12-13', so_ct: 'PHI1', t: 'F', ten: 'Phí đổi vé', tien: 200_000 },
        { ngay: '2026-12-14', so_ct: 'PT1', t: 'C', ten: 'Thanh toán', tien: -2_000_000 },
      ],
    }),
  )!
  const so = (...l: VeDoiChieu[]) => doiChieu(l, bk.dong, bk)

  it('đọc file XLS và cộng đủ công nợ', () => {
    expect(bk).toMatchObject({ tu: '2026-12-01', den: '2026-12-27', no_dau_ky: 1_000_000, tong_ve: 7_500_000, tong_phi: 200_000, tong_thanh_toan: 2_000_000, no_cuoi_ky: 6_700_000, lech: 0 })
    expect(bk.dong[1]).toMatchObject({ so_ct: 'QWE34R', ten_khach: 'TRAN/THI BINH MS\nLE/CUONG MR', chang: 'SGN-DAD' })
  })
  it('khớp thì lấy giá phải trả từ bảng kê', () => {
    expect(so(ve({})).kq.get(1)).toMatchObject({ trang_thai: 'ok', phai_tra: 4_500_000, hoa_hong: 50_000 })
  })
  it('chỉ ra đúng chỗ lệch', () => {
    const o = so(ve({ ngay_xuat: '2026-12-09', chang: 'SGN-DAD', phai_tra: 4_400_000 })).kq.get(1)!
    expect(o.trang_thai).toBe('lech')
    expect(o.loi.map(e => e.truong)).toEqual(['ngay_xuat', 'chang', 'phai_tra'])
  })
  it('một dòng BGT hai khách, hai người note riêng thì chia tiền', () => {
    const c = { code: 'QWE34R', so_ve: 'QWE34R', ngay_xuat: '2026-12-11', chang: 'SGN-DAD', ngay_di: '2027-01-08' }
    const { kq } = so(ve({ ...c, id: 1, hanh_khach: 'TRAN THI BINH' }), ve({ ...c, id: 2, hanh_khach: 'LE CUONG' }))
    expect([kq.get(1)!.phai_tra, kq.get(2)!.phai_tra]).toEqual([1_500_000, 1_500_000])
  })
  it('ghi trùng, vé hủy, vé lạ, vé chưa tới kỳ', () => {
    const { kq, chuaNote } = so(ve({ id: 1 }), ve({ id: 2 }), ve({ id: 3, code: 'HUY12V', so_ve: '7385556667778', hanh_khach: 'PHAM DUNG' }), ve({ id: 4, code: 'LAC999', so_ve: '7380000000001' }), ve({ id: 5, code: 'MOI111', so_ve: '', ngay_xuat: '2026-12-28' }))
    expect(kq.get(1)!.loi.at(-1)!.truong).toBe('trung')
    expect(kq.get(1)!.phai_tra).toBeNull()
    expect(kq.get(3)!.loi[0].bgt).toContain('VOID')
    expect(kq.get(4)!.trang_thai).toBe('khong')
    expect(kq.get(5)!.trang_thai).toBe('cho')
    expect(chuaNote.map(r => r.code)).toEqual(['QWE34R'])
  })
})
