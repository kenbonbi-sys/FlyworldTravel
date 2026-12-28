// Đối chiếu vé nhân viên note với bảng kê công nợ BGT.
// Hàm thuần: nhận vé và dòng bảng kê, trả trạng thái từng vé cùng các dòng BGT chưa ai note.
import { boDau, dong, has, ngayVN, tien, type Loi, type TrangThaiDC, type Ve } from './co-ban'
import { chuanSoVe, type DongBangKe } from './bang-ke'

export type VeDoiChieu = Pick<
  Ve,
  'id' | 'ngay_xuat' | 'loai' | 'hanh_khach' | 'so_ve' | 'code' | 'chang' | 'ngay_di' | 'ngay_ve' | 'phai_tra' | 'gia_ban'
>
export type PhamVi = { tu: string; den: string }
export type KetQua = {
  /** ok: khớp, lech: khác BGT, khong: BGT không có, cho: chưa tới kỳ bảng kê, ngoai: trước kỳ bảng kê */
  trang_thai: Exclude<TrangThaiDC, '' | 'duyet'>
  loi: Loi[]
  dong: DongBangKe[]
  /** Giá phải trả và hoa hồng theo BGT, null khi chưa chắc là của vé này */
  phai_tra: number | null
  hoa_hong: number | null
}

const DANH_XUNG = /(\s+(MR|MS|MRS|MISS|MSTR|INF|CHD|ADT))+\s*$/
const chuTen = (t: string) => boDau(t).replace(/[^A-Z ]+/g, ' ').replace(/^\s*(MR|MS|MRS)\s+/, '').replace(DANH_XUNG, '')
/** Tên viết liền, không dấu, không danh xưng */
export const chuanTen = (t: string) => chuTen(t).replace(/\s+/g, '')
/** Như trên nhưng không kể thứ tự họ và tên */
const tenKhongThuTu = (t: string) => chuTen(t).trim().split(/\s+/).sort().join('')

/** NGUYEN/VAN A MR thành NGUYEN VAN A */
export const tenSach = (t: string) =>
  t.replace(/\s*\/\s*/g, ' ').replace(/\s+(MR|MS|MRS|MISS|MSTR|INF|CHD)$/, '').replace(/\s+/g, ' ').trim()
export const tenKhachBangKe = (t: string) =>
  dong(t).map(r => tenSach(r.replace(/,/g, '/').replace(/(\s+(MR|MS|MRS|MISS|MSTR))+\s*$/, ''))).filter(Boolean)

function sanBay(chang: string) {
  const t = chang.replace(/\(.*?\)/g, '').trim()
  const o: string[] = []
  if (!/^[A-Z]{3}([^A-Z]+[A-Z]{3})*[A-Z]*$/i.test(t)) return o
  for (const x of t.toUpperCase().split(/[^A-Z]+/)) if (x.length === 3 && o[o.length - 1] !== x) o.push(x)
  return o
}
export const changChuan = (chang: string) => sanBay(chang).join('-')

const namTrong = (a: string[], b: string[]) => {
  let i = 0
  for (const x of b) if (x === a[i]) i++
  return i === a.length
}
/** Cùng hành trình, kể cả khi một bên không ghi điểm nối chuyến */
function cungChang(p: string, z: string) {
  if (p === z) return true
  const a = p.split('-')
  const b = z.split('-')
  return a[0] === b[0] && a[a.length - 1] === b[b.length - 1] && a[0] !== a[a.length - 1] && (namTrong(a, b) || namTrong(b, a))
}

const coTen = (y: string, x: string) => y === x || (Math.min(x.length, y.length) >= 10 && (x.startsWith(y) || y.startsWith(x)))
const tong = <T>(a: T[], f: (x: T) => number) => a.reduce((t, x) => t + f(x), 0)
const nhom = <T>(m: Map<string, T[]>, k: string, v: T) => {
  const a = m.get(k)
  if (a) a.push(v)
  else m.set(k, [v])
}
const laHoan = (r: DongBangKe) => r.loai === 'R' || r.phai_tra < 0

/** So một vé với các dòng BGT của nó */
function soVe(b: VeDoiChieu, l: DongBangKe[], quaCode: boolean): KetQua {
  if (l.some(r => r.loai === 'V'))
    return {
      trang_thai: 'lech', dong: l, phai_tra: null, hoa_hong: null,
      loi: [{ truong: 'so_ve', nhan: 'Số vé', ghi: b.so_ve, bgt: 'BGT báo vé này đã hủy (VOID)' }],
    }
  const e: Loi[] = []
  const khach = dong(b.hanh_khach)
  const ten = khach.map(chuanTen).filter(Boolean)

  if (quaCode) {
    const so = l.map(r => r.so_ct).join('\n')
    e.push({ truong: 'so_ve', nhan: 'Số vé', ghi: b.so_ve || 'chưa ghi', bgt: so, sua: so })
  }

  const tenBgt = l.flatMap(r => r.ten_khach.split('\n'))
  const tenLa = tenBgt.filter(r => chuanTen(r) && !khach.some(p => tenKhongThuTu(p) === tenKhongThuTu(r))).map(chuanTen)
  if (tenLa.length && !tenLa.every(x => ten.some(y => coTen(y, x)))) {
    const n = tenKhachBangKe(tenBgt.join('\n')).join('\n')
    e.push({ truong: 'hanh_khach', nhan: 'Tên khách', ghi: b.hanh_khach, bgt: n, sua: n })
  } else if (l.length === 1 && l[0].so_khach > 1 && ten.length !== l[0].so_khach)
    e.push({ truong: 'hanh_khach', nhan: 'Tên khách', ghi: `${ten.length} khách`, bgt: `BGT ghi ${l[0].so_khach} khách` })

  const code = [...new Set(l.map(r => r.code).filter(Boolean))]
  const codeVe = b.code.toUpperCase()
  if (code.length && !code.some(x => x === codeVe || (codeVe.length === 6 && x.includes(codeVe))))
    e.push({ truong: 'code', nhan: 'Code', ghi: b.code, bgt: code.join(', '), sua: code.length === 1 ? code[0] : undefined })

  const ngay = [...new Set(l.map(r => r.ngay).filter(Boolean))]
  if (ngay.length && !ngay.includes(b.ngay_xuat))
    e.unshift({ truong: 'ngay_xuat', nhan: 'Ngày xuất', ghi: ngayVN(b.ngay_xuat) || 'chưa ghi', bgt: ngay.map(ngayVN).join(', '), sua: ngay[0] })

  const coChang = l.find(r => r.chang)
  const p = changChuan(b.chang)
  if (coChang && p && !cungChang(p, coChang.chang))
    e.push({ truong: 'chang', nhan: 'Chặng', ghi: b.chang, bgt: coChang.chang, sua: coChang.chang })

  const bay = [...new Set(l.flatMap(r => r.ngay_bay))]
  const chac = l.some(r => r.chac_ngay)
  const xep = [...bay].sort()
  if (bay.length && b.ngay_di && !bay.includes(b.ngay_di))
    e.push({ truong: 'ngay_di', nhan: 'Ngày đi', ghi: ngayVN(b.ngay_di), bgt: bay.map(ngayVN).join(', ') + (chac ? '' : ' (theo ghi chú BGT)'), sua: xep[0] })
  if (chac && bay.length > 1 && b.ngay_ve && !bay.includes(b.ngay_ve))
    e.push({ truong: 'ngay_ve', nhan: 'Ngày về', ghi: ngayVN(b.ngay_ve), bgt: bay.map(ngayVN).join(', '), sua: xep[xep.length - 1] })

  const phai_tra = tong(l, r => r.phai_tra)
  const hoa_hong = tong(l, r => r.hoa_hong)
  if (b.phai_tra != null && Math.abs(b.phai_tra - phai_tra) > 1)
    e.push({ truong: 'phai_tra', nhan: 'Phải trả BGT', ghi: tien(b.phai_tra), bgt: tien(phai_tra), sua: String(phai_tra) })
  return { trang_thai: e.length ? 'lech' : 'ok', loi: e, dong: l, phai_tra, hoa_hong }
}

export function doiChieu(ves: VeDoiChieu[], bangKe: DongBangKe[], phamVi: PhamVi) {
  const theoSo = new Map<string, DongBangKe[]>()
  const theoTen = new Map<string, DongBangKe[]>()
  for (const r of bangKe) {
    const h = laHoan(r) ? 'R' : ''
    nhom(theoSo, h + r.so_ct, r)
    if (r.loai !== 'V' && r.code) nhom(theoTen, h + r.code + chuanTen(r.ten_khach.split('\n')[0]), r)
  }

  const daDung = new Set<number>()
  const kq = new Map<number, KetQua>()
  // Một dòng BGT chỉ thuộc một vé. Nhiều dòng cùng số thì ưu tiên dòng đúng giá, rồi tới dòng chưa hủy
  const lay = (a: DongBangKe[] | undefined, b: VeDoiChieu) => {
    const l = (a ?? []).filter(r => !daDung.has(r.id))
    if (!l.length) return null
    return (
      l.find(r => r.loai !== 'V' && b.phai_tra != null && r.phai_tra === b.phai_tra) ?? l.find(r => r.loai !== 'V') ?? l[0]
    )
  }

  const xep = [...ves].sort((a, b) => a.ngay_xuat.localeCompare(b.ngay_xuat) || a.id - b.id)
  const conLai: { b: VeDoiChieu; h: string; so: string[] }[] = []

  // Lượt 1: khớp theo số vé
  for (const b of xep) {
    const tra = b.phai_tra ?? 0
    const ban = b.gia_ban ?? 0
    const h = tra < 0 || ban < 0 || (b.loai === 'Hoàn vé' && !(ban > 0 && tra > 0)) ? 'R' : ''
    const so = [...new Set(b.so_ve.split('\n').map(chuanSoVe).filter(Boolean))]
    const l: DongBangKe[] = []
    for (const d of so) {
      const r = lay(theoSo.get(h + d), b)
      if (r) {
        l.push(r)
        daDung.add(r.id)
      }
    }
    if (!l.length) {
      conLai.push({ b, h, so })
      continue
    }
    const o = soVe(b, l, false)
    if (l.length < so.length) {
      o.loi.push({ truong: 'so_ve', nhan: 'Số vé', ghi: b.so_ve, bgt: `BGT chỉ có ${l.map(r => r.so_ct).join(', ')}` })
      o.trang_thai = 'lech'
    }
    kq.set(b.id, o)
  }

  // Lượt 2: vé chưa khớp thì tìm theo code và tên khách, hoặc dùng chung dòng với vé khác
  const chung = new Map<DongBangKe, VeDoiChieu[]>()
  for (const { b, h, so } of conLai) {
    const l: DongBangKe[] = []
    for (const n of b.code ? dong(b.hanh_khach).map(chuanTen).filter(Boolean) : []) {
      const r = lay(theoTen.get(h + b.code.toUpperCase() + n), b)
      if (r) {
        l.push(r)
        daDung.add(r.id)
      }
    }
    if (l.length) {
      kq.set(b.id, soVe(b, l, true))
      continue
    }
    const r = so.flatMap(d => theoSo.get(h + d) ?? []).find(r => r.loai !== 'V')
    if (r) {
      chung.set(r, [...(chung.get(r) ?? []), b])
      kq.set(b.id, soVe(b, [r], false))
      continue
    }
    kq.set(b.id, {
      trang_thai: b.loai === 'Giữ chỗ' || b.ngay_xuat > phamVi.den ? 'cho' : b.ngay_xuat < phamVi.tu ? 'ngoai' : 'khong',
      loi: [], dong: [], phai_tra: null, hoa_hong: null,
    })
  }

  // Một dòng BGT tính chung cho nhiều vé: so tổng tiền, chưa ghi giá thì chia theo số khách
  const ghiTrung = new Map<number, number>()
  for (const [r, them] of chung) {
    const la = new Set(them.map(b => b.id))
    const m = [...xep.filter(b => !la.has(b.id) && kq.get(b.id)?.dong.includes(r)), ...them]
    const theoKhach = new Map<string, VeDoiChieu[]>()
    for (const b of m) for (const n of dong(b.hanh_khach).map(chuanTen).filter(Boolean)) nhom(theoKhach, n, b)
    const lap = new Set([...theoKhach.values()].filter(x => x.length > 1).flat())
    for (const b of lap) ghiTrung.set(b.id, lap.size)

    if (m.every(b => b.phai_tra == null)) {
      const sk = m.map(b => Math.max(1, dong(b.hanh_khach).length))
      const tongKhach = tong(sk, x => x)
      let a = 0
      let hh = 0
      m.forEach((b, i) => {
        const o = kq.get(b.id)!
        const cuoi = i === m.length - 1
        o.phai_tra = cuoi ? r.phai_tra - a : Math.round((r.phai_tra * sk[i]) / tongKhach)
        o.hoa_hong = cuoi ? r.hoa_hong - hh : Math.round((r.hoa_hong * sk[i]) / tongKhach)
        a += o.phai_tra
        hh += o.hoa_hong
        o.loi = o.loi.filter(x => x.truong !== 'phai_tra' && x.truong !== 'hanh_khach')
        o.trang_thai = o.loi.length ? 'lech' : 'ok'
      })
      continue
    }
    const duGia = m.every(b => b.phai_tra != null)
    const t = tong(m, b => b.phai_tra ?? 0)
    for (const b of m) {
      const o = kq.get(b.id)!
      o.phai_tra = o.hoa_hong = null
      o.loi = o.loi.filter(x => x.truong !== 'phai_tra' && x.truong !== 'hanh_khach')
      if (!duGia || Math.abs(t - r.phai_tra) > 1)
        o.loi.push({
          truong: 'phai_tra', nhan: 'Phải trả BGT', ghi: has(b.phai_tra) ? tien(b.phai_tra) : 'chưa ghi',
          bgt: `BGT tính chung ${m.length} dòng cùng số vé là ${tien(r.phai_tra)}`,
        })
      o.trang_thai = o.loi.length ? 'lech' : 'ok'
    }
  }
  for (const [id, n] of ghiTrung) {
    const o = kq.get(id)!
    o.loi.push({ truong: 'trung', nhan: 'Ghi trùng', ghi: `${n} dòng cùng khách, cùng số vé`, bgt: 'chỉ có 1 vé' })
    o.trang_thai = 'lech'
    o.phai_tra = o.hoa_hong = null
  }

  // Thiếu số vé thì tiền chưa đủ, không lấy giá từ bảng kê
  for (const o of kq.values()) if (o.loi.some(e => e.bgt.startsWith('BGT chỉ có'))) o.phai_tra = o.hoa_hong = null

  return { kq, daDung, chuaNote: bangKe.filter(r => r.loai !== 'V' && !daDung.has(r.id) && r.phai_tra !== 0) }
}

/** Chữ ký của khác biệt. Đã duyệt mà sau đó BGT đổi số thì chữ ký khác đi, phải duyệt lại */
export const chuKy = (o: Pick<KetQua, 'trang_thai' | 'loi'>) =>
  o.trang_thai === 'khong' ? 'khong' : o.loi.map(e => `${e.truong}:${e.ghi}>${e.bgt}`).join('|')

/** Câu tả khác biệt để hiện dưới vé */
export const taLoi = (e: Loi) =>
  e.truong === 'trung' ? `${e.nhan}: ${e.ghi}` : /^BGT /.test(e.bgt) ? `${e.nhan}: ${e.bgt}` : `${e.nhan}: BGT ghi ${e.bgt.replace(/\n/g, ', ')}`
