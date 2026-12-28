// Đọc file bảng kê công nợ (.xls/.xlsx) BGT gửi qua mail
import * as XLSX from 'xlsx'

export type DongBangKe = {
  id: number
  /** S: bán, R: hoàn, V: hủy */
  loai: 'S' | 'R' | 'V'
  so_ct: string
  ngay: string
  code: string
  ten_khach: string
  so_khach: number
  chang: string
  ngay_bay: string[]
  /** true khi ngày bay ghi rõ cả năm, false khi suy ra từ ghi chú */
  chac_ngay: boolean
  phai_tra: number
  hoa_hong: number
}
export type PhiBangKe = { ngay: string; so_ct: string; noi_dung: string; so_tien: number }
export type BangKe = {
  tu: string
  den: string
  dong: DongBangKe[]
  phi: PhiBangKe[]
  no_dau_ky: number | null
  no_cuoi_ky: number | null
  tong_ve: number
  tong_phi: number
  tong_thanh_toan: number
  lech: number | null
}

const THANG = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
// Mã hãng bay, để tách hành trình viết liền như SGNVNHANVNSGN
const HANG_BAY = new Set('VN VJ QH VU 9G AF KL DL CZ MU CA MH AK FD TR SQ EK EY QR TK KE OZ JL NH CX BR CI TG PG BI AI 6E UA AA LH LX OS BA QF QZ ID Z2 5J D7 VZ 9C HU SU ET SV WY GF KU MS RJ TO AH BL K6 VF'.split(' '))

const p2 = (n: number | string) => String(n).padStart(2, '0')
const ymd = (y: number | string, m: number | string, d: number | string) => `${y}-${p2(m)}-${p2(d)}`

const chu = (v: unknown) =>
  v == null ? '' : String(v).normalize('NFC').replace(/\r/g, '').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')

/** Ngày trong Excel: số sê-ri hoặc chữ dd/mm/yyyy */
function ngayExcel(v: unknown): string {
  if (typeof v === 'number') {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5)
    return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
  }
  const q = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(v ?? ''))
  return q && +q[2] <= 12 ? ymd(q[3], q[2], q[1]) : ''
}

/** Số vé hoặc số chứng từ về một kiểu, bỏ dấu gạch và tiền tố VJA, VUA, VZA */
export const chuanSoVe = (t: unknown) =>
  String(t || '').toUpperCase().replace(/[^A-Z0-9*]/g, '').replace(/^V[JUZ]A(?=[A-Z0-9]{6}(\*|$))/, '')

/** SGNVNHANVNSGN, HANCDGALG hoặc KULHAN05/12/2026 thành danh sách sân bay */
function sanBayTrong(t: string) {
  const out: string[] = []
  for (const p of t.toUpperCase().replace(/\d{1,2}\/\d{1,2}\/\d{4}/g, ' ').split(/[^A-Z0-9]+/)) {
    if (!p || p === 'ARNK' || /^\d+$/.test(p)) continue
    let a: string[]
    const f = /^[A-Z]{3}(?:[A-Z0-9]{2}[A-Z]{3})+$/.test(p) ? p.match(/^[A-Z]{3}|[A-Z0-9]{2}[A-Z]{3}/g) : null
    if (f && f.slice(1).every(x => HANG_BAY.has(x.slice(0, 2)))) a = f.map(x => x.slice(-3))
    else if (p.length % 3 === 0 && p.length >= 6 && /^[A-Z]+$/.test(p)) a = p.match(/.{3}/g)!
    else break
    for (const x of a) if (out[out.length - 1] !== x) out.push(x)
  }
  return out
}

const tenKhachTrong = (t: string) =>
  t
    .replace(/^\d+\.\d(?=[A-Z])/, '')
    .replace(/^\d+\s*PAX\s*:?\s*/i, '')
    .replace(/^ADT\.\d+[\s+]*/i, '')
    .replace(/[\s:]+$/, '')
    .split(/\s*\+\s*/)
    .map(n => n.replace(/^(MR|MS|MRS)\s+/i, ''))
    .join('\n')

/** Trả null khi file không phải bảng kê BGT */
export function docBangKe(file: ArrayBuffer | Uint8Array): BangKe | null {
  const wb = XLSX.read(file)
  for (const ten of wb.SheetNames) {
    const r = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[ten], { header: 1, raw: true, defval: null })
    const h = r.findIndex(x => x.some(c => /Số CT/.test(chu(c))) && x.some(c => /Tên khách/.test(chu(c))))
    if (h < 0) continue

    // Tiêu đề trải trên ba dòng, tìm cột theo tên chứ không theo vị trí
    const tieuDe = [0, 1, 2].map(i => (r[h + i] ?? []).map(chu))
    const cot = (q: RegExp) => {
      for (const w of tieuDe) {
        const i = w.findIndex(c => q.test(c))
        if (i >= 0) return i
      }
      return -1
    }
    const c = {
      ngay: cot(/^Ngày CT/), so_ct: cot(/^Số CT/), hanh_trinh: cot(/^Hành trình/), ten: cot(/^Tên khách/), loai: cot(/^T$/),
      hoa_hong: cot(/^Hoa hồng/), phai_tra: cot(/^Phải thanh toán VND/), code: cot(/^Mã ĐC/), ngay_bay: cot(/^Ngày bay/), ghi_chu: cot(/^Ghi chú/),
    }
    if (c.so_ct < 0 || c.phai_tra < 0 || c.loai < 0) continue

    const dauFile = r.slice(0, h).flat().map(chu).join(' ')
    const kyFile = /From date:\s*(\S+)[\s\S]*?To date:\s*(\S+)/.exec(dauFile)
    const soDu = (re: RegExp) => {
      for (const x of r) {
        const i = x.findIndex(v => re.test(chu(v)))
        if (i >= 0) {
          const v = x.slice(i + 1).find(v => typeof v === 'number')
          if (v != null) return Math.round(v as number)
        }
      }
      return null
    }
    const no_dau_ky = soDu(/^Nợ ĐK/)
    const no_cuoi_ky = soDu(/^Nợ CK/)
    let tong_ve = 0
    let tong_phi = 0
    let tong_thanh_toan = 0
    const phi: PhiBangKe[] = []
    const dong: DongBangKe[] = []

    for (const x of r.slice(h + 2)) {
      const t = chu(x[c.loai])
      if (typeof x[c.ngay] !== 'number' || !t) continue
      const so = Math.round(Number(x[c.phai_tra]) || 0)
      const ngay = ngayExcel(x[c.ngay])
      if (t === 'S' || t === 'R') tong_ve += so
      else if (t !== 'V') {
        if (so > 0) {
          tong_phi += so
          phi.push({ ngay, so_ct: chu(x[c.so_ct]), noi_dung: chu(x[c.ten]).replace(/\n/g, ' ').slice(0, 300), so_tien: so })
        } else if (so < 0) tong_thanh_toan -= so
      }
      if (t !== 'S' && t !== 'R' && t !== 'V') continue

      const so_ct = chuanSoVe(x[c.so_ct])
      const ghiChu = chu(x[c.ghi_chu])
      const hanhTrinh = chu(x[c.hanh_trinh])
      const ngayBay = [...`${chu(x[c.ngay_bay])} ${hanhTrinh}`.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)].map(m => ymd(m[3], m[2], m[1]))
      const chac_ngay = ngayBay.length > 0
      if (!chac_ngay) {
        // Không có cột ngày bay thì lấy từ ghi chú, tự suy ra năm
        const them = (m: number, d: number) => {
          if (m > 12 || m < 1 || d > 31 || d < 1) return
          let z = ymd(ngay.slice(0, 4), m, d)
          if (Date.parse(ngay) - Date.parse(z) > 60 * 864e5) z = ymd(+ngay.slice(0, 4) + 1, m, d)
          ngayBay.push(z)
        }
        const q = ghiChu.split('//').slice(1).join(' ')
        for (const m of q.matchAll(/(\d{1,2})\/(\d{1,2})(?!\d)/g)) them(+m[2], +m[1])
        for (const m of q.matchAll(/(\d{2})([A-Z]{3})/g)) if (THANG.includes(m[2])) them(THANG.indexOf(m[2]) + 1, +m[1])
      }
      const code =
        chu(x[c.code]).replace(/\*.*$/, '') ||
        (/^BK\d+\/([A-Z0-9]{6})\//.exec(ghiChu) ?? [])[1] ||
        (/^[A-Z0-9]{6}(\*|$)/.test(so_ct) && !/^\d+$/.test(so_ct) ? so_ct.slice(0, 6) : '')
      const ten = chu(x[c.ten])
      dong.push({
        id: dong.length, loai: t, so_ct, ngay, code,
        ten_khach: tenKhachTrong(ten),
        so_khach: Number((/^(\d+)\s*PAX/i.exec(ten) ?? [])[1]) || 0,
        chang: sanBayTrong(hanhTrinh).join('-'),
        // Ngày gõ sai trong file (31/02) thì bỏ, để không hỏng cả lần nạp
        ngay_bay: [...new Set(ngayBay)].filter(d => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d)),
        chac_ngay, phai_tra: so, hoa_hong: Math.round(Number(x[c.hoa_hong]) || 0),
      })
    }
    if (dong.length) {
      const ngay = dong.map(d => d.ngay).sort()
      return {
        tu: (kyFile && ngayExcel(kyFile[1])) || ngay[0],
        den: (kyFile && ngayExcel(kyFile[2])) || ngay[ngay.length - 1],
        dong, phi, no_dau_ky, no_cuoi_ky, tong_ve, tong_phi, tong_thanh_toan,
        lech: no_dau_ky == null || no_cuoi_ky == null ? null : no_dau_ky + tong_ve + tong_phi - tong_thanh_toan - no_cuoi_ky,
      }
    }
  }
  return null
}
