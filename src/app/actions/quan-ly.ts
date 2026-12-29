'use server'
import { LOAI_CHI_PHI, homNay, laKy, laNgay, tinhTien } from '@/lib/co-ban'
import { docSoCongNo } from '@/lib/so-cong-no'
import { napBangKe as nap } from '@/server/bang-ke'
import { chay } from '@/server/chay'
import { db } from '@/server/db'
import { ghiTen } from '@/server/doi-chieu'
import { canQuyen } from '@/server/phien'
import { daGhi } from '@/server/sau-khi-ghi'
import { LoiNguoiDung } from '@/server/quyen'
import { nhapSo, xemSo } from '@/server/so-cong-no'
import * as ve from '@/server/ve'

/** Nhận bảng kê BGT hoặc sổ công nợ của công ty. Sổ thì trả bản xem trước, có xac_nhan mới ghi */
export async function napFile(f: FormData) {
  return chay(async () => {
    const u = await canQuyen('quan_ly')
    const file = f.get('file')
    if (!(file instanceof File) || !file.size) throw new LoiNguoiDung('Chưa chọn file.')
    if (file.size > 3_900_000) throw new LoiNguoiDung('File quá lớn, tối đa 3.9 MB.')
    const noiDung = await file.arrayBuffer()
    let so = null
    try {
      so = docSoCongNo(noiDung)
    } catch {
      // Không phải file Excel, để bước đọc bảng kê báo lỗi
    }
    if (so && f.get('xac_nhan') !== '1') return { xemSo: await xemSo(so) }
    const thongBao = so ? await nhapSo(u, so) : await nap(u, file.name, noiDung)
    daGhi()
    return { thongBao }
  }, 'nạp file Excel')
}
export async function duyetKhac(id: number) {
  return chay(async () => {
    await ve.duyetKhac(await canQuyen('quan_ly'), Number(id))
    daGhi()
    return { xong: true as const }
  }, 'duyệt vé khác BGT')
}
export async function suaO(id: number, cot: string, giaTri: string) {
  return chay(async () => {
    await ve.suaO(await canQuyen('quan_ly'), Number(id), String(cot), String(giaTri))
    daGhi()
    return { xong: true as const }
  }, 'sửa ô trong Bảng công nợ')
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
    daGhi()
    return { xong: true as const }
  }, 'ghi tiền thu')
}
export async function xoaThu(id: number) {
  return chay(async () => {
    const u = await canQuyen('quan_ly')
    await db().begin(async tx => {
      await ghiTen(tx, u)
      await tx`delete from thu_tien where id = ${Number(id)}`
    })
    daGhi()
    return { xong: true as const }
  }, 'xóa tiền thu')
}

export async function luuChiPhi(id: number | null, o: { ngay: string; loai: string; noiDung: string; soTien: string }) {
  return chay(async () => {
    const u = await canQuyen('quan_ly')
    const so = soTien(o.soTien)
    if (!laNgay(o.ngay)) throw new LoiNguoiDung('Ngày chưa đúng.')
    if (!(LOAI_CHI_PHI as readonly string[]).includes(o.loai)) throw new LoiNguoiDung('Chọn loại chi phí.')
    const v = { ngay: o.ngay, loai: o.loai, noi_dung: String(o.noiDung ?? '').trim().slice(0, 300), so_tien: so }
    const sql = db()
    if (id)
      await sql.begin(async tx => {
        await ghiTen(tx, u)
        await tx`update chi_phi set ${tx(v)} where id = ${Number(id)}`
      })
    else await sql`insert into chi_phi ${sql({ ...v, nhap_boi: u.id })}`
    daGhi()
    return { xong: true as const }
  }, 'lưu chi phí')
}
export async function xoaChiPhi(id: number) {
  return chay(async () => {
    const u = await canQuyen('quan_ly')
    await db().begin(async tx => {
      await ghiTen(tx, u)
      await tx`delete from chi_phi where id = ${Number(id)}`
    })
    daGhi()
    return { xong: true as const }
  }, 'xóa chi phí')
}
