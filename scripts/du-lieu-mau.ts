// Đổ dữ liệu bịa để xem thử app trên máy. Chỉ chạy với database trên máy mình, không bao giờ chạy lên Supabase.
//   npm run du-lieu-mau
// Tài khoản mẫu: quan (super admin), linh (quản lý), lan và minh (nhân viên). Mật khẩu chung: xem-thu-2026
import { mkdirSync, writeFileSync } from 'node:fs'
import { congNgay, congThang, homNay, type VeNhap } from '../src/lib/co-ban'
import { db } from '../src/server/db'
import { napBangKe } from '../src/server/bang-ke'
import { bamMatKhau } from '../src/server/mat-khau'
import type { NguoiDung } from '../src/server/quyen'
import { themVe } from '../src/server/ve'
import { fileBangKe, type DongMau } from './bang-ke-mau'
import { chuoiKetNoi } from './env'

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(chuoiKetNoi())) {
  console.error('DATABASE_URL không phải database trên máy này. Dừng lại để khỏi đổ dữ liệu bịa vào dữ liệu thật.')
  process.exit(1)
}
const sql = db()
if ((await sql`select 1 from ve limit 1`).length || (await sql`select 1 from bang_ke limit 1`).length) {
  console.error('Database đã có vé hoặc bảng kê. Chỉ đổ dữ liệu mẫu vào database trống.')
  process.exit(1)
}

let hat = 7
const ngauNhien = () => (hat = (hat * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
const so = (a: number, b: number) => a + Math.floor(ngauNhien() * (b - a + 1))
const chon = <T,>(a: readonly T[]) => a[so(0, a.length - 1)]
const dmy = (s: string) => s.split('-').reverse().join('/')

const mk = await bamMatKhau('xem-thu-2026')
await sql`insert into nguoi_dung ${sql([
  { ten_dang_nhap: 'quan', ho_ten: 'Quân', vai_tro: 'super_admin', mat_khau: mk },
  { ten_dang_nhap: 'linh', ho_ten: 'Linh', vai_tro: 'quan_ly', mat_khau: mk },
  { ten_dang_nhap: 'lan', ho_ten: 'Lan', vai_tro: 'nhan_vien', mat_khau: mk },
  { ten_dang_nhap: 'minh', ho_ten: 'Minh', vai_tro: 'nhan_vien', mat_khau: mk },
])} on conflict (ten_dang_nhap) do nothing`
const nguoi = await sql<NguoiDung[]>`select id, ten_dang_nhap, ho_ten, vai_tro from nguoi_dung`
const ai = (t: string) => nguoi.find(u => u.ten_dang_nhap === t)!
const chu = ai('quan')

const HO = ['NGUYEN', 'TRAN', 'LE', 'PHAM', 'HOANG', 'VO', 'DANG', 'BUI']
const TEN = ['VAN BINH', 'THI HOA', 'MINH TUAN', 'NGOC MAI', 'QUOC BAO', 'THU TRANG', 'DUC LONG', 'KIM NGAN']
const CTY = [['AN PHÁT', ''], ['AN PHÁT', 'KẾ TOÁN'], ['SAO MAI', ''], ['BIỂN XANH', 'VẬN HÀNH'], ['HẢI ĐĂNG', ''], ['LÔ 10', ''], ['LÔ 21', '']] as const
const NOI_DIA = [['SGN', 'HAN'], ['SGN', 'DAD'], ['HAN', 'PQC'], ['SGN', 'VCA']]
const QUOC_TE = [['SGN', 'SIN'], ['HAN', 'ICN'], ['SGN', 'BKK']]
const chuNgau = () => Array.from({ length: 5 }, () => chon([...'ABCDEFGHJKLMNPQRSTUVWXYZ'])).join('') + so(2, 9)

const kyNay = homNay().slice(0, 7)
const denMoi = congNgay(homNay(), -1)
let nBangKe = 0
let duNo = 120_000_000
for (let lui = 5; lui >= 0; lui--) {
  const ky = congThang(kyNay, -lui)
  const tu = `${ky}-01`
  const den = lui ? congNgay(`${congThang(ky, 1)}-01`, -1) : denMoi
  if (den < tu) continue
  const dong: DongMau[] = []
  const ve: { u: NguoiDung; n: VeNhap }[] = []
  for (let ngay = tu; ngay <= den; ngay = congNgay(ngay, 1)) {
    for (let k = so(0, 3); k > 0; k--) {
      const qt = ngauNhien() < 0.3
      const [a, b] = chon(qt ? QUOC_TE : NOI_DIA)
      const vj = ngauNhien() < 0.35
      const code = chuNgau()
      const ten = `${chon(HO)}/${chon(TEN)}`
      const bay = congNgay(ngay, so(5, 40))
      const gia = qt ? so(60, 140) * 100_000 : so(14, 48) * 100_000
      const so_ct = vj ? `VJA${code}` : `738-${so(1_000_000_000, 9_999_999_999)}`
      dong.push({ ngay, so_ct, t: 'S', ten: `${ten} ${chon(['MR', 'MS'])}`, hanh_trinh: `${a}${vj ? 'VJ' : 'VN'}${b}`, ngay_bay: dmy(bay), code, hoa_hong: vj ? 0 : 30_000, tien: gia })
      // Tháng này để lại vài vé chưa note và vài vé note sai, để thấy phần đối chiếu
      const r = lui ? 1 : ngauNhien()
      if (r < 0.1) continue
      const [cong_ty, phong] = chon(CTY)
      const ban = Math.round((gia * (1.05 + ngauNhien() * 0.07)) / 10_000) * 10_000
      ve.push({
        u: ai(chon(['lan', 'minh', 'linh'])),
        n: {
          ngay_xuat: r < 0.14 ? congNgay(ngay, -1) : ngay, loai: 'Đã xuất', cong_ty, phong, nguoi_dat: chon(['Ms Yến', 'Mr Sơn', 'Ms Hạnh', '']),
          hanh_khach: r > 0.14 && r < 0.18 ? `${ten.replace('/', ' ')} ANH` : ten.replace('/', ' '), so_ve: so_ct, code, hang: vj ? 'VJ' : 'VN',
          chang: r > 0.18 && r < 0.21 ? `${a}-HPH` : `${a}-${b}`, ngay_di: bay, hang_ve: 'Economy',
          ...(qt ? { gia_usd: (ban / 26_000).toFixed(0), ti_gia: '26,000', gia_ban: String(Math.round(ban / 26_000) * 26_000) } : { gia_ban: String(ban) }),
        },
      })
    }
  }
  if (!lui || lui === 2) dong.push({ ngay: congNgay(tu, 5), so_ct: 'PHI01', t: 'F', ten: 'Phí đổi vé ngoài giờ', tien: 450_000 })
  dong.push({ ngay: congNgay(tu, 9) > den ? den : congNgay(tu, 9), so_ct: 'PT01', t: 'C', ten: 'Flyworld thanh toán', tien: -so(60, 110) * 1_000_000 })
  const file = fileBangKe({ tu, den, dauKy: duNo, dong })
  duNo += dong.filter(d => d.t !== 'V').reduce((a, d) => a + d.tien, 0)
  await napBangKe(ai('linh'), `bang-ke-${ky}.xls`, file.buffer as ArrayBuffer)
  nBangKe++
  for (const { u, n } of ve) {
    const r = await themVe({ ...chu, id: u.id }, [{ ...n, booker: u.ho_ten }], { cach: 'xac_nhan' })
    if (!('xong' in r)) throw new Error(JSON.stringify(r))
  }
  // Vé cũ coi như note đúng hạn: 16:00 hôm sau
  await sql`update ve set note_luc = (ngay_xuat + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' + interval '16 hours'
    where to_char(ngay_xuat, 'YYYY-MM') = ${ky} and id % 17 <> 0`
  for (const [loai, tien, nd] of [['Lương', 6_000_000, 'Lương nhân viên'], ['Mặt bằng', 1_500_000, 'Thuê văn phòng'], ['Điện nước, internet', so(4, 7) * 100_000, '']] as const)
    if (congNgay(tu, 4) <= homNay()) await sql`insert into chi_phi (ngay, loai, noi_dung, so_tien, nhap_boi) values (${congNgay(tu, 4)}, ${loai}, ${nd}, ${tien}, ${ai('linh').id})`
}
await sql`
  insert into thu_tien (cong_ty, ky, ngay, so_tien, ghi_chu, nhap_boi)
  select nhom, ky, least((ky || '-01')::date + 40, current_date), sum(gia_ban), 'Chuyển khoản', ${ai('linh').id}
  from ve_tinh where ky < ${kyNay} and not (ky = ${congThang(kyNay, -1)} and nhom in ('SAO MAI', 'HẢI ĐĂNG')) group by nhom, ky having sum(gia_ban) > 0`

mkdirSync('mau', { recursive: true })
writeFileSync('mau/bang-ke-mau.xls', fileBangKe({
  tu: `${kyNay}-01`, den: denMoi, dauKy: 0,
  dong: [{ ngay: denMoi, so_ct: '738-1112223334', t: 'S', ten: 'NGUYEN/VAN AN MR', hanh_trinh: 'SGNVNHAN', code: 'MAU12A', tien: 2_500_000 }],
}))
const [d] = await sql`select count(*) as ve, count(*) filter (where dc_trang_thai = 'ok') as khop, count(*) filter (where dc_trang_thai = 'lech') as lech from ve`
console.log(`Đã đổ ${nBangKe} bảng kê, ${d.ve} vé (${d.khop} khớp, ${d.lech} lệch). Đăng nhập: quan, linh, lan hoặc minh. Mật khẩu nằm ở đầu file scripts/du-lieu-mau.ts`)
await sql.end()
