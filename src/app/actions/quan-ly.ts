'use server'
import { refresh } from 'next/cache'
import { LOAI_CHI_PHI, homNay, laKy, laNgay, tinhTien } from '@/lib/co-ban'
import { napBangKe as nap } from '@/server/bang-ke'
import { chay } from '@/server/chay'
import { db } from '@/server/db'
import { canQuyen } from '@/server/phien'
import { LoiNguoiDung } from '@/server/quyen'
import * as ve from '@/server/ve'

export async function napBangKe(f: FormData) {
  return chay(async () => {
    const u = await canQuyen('quan_ly')
    const file = f.get('file')
    if (!(file instanceof File) || !file.size) throw new LoiNguoiDung('Chưa chọn file.')
    if (file.size > 3_900_000) throw new LoiNguoiDung('File quá lớn, tối đa 3.9 MB.')
    const thongBao = await nap(u, file.name, await file.arrayBuffer())
    refresh()
    return { thongBao }
  })
}
export async function duyetKhac(id: number) {
  return chay(async () => {
    await ve.duyetKhac(await canQuyen('quan_ly'), Number(id))
    refresh()
    return { xong: true as const }
  })
}
export async function suaO(id: number, cot: string, giaTri: string) {
  return chay(async () => {
    await ve.suaO(await canQuyen('quan_ly'), Number(id), String(cot), String(giaTri))
    refresh()
    return { xong: true as const }
  })
}

const soTien = (t: string) => {
  const v = tinhTien(t)
  if (v == null || !Number.isInteger(v) || v <= 0 || v >= 1e12) throw new LoiNguoiDung('Số tiền chưa đúng.')
  return v
}

export async function thuTien(o: { congTy: string; ky: string; ngay: string; soTien: string; ghiChu: string }) {
  return chay(async () => {
    const u = await canQuyen('quan_ly')
    const so = soTien(o.soTien)
    if (!o.congTy || !laKy(o.ky)) throw new LoiNguoiDung('Thiếu công ty hoặc tháng công nợ.')
    if (!laNgay(o.ngay) || o.ngay > homNay()) throw new LoiNguoiDung('Ngày thu chưa đúng.')
    await db()`insert into thu_tien (cong_ty, ky, ngay, so_tien, ghi_chu, nhap_boi)
      values (${o.congTy.slice(0, 200)}, ${o.ky}, ${o.ngay}, ${so}, ${String(o.ghiChu ?? '').trim().slice(0, 200)}, ${u.id})`
    refresh()
    return { xong: true as const }
  })
}
export async function xoaThu(id: number) {
  return chay(async () => {
    await canQuyen('quan_ly')
    await db()`delete from thu_tien where id = ${Number(id)}`
    refresh()
    return { xong: true as const }
  })
}

export async function luuChiPhi(id: number | null, o: { ngay: string; loai: string; noiDung: string; soTien: string }) {
  return chay(async () => {
    const u = await canQuyen('quan_ly')
    const so = soTien(o.soTien)
    if (!laNgay(o.ngay)) throw new LoiNguoiDung('Ngày chưa đúng.')
    if (!(LOAI_CHI_PHI as readonly string[]).includes(o.loai)) throw new LoiNguoiDung('Chọn loại chi phí.')
    const v = { ngay: o.ngay, loai: o.loai, noi_dung: String(o.noiDung ?? '').trim().slice(0, 300), so_tien: so }
    const sql = db()
    if (id) await sql`update chi_phi set ${sql(v)} where id = ${Number(id)}`
    else await sql`insert into chi_phi ${sql({ ...v, nhap_boi: u.id })}`
    refresh()
    return { xong: true as const }
  })
}
export async function xoaChiPhi(id: number) {
  return chay(async () => {
    await canQuyen('quan_ly')
    await db()`delete from chi_phi where id = ${Number(id)}`
    refresh()
    return { xong: true as const }
  })
}
