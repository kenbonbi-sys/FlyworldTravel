import 'server-only'
import { gioVN } from '@/lib/co-ban'
import { COT, type DongCongNo } from '@/lib/cot-cong-no'
import { bangCongNo } from './bao-cao'
import { baoLoi } from './bao-loi'
import { db } from './db'
import { layLichSu } from './lich-su'

// Bản để xem trên Google Sheet. App gửi dữ liệu tới đoạn Apps Script dán trong file đó (scripts/google-sheet.gs), kèm mã bí mật.
// Khôi phục thì dùng bản sao lưu ở src/server/sao-luu.ts, không dùng Sheet.
export const coSheet = () => !!(process.env.SHEET_URL && process.env.SHEET_MA)

type Kieu = 'chu' | 'ngay' | 'tien'
export type Trang = { ten: string; kieu: Kieu[]; dong: (string | number | null)[][] }
/** Sheets đếm ngày từ 30/12/1899. Gửi số thì không bị lệch ngày vì múi giờ hay kiểu ngày của file */
export const soNgay = (iso: string | null) => (iso ? Date.parse(iso) / 864e5 + 25569 : null)

export async function cacTrang(): Promise<Trang[]> {
  const sql = db()
  const { ve } = await bangCongNo({ ky: '', nhom: '', q: '' })
  const thu = await sql<{ ngay: string; cong_ty: string; ky: string; so_tien: number; ghi_chu: string; nguoi: string }[]>`
    select t.ngay, t.cong_ty, t.ky, t.so_tien, t.ghi_chu, coalesce(n.ho_ten, '') as nguoi from thu_tien t left join nguoi_dung n on n.id = t.nhap_boi order by t.ngay, t.id`
  const chi = await sql<{ ngay: string; loai: string; noi_dung: string; so_tien: number }[]>`select ngay, loai, noi_dung, so_tien from chi_phi order by ngay, id`
  const ls = await layLichSu()
  return [
    {
      ten: 'Vé', kieu: COT.map(c => (c.kieu === 'doan' ? 'chu' : c.kieu)),
      dong: [COT.map(c => c.ten), ...ve.map((v: DongCongNo) => COT.map(c => (c.kieu === 'ngay' ? soNgay(c.lay(v) as string | null) : c.lay(v))))],
    },
    { ten: 'Tiền thu', kieu: ['ngay', 'chu', 'chu', 'tien', 'chu', 'chu'], dong: [['Ngày thu', 'Công ty', 'Tháng công nợ', 'Số tiền', 'Ghi chú', 'Người nhập'], ...thu.map(t => [soNgay(t.ngay), t.cong_ty, t.ky, t.so_tien, t.ghi_chu, t.nguoi])] },
    { ten: 'Chi phí', kieu: ['ngay', 'chu', 'chu', 'tien'], dong: [['Ngày', 'Loại', 'Nội dung', 'Số tiền'], ...chi.map(c => [soNgay(c.ngay), c.loai, c.noi_dung, c.so_tien])] },
    {
      ten: 'Lịch sử sửa', kieu: ['chu', 'chu', 'chu', 'chu', 'chu'],
      dong: [['Lúc', 'Người sửa', 'Việc', 'Vé hoặc khoản tiền', 'Thay đổi'], ...ls.map(l => [gioVN(l.luc), l.nguoi, l.viec, l.ten, l.doi.map(d => `${d.nhan}: ${d.cu} → ${d.moi}`).join('\n')])],
    },
    { ten: 'Cập nhật', kieu: ['chu', 'chu'], dong: [['Ghi lần cuối', gioVN(Date.now())], ['Số vé', String(ve.length)], ['Lưu ý', 'File này do web tự ghi. Sửa ở đây không đổi dữ liệu trên web và sẽ bị ghi đè.']] },
  ]
}

export async function ghiSheet() {
  const r = await fetch(process.env.SHEET_URL!, {
    // Apps Script trả lời bằng cách chuyển hướng, fetch tự đi theo
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ma: process.env.SHEET_MA, trang: await cacTrang() }), signal: AbortSignal.timeout(120_000), cache: 'no-store',
  }).catch(e => { throw new Error(`Không gọi được Google (${e instanceof Error ? e.name : 'không rõ'})`) })
  const kq = (await r.json().catch(() => null)) as { ok?: boolean; loi?: string } | null
  if (!kq?.ok) throw new Error(kq?.loi ? `Google Sheet: ${kq.loi}` : `Google trả về mã ${r.status}, xem lại phần Triển khai của Apps Script`)
}

const cho = (ms: number) => new Promise(r => setTimeout(r, ms))
/** Dữ liệu vừa đổi thì đợi một nhịp rồi mới ghi. Có người lưu tiếp trong lúc đợi thì nhường cho lần sau, nên lưu dồn mười vé chỉ ghi Sheet một lần */
export async function henGhiSheet(doi = 20_000) {
  if (!coSheet()) return
  try {
    const sql = db()
    const [{ luc }] = await sql<{ luc: string }[]>`
      insert into dong_bo (ten, doi_luc) values ('sheet', clock_timestamp()) on conflict (ten) do update set doi_luc = clock_timestamp() returning doi_luc::text as luc`
    await cho(doi)
    const [con] = await sql`select 1 from dong_bo where ten = 'sheet' and doi_luc = ${luc}::text::timestamptz`
    if (!con) return
    await ghiSheet()
    await sql`update dong_bo set xong_luc = now() where ten = 'sheet'`
  } catch (e) {
    await baoLoi('ghi sang Google Sheet', e, { gio: 6 })
  }
}
