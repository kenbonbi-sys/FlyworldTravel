import 'server-only'
import { docBangKe, type DongBangKe } from '@/lib/bang-ke'
import { congNgay, ngayVN, tien, type Loi, type TrangThaiDC } from '@/lib/co-ban'
import { db } from './db'
import { khoaDoiChieu, tinhLaiDoiChieu } from './doi-chieu'
import { LoiNguoiDung, type NguoiDung } from './quyen'

/** Nạp bảng kê công nợ BGT. Mỗi tháng một bảng, nạp bản mới thì thay bản cũ của tháng đó */
export async function napBangKe(u: NguoiDung, tenFile: string, noiDung: ArrayBuffer) {
  let k
  try {
    k = docBangKe(noiDung)
  } catch {
    k = null
  }
  if (!k) throw new LoiNguoiDung('Không đọc được. App nhận hai loại: bảng kê XLS trong mail của BGT, hoặc sổ CÔNG NỢ của công ty có các cột Hành khách, Code, Công ty, Giá bán.')
  const b = k
  const ky = b.tu.slice(0, 7)

  return db().begin(async tx => {
    await khoaDoiChieu(tx, u)
    const [cu] = await tx<{ id: number; tu: string; den: string }[]>`select id, tu, den from bang_ke where ky = ${ky}`
    if (cu && cu.den > b.den) throw new LoiNguoiDung(`Trên web đang có bảng kê mới hơn, đến ${ngayVN(cu.den)}.`)
    if (cu && b.tu > cu.tu) throw new LoiNguoiDung(`File này chỉ có từ ${ngayVN(b.tu)}, thiếu các ngày trước đó. Cần bảng kê từ ${ngayVN(cu.tu)}.`)

    const dongCu = cu
      ? await tx<Pick<DongBangKe, 'loai' | 'so_ct' | 'ten_khach' | 'phai_tra' | 'code'>[]>`
          select loai, so_ct, ten_khach, phai_tra, code from bang_ke_dong where bang_ke_id = ${cu.id}`
      : []
    const giaCu = new Map(dongCu.map(r => [r.loai + r.so_ct + r.ten_khach, r.phai_tra]))
    const doiGia = b.dong.filter(r => {
      const v = giaCu.get(r.loai + r.so_ct + r.ten_khach)
      return v != null && v !== r.phai_tra
    }).length

    const coMoi = new Set(b.dong.map(r => r.loai + r.so_ct))
    const bienMat = dongCu.filter(r => r.loai !== 'V' && r.phai_tra !== 0 && !coMoi.has(r.loai + r.so_ct)).length

    if (cu) await tx`delete from bang_ke where id = ${cu.id}`
    const [moi] = await tx<{ id: number }[]>`
      insert into bang_ke ${tx({
        ky, tu: b.tu, den: b.den, ten_file: tenFile.slice(0, 200), no_dau_ky: b.no_dau_ky, no_cuoi_ky: b.no_cuoi_ky,
        tong_ve: b.tong_ve, tong_phi: b.tong_phi, tong_thanh_toan: b.tong_thanh_toan, lech: b.lech, nap_boi: u.id,
      })} returning id`
    await tx`
      insert into bang_ke_dong (bang_ke_id, loai, so_ct, ngay, code, ten_khach, so_khach, chang, ngay_bay, chac_ngay, phai_tra, hoa_hong)
      select ${moi.id}, x.loai, x.so_ct, x.ngay, x.code, x.ten_khach, x.so_khach, x.chang,
        array(select jsonb_array_elements_text(x.ngay_bay)::date), x.chac_ngay, x.phai_tra, x.hoa_hong
      from jsonb_to_recordset(${tx.json(b.dong)}::jsonb) as x (id int, loai text, so_ct text, ngay date, code text, ten_khach text,
        so_khach int, chang text, ngay_bay jsonb, chac_ngay boolean, phai_tra numeric, hoa_hong numeric)
      order by x.id`
    if (b.phi.length) await tx`insert into bang_ke_phi ${tx(b.phi.map(p => ({ ...p, bang_ke_id: moi.id })))}`

    // Vé đang chờ công nợ, cùng mọi vé dính tới dòng cũ và dòng mới
    const cho = await tx<{ id: number }[]>`select id from ve where xoa_luc is null and dc_trang_thai in ('', 'cho', 'ngoai', 'khong')`
    await tinhLaiDoiChieu(tx, {
      ids: cho.map(v => v.id),
      code: [...dongCu, ...b.dong].map(r => r.code),
      so_ve: [...dongCu, ...b.dong].map(r => r.so_ct),
    })

    return (
      `Đã nạp bảng kê đến ${ngayVN(b.den)}, ${b.dong.length} dòng.` +
      (b.lech ? ` Chú ý: file cộng lại lệch ${tien(b.lech)} so với Nợ CK của BGT.` : '') +
      (doiGia ? ` Có ${doiGia} vé BGT đổi giá so với lần trước.` : '') +
      (bienMat ? ` Có ${bienMat} vé ở bản trước không còn trong bản này, kiểm tra lại với BGT.` : '')
    )
  })
}

export type TomTatBangKe = {
  id: number; ky: string; tu: string; den: string; ten_file: string
  no_dau_ky: number | null; no_cuoi_ky: number | null; tong_ve: number; tong_phi: number; tong_thanh_toan: number; lech: number | null
  nap_luc: Date; nguoi: string
}
export const dsBangKe = () => db()<TomTatBangKe[]>`
  select b.id, b.ky, b.tu, b.den, b.ten_file, b.no_dau_ky, b.no_cuoi_ky, b.tong_ve, b.tong_phi, b.tong_thanh_toan, b.lech, b.nap_luc,
    coalesce(n.ho_ten, '') as nguoi
  from bang_ke b left join nguoi_dung n on n.id = b.nap_boi order by b.ky desc`

export type VeLech = {
  id: number; code: string; hanh_khach: string; cong_ty: string; nguoi: string
  dc_trang_thai: TrangThaiDC; dc_loi: Loi[]; dc_phai_tra: number | null
}
/** So một ngày: vé BGT có phát sinh tiền, vé chưa note, vé note lệch, phí ngoài vé */
export async function soNgay(ngay: string) {
  const sql = db()
  const [dong, lech, phi] = await Promise.all([
    sql<(Pick<DongBangKe, 'id' | 'loai' | 'so_ct' | 'code' | 'ten_khach' | 'phai_tra'> & { da_note: boolean })[]>`
      select id, loai, so_ct, code, ten_khach, phai_tra, da_note from bang_ke_dong where ngay = ${ngay} order by id`,
    sql<VeLech[]>`
      select v.id, v.code, v.hanh_khach, v.cong_ty, coalesce(nullif(v.booker, ''), n.ho_ten, '') as nguoi, v.dc_trang_thai, v.dc_loi, v.dc_phai_tra
      from ve v left join nguoi_dung n on n.id = v.tao_boi
      where v.xoa_luc is null and v.dc_trang_thai in ('lech', 'khong') and (
        v.ngay_xuat = ${ngay} or v.dc_trang_thai = 'lech' and exists (
          select 1 from bang_ke_dong d where d.ngay = ${ngay} and (d.so_ct = any(v.so_ve_chuan) or d.code <> '' and d.code = v.code and v.dc_loi @> '[{"truong":"ngay_xuat"}]')))
      order by v.id`,
    sql<{ id: number; noi_dung: string; so_ct: string; so_tien: number }[]>`select id, noi_dung, so_ct, so_tien from bang_ke_phi where ngay = ${ngay} order by id`,
  ])
  const coTien = dong.filter(r => r.loai !== 'V' && r.phai_tra !== 0)
  return { coTien, chuaNote: coTien.filter(r => !r.da_note), khongTien: dong.length - coTien.length, lech, phi }
}

export async function khoangNgay() {
  const [r] = await db()<{ tu: string | null; den: string | null }[]>`select min(tu) as tu, max(den) as den from bang_ke`
  if (!r?.tu || !r.den) return null
  const thieu = await db()<{ ngay: string; n: number }[]>`
    select ngay, count(*) as n from bang_ke_dong where loai <> 'V' and not da_note and phai_tra <> 0 group by 1`
  const dem = new Map(thieu.map(x => [x.ngay, x.n]))
  const ngay: { ngay: string; thieu: number }[] = []
  for (let x = r.den; x >= r.tu && ngay.length < 400; x = congNgay(x, -1)) ngay.push({ ngay: x, thieu: dem.get(x) ?? 0 })
  return { tu: r.tu, den: r.den, ngay }
}
