import 'server-only'
import { congThang, tenKy, type Ve } from '@/lib/co-ban'
import { db } from './db'

export type VeTinh = Ve & {
  ky: string; nhom: string; nguoi: string; so_khach: number; tre: boolean; da_chot: boolean
  phai_tra_tinh: number | null; hoa_hong_tinh: number | null; lai: number | null
  dc_trang_thai: string; dc_loi: { truong: string; nhan: string; ghi: string; bgt: string }[]
}
const dauKy = (ky: string) => `${ky}-01`

/** Các tháng có dữ liệu, mới nhất trước, luôn có tháng hiện tại */
export async function dsKy(kyNay: string) {
  const l = await db()<{ ky: string }[]>`
    select to_char(ngay_xuat, 'YYYY-MM') as ky from ve where xoa_luc is null
    union select to_char(ngay, 'YYYY-MM') from chi_phi union select ky from thu_tien union select ky from bang_ke`
  return [...new Set([kyNay, ...l.map(x => x.ky)])].sort().reverse()
}

export type CongTyNo = {
  ten: string; gom: string[]; khach: number; doanh_thu: number; lai: number; da_thu: number; con_no: number; tong_no: number
}
/** Công nợ theo công ty tới hết tháng `ky`. Còn nợ = doanh thu trừ đã thu */
export async function congNoCongTy(ky: string): Promise<CongTyNo[]> {
  const sau = dauKy(congThang(ky, 1))
  const l = await db()<CongTyNo[]>`
    with v as (
      select nhom, coalesce(sum(so_khach) filter (where ky = ${ky}), 0) as khach,
        coalesce(sum(gia_ban) filter (where ky = ${ky}), 0) as doanh_thu,
        coalesce(sum(lai) filter (where ky = ${ky}), 0) as lai,
        coalesce(sum(gia_ban), 0) as tong_ban,
        array_agg(distinct cong_ty) filter (where cong_ty <> '' and (ky = ${ky} or gia_ban <> 0)) as gom
      from ve_tinh where da_chot and ngay_xuat < ${sau} group by nhom
    ), t as (
      select cong_ty, coalesce(sum(so_tien) filter (where ky = ${ky}), 0) as thu, sum(so_tien) as tong_thu
      from thu_tien where ky <= ${ky} group by cong_ty
    )
    select coalesce(v.nhom, t.cong_ty) as ten, coalesce(v.gom, '{}') as gom, coalesce(v.khach, 0) as khach,
      coalesce(v.doanh_thu, 0) as doanh_thu, coalesce(v.lai, 0) as lai, coalesce(t.thu, 0) as da_thu,
      coalesce(v.doanh_thu, 0) - coalesce(t.thu, 0) as con_no, coalesce(v.tong_ban, 0) - coalesce(t.tong_thu, 0) as tong_no
    from v full join t on t.cong_ty = v.nhom`
  return l.filter(o => o.khach || o.doanh_thu || o.tong_no || o.da_thu).sort((a, b) => b.tong_no - a.tong_no || b.doanh_thu - a.doanh_thu)
}

export type Thang = { ky: string; doanh_thu: number; gia_von: number; lai_gop: number; chi_phi: number; lai: number }
/** Doanh thu, giá vốn, chi phí, lãi của các tháng gần nhất */
export async function theoThang(ky: string, soThang = 6): Promise<Thang[]> {
  const cac = Array.from({ length: soThang }, (_, i) => congThang(ky, i - soThang + 1))
  const l = await db()<Omit<Thang, 'lai'>[]>`
    select m.ky, coalesce(v.dt, 0) as doanh_thu, coalesce(v.gv, 0) as gia_von, coalesce(v.lg, 0) as lai_gop, coalesce(c.cp, 0) as chi_phi
    from unnest(${cac}::text[]) m (ky)
    left join (
      select ky, sum(gia_ban) as dt, sum(lai) as lg, sum(gia_ban - lai) filter (where lai is not null) as gv
      from ve_tinh where da_chot and ngay_xuat >= ${dauKy(cac[0])} and ngay_xuat < ${dauKy(congThang(ky, 1))} group by ky
    ) v on v.ky = m.ky
    left join (select to_char(ngay, 'YYYY-MM') as ky, sum(so_tien) as cp from chi_phi group by 1) c on c.ky = m.ky
    order by m.ky`
  return l.map(x => ({ ...x, lai: x.lai_gop - x.chi_phi }))
}

export async function tongKetThang(ky: string) {
  const sql = db()
  const [[v], [t], [no], [phi]] = await Promise.all([
    sql<{ phai_tra_bgt: number; phai_tra_khac: number; hoa_hong: number; thieu_ban: number; thieu_tra: number }[]>`
      select coalesce(sum(phai_tra_tinh), 0) as phai_tra_bgt, coalesce(sum(coalesce(phai_tra_hnh, 0) + coalesce(phai_tra_ncc, 0)), 0) as phai_tra_khac,
        coalesce(sum(hoa_hong_tinh), 0) as hoa_hong, count(*) filter (where gia_ban is null) as thieu_ban, count(*) filter (where phai_tra_tinh is null) as thieu_tra
      from ve_tinh where da_chot and ngay_xuat >= ${dauKy(ky)} and ngay_xuat < ${dauKy(congThang(ky, 1))}`,
    sql<{ thu: number }[]>`select coalesce(sum(so_tien), 0) as thu from thu_tien where ky = ${ky}`,
    sql<{ no: number }[]>`
      select (select coalesce(sum(gia_ban), 0) from ve_tinh where da_chot) - (select coalesce(sum(so_tien), 0) from thu_tien) as no`,
    sql<{ phi: number }[]>`select coalesce(sum(so_tien), 0) as phi from bang_ke_phi where to_char(ngay, 'YYYY-MM') = ${ky}`,
  ])
  return { ...v, da_thu: t.thu, tong_no: no.no, phi_bgt: phi.phi }
}

export type NhanVienThang = { ten: string; qt: number; qn: number; khac: number; tre: number }
export async function veTheoNhanVien(ky: string): Promise<NhanVienThang[]> {
  return db()<NhanVienThang[]>`
    select initcap(lower(min(ten))) as ten, coalesce(sum(so_khach) filter (where tuyen = 'QT'), 0) as qt,
      coalesce(sum(so_khach) filter (where tuyen = 'QN'), 0) as qn,
      count(*) filter (where loai <> 'Đã xuất') as khac, coalesce(sum(so_khach) filter (where tre), 0) as tre
    from (
      select v.*, coalesce(nullif(v.booker, ''), n.ho_ten, 'Chưa ghi tên') as ten
      from ve_tinh v left join nguoi_dung n on n.id = v.tao_boi
      where v.da_chot and v.ngay_xuat >= ${dauKy(ky)} and v.ngay_xuat < ${dauKy(congThang(ky, 1))}
    ) x group by lower(ten)
    order by coalesce(sum(so_khach), 0) desc, ten`
}

export type ChiPhi = { id: number; ngay: string; loai: string; noi_dung: string; so_tien: number }
export const dsChiPhi = (ky: string) => db()<ChiPhi[]>`
  select id, ngay, loai, noi_dung, so_tien from chi_phi
  where ngay >= ${dauKy(ky)} and ngay < ${dauKy(congThang(ky, 1))} order by ngay desc, id desc`

export type LanThu = { id: number; cong_ty: string; ngay: string; so_tien: number; ghi_chu: string; nguoi: string }
export const dsThu = (ky: string) => db()<LanThu[]>`
  select t.id, t.cong_ty, t.ngay, t.so_tien, t.ghi_chu, coalesce(n.ho_ten, '') as nguoi
  from thu_tien t left join nguoi_dung n on n.id = t.nhap_boi where t.ky = ${ky} order by t.ngay, t.id`

export async function soVeThang(ky: string) {
  const [r] = await db()<{ n: number }[]>`
    select coalesce(sum(so_khach), 0) as n from ve where xoa_luc is null and ngay_xuat >= ${dauKy(ky)} and ngay_xuat < ${dauKy(congThang(ky, 1))}`
  return r.n
}

/** Bảng công nợ đủ cột, cho màn hình lưới và file Excel */
export async function bangCongNo(l: { ky: string; nhom: string; q: string; so?: number }) {
  const sql = db()
  const q = `%${l.q.replace(/[\\%_]/g, c => `\\${c}`)}%`
  const dk = sql`
    ${l.ky ? sql`v.ngay_xuat >= ${dauKy(l.ky)} and v.ngay_xuat < ${dauKy(congThang(l.ky, 1))}` : sql`true`}
    and ${l.nhom ? sql`v.nhom = ${l.nhom}` : sql`true`}
    and ${l.q ? sql`concat_ws(' ', v.hanh_khach, v.code, v.so_ve, v.cong_ty, v.nguoi_dat, v.tau, v.hd_vao, v.hd_ra, v.ghi_chu) ilike ${q}` : sql`true`}`
  const [ve, [tong]] = await Promise.all([
    sql<VeTinh[]>`
      select v.*, coalesce(nullif(v.booker, ''), n.ho_ten, '') as nguoi from ve_tinh v left join nguoi_dung n on n.id = v.tao_boi
      where ${dk} order by v.ngay_xuat, v.id ${l.so ? sql`limit ${l.so}` : sql``}`,
    sql<Record<'dong' | 'gia_ban' | 'phi_dv' | 'gia_hd_bgt' | 'phai_tra' | 'phai_tra_hnh' | 'phai_tra_ncc' | 'hoa_hong' | 'lai' | 'chua_lai', number>[]>`
      select count(*) as dong, coalesce(sum(gia_ban), 0) as gia_ban, coalesce(sum(phi_dv), 0) as phi_dv, coalesce(sum(gia_hd_bgt), 0) as gia_hd_bgt,
        coalesce(sum(phai_tra_tinh), 0) as phai_tra, coalesce(sum(phai_tra_hnh), 0) as phai_tra_hnh, coalesce(sum(phai_tra_ncc), 0) as phai_tra_ncc,
        coalesce(sum(hoa_hong_tinh), 0) as hoa_hong, coalesce(sum(lai), 0) as lai, count(*) filter (where da_chot and lai is null) as chua_lai
      from ve_tinh v where ${dk}`,
  ])
  return { ve, tong }
}
export const dsNhomCongTy = async () =>
  (await db()<{ nhom: string }[]>`select distinct nhom from ve_tinh where cong_ty <> '' order by nhom`).map(x => x.nhom)

export const tenKyFile = (ky: string) => (ky ? tenKy(ky).replace('/', '.') : 'TẤT CẢ')
