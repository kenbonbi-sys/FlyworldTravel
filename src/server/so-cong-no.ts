import 'server-only'
import { chuanSoVe } from '@/lib/bang-ke'
import { dong, has, ngayVN } from '@/lib/co-ban'
import { chuanTen } from '@/lib/doi-chieu'
import type { SoCongNo, VeSo } from '@/lib/so-cong-no'
import { db } from './db'
import { khoaDoiChieu, tinhLaiDoiChieu, type Tx } from './doi-chieu'
import { LoiNguoiDung, type NguoiDung } from './quyen'

export type XemSo = { tong: number; moi: number; themO: number; daCo: number; boQua: number; tu: string; den: string; gia_ban: number }

const soChuan = (s: string) => [...new Set(s.split('\n').map(chuanSoVe).filter(Boolean))]
const khoa = (v: { code: string; loai: string; hanh_khach: string }) => `${v.code}|${v.loai}|${dong(v.hanh_khach).map(chuanTen).sort().join(',')}`

/** So sổ với vé đang có. Vé đã có thì chỉ điền ô còn trống, không ghi đè, nên nạp lại cùng file không sinh vé trùng */
async function phanLoai(tx: Tx, ds: VeSo[]) {
  const cu = await tx<(Record<string, unknown> & { id: number; code: string; loai: string; hanh_khach: string; so_ve_chuan: string[] })[]>`
    select * from ve where xoa_luc is null and (code = any(${[...new Set(ds.map(v => v.code).filter(Boolean))]}::text[])
      or so_ve_chuan && ${[...new Set(ds.flatMap(v => soChuan(v.so_ve)))]}::text[]) order by id`
  const kho = new Map<string, (typeof cu)[number][]>()
  for (const v of cu) kho.set(khoa(v), [...(kho.get(khoa(v)) ?? []), v])
  const moi: VeSo[] = []
  const sua: { id: number; ghi: Record<string, unknown> }[] = []
  let daCo = 0
  for (const v of ds) {
    const l = kho.get(khoa(v)) ?? []
    const so = soChuan(v.so_ve).join()
    let i = l.findIndex(c => c.so_ve_chuan.join() === so)
    if (i < 0) i = l.findIndex(c => !c.so_ve_chuan.length || !so)
    if (i < 0) {
      moi.push(v)
      continue
    }
    const [c] = l.splice(i, 1)
    const { tre: _tre, ...cot } = v
    const ghi: Record<string, unknown> = {}
    for (const [k, gt] of Object.entries(cot)) if (has(gt) && !has(c[k] as string)) ghi[k] = gt
    if (ghi.so_ve) ghi.so_ve_chuan = soChuan(v.so_ve)
    if (Object.keys(ghi).length) sua.push({ id: c.id, ghi })
    else daCo++
  }
  return { moi, sua, daCo }
}

function tomTat(so: SoCongNo, p: Awaited<ReturnType<typeof phanLoai>>): XemSo {
  const ngay = so.ve.map(v => v.ngay_xuat).sort()
  return {
    tong: so.ve.length, moi: p.moi.length, themO: p.sua.length, daCo: p.daCo, boQua: so.boQua,
    tu: ngay[0], den: ngay[ngay.length - 1], gia_ban: so.ve.reduce((a, v) => a + (v.gia_ban ?? 0), 0),
  }
}
const kiemTra = (so: SoCongNo) => {
  if (!so.ve.length) throw new LoiNguoiDung('File đúng mẫu sổ công nợ nhưng không có vé nào đọc được.')
  if (so.ve.length > 5000) throw new LoiNguoiDung('File có hơn 5000 vé, chia nhỏ theo tháng rồi nạp.')
}

export async function xemSo(so: SoCongNo): Promise<XemSo> {
  kiemTra(so)
  return db().begin(async tx => tomTat(so, await phanLoai(tx, so.ve))) as Promise<XemSo>
}

export async function nhapSo(u: NguoiDung, so: SoCongNo): Promise<string> {
  kiemTra(so)
  return db().begin(async tx => {
    await khoaDoiChieu(tx, u)
    const p = await phanLoai(tx, so.ve)
    const ids = p.sua.map(s => s.id)
    // Chia từng đợt để không vượt giới hạn 65.534 tham số mỗi câu của Postgres
    for (let i = 0; i < p.moi.length; i += 500) {
      const r = await tx<{ id: number }[]>`insert into ve ${tx(
        p.moi.slice(i, i + 500).map(({ tre, ...v }) => ({
          ...v,
          so_ve_chuan: soChuan(v.so_ve),
          // Giờ note thật không có trong sổ. Đặt sao cho vé ghi "trễ" vẫn là trễ, vé khác thì đúng hạn
          note_luc: new Date(Date.parse(`${v.ngay_xuat}T00:00:00+07:00`) + (tre ? 48 : 40) * 36e5),
          sua_boi: u.id,
          sua_luc: new Date(),
        })),
      )} returning id`
      ids.push(...r.map(x => x.id))
    }
    for (const s of p.sua) await tx`update ve set ${tx({ ...s.ghi, sua_boi: u.id })}, sua_luc = now() where id = ${s.id}`
    await tinhLaiDoiChieu(tx, { ids })
    const t = tomTat(so, p)
    return [
      `Đã nhập ${t.moi} vé mới từ sổ công nợ, xuất từ ${ngayVN(t.tu)} đến ${ngayVN(t.den)}.`,
      t.themO && `${t.themO} vé đã có được điền thêm ô còn trống.`,
      t.daCo && `${t.daCo} vé đã có đủ, giữ nguyên.`,
      t.boQua && `${t.boQua} dòng thiếu tên khách hoặc ngày, đã bỏ qua.`,
    ].filter(Boolean).join(' ')
  }) as Promise<string>
}
