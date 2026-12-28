// Đọc note nhân viên dán vào: dòng đầu "CÔNG TY - người đặt - giá (tên mình)", bên dưới là đoạn vé BGT.
// Cũng đọc được cả trang booking chép từ web BGT. Hàm thuần, mọi dữ liệu cũ đưa vào qua NguCanh.
import {
  LOAI_VE, RE_HCM, RE_LO, boDau, chuanCongTy, congNgay, docSo, dong, has, ngayVN, tien, tinhTien, tuyenCua,
  type LoaiVe, type Ve,
} from './co-ban'
import { chuanSoVe, type DongBangKe } from './bang-ke'
import { changChuan, tenSach } from './doi-chieu'

export type VeCu = Pick<
  Ve,
  'id' | 'ngay_xuat' | 'loai' | 'code' | 'hanh_khach' | 'so_ve' | 'hang' | 'chang' | 'ngay_di' | 'ngay_ve' | 'chuyen_bay' | 'cong_ty' | 'phong' | 'nguoi_dat' | 'tau'
>
export type NguCanh = {
  homNay: string
  congTy: string[]
  nguoiDat: string[]
  tau: string[]
  phong: string[]
  /** Tên các khách đã từng bay, để nhận ra tên trong đoạn chữ tự do */
  tenKhach: string[]
  /** Vé cũ có code xuất hiện trong đoạn dán */
  veCu: VeCu[]
  /** Dòng bảng kê BGT có số vé xuất hiện trong đoạn dán */
  dongBgt: DongBangKe[]
}

type O = Partial<Record<Exclude<keyof Ve, 'id' | 'tuyen'>, string | number>>
export type NoteDoc = O & {
  /** Tách mỗi khách một dòng, giá là giá một khách */
  tach?: boolean
}
type Bay = { cho?: string; so: string; tu: string; den: string; ngay: string; t1: string; t2: string }

const DANH_XUNG = /\s+(MR|MS|MRS|MISS|MSTR|INF|CHD)$/
const THANG = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
const p2 = (n: number | string) => String(n).padStart(2, '0')
const isoTu = (t: string) => t.split('/').reverse().join('-')
const soCo = (t: string) => +t.replace(/,/g, '')
const la = (x: string | number | undefined) => String(x ?? '')
const RE_CODE = /^(?=.*[A-Z])[A-Z0-9]{6}$/
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const hoaDau = (t: string) => t.toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase())

// ───────── Hạng vé ─────────

const GIA_RE = ['VJ', 'VZ', 'FD', 'AK', 'QZ', 'Z2', 'D7', '9C', '5J', 'TR', 'VU', 'ID']
/** Chữ hạng đặt chỗ thành hạng vé. Vietnam Airlines theo cách ghi trong file công nợ: W Z U là Deluxe, J C D I là Business */
function hangMotChang(x: Bay) {
  const h = x.so.slice(0, 2)
  const c = x.cho
  if (!c) return ''
  if (h === 'VN') return 'JCDI'.includes(c) ? 'Business' : 'WZU'.includes(c) ? 'Deluxe' : 'Economy'
  if (['FD', 'AK', 'QZ', 'Z2', '9C', '5J'].includes(h)) return 'Economy'
  if (GIA_RE.includes(h)) return 'YBMHKLQVNSTXGERUOAWPZ'.includes(c) ? 'Economy' : ''
  if ('JCDI'.includes(c)) return 'Business'
  if (h === 'SQ' && 'STPRL'.includes(c)) return ''
  return 'YBMHKLQVNSTXG'.includes(c) ? 'Economy' : ''
}
function hangVe(l: Bay[], luotVe: number) {
  const h = l.map(hangMotChang)
  if (!h.length || h.some(x => !x)) return ''
  const g = (a: string[]) => [...new Set(a)].join('/')
  if (new Set(h).size === 1) return h[0]
  if (!luotVe) return g(h)
  const di = g(h.slice(0, luotVe))
  const ve = g(h.slice(luotVe))
  return di === ve ? g(h) : `Đi: ${di}, Về: ${ve}`
}

/** Gộp các chặng bay thành một vé */
function ghepVe(l: Bay[], x: O): O {
  const doan: string[] = []
  l.forEach((s, i) => {
    if (i && l[i - 1].den === s.tu) doan[doan.length - 1] += `-${s.den}`
    else doan.push(`${s.tu}-${s.den}`)
  })
  let luotVe = 0
  let ngay_ve = ''
  if (l.length > 1 && l[0].tu === l[l.length - 1].den) {
    // Khứ hồi: lượt về bắt đầu sau khoảng nghỉ dài nhất
    const luc = (s: Bay) => new Date(`${s.ngay}T${s.t1}`).getTime()
    let g = -1
    for (let i = 1; i < l.length; i++) {
      const w = luc(l[i]) - luc(l[i - 1])
      if (w > g) {
        g = w
        ngay_ve = l[i].ngay
        luotVe = i
      }
    }
  }
  return {
    hang: l[0] ? l[0].so.slice(0, 2) : '',
    chang: doan.join('/'),
    ngay_di: l[0]?.ngay ?? '',
    ngay_ve,
    chuyen_bay: l.map(s => `${s.so} ${ngayVN(s.ngay)} ${s.t1}-${s.t2}`).join(', '),
    hang_ve: hangVe(l, luotVe),
    ...x,
  }
}

// ───────── Trang booking chép từ web BGT ─────────

const loaiTuTrangThai = (t: string): LoaiVe | '' =>
  /HỦY|HUỶ|HẾT HẠN/.test(t) ? '' : /THANH TOÁN|XUẤT/.test(t) ? 'Đã xuất' : 'Giữ chỗ'

export function docBookingBgt(chu: string, homNay: string): O[] {
  const L = chu.normalize('NFC').split(/[\n\t]+/).map(s => s.replace(/\u00a0/g, ' ').trim()).filter(Boolean)
  const khachTrong = (a: string[]) => a.filter(s => /^[A-Z][A-Z /]+$/.test(s) && DANH_XUNG.test(s)).map(tenSach)

  // Trang chi tiết một booking
  if (L.some(s => s.startsWith('Tổng chi phí')) || L.some(s => /^CHUYẾN BAY #1/.test(s))) {
    const vt = (t: string) => L.findIndex(s => s.startsWith(t))
    const st = vt('Trạng thái')
    const trangThai = (L[st] ?? '').slice(11).trim() || L[st + 1] || ''
    const code = L.slice(Math.max(0, st - 9), st).find(s => RE_CODE.test(s)) ?? ''
    const bay: Bay[] = []
    L.forEach((s, i) => {
      if (!/^CHUYẾN BAY #/.test(s)) return
      for (let j = i + 1; j < L.length && !/^Tình trạng chỗ|^CHUYẾN BAY #/.test(L[j]); j++) {
        if (!/^[A-Z0-9]{2}\d{1,4}$/.test(L[j])) continue
        const w = L.slice(j + 1, j + 12).filter(q => /^[A-Z]{3}$|^\d\d:\d\d$|^\d\d\/\d\d\/\d{4}$/.test(q))
        if (w.length >= 6) bay.push({ so: L[j], tu: w[0], t1: w[1], ngay: isoTu(w[2]), den: w[3], t2: w[4] })
      }
    })
    const a = vt('Chi tiết hành khách')
    const z = vt('Chi tiết giá')
    const P = L.slice(a + 1, z > a ? z : undefined)
    const dat = (L[vt('Ngày đặt chỗ')] ?? '').match(/\d\d\/\d\d\/\d{4}/)
    const hanhLy = L[vt('Hành lý ký gửi') + 1] ?? ''
    return [
      ghepVe(bay, {
        code,
        ngay_xuat: dat ? isoTu(dat[0]) : homNay,
        booker: '',
        hanh_khach: [...new Set(khachTrong(P))].join('\n'),
        so_ve: [...new Set(P.join(' ').match(/\b\d{3}-?\d{10}\b/g) ?? [])].join('\n'),
        loai: loaiTuTrangThai(trangThai),
        ghi_chu: /^\d+ ?kg$/i.test(hanhLy) ? `Ký gửi ${hanhLy}` : '',
      }),
    ]
  }

  // Trang danh sách nhiều booking, đánh số từ 1
  const dau: number[] = []
  L.forEach((s, i) => {
    if (/^\d{1,4}$/.test(s) && /^(?=.*[A-Z])[A-Z0-9_]{2,8}$/.test(L[i + 1] ?? '') && (!dau.length || +s === +L[dau[dau.length - 1]] + 1)) dau.push(i)
  })
  const out: O[] = []
  dau.forEach((i, k) => {
    const R = L.slice(i + 1, dau[k + 1])
    const st = R.findIndex(t => /^(ĐÃ|GIỮ|CHỜ|HẾT|ĐANG|CHƯA) /.test(t))
    if (st < 0) return
    const code = R.slice(1, st).find(s => RE_CODE.test(s))
    if (!code) return
    const han = `${R[st]} ${R[st + 1] ?? ''}`.match(/\((\d\d:\d\d) (\d\d\/\d\d\/\d{4})\)/)
    const di = R.findIndex((s, j) => j > st && /^\d\d\/\d\d\/\d{4}$/.test(s))
    const ngay_xuat = di > 0 ? isoTu(R[di]) : homNay
    const bay: Bay[] = []
    for (const s of R) {
      const m = /^\d+ ([A-Z0-9]{2}\d{1,4}) ([A-Z]) (\d\d)([A-Z]{3}) ([A-Z]{3})([A-Z]{3}) (\d\d)(\d\d) (\d\d)(\d\d)/.exec(s)
      if (!m) continue
      let y = +ngay_xuat.slice(0, 4)
      const md = `${p2(THANG.indexOf(m[4]) + 1)}-${m[3]}`
      if (`${y}-${md}` < ngay_xuat) y++
      bay.push({ cho: m[2], so: m[1], tu: m[5], den: m[6], ngay: `${y}-${md}`, t1: `${m[7]}:${m[8]}`, t2: `${m[9]}:${m[10]}` })
    }
    const loai = loaiTuTrangThai(R[st])
    out.push(
      ghepVe(bay, {
        code, ngay_xuat, loai,
        booker: di > 0 && /^[\w.]+$/.test(R[di + 1] ?? '') ? R[di + 1] : '',
        hanh_khach: khachTrong(R).join('\n'),
        so_ve: '',
        ghi_chu: loai === 'Giữ chỗ' && han ? `Giữ đến ${han[1]} ${han[2]}` : '',
      }),
    )
  })
  return out
}

/** Các dòng chuyến bay kiểu GDS: VN 253 Y 05DEC 6 SGNHAN HK1 0900 1110 */
function chuyenGds(R: string[], homNay: string) {
  const bay: Bay[] = []
  for (const s of R) {
    const m = /([A-Z0-9]{2})\s?(\d{1,4}) [A-Z] (\d\d)([A-Z]{3})(?: \d)? ([A-Z]{3})([A-Z]{3}) (?:.*? )?[A-Z]?(\d\d)(\d\d) (\d\d)(\d\d)(?!\d)/.exec(s)
    if (!m || !THANG.includes(m[4])) continue
    const md = `${p2(THANG.indexOf(m[4]) + 1)}-${m[3]}`
    let y = +homNay.slice(0, 4)
    if (Date.parse(homNay) - Date.parse(`${y}-${md}`) > 60 * 864e5) y++
    bay.push({
      cho: /[A-Z0-9]{2}\s?\d{1,4} ([A-Z]) \d\d[A-Z]{3}/.exec(s)?.[1],
      so: m[1] + m[2], tu: m[5], den: m[6], ngay: `${y}-${md}`, t1: `${m[7]}:${m[8]}`, t2: `${m[9]}:${m[10]}`,
    })
  }
  return bay
}

// ───────── Dòng đầu của note ─────────

/** Giá trong note: nội địa là tiền Việt (11.220 = 11,220,000), quốc tế là USD, thêm đ thì là tiền Việt */
export function docGia(t: string, donVi: string | undefined, chang: string | undefined): { gia_ban?: number; gia_usd?: number } {
  const v = docSo(t.replace(/[.,]$/, ''))
  const noiDia = !!chang && tuyenCua(chang) === 'QN'
  if (!Number.isFinite(v)) return {}
  if (!v) return { gia_ban: 0 }
  if (/usd|\$/i.test(donVi ?? '')) return { gia_usd: v }
  if (v >= 100000) return { gia_ban: v }
  if (/vnd|đ|k|tr/i.test(donVi ?? '') || noiDia || v >= 4000) return { gia_ban: Math.round(v < 1000 && v % 1 ? v * 1e6 : v * 1000) }
  return { gia_usd: v }
}

// Công ty hay gặp, để nhận ra ngay cả khi chưa có vé nào
const CONG_TY_QUEN = ['PVEP HCM', 'ĐỐI NGOẠI PVEP', 'PVEP', 'POC', 'YVOIRE', 'PFG', 'VNL', 'KLQ', 'KLS', 'KLT', 'KLE', 'KLHAN', 'CÂY XANH', 'SÔNG LAM', 'PVI', 'PPL', 'XCONS']

const LOAI_DAU: [RegExp, LoaiVe][] = [
  [/^đổi( vé)?/i, 'Đổi vé'], [/^hoàn( vé)?/i, 'Hoàn vé'], [/^(hli|hành lý( thêm)?)/i, 'Hành lý thêm'], [/^nâng hạng/i, 'Nâng hạng'],
  [/^bữa ăn/i, 'Bữa ăn'], [/^giữ chỗ/i, 'Giữ chỗ'], [/^xuất( vé)?/i, 'Đã xuất'],
]
// Loại vé ghi ở giữa dòng: PVEP - đổi vé - 1.490 (Trang), kèm được số kg, hạng vé
const SAU = '(?=\\s*(?:[-–,+(]|\\d|$))'
const LOAI_GIUA = (
  [
    ['Đổi vé', '(?:phí )?(?:đổi|doi) (?:vé|ve|ngày|ngay|giờ|gio|chuyến|chuyen|tên|ten|hành trình)', 'đổi|doi', ''],
    ['Hoàn vé', '(?:hoàn|hoan) (?:vé|ve)', 'hoàn|refund', ''],
    ['Hành lý thêm', '(?:mua |thêm |phí )?(?:hành lý|hành lí|hanh ly)(?: thêm| ký gửi)?|hli', 'hl|bag|kg', '(?:\\s*(\\d+\\s*(?:kg|kí|ký|kiện)))?'],
    ['Nâng hạng', '(?:nâng|nang) (?:hạng|hang|cấp)', 'nâng|upgrade', '(?:\\s+(?:lên )?(thương gia|business|phổ thông đặc biệt|premium|deluxe|skyboss|[A-Z](?![\\p{L}])))?'],
    ['Bữa ăn', '(?:bữa|suất|đặt|phí) ăn|bua an|suat an', 'ăn|meal', ''],
  ] as const
).map(([loai, dai, ngan, sau]) => ({
  loai: loai as LoaiVe,
  re: new RegExp(`(?:(^|[-–,+]\\s*|\\s)(?:${dai})|(^|[-–,+]\\s*)(?:${ngan}))${sau}${SAU}`, 'iu'),
}))

function timLoai(q: string) {
  let b: { loai: LoaiVe; m: RegExpExecArray } | null = null
  for (const { loai, re } of LOAI_GIUA) {
    const m = re.exec(q)
    if (m && (!b || m.index < b.m.index)) b = { loai, m }
  }
  if (!b) return null
  const { m } = b
  const con = `${q.slice(0, m.index)} - ${q.slice(m.index + m[0].length)}`
  return {
    loai: b.loai,
    them: m[3] ?? '',
    con: con.replace(/(\s*[-–,]\s*){2,}/g, ' - ').replace(/^\s*[-–,]\s*|\s*[-–,]\s*$/g, '').trim(),
  }
}
const tenHang = (t: string) =>
  /thương gia|business|^c$|skyboss/i.test(t) ? 'Business' : /đặc biệt|premium/i.test(t) ? 'Premium' : /deluxe/i.test(t) ? 'Deluxe' : t.toUpperCase()

const RE_GOP = /[-–,]?\s*(?:đã\s*)?(?:gộp|gop)(?:\s*(?:vé|ve|giá))?\s*$/iu
const RE_PHI = /[-–,+]?\s*(?:phí|phi)\s*(hoàn|hoan|đổi|doi)?(?:\s*(?:vé|ve))?\s*:?\s*(\d[\d.,]*)\s*(usd|\$|vnd|đ|k|tr)?(?=\s*(?:[-–,(]|$))/iu
const RE_CO = /^(công ty|cty|hdc|haduco)(?!\p{L})/iu
const RE_GIA = /(?:[-–:]\s*(tổng)?\s*(\d[\d.,]*)\s*(usd|\$|vnd|đ|k|tr)?|\s(tổng)?\s*(\d[\d.,]*)\s*(usd|\$|vnd|đ))\s*(?:\/\s*khách|mỗi khách|1 khách)?\s*$/i

const boLoaiDau = (x: string) => {
  for (const [r] of LOAI_DAU) if (r.test(x) && !/^\p{L}/u.test(x.replace(r, ''))) return x.replace(r, '').replace(/^\s*[-–:]?\s*/, '')
  return x
}

/** Dòng này có phải dòng đầu của một note không */
export function laDongDau(dongChu: string) {
  const x = dongChu.trim()
  if (RE_CO.test(boLoaiDau(x))) return true
  const khongNgoac = x.replace(/\([^)]*\)/g, ' ').trim()
  const z = /hoàn|hoan/i.test(khongNgoac) ? khongNgoac.replace(RE_PHI, ' ').trim() : khongNgoac
  const k = timLoai(z)
  if (
    k && /[-–]/.test(z) && k.con && !/\d{9}/.test(x) && !/^(mã|code|pnr|booking|ngày|hành khách|trạng)/i.test(x) &&
    !/^\W*$/.test(k.con) && (RE_GOP.test(k.con) || RE_GIA.test(k.con))
  )
    return true
  return (
    RE_GIA.test(khongNgoac) && !/\d{9}/.test(x) &&
    !/^(mã|code|pnr|booking|ngày|giá|tỉ|tỷ|tổng|số|sdt|hành|trạng|noshow|\d)/i.test(x) && (/[-–]/.test(x) || /\d[.,]\d{3}/.test(x))
  )
}

function docDongDau(x: string, chang: string | undefined, nc: NguCanh): O & { tong?: boolean } {
  const o: O & { tong?: boolean } = {}
  let q = x.trim()
  const b = /\(\s*([\p{L} ]+?)\s*\)/u.exec(q)
  if (b) o.booker = hoaDau(b[1])
  q = q.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()

  for (const [r, loai] of LOAI_DAU)
    if (r.test(q) && boLoaiDau(q) !== q) {
      o.loai = loai
      break
    }
  q = boLoaiDau(q)

  const phi = RE_PHI.exec(q)
  if (phi && /hoàn|hoan/i.test(q)) {
    const g = docGia(phi[2], phi[3], chang)
    o.ghi_chu = `phí hoàn ${g.gia_ban ? tien(g.gia_ban) : `${g.gia_usd}$`}`
    q = `${q.slice(0, phi.index)} ${q.slice(phi.index + phi[0].length)}`.trim()
    if (!RE_GIA.test(q)) o.loai = 'Hoàn vé'
  }
  const lg = timLoai(q)
  if (lg) {
    o.loai = lg.loai
    q = lg.con
    if (lg.them) {
      if (lg.loai === 'Nâng hạng') o.hang_ve = tenHang(lg.them)
      else o.ghi_chu = lg.them.replace(/\s+/g, '').toLowerCase()
    }
  }
  if (RE_GOP.test(q)) {
    o.gia_ban = 0
    o.ghi_chu = [o.ghi_chu, 'gộp vé, ko xuất hđ'].filter(Boolean).join(', ')
    q = q.replace(RE_GOP, '').trim()
  }
  q = q.replace(/^(công ty|cty)\s*:?\s*/i, '')

  const n = o.gia_ban === 0 ? null : RE_GIA.exec(q)
  if (n) {
    Object.assign(o, docGia(n[2] || n[5], n[3] || n[6], chang))
    o.tong = !!(n[1] || n[4])
    q = q.slice(0, n.index)
  }
  q = q.replace(/[\s\-–:]+$/, '')

  // Phần còn lại: công ty, rồi tàu, phòng, người đặt
  const hdc = /^(?:hdc|haduco)(?:\s*[- ]\s*(vp|tv|office|crew)(?!\p{L}))?/iu.exec(q)
  let phan: string[]
  const quen = hdc ? null : tachCongTy(q.normalize('NFC'), nc)
  if (hdc) {
    o.cong_ty = 'HADUCO'
    if (hdc[1]) o.phong = /vp|office/i.test(hdc[1]) ? 'OFFICE' : 'CREW'
    phan = q.slice(hdc[0].length).split(/[-–]/)
  } else if (quen) {
    o.cong_ty = quen[0]
    phan = quen[1].split(/[-–]/)
  } else {
    phan = q.split(/\s+[-–]\s*|\s*[-–]\s+/)
    const c = (phan.shift() ?? '').trim()
    o.cong_ty = nc.congTy.find(t => boDau(t) === boDau(c)) ?? c.toUpperCase()
  }

  const gon = (t: string) => boDau(t).replace(/^(MR|MS|MRS)\.?\s+/, '').replace(/[^A-Z0-9]/g, '')
  const tim = (ds: string[], t: string) => ds.find(z => boDau(z) === boDau(t)) ?? ds.find(z => gon(z) === gon(t))
  for (let t of phan) {
    t = t.trim()
    if (!t) continue
    if (/^l[ôo]\s*\d{1,3}$/iu.test(t)) {
      o.cong_ty = chuanCongTy(t)
      continue
    }
    const z = /^(HD|SMD) ?(\d{1,3})(?!\d)\s*/i.exec(t)
    if (z) {
      o.tau = `${z[1].toUpperCase()} ${z[2]}`
      t = t.slice(z[0].length).trim()
      if (!t) continue
    }
    if (/^(mr|ms|mrs)(?!\p{L})/iu.test(t)) o.nguoi_dat = tim(nc.nguoiDat, t) ?? hoaDau(t)
    else {
      const tau = tim(nc.tau, t)
      const phong = tau ? undefined : tim(nc.phong, t)
      if (tau) o.tau = tau
      else if (phong) o.phong = phong
      else o.nguoi_dat = tim(nc.nguoiDat, t) ?? hoaDau(t)
    }
  }
  return o
}

function tachCongTy(q: string, nc: NguCanh): [string, string] | null {
  const l = RE_LO.exec(q)
  if (l && /^([-–]|$|\p{L})/u.test(q.slice(l[0].length))) return [`LÔ ${+l[1]}`, q.slice(l[0].length)]
  const h = RE_HCM.exec(q)
  if (h) return ['PVEP HCM', q.slice(h[0].length)]
  for (const c of [...new Set([...nc.congTy, ...CONG_TY_QUEN])].sort((a, b) => b.length - a.length))
    if (boDau(q).startsWith(boDau(c)) && /^\s*([-–]|$)/.test(q.slice(c.length))) return [c, q.slice(c.length)]
  return null
}

// ───────── Cả đoạn note ─────────

const HANG_TREN_CHU = 'VN|VJ|QH|VU|9G|AK|FD|SQ|TR|MH|EK|EY|QR|AF|KE|OZ|BI|CX|MU|CZ|TK|JL|NH|TG'
// Hãng giá rẻ không có số vé, dùng code thay
const HANG_DUNG_CODE = ['VJ', 'FD', 'AK', 'D7', 'QZ', 'Z2', 'VZ', 'VU', 'ID', '9C', '5J']

/** Các chuỗi 6 ký tự có thể là code, dùng để tìm trước vé cũ trong database */
export const codeTrongChu = (t: string) => [...new Set(t.normalize('NFC').toUpperCase().match(/(?<![\p{L}\d])[A-Z0-9]{6}(?![\p{L}\d])/gu) ?? [])]
export const soVeTrongChu = (t: string) => [...new Set((t.match(/(?<!\d)\d{3}-?\d{10}(?!\d)/g) ?? []).map(chuanSoVe))]

export function docNote(t: string, nc: NguCanh): NoteDoc {
  const T = t.normalize('NFC')
  const W = T.toUpperCase()
  const L = W.split(/[\n\t]+/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const LW = W.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const LT = T.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const o: O & { tong?: boolean } = {}

  // Chặng, ngày bay
  const bay = chuyenGds(L, nc.homNay)
  if (bay.length) Object.assign(o, ghepVe(bay, {}))
  const hangTheoChang = o.hang_ve
  const than = W.split('\n').filter(x => !laDongDau(x)).join('\n')
  const r = /(?<![\p{L}])[A-Z]{3}(?:\s?-\s?[A-Z]{3})+(?![\p{L}])/u.exec(than)
  if (!o.chang && r) o.chang = r[0].replace(/\s/g, '')
  if (!o.ngay_di) {
    const d = [...W.matchAll(/(?<!\d)(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?!\d)/g)]
      .filter(m => +m[2] <= 12 && +m[1] <= 31)
      .map(m => {
        const y = m[3] || nc.homNay.slice(0, 4)
        const x = `${y}-${p2(m[2])}-${p2(m[1])}`
        return !m[3] && x < congNgay(nc.homNay, -60) ? `${+y + 1}${x.slice(4)}` : x
      })
    if (d[0]) o.ngay_di = d[0]
    if (d[1] && d[1] >= d[0]) o.ngay_ve = d[1]
  }

  // Vé gốc: đổi, hoàn, mua thêm thường chỉ ghi code
  const ma6 = codeTrongChu(t)
  const goc = nc.veCu
    .filter(b => b.code && ma6.includes(b.code))
    .sort((a, b) => Number(b.loai === 'Đã xuất') - Number(a.loai === 'Đã xuất') || b.id - a.id)[0]
  if (goc && !o.chang) for (const k of ['hang', 'chang', 'ngay_di', 'ngay_ve', 'chuyen_bay'] as const) o[k] = goc[k] ?? ''

  // Dòng đầu: công ty, người đặt, giá
  const congTy = [...nc.congTy].sort((a, b) => b.length - a.length)
  const dau = LT.find(laDongDau) ?? ''
  const dauHoa = dau.toUpperCase()
  if (dau) Object.assign(o, docDongDau(dau, la(o.chang) || undefined, nc))
  if (!o.cong_ty) o.cong_ty = congTy.find(c => new RegExp(`(?<![\\p{L}\\d])${esc(c.toUpperCase())}(?![\\p{L}\\d])`, 'u').test(dauHoa || W)) ?? ''
  if (!o.phong) o.phong = /\bCREW\b/.test(W) ? 'CREW' : /\bOFFICE\b/.test(W) ? 'OFFICE' : ''
  const tg = /T[ỈỶ] GIÁ\s*:?\s*([\d.,]+)/.exec(W)
  if (tg) o.ti_gia = tg[1].replace(/[.,]$/, '')
  const tau = /\b(HD|SMD) ?(\d{1,3})\b/.exec(W)
  if (tau && !o.tau) o.tau = `${tau[1]} ${tau[2]}`

  // Số vé
  const muaThem = ['Hành lý thêm', 'Nâng hạng', 'Bữa ăn'].includes(la(o.loai))
  const soTrong = (l: string[]) => [...new Set(l.join('\n').match(/(?<!\d)\d{3}-?\d{10}(?!\d)/g) ?? [])]
  const dongVe = LW.filter(x => !/^(\d+ )?FO /.test(x))
  const dongEmd = dongVe.filter(x => /\/DT|\bEMD\b/.test(x))
  const soVe = muaThem && soTrong(dongEmd).length ? soTrong(dongEmd) : soTrong(dongVe.filter(x => !dongEmd.includes(x)))
  o.so_ve = soVe.join('\n').replace(/-/g, '')

  // Code
  const k = /(?:BOOKING ID|CODE|PNR|MÃ ĐẶT CHỖ|MÃ)\s*:?\s*([A-Z0-9]{6})(?![A-Z0-9])/.exec(W)
  const sau = (W.match(/(?<![\p{L}\d])[A-Z0-9]{6}(?![\p{L}\d])/gu) ?? []).filter(
    x => !/^\d+$/.test(x) && x !== 'OFFICE' && x !== la(o.cong_ty).toUpperCase(),
  )
  o.code = k ? k[1] : (sau.find(x => /\d/.test(x)) ?? '')

  o.hanh_khach = timKhach(L, LW, W, congTy, nc).join('\n')
  if (!o.hanh_khach && goc) o.hanh_khach = goc.hanh_khach
  const P = [...new Set(dong(la(o.hanh_khach)))]
  const so = o.so_ve ? o.so_ve.split('\n') : []
  // Đổi vé: đoạn dán có cả số cũ lẫn số mới, lấy các số cuối
  if (o.loai && o.loai !== 'Đã xuất' && P.length && so.length > P.length) o.so_ve = so.slice(-P.length).join('\n')
  o.hanh_khach = P.join('\n')

  let tach = false
  if (dau && P.length > 1) {
    const n = P.length
    if (o.so_ve && la(o.so_ve).split('\n').length === n) {
      tach = true
      if (o.tong) {
        if (o.gia_ban) o.gia_ban = Math.round(+o.gia_ban / n)
        if (o.gia_usd) o.gia_usd = Math.round((+o.gia_usd / n) * 100) / 100
      }
    } else if (!o.tong) {
      if (o.gia_usd) o.gia_usd = `${o.gia_usd}*${n}`
      else if (o.gia_ban) o.gia_ban = +o.gia_ban * n
    }
  }

  const hang =
    /HÃNG(?: BAY)?\s*:\s*([A-Z0-9]{2})(?![\p{L}\d])/u.exec(W) ?? new RegExp(`(?<![\\p{L}\\d])(${HANG_TREN_CHU})(?![\\p{L}])`, 'u').exec(W)
  if (!o.hang && hang) o.hang = hang[1]

  // Hãng không có số vé: dùng code, mua thêm thì đánh số CODE*2, CODE*3
  const sao = o.code ? new RegExp(`(?<![A-Z0-9])${o.code}\\*\\d`).exec(W) : null
  if (!o.so_ve && sao) o.so_ve = sao[0]
  if (!o.so_ve && o.loai === 'Hoàn vé' && goc?.so_ve) o.so_ve = goc.so_ve
  if (!o.so_ve && o.code && HANG_DUNG_CODE.includes(la(o.hang))) {
    const lan = nc.veCu.flatMap(b => b.so_ve.split('\n')).map(x => x.split('*')).filter(x => x[0] === o.code && x[1]).map(x => +x[1] || 0)
    o.so_ve = o.code + (o.loai && !['Đã xuất', 'Hoàn vé', 'Giữ chỗ'].includes(la(o.loai)) ? `*${1 + Math.max(0, ...lan)}` : '')
  }
  if (goc) for (const f of ['cong_ty', 'phong', 'nguoi_dat', 'tau'] as const) if (!o[f]) o[f] = goc[f] || ''

  // Giá ghi rời, không có dòng đầu
  const u = dau ? null : /([\d.,]+) ?(?:USD|\$)|USD ?([\d.,]+)|\$ ?([\d.,]+)/.exec(W)
  const g = /(?:GIÁ BÁN|GIÁ|BÁN)\s*:?\s*([\d.,]{5,})/.exec(W)
  if (u) o.gia_usd = (u[1] || u[2] || u[3]).replace(/[.,]$/, '')
  if (g && !o.gia_ban && !o.gia_usd) o.gia_ban = g[1].replace(/[.,]$/, '')

  if (!o.loai) {
    const kd = `${dauHoa} ${LW[0] ?? ''}`
    const co = (x: string) => new RegExp(`(?<!\\p{L})${x}(?!\\p{L})`, 'u').test(kd)
    o.loai = dau ? 'Đã xuất' : co('HOÀN') ? 'Hoàn vé' : co('ĐỔI') ? 'Đổi vé' : co('(HLI|HÀNH LÝ THÊM)') ? 'Hành lý thêm' : co('NÂNG HẠNG') ? 'Nâng hạng' : 'Đã xuất'
  }

  // Đổi hay mua thêm thường chỉ tính một chặng: số vé có trong bảng kê thì lấy đúng chặng đó
  if (!['Đã xuất', 'Hoàn vé', 'Giữ chỗ'].includes(la(o.loai)) && o.so_ve && !la(o.so_ve).includes('\n')) {
    const z = nc.dongBgt.find(d => d.loai !== 'V' && d.so_ct === chuanSoVe(o.so_ve))
    const cu = changChuan(la(o.chang))
    if (z?.chang && z.chang !== cu && cu.includes(z.chang)) {
      o.chang = z.chang
      const d = [...z.ngay_bay].sort()[0]
      if (d) {
        o.ngay_di = d
        o.ngay_ve = ''
        if (o.hang_ve === hangTheoChang) o.hang_ve = hangVe(bay.filter(x => x.ngay === d), 0)
        const c = la(o.chuyen_bay).split(', ').filter(x => x.includes(ngayVN(d)))
        if (c.length) o.chuyen_bay = c.join(', ')
      }
    }
  }
  const { tong: _tong, ...kq } = o
  return { ...kq, tach }
}

function timKhach(L: string[], LW: string[], W: string, congTy: string[], nc: NguCanh) {
  // Mục Hành khách có đánh số: lấy hết, kể cả tên không có MR, MS
  const ten = (x: string) => /^\d{1,2}\s*[.)]\s*([A-Z][A-Z /]*[A-Z])\s*(?:\(.*\))?$/.exec(boDau(x))?.[1]
  const i = LW.findIndex(x => /^(HÀNH KHÁCH|PASSENGERS?|KHÁCH)\s*:?$/.test(x))
  if (i >= 0) {
    const N: string[] = []
    for (const x of LW.slice(i + 1)) {
      const n = ten(x)
      if (!n) break
      N.push(tenSach(n))
    }
    if (N.length) return [...new Set(N)]
  }
  const gds = [...W.replace(/[ \t]+/g, ' ').matchAll(/(?<!\d)\d{1,2}\.\s?\d?\s?([A-Z]+ ?\/ ?[A-Z]+(?: [A-Z]+)*?) (MR|MS|MRS|MISS|MSTR|CHD|INF)(?![A-Z])/g)].map(m => tenSach(m[1]))
  if (gds.length) return [...new Set(gds)]
  const theoVe = [...W.matchAll(/([A-Z]+\/[A-Z ]+?)\s*-?\/\d{13}\//g)].map(m => tenSach(m[1]))
  if (theoVe.length) return [...new Set(theoVe)]

  let P = L.filter(x => /^(\d+\.? ?)?[A-Z][A-Z /]+$/.test(x) && (DANH_XUNG.test(x) || /^[\d. ]*[A-Z ]+\/[A-Z ]+$/.test(x))).map(x => tenSach(x.replace(/^[\d. ]+/, '')))
  if (!P.length) {
    const phang = ` ${boDau(W).replace(/[^A-Z]+/g, ' ')} `
    P = nc.tenKhach.filter(n => phang.includes(` ${n} `))
  }
  if (!P.length) P = L.filter(x => /^[A-Z]+( [A-Z]+){1,5}$/.test(x) && !congTy.includes(x) && !/\b(CREW|OFFICE|CODE|HDC|HD|SMD)\b/.test(x))
  if (!P.length) P = LW.map(ten).filter((n): n is string => !!n && / /.test(n)).map(tenSach)
  return [...new Set(P)]
}

/** Tách đoạn dán thành từng vé. Nhiều dòng đầu là nhiều note */
export function docDoanDan(t: string, nc: NguCanh): { kieu: 'mot'; ve: NoteDoc; daHuy: boolean } | { kieu: 'nhieu'; ve: NoteDoc[]; thieuCode: number } {
  let l: NoteDoc[] = docBookingBgt(t, nc.homNay).filter(b => b.code)
  const tuWeb = l.length > 0
  let thieuCode = 0
  if (!tuWeb) {
    const q: string[] = []
    for (const x of t.normalize('NFC').split('\n')) {
      if (!q.length || (laDongDau(x) && /\S/.test(q[q.length - 1]) && q[q.length - 1].split('\n').some(laDongDau))) q.push(x)
      else q[q.length - 1] += `\n${x}`
    }
    if (q.length > 1) {
      const doc = q.map(x => {
        const o = docNote(x, nc)
        for (const k of ['gia_ban', 'gia_usd', 'ti_gia'] as const) if (has(o[k])) o[k] = tinhTien(o[k]) ?? ''
        return o
      })
      thieuCode = doc.filter(o => !o.code).length
      l = doc
        .filter(o => o.code)
        .flatMap(({ tach, ...x }) =>
          tach ? dong(la(x.hanh_khach)).map((p, i) => ({ ...x, hanh_khach: p, so_ve: la(x.so_ve).split('\n')[i] })) : [x],
        )
    }
  }
  if (l.length > 1 || (l.length === 1 && thieuCode)) return { kieu: 'nhieu', ve: l, thieuCode }
  const o = l[0] ?? docNote(t, nc)
  const daHuy = tuWeb && !o.loai
  if (l[0] && !o.loai) o.loai = 'Hoàn vé'
  return { kieu: 'mot', ve: o, daHuy }
}

export const laLoaiVe = (x: unknown): x is LoaiVe => LOAI_VE.includes(x as LoaiVe)
