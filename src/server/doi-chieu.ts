import 'server-only'
import type { TransactionSql } from 'postgres'
import type { DongBangKe } from '@/lib/bang-ke'
import type { Loi, TrangThaiDC } from '@/lib/co-ban'
import { chuKy, doiChieu, type PhamVi, type VeDoiChieu } from '@/lib/doi-chieu'
import type { NguoiDung } from './quyen'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Tx = TransactionSql<any>

type VeRow = VeDoiChieu & {
  so_ve_chuan: string[]
  duyet_ky: string
  dc_trang_thai: TrangThaiDC
  dc_loi: Loi[]
  dc_phai_tra: number | null
  dc_hoa_hong: number | null
}
export type Mam = { ids?: number[]; code?: string[]; so_ve?: string[] }

/** Mọi thao tác ghi vé hay bảng kê đều xếp hàng qua khóa này, để hai người lưu cùng lúc không tính chồng lên nhau */
export const khoaDoiChieu = async (tx: Tx, u: NguoiDung) => {
  await tx`select pg_advisory_xact_lock(hashtext('flyworld:doi-chieu'))`
  await ghiTen(tx, u)
}
/** Cho trigger ghi lịch sử (db/0005) biết ai đang làm. Chỉ có tác dụng trong transaction này */
export const ghiTen = (tx: Tx, u: NguoiDung) => tx`select set_config('flw.nguoi', ${String(u.id)}, true)`

export async function phamViBangKe(tx: Tx): Promise<PhamVi | null> {
  const [r] = await tx<{ tu: string | null; den: string | null }[]>`select min(tu) as tu, max(den) as den from bang_ke`
  return r?.tu && r.den ? { tu: r.tu, den: r.den } : null
}

/**
 * Tính lại đối chiếu cho những vé bị ảnh hưởng.
 * Vé và dòng bảng kê chỉ liên quan nhau khi cùng code hoặc cùng số vé, nên bắt đầu từ các code và số vé vừa đổi,
 * lan ra tới khi không còn gì mới là đủ. Không phải đọc lại cả database mỗi lần lưu một vé.
 */
export async function tinhLaiDoiChieu(tx: Tx, mam: Mam) {
  const code = new Set<string>()
  const so = new Set<string>()
  const ves = new Map<number, VeRow>()
  const dongs = new Map<number, DongBangKe>()
  const cotVe = tx`id, ngay_xuat, loai, hanh_khach, so_ve, so_ve_chuan, code, chang, ngay_di, ngay_ve, phai_tra, gia_ban,
    duyet_ky, dc_trang_thai, dc_loi, dc_phai_tra, dc_hoa_hong`
  let codeMoi = [...new Set(mam.code ?? [])].filter(Boolean)
  let soMoi = [...new Set(mam.so_ve ?? [])].filter(Boolean)
  const themVe = (l: VeRow[]) => {
    for (const v of l) {
      if (ves.has(v.id)) continue
      ves.set(v.id, v)
      if (v.code && !code.has(v.code)) codeMoi.push(v.code)
      for (const s of v.so_ve_chuan) if (!so.has(s)) soMoi.push(s)
    }
  }
  if (mam.ids?.length) themVe(await tx<VeRow[]>`select ${cotVe} from ve where xoa_luc is null and id = any(${mam.ids})`)

  while (codeMoi.length || soMoi.length) {
    const c = [...new Set(codeMoi)].filter(x => !code.has(x))
    const s = [...new Set(soMoi)].filter(x => !so.has(x))
    codeMoi = []
    soMoi = []
    if (!c.length && !s.length) break
    c.forEach(x => code.add(x))
    s.forEach(x => so.add(x))
    const v = await tx<VeRow[]>`
      select ${cotVe} from ve where xoa_luc is null and (code = any(${c}::text[]) or so_ve_chuan && ${s}::text[])`
    const d = await tx<DongBangKe[]>`
      select id, loai, so_ct, ngay, code, ten_khach, so_khach, chang, ngay_bay, chac_ngay, phai_tra, hoa_hong
      from bang_ke_dong where code = any(${c}::text[]) or so_ct = any(${s}::text[])`
    themVe(v)
    for (const r of d) {
      if (dongs.has(r.id)) continue
      dongs.set(r.id, r)
      if (r.code && !code.has(r.code)) codeMoi.push(r.code)
      if (r.so_ct && !so.has(r.so_ct)) soMoi.push(r.so_ct)
    }
  }

  const phamVi = await phamViBangKe(tx)
  const { kq, daDung } = doiChieu([...ves.values()], [...dongs.values()].sort((a, b) => a.id - b.id), phamVi ?? { tu: '', den: '' })

  const doi: { id: number; tt: TrangThaiDC; loi: Loi[]; pt: number | null; hh: number | null }[] = []
  for (const v of ves.values()) {
    const o = kq.get(v.id)!
    let tt: TrangThaiDC = phamVi ? o.trang_thai : ''
    if ((tt === 'lech' || tt === 'khong') && v.duyet_ky && v.duyet_ky === chuKy(o)) tt = 'duyet'
    const moi = { id: v.id, tt, loi: o.loi, pt: o.phai_tra, hh: o.hoa_hong }
    if (tt !== v.dc_trang_thai || moi.pt !== v.dc_phai_tra || moi.hh !== v.dc_hoa_hong || chuKy({ trang_thai: 'lech', loi: moi.loi }) !== chuKy({ trang_thai: 'lech', loi: v.dc_loi }))
      doi.push(moi)
  }
  if (doi.length)
    await tx`
      update ve set dc_trang_thai = x.tt, dc_loi = x.loi, dc_phai_tra = x.pt, dc_hoa_hong = x.hh
      from jsonb_to_recordset(${tx.json(doi)}::jsonb) as x (id bigint, tt text, loi jsonb, pt numeric, hh numeric)
      where ve.id = x.id`
  if (dongs.size) {
    const dung = [...daDung]
    await tx`
      update bang_ke_dong set da_note = (id = any(${dung}::bigint[]))
      where id = any(${[...dongs.keys()]}::bigint[]) and da_note <> (id = any(${dung}::bigint[]))`
  }
}
