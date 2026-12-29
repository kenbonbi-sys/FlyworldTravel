import 'server-only'
import { chuanSoVe, type DongBangKe } from '@/lib/bang-ke'
import {
  LOAI_VE, chuaToiGioNote, chuanCongTy, dong, has, homNay, laNgay, ngayVN, tien, tinhTien, tuyenCua,
  type Loi, type LoaiVe, type TrangThaiDC, type Ve, type VeNhap,
} from '@/lib/co-ban'
import { chuKy, chuanTen } from '@/lib/doi-chieu'
import { codeTrongChu, docDoanDan, soVeTrongChu, type NguCanh, type NoteDoc, type VeCu } from '@/lib/doc-note'
import type { CachLuu, KetQuaDoc, KetQuaLuu, KhacBiet, VeHien, VeTrung } from '@/lib/ket-qua'
import { db } from './db'
import { khoaDoiChieu, phamViBangKe, tinhLaiDoiChieu, type Tx } from './doi-chieu'
import { LoiNguoiDung, duQuyen, type NguoiDung } from './quyen'

// ───────── Đọc form ─────────

const CHU = ['booker', 'cong_ty', 'phong', 'nguoi_dat', 'tau', 'hang', 'hanh_khach', 'so_ve', 'code', 'chang', 'hang_ve', 'chuyen_bay', 'ghi_chu', 'hd_vao', 'hd_ra', 'nguoi_nhan'] as const
const NGAY = ['ngay_xuat', 'ngay_di', 'ngay_ve', 'ngay_nhan'] as const
const TIEN = {
  gia_usd: 'Giá bán USD', ti_gia: 'Tỉ giá', gia_ban: 'Giá bán', phi_dv: 'Phí dịch vụ FLW', gia_hd_bgt: 'Giá HĐ BGT',
  phai_tra: 'Phải trả BGT', phai_tra_hnh: 'Phải trả HNH', phai_tra_ncc: 'Phải trả NCC khác', hoa_hong: 'Hoa hồng',
} as const
type CotTien = keyof typeof TIEN
const COT_TIEN = Object.keys(TIEN) as CotTien[]
/** Các cột tiền chỉ quản lý được xem và sửa */
export const COT_QUAN_LY: CotTien[] = ['phi_dv', 'gia_hd_bgt', 'phai_tra', 'phai_tra_hnh', 'phai_tra_ncc', 'hoa_hong']

type VeGhi = Omit<Ve, 'id'>

const gonTien = (k: CotTien, v: number) => (k === 'gia_usd' || k === 'ti_gia' ? Math.round(v * 100) / 100 : Math.round(v))
function docTien(k: CotTien, o: unknown) {
  const v = tinhTien(o as string)
  if (v == null) return null
  if (!Number.isFinite(v) || Math.abs(v) >= 1e12 || ((k === 'gia_usd' || k === 'ti_gia') && Math.abs(v) >= 1e9)) throw new LoiNguoiDung(`${TIEN[k]} chưa đúng dạng số.`)
  return gonTien(k, v)
}
function chuanChu(k: (typeof CHU)[number], o: unknown) {
  let v = String(o ?? '').normalize('NFC').replace(/\r/g, '').trim().slice(0, 2000)
  if (k === 'hanh_khach') v = v.toUpperCase().split('\n').map(x => x.replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
  if (k === 'so_ve') v = v.split('\n').map(x => x.trim()).filter(Boolean).join('\n')
  if (k === 'code' || k === 'hang') v = v.toUpperCase()
  if (k === 'chang') v = v.toUpperCase().replace(/\s+/g, '')
  if (k === 'cong_ty') v = chuanCongTy(v)
  return v
}

/** Kiểm tra và chuẩn hóa dữ liệu form. Không tin dữ liệu từ trình duyệt */
function docForm(n: VeNhap, u: NguoiDung): VeGhi {
  const o: Record<string, unknown> = {}
  for (const k of CHU) o[k] = chuanChu(k, n[k])
  for (const k of NGAY) {
    if (has(n[k]) && !laNgay(n[k])) throw new LoiNguoiDung('Ngày chưa đúng.')
    o[k] = n[k] || null
  }
  for (const k of COT_TIEN) o[k] = !duQuyen(u, 'quan_ly') && COT_QUAN_LY.includes(k) ? null : docTien(k, n[k])
  if (!LOAI_VE.includes(n.loai as LoaiVe)) throw new LoiNguoiDung('Chọn loại vé.')
  const v = { ...o, loai: n.loai } as VeGhi
  if (!v.ngay_xuat) throw new LoiNguoiDung('Chưa có ngày xuất.')
  if (!v.hanh_khach) throw new LoiNguoiDung('Chưa có tên hành khách.')
  if (v.ngay_di && v.ngay_ve && v.ngay_ve < v.ngay_di) throw new LoiNguoiDung('Ngày về phải sau ngày đi.')
  if (v.gia_usd == null) v.ti_gia = null
  v.tuyen = tuyenCua(v.chang)
  // Hoàn vé là tiền trả lại nên ghi số âm
  if (v.loai === 'Hoàn vé') for (const k of ['gia_usd', 'gia_ban', 'phai_tra', 'hoa_hong'] as const) if ((v[k] ?? 0) > 0) v[k] = -v[k]!
  return v
}

const soChuan = (so_ve: string) => [...new Set(so_ve.split('\n').map(chuanSoVe).filter(Boolean))]

async function ghiVe(tx: Tx, v: VeGhi, u: NguoiDung, them: Record<string, unknown> = {}) {
  const [r] = await tx<{ id: number }[]>`insert into ve ${tx({ ...v, so_ve_chuan: soChuan(v.so_ve), tao_boi: u.id, ...them })} returning id`
  return r.id
}

// ───────── Lưu, có kiểm tra với công nợ BGT ─────────

/** Ném ra để hủy transaction: vé chưa được lưu, trả câu hỏi hoặc lý do chặn về cho người dùng */
class DungLai extends Error {
  constructor(readonly kq: KetQuaLuu) {
    super('dung lai')
  }
}
type DaTinh = { id: number; code: string; loai: LoaiVe; hanh_khach: string; dc_trang_thai: TrangThaiDC; dc_loi: Loi[]; dc_phai_tra: number | null }
const locLoi = (l: Loi[], u: NguoiDung) => (duQuyen(u, 'quan_ly') ? l : l.filter(e => e.truong !== 'phai_tra'))

/**
 * Vé đã ghi tạm trong transaction và đã đối chiếu xong. Không ổn thì ném DungLai để hủy.
 * Nhờ vậy câu cảnh báo luôn đúng y kết quả đối chiếu thật.
 */
async function xetSauKhiGhi(tx: Tx, u: NguoiDung, ids: number[], cach: CachLuu, boQuaCongNo: boolean, trung: VeTrung[]) {
  const l = await tx<DaTinh[]>`
    select id, code, loai, hanh_khach, dc_trang_thai, dc_loi, dc_phai_tra from ve where id = any(${ids}) order by id`
  const chu = u.vai_tro === 'super_admin'
  const vuot = chu && cach !== 'thuong'

  if (!vuot && !boQuaCongNo) {
    const thieu = l.filter(v => v.loai === 'Đã xuất' && ['', 'khong', 'cho', 'ngoai'].includes(v.dc_trang_thai))
    if (thieu.length) {
      const pv = await phamViBangKe(tx)
      const ten = (a: DaTinh[]) => [...new Set(a.map(v => v.code || dong(v.hanh_khach)[0]))].join(', ')
      const cho = thieu.filter(v => v.dc_trang_thai === 'cho')
      const khong = thieu.filter(v => v.dc_trang_thai !== 'cho')
      const noiDung = !pv
        ? 'Chưa có bảng kê BGT trên web, nên chưa note được. Nhờ quản lý nạp bảng kê.'
        : [
            khong.length && `BGT chưa có công nợ vé ${ten(khong)}. Kiểm tra lại code, số vé, tên khách.`,
            cho.length && `Bảng kê BGT trên web mới tới ${ngayVN(pv.den)}, chưa có công nợ vé ${ten(cho)}.`,
          ].filter(Boolean).join(' ')
      throw new DungLai({ chan: { tieuDe: 'Chưa lưu: chưa có công nợ BGT', noiDung, vuotDuoc: chu } })
    }
  }
  if (cach !== 'xac_nhan') {
    const khac: KhacBiet[] = l
      .map(v => ({ code: v.code, hanh_khach: v.hanh_khach, khongCo: v.dc_trang_thai === 'khong', loi: v.dc_trang_thai === 'lech' ? locLoi(v.dc_loi, u) : [] }))
      .filter(k => (k.khongCo && !vuot) || k.loi.length)
    if (khac.length || trung.length) throw new DungLai({ hoi: { khac, trung } })
  }
  return l
}

async function timTrung(tx: Tx, L: VeGhi[]): Promise<VeTrung[]> {
  const x = L[0]
  if (!x.code) return []
  const ten = new Set(L.flatMap(v => dong(v.hanh_khach).map(chuanTen)))
  const so = L.flatMap(v => soChuan(v.so_ve))
  const cu = await tx<(VeTrung & { hanh_khach: string; so_ve_chuan: string[] })[]>`
    select v.id, v.ngay_xuat, v.hanh_khach, v.so_ve_chuan, coalesce(nullif(v.booker, ''), n.ho_ten, '') as nguoi
    from ve v left join nguoi_dung n on n.id = v.tao_boi
    where v.xoa_luc is null and v.code = ${x.code} and v.loai = ${x.loai} order by v.id`
  return cu
    .filter(b => (!so.length || !b.so_ve_chuan.length || b.so_ve_chuan.some(s => so.includes(s))) && dong(b.hanh_khach).some(n => ten.has(chuanTen(n))))
    .map(({ id, ngay_xuat, nguoi }) => ({ id, ngay_xuat, nguoi }))
}

const chanGio = (v: VeGhi, u: NguoiDung, cach: CachLuu): KetQuaLuu | null => {
  const chu = u.vai_tro === 'super_admin'
  const t = chu && cach !== 'thuong' ? '' : chuaToiGioNote(v.ngay_xuat, v.loai)
  return t ? { chan: { tieuDe: 'Chưa lưu: chưa tới giờ note', noiDung: t, vuotDuoc: chu } } : null
}

const chayLuu = async (u: NguoiDung, f: (tx: Tx) => Promise<KetQuaLuu>): Promise<KetQuaLuu> => {
  try {
    return (await db().begin(async tx => {
      await khoaDoiChieu(tx, u)
      return f(tx)
    })) as KetQuaLuu
  } catch (e) {
    if (e instanceof DungLai) return e.kq
    throw e
  }
}

function ghiChuSauLuu(v: DaTinh, u: NguoiDung, den: string | undefined) {
  if (v.loai === 'Giữ chỗ') return ''
  const loi = locLoi(v.dc_loi, u)
  if (v.dc_trang_thai === 'ok' || (v.dc_trang_thai === 'lech' && !loi.length)) return `${v.code}: khớp bảng kê BGT.`
  if (v.dc_trang_thai === 'lech') return `${v.code}: đã lưu, khác BGT ở ${[...new Set(loi.map(e => e.nhan.toLowerCase()))].join(', ')}.`
  if (v.dc_trang_thai === 'khong') return `${v.code}: bảng kê BGT không có vé này, kiểm tra lại code và số vé.`
  if (v.dc_trang_thai === 'cho' && den) return `${v.code}: đã lưu nhưng chưa so được, bảng kê BGT mới tới ${ngayVN(den)}.`
  return ''
}

/** Lưu một hay nhiều vé mới. Hoặc lưu hết, hoặc không lưu vé nào */
export async function themVe(u: NguoiDung, ds: VeNhap[], o: { tach?: boolean; cach: CachLuu }): Promise<KetQuaLuu> {
  if (!ds.length || ds.length > 100) throw new LoiNguoiDung('Mỗi lần lưu từ 1 tới 100 vé.')
  const L = ds.flatMap(n => {
    const v = docForm(n, u)
    if (!v.cong_ty) throw new LoiNguoiDung(`Chưa ghi công ty${ds.length > 1 ? ` cho vé ${v.code}` : ''}.`)
    if (!v.code) throw new LoiNguoiDung('Chưa có code.')
    if (!v.chang) throw new LoiNguoiDung('Chưa có chặng bay.')
    const P = dong(v.hanh_khach)
    if (!o.tach || P.length < 2) return [v]
    const T = v.so_ve.split('\n')
    return P.map((p, i) => ({ ...v, hanh_khach: p, so_ve: T.length === 1 ? T[0] : (T[i] ?? '') }))
  })
  for (const v of L) {
    const c = chanGio(v, u, o.cach)
    if (c) return c
  }
  return chayLuu(u, async tx => {
    const trung = ds.length === 1 && o.cach !== 'xac_nhan' ? await timTrung(tx, L) : []
    const ids: number[] = []
    for (const v of L) ids.push(await ghiVe(tx, v, u))
    await tinhLaiDoiChieu(tx, { ids })
    const kq = await xetSauKhiGhi(tx, u, ids, o.cach, false, trung)
    const den = (await phamViBangKe(tx))?.den
    return {
      xong: true, ids,
      thongBao: ds.length > 1 ? `Đã lưu ${ds.length} booking` : `Đã lưu ${L[0].code}${L.length > 1 ? `, ${L.length} dòng` : ''}`,
      ghiChu: ds.length > 1 ? '' : ghiChuSauLuu(kq[0], u, den),
    }
  })
}

export async function suaVe(u: NguoiDung, id: number, n: VeNhap, cach: CachLuu): Promise<KetQuaLuu> {
  const v = docForm(n, u)
  return chayLuu(u, async tx => {
    const [cu] = await tx<(Ve & { so_ve_chuan: string[]; dc_trang_thai: TrangThaiDC; duyet_ky: string })[]>`
      select * from ve where id = ${id} and xoa_luc is null for update`
    if (!cu) throw new LoiNguoiDung('Vé này đã bị xóa. Tải lại trang.')
    if (v.ngay_xuat !== cu.ngay_xuat || v.loai !== cu.loai) {
      const c = chanGio(v, u, cach)
      if (c) return c
    }
    // Form của nhân viên không gửi các cột tiền của quản lý, giữ nguyên số cũ
    const ghi: Record<string, unknown> = { ...v }
    // Cột nào form không gửi lên thì giữ nguyên, không ghi đè thành trống
    for (const k of [...CHU, ...NGAY, ...COT_TIEN]) if (!(k in n)) delete ghi[k]
    if (!duQuyen(u, 'quan_ly')) for (const k of COT_QUAN_LY) delete ghi[k]
    // Đổi giữa hoàn và không hoàn thì số tiền quản lý đã gõ cũng phải đổi dấu theo
    if (v.loai === 'Hoàn vé') for (const k of ['phai_tra', 'hoa_hong'] as const) if (!(k in ghi) && (cu[k] ?? 0) > 0) ghi[k] = -cu[k]!
    await tx`
      update ve set ${tx({ ...ghi, so_ve_chuan: soChuan(v.so_ve), sua_boi: u.id })}, sua_luc = now()
        ${cu.loai === 'Giữ chỗ' && v.loai !== cu.loai ? tx`, note_luc = now()` : tx``}
      where id = ${id}`
    await tinhLaiDoiChieu(tx, { ids: [id], code: [cu.code], so_ve: cu.so_ve_chuan })
    // Vé cũ vốn đã chưa có công nợ thì vẫn cho sửa, chỉ chặn khi sửa làm mất khớp
    const vonThieu = ['', 'khong', 'cho', 'ngoai'].includes(cu.dc_trang_thai)
    await xetSauKhiGhi(tx, u, [id], cach, vonThieu, [])
    return { xong: true, ids: [id], thongBao: `Đã lưu ${v.code || 'vé'}`, ghiChu: '' }
  })
}

export async function xoaVe(u: NguoiDung, ids: number[]) {
  await db().begin(async tx => {
    await khoaDoiChieu(tx, u)
    const l = await tx<{ code: string; so_ve_chuan: string[] }[]>`
      update ve set xoa_luc = now(), xoa_boi = ${u.id} where id = any(${ids}) and xoa_luc is null returning code, so_ve_chuan`
    await tinhLaiDoiChieu(tx, { code: l.map(v => v.code), so_ve: l.flatMap(v => v.so_ve_chuan) })
  })
}
export async function khoiPhucVe(u: NguoiDung, id: number) {
  await db().begin(async tx => {
    await khoaDoiChieu(tx, u)
    // Chỉ người vừa xóa hoặc quản lý được hoàn tác
    await tx`update ve set xoa_luc = null, xoa_boi = null
      where id = ${id} and xoa_luc is not null ${duQuyen(u, 'quan_ly') ? tx`` : tx`and xoa_boi = ${u.id}`}`
    await tinhLaiDoiChieu(tx, { ids: [id] })
  })
}

/** Tách vé nhiều khách thành mỗi khách một dòng, tiền chia đều, phần lẻ dồn vào khách cuối */
export async function tachKhach(u: NguoiDung, id: number) {
  return db().begin(async tx => {
    await khoaDoiChieu(tx, u)
    const [v] = await tx<Record<string, unknown>[]>`select * from ve where id = ${id} and xoa_luc is null for update`
    if (!v) throw new LoiNguoiDung('Vé này đã bị xóa. Tải lại trang.')
    const P = dong(v.hanh_khach as string)
    if (P.length < 2) throw new LoiNguoiDung('Vé này chỉ có một khách.')
    const T = dong(v.so_ve as string)
    const phan = P.map((p, i) => {
      const so_ve = T.length === P.length ? T[i] : (v.so_ve as string)
      const o: Record<string, unknown> = { hanh_khach: p, so_ve, so_ve_chuan: soChuan(so_ve) }
      for (const k of COT_TIEN) {
        const t = v[k] as number | null
        if (k === 'ti_gia' || t == null) continue
        const dv = k === 'gia_usd' ? 100 : 1
        const moi = Math.round((t * dv) / P.length)
        o[k] = (i < P.length - 1 ? moi : Math.round(t * dv) - moi * (P.length - 1)) / dv
      }
      return o
    })
    await tx`update ve set ${tx({ ...phan[0], duyet_ky: '', sua_boi: u.id })}, sua_luc = now() where id = ${id}`
    const ids = [id]
    const { id: _id, so_khach: _sk, ...goc } = v
    for (const o of phan.slice(1)) {
      const { dc_trang_thai: _a, dc_loi: _b, dc_phai_tra: _c, dc_hoa_hong: _d, ...con } = goc
      const [r] = await tx<{ id: number }[]>`insert into ve ${tx({ ...con, ...o, duyet_ky: '' })} returning id`
      ids.push(r.id)
    }
    await tinhLaiDoiChieu(tx, { ids })
    return ids.length
  })
}

/** Quản lý xác nhận thông tin trên web là đúng, giá phải trả thì lấy theo BGT */
export async function duyetKhac(u: NguoiDung, id: number) {
  await db().begin(async tx => {
    await khoaDoiChieu(tx, u)
    const [v] = await tx<{ dc_trang_thai: TrangThaiDC; dc_loi: Loi[]; dc_phai_tra: number | null }[]>`
      select dc_trang_thai, dc_loi, dc_phai_tra from ve where id = ${id} and xoa_luc is null for update`
    if (!v || v.dc_trang_thai !== 'lech' || v.dc_phai_tra == null) throw new LoiNguoiDung('Vé này không còn khác BGT. Tải lại trang.')
    const con = v.dc_loi.filter(e => e.truong !== 'phai_tra')
    await tx`
      update ve set duyet_ky = ${con.length ? chuKy({ trang_thai: 'lech', loi: con }) : ''}, sua_boi = ${u.id}, sua_luc = now()
        ${con.length < v.dc_loi.length ? tx`, phai_tra = ${v.dc_phai_tra}` : tx``}
      where id = ${id}`
    await tinhLaiDoiChieu(tx, { ids: [id] })
  })
}

/** Sửa một ô trong Bảng công nợ */
export async function suaO(u: NguoiDung, id: number, cot: string, giaTri: string) {
  const ghi: Record<string, unknown> = {}
  if ((CHU as readonly string[]).includes(cot)) {
    ghi[cot] = chuanChu(cot as (typeof CHU)[number], giaTri)
    if (cot === 'hanh_khach' && !ghi[cot]) throw new LoiNguoiDung('Chưa có tên hành khách.')
    if (cot === 'so_ve') ghi.so_ve_chuan = soChuan(ghi.so_ve as string)
    if (cot === 'chang') ghi.tuyen = tuyenCua(ghi.chang as string)
  } else if ((NGAY as readonly string[]).includes(cot)) {
    if (giaTri && !laNgay(giaTri)) throw new LoiNguoiDung('Ngày chưa đúng.')
    if (cot === 'ngay_xuat' && !giaTri) throw new LoiNguoiDung('Ngày xuất không được để trống.')
    ghi[cot] = giaTri || null
  } else if (cot in TIEN) ghi[cot] = docTien(cot as CotTien, giaTri)
  else throw new LoiNguoiDung('Cột này không sửa được.')

  await db().begin(async tx => {
    await khoaDoiChieu(tx, u)
    const [cu] = await tx<(Ve & { so_ve_chuan: string[] })[]>`select * from ve where id = ${id} and xoa_luc is null for update`
    if (!cu) throw new LoiNguoiDung('Vé này đã bị xóa. Tải lại trang.')
    if (cot === 'ngay_xuat' && u.vai_tro !== 'super_admin') {
      const t = chuaToiGioNote(giaTri, cu.loai)
      if (t) throw new LoiNguoiDung(t)
    }
    const di = (ghi.ngay_di ?? cu.ngay_di) as string | null
    const ve = (ghi.ngay_ve ?? cu.ngay_ve) as string | null
    if ((cot === 'ngay_di' || cot === 'ngay_ve') && giaTri && di && ve && ve < di) throw new LoiNguoiDung('Ngày về phải sau ngày đi.')
    if (cot === 'gia_usd' || cot === 'ti_gia') {
      const usd = (cot === 'gia_usd' ? ghi.gia_usd : cu.gia_usd) as number | null
      const tg = (cot === 'ti_gia' ? ghi.ti_gia : cu.ti_gia) as number | null
      if (usd && tg) ghi.gia_ban = Math.round(usd * tg)
    }
    await tx`update ve set ${tx({ ...ghi, sua_boi: u.id })}, sua_luc = now() where id = ${id}`
    await tinhLaiDoiChieu(tx, { ids: [id], code: [cu.code], so_ve: cu.so_ve_chuan })
  })
}

// ───────── Đọc note ─────────

/** Khách từng bay thì lấy lại công ty, phòng, người đặt, tàu của vé gần nhất */
export async function nhoCongTy(hanhKhach: string) {
  const P = dong(hanhKhach.toUpperCase()).map(x => x.trim())
  if (!P.length) return null
  const [r] = await db()<Pick<Ve, 'cong_ty' | 'phong' | 'nguoi_dat' | 'tau'>[]>`
    select cong_ty, phong, nguoi_dat, tau from ve
    where xoa_luc is null and cong_ty <> '' and string_to_array(hanh_khach, E'\n') && ${P}::text[]
    order by ngay_xuat desc, id desc limit 1`
  return r ?? null
}

const thanhChu = (o: NoteDoc): VeNhap => {
  const { tach: _t, ...con } = o
  return Object.fromEntries(Object.entries(con).filter(([, v]) => has(v)).map(([k, v]) => [k, typeof v === 'number' ? tien(v) : v])) as VeNhap
}

export async function docNoteDan(chu: string): Promise<KetQuaDoc> {
  const t = chu.slice(0, 60_000)
  const sql = db()
  const code = codeTrongChu(t)
  const so = soVeTrongChu(t)
  const [goiY, tenKhach, veCu, dongBgt] = await Promise.all([
    layGoiY(),
    sql<{ ten: string }[]>`
      select distinct k as ten from ve, unnest(string_to_array(hanh_khach, E'\n')) k
      where xoa_luc is null and position(' ' in k) > 0 and ngay_xuat > current_date - 730`,
    sql<VeCu[]>`
      select id, ngay_xuat, loai, code, hanh_khach, so_ve, hang, chang, ngay_di, ngay_ve, chuyen_bay, cong_ty, phong, nguoi_dat, tau
      from ve where xoa_luc is null and code = any(${code}::text[])`,
    sql<DongBangKe[]>`
      select id, loai, so_ct, ngay, code, ten_khach, so_khach, chang, ngay_bay, chac_ngay, phai_tra, hoa_hong
      from bang_ke_dong where so_ct = any(${so}::text[]) or so_ct in (select c || '*' || n from unnest(${code}::text[]) c, generate_series(1, 9) n)`,
  ])
  const nc: NguCanh = {
    homNay: homNay(), congTy: goiY.cong_ty, nguoiDat: goiY.nguoi_dat, tau: goiY.tau, phong: goiY.phong,
    tenKhach: tenKhach.map(x => x.ten), veCu, dongBgt,
  }
  const kq = docDoanDan(t, nc)

  if (kq.kieu === 'nhieu') {
    const daCo = new Set(veCu.map(b => b.code + b.loai))
    const moi = kq.ve.filter(b => b.loai && !daCo.has(`${b.code}${b.loai}`))
    const ve = await Promise.all(
      moi.map(async b => {
        const n = thanhChu(b)
        const r = n.cong_ty ? null : await nhoCongTy(n.hanh_khach ?? '')
        return { ...n, ...(r ?? {}) }
      }),
    )
    return { kieu: 'nhieu', ve, tong: kq.ve.length, boQua: kq.ve.length - ve.length, thieuCode: kq.thieuCode }
  }

  const o = kq.ve
  if (!o.code && !o.hanh_khach && !o.chang) return { loi: 'Không đọc được note này, điền tay giúp.' }
  const n = thanhChu(o)
  const cau = ['Đã điền.']
  if (o.loai && o.loai !== 'Đã xuất') cau.push(`Loại: ${o.loai}.`)
  if (has(o.gia_ban) || has(o.gia_usd))
    cau.push(`Giá ${has(o.gia_ban) ? `${tien(o.gia_ban)} đồng` : `${o.gia_usd} USD`}${o.tach ? ` mỗi khách, lưu thành ${dong(String(o.hanh_khach)).length} dòng` : ''}.`)
  if (kq.daHuy) cau.push('Booking này đã hủy trên BGT.')
  if (o.loai && !['Đã xuất', 'Giữ chỗ'].includes(String(o.loai)) && !o.so_ve) cau.push('Thiếu số vé mới.')
  if (o.chang && o.chuyen_bay && !o.hang_ve) cau.push('Chưa rõ hạng vé, điền giúp.')
  if (!n.cong_ty) {
    const r = await nhoCongTy(n.hanh_khach ?? '')
    if (r) {
      for (const k of ['cong_ty', 'phong', 'nguoi_dat', 'tau'] as const) n[k] ||= r[k]
      cau.push(`Công ty lấy theo vé trước: ${r.cong_ty}.`)
    }
  }
  return { kieu: 'mot', nhap: n, tach: !!o.tach, thongBao: cau.join(' ') }
}

// ───────── Xem danh sách ─────────

export type GoiY = Record<'cong_ty' | 'phong' | 'nguoi_dat' | 'tau' | 'booker' | 'hang_ve', string[]>
export async function layGoiY(): Promise<GoiY> {
  const sql = db()
  const l = await sql<{ cot: keyof GoiY; gt: string }[]>`
    select distinct x.cot, x.gt from ve,
      lateral (values ('cong_ty', cong_ty), ('phong', phong), ('nguoi_dat', nguoi_dat), ('tau', tau), ('booker', booker), ('hang_ve', hang_ve)) x (cot, gt)
    where xoa_luc is null and x.gt <> ''`
  const o: GoiY = { cong_ty: [], phong: [], nguoi_dat: [], tau: [], booker: [], hang_ve: [] }
  for (const r of l) o[r.cot].push(r.gt)
  o.hang_ve.push('Economy', 'Deluxe', 'Premium', 'Business')
  for (const k in o) o[k as keyof GoiY] = [...new Set(o[k as keyof GoiY])].sort((a, b) => a.localeCompare(b, 'vi'))
  return o
}

export type LocVe = { ngay: string; q: string; cong_ty: string; loc: string; so: number }
/** Đang tìm hoặc lọc vé thiếu sót thì tìm trong mọi ngày */
export const moiNgay = (l: LocVe) => !!l.q || l.loc.startsWith('x:')
const like = (q: string) => `%${q.replace(/[\\%_]/g, c => `\\${c}`)}%`

function dieuKien(l: LocVe, u: NguoiDung) {
  const sql = db()
  const dk = [sql`true`]
  if (!moiNgay(l) && l.ngay)
    dk.push(l.ngay.length === 10 ? sql`v.ngay_xuat = ${l.ngay}` : sql`v.ngay_xuat >= ${`${l.ngay}-01`}::date and v.ngay_xuat < ${`${l.ngay}-01`}::date + interval '1 month'`)
  if (l.cong_ty) dk.push(sql`v.cong_ty = ${l.cong_ty}`)
  if (l.q) dk.push(sql`concat_ws(' ', v.hanh_khach, v.code, v.so_ve, v.chang, v.cong_ty, v.nguoi_dat, v.tau, v.phong, v.booker, v.hd_ra) ilike ${like(l.q)}`)
  if (l.loc.startsWith('s:')) dk.push(sql`v.loai = ${l.loc.slice(2)}`)
  if (l.loc === 'x:tre') dk.push(sql`v.tre`)
  if (l.loc === 'x:cty') dk.push(sql`v.da_chot and v.cong_ty = ''`)
  if (l.loc === 'x:ban') dk.push(sql`v.da_chot and v.gia_ban is null`)
  if (l.loc === 'x:lech')
    dk.push(duQuyen(u, 'quan_ly')
      ? sql`v.dc_trang_thai in ('lech', 'khong')`
      : sql`(v.dc_trang_thai = 'khong' or v.dc_trang_thai = 'lech' and exists (select 1 from jsonb_array_elements(v.dc_loi) e where e ->> 'truong' <> 'phai_tra'))`)
  return dk.reduce((a, b) => sql`${a} and ${b}`)
}

export async function dsVe(l: LocVe, u: NguoiDung) {
  const sql = db()
  const dk = dieuKien(l, u)
  const [ve, [t]] = await Promise.all([
    sql<VeHien[]>`
      select v.id, v.ngay_xuat, v.loai, v.hanh_khach, v.so_ve, v.code, v.hang, v.chang, v.ngay_di, v.cong_ty, v.phong, v.tau, v.gia_ban, v.so_khach,
        coalesce(nullif(v.booker, ''), n.ho_ten, '') as nguoi, v.tre, v.dc_trang_thai, v.dc_loi
      from ve_tinh v left join nguoi_dung n on n.id = v.tao_boi
      where ${dk} order by v.ngay_xuat desc, v.id desc limit ${l.so}`,
    sql<{ dong: number; khach: number }[]>`select count(*) as dong, coalesce(sum(v.so_khach), 0) as khach from ve_tinh v where ${dk}`,
  ])
  // Nhân viên không được biết giá phải trả BGT, nên bỏ luôn khỏi dữ liệu gửi về trình duyệt
  return {
    ve: ve.map(v => {
      const loi = locLoi(v.dc_loi, u)
      return { ...v, dc_loi: loi, dc_trang_thai: v.dc_trang_thai === 'lech' && !loi.length ? ('ok' as const) : v.dc_trang_thai }
    }),
    tongDong: t.dong,
    tongKhach: t.khach,
  }
}

export type NgayCoVe = { ngay: string; khach: number; dong: number; chua_note: number }
export const dsNgay = () => db()<NgayCoVe[]>`
  select coalesce(v.ngay, b.ngay) as ngay, coalesce(v.khach, 0) as khach, coalesce(v.dong, 0) as dong, coalesce(b.n, 0) as chua_note
  from (select ngay_xuat as ngay, sum(so_khach) as khach, count(*) as dong from ve where xoa_luc is null group by 1) v
  full join (select ngay, count(*) as n from bang_ke_dong where loai <> 'V' and not da_note and phai_tra <> 0 group by 1) b on b.ngay = v.ngay
  order by 1 desc`

export type DongChuaNote = Pick<DongBangKe, 'id' | 'loai' | 'so_ct' | 'ngay' | 'code' | 'ten_khach' | 'chang' | 'ngay_bay'>
/** Vé BGT đã xuất mà chưa ai note. Không gửi giá phải trả vì nhân viên cũng xem danh sách này */
export async function dsChuaNote(l: Pick<LocVe, 'ngay' | 'q'>) {
  const sql = db()
  const dk = l.q
    ? sql`concat_ws(' ', code, so_ct, ten_khach, replace(ten_khach, '/', ' ')) ilike ${like(l.q)}`
    : !l.ngay ? sql`true`
    : l.ngay.length === 10 ? sql`ngay = ${l.ngay}`
    : sql`to_char(ngay, 'YYYY-MM') = ${l.ngay}`
  const [ds, [t]] = await Promise.all([
    sql<DongChuaNote[]>`
      select id, loai, so_ct, ngay, code, ten_khach, chang, ngay_bay from bang_ke_dong
      where loai <> 'V' and not da_note and phai_tra <> 0 and ${dk} order by ngay desc, id limit 200`,
    sql<{ n: number }[]>`select count(*) as n from bang_ke_dong where loai <> 'V' and not da_note and phai_tra <> 0 and ${dk}`,
  ])
  return { ds, tong: t.n }
}

/** Một vé đủ cột để mở form sửa */
export async function layVe(id: number, u: NguoiDung): Promise<VeNhap | null> {
  const [v] = await db()<Ve[]>`select * from ve where id = ${id} and xoa_luc is null`
  if (!v) return null
  const o: Record<string, string> = {}
  for (const k of [...CHU, ...NGAY]) o[k] = v[k] ?? ''
  for (const k of COT_TIEN) if (duQuyen(u, 'quan_ly') || !COT_QUAN_LY.includes(k)) o[k] = v[k] == null ? '' : v[k].toLocaleString('en-US', { maximumFractionDigits: 2 })
  o.loai = v.loai
  return o as VeNhap
}

