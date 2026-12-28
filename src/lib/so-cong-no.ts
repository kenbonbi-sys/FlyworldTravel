// Đọc sổ công nợ của công ty (file CÔNG NỢ mm.yyyy.xlsx, cũng là file app tải ra) để đưa vé cũ vào app.
// Khác với bảng kê BGT ở bang-ke.ts: sổ này là phía mình note, đã có công ty khách và giá bán.
import * as XLSX from 'xlsx'
import { chuanCongTy, laNgay, tinhTien, tuyenCua, type LoaiVe, type Ve } from './co-ban'
import { COT } from './cot-cong-no'

export type VeSo = Omit<Ve, 'id'> & { tre: boolean }
export type SoCongNo = { ve: VeSo[]; boQua: number }

const chu = (v: unknown) =>
  v == null ? '' : String(v).normalize('NFC').replace(/\r/g, '').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
const p2 = (n: number) => String(n).padStart(2, '0')
const cach = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b))

/** gan: ngày gần đó, để nhận ra ô bị Excel đảo ngày với tháng */
function ngayO(v: unknown, gan = ''): string {
  if (typeof v === 'number') {
    const t = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5)
    const [y, m, d] = [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]
    const a = `${y}-${p2(m)}-${p2(d)}`
    if (!gan || d > 12) return a
    const b = `${y}-${p2(d)}-${p2(m)}`
    return cach(b, gan) < cach(a, gan) ? b : a
  }
  const q = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(v ?? ''))
  const s = q ? `${q[3]}-${p2(+q[2])}-${p2(+q[1])}` : ''
  return laNgay(s) ? s : ''
}
function tienO(v: unknown): number | null {
  const n = typeof v === 'number' ? v : tinhTien(chu(v))
  return n == null || !Number.isFinite(n) ? null : Math.round(n * 100) / 100
}

const LOAI: [RegExp, RegExp, LoaiVe][] = [
  [/hoàn/, /HOÀN/, 'Hoàn vé'], [/đổi/, /ĐỔI/, 'Đổi vé'], [/hli/, /HÀNH LÝ/, 'Hành lý thêm'],
  [/nâng/, /NÂNG/, 'Nâng hạng'], [/ăn/, /BỮA ĂN/, 'Bữa ăn'], [/giữ chỗ/, /GIỮ CHỖ/, 'Giữ chỗ'],
]
const TEN_COT = new Map(COT.filter(c => c.sua && c.ten !== 'Ngày').map(c => [c.ten.toLowerCase(), c]))

/** File thiếu cột nào thì cột đó để trống */
const TRONG = Object.fromEntries([...TEN_COT.values()].filter(c => c.kieu !== 'ngay').map(c => [c.sua!, c.kieu === 'tien' ? null : '']))

/** Trả null khi file không phải sổ công nợ của công ty */
export function docSoCongNo(file: ArrayBuffer | Uint8Array): SoCongNo | null {
  const wb = XLSX.read(file)
  const ve: VeSo[] = []
  let boQua = 0
  let dungLoai = false
  for (const ten of wb.SheetNames) {
    const r = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[ten], { header: 1, raw: true, defval: null })
    const h = r.findIndex(x => ['hành khách', 'code', 'giá bán', 'công ty'].every(t => x.some(c => chu(c).toLowerCase() === t)))
    if (h < 0) continue
    dungLoai = true
    const dau = r[h].map(c => chu(c).toLowerCase())
    const cNgay = dau.indexOf('ngày')
    const cNhan = dau.lastIndexOf('ngày')
    let ngay = ''
    for (const x of r.slice(h + 1)) {
      const o: Record<string, string | number | null> = { ...TRONG }
      let qt = ''
      let qn = ''
      dau.forEach((t, i) => {
        if (t === 'qt') qt = chu(x[i])
        else if (t === 'qn') qn = chu(x[i])
        const c = TEN_COT.get(t)
        if (c && c.kieu !== 'ngay') o[c.sua!] = c.kieu === 'tien' ? tienO(x[i]) : chu(x[i])
      })
      if (!o.hanh_khach && !o.code) continue
      // Ô ngày gộp cho nhiều dòng thì các dòng dưới để trống, lấy theo dòng trên
      const n = cNgay >= 0 ? ngayO(x[cNgay]) : ''
      if (n && Math.abs(+n.slice(0, 4) - new Date().getFullYear()) < 3) ngay = n
      if (!o.hanh_khach || !ngay) {
        boQua++
        continue
      }
      const iDi = dau.indexOf('ngày đi')
      const iVe = dau.indexOf('ngày về')
      const ngay_di = (iDi >= 0 && ngayO(x[iDi], ngay)) || null
      const ngay_ve = (iVe >= 0 && ngayO(x[iVe], ngay_di ?? ngay)) || null

      const dauLoai = (qt || qn).toLowerCase()
      const duoi = /\s*(\([^)]*\))\s*$/.exec(String(o.chang ?? ''))?.[1].toUpperCase() ?? ''
      const chang = String(o.chang ?? '').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+/g, '').toUpperCase()
      ve.push({
        ...(o as unknown as Omit<Ve, 'id'>),
        ngay_xuat: ngay,
        loai: LOAI.find(([a, b]) => a.test(dauLoai) || b.test(duoi))?.[2] ?? 'Đã xuất',
        tuyen: qt ? 'QT' : qn ? 'QN' : tuyenCua(chang),
        hanh_khach: String(o.hanh_khach).toUpperCase(),
        code: String(o.code ?? '').toUpperCase(),
        hang: String(o.hang ?? '').toUpperCase(),
        cong_ty: chuanCongTy(String(o.cong_ty ?? '')),
        hang_ve: String(o.hang_ve ?? '').replace(/\n/g, ', '),
        chang,
        ngay_di,
        ngay_ve: ngay_ve && ngay_di && ngay_ve < ngay_di ? null : ngay_ve,
        ngay_nhan: (cNhan > cNgay && ngayO(x[cNhan], ngay)) || null,
        chuyen_bay: '',
        tre: /trễ/.test(dauLoai),
      })
    }
  }
  return dungLoai ? { ve, boQua } : null
}
