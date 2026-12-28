import 'server-only'
import ExcelJS from 'exceljs'
import { ngayVN } from '@/lib/co-ban'
import { COT, type DongCongNo } from '@/lib/cot-cong-no'

const NF = '_(* #,##0_);_(* \\(#,##0\\);_(* "-"??_);_(@_)'
const chuCot = (i: number): string => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26))
const vt = (sua: string) => chuCot(COT.findIndex(c => c.sua === sua))

/** File công nợ giống mẫu công ty đang dùng: có công thức giá bán và lợi nhuận, lọc được, cố định dòng tiêu đề */
export async function fileCongNo(l: DongCongNo[], tenTrang: string) {
  const w = new ExcelJS.Workbook()
  const s = w.addWorksheet(tenTrang.replace(/[\\/?*[\]:]/g, '.').slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] })
  s.columns = COT.map(c => ({ width: c.rong }))
  s.addRow(COT.map(c => c.ten))
  l.forEach((v, j) => {
    const r = j + 2
    s.addRow(
      COT.map((c, i) => {
        const x = c.lay(v)
        if (i === 0) return new Date(`${v.ngay_xuat}T00:00:00Z`)
        if (c.sua === 'gia_ban' && v.gia_usd != null && v.ti_gia != null && v.gia_ban != null && Math.abs(v.gia_usd * v.ti_gia - v.gia_ban) < 2)
          return { formula: `${vt('gia_usd')}${r}*${vt('ti_gia')}${r}`, result: v.gia_usd * v.ti_gia }
        if (c.tong === 'lai')
          return v.lai == null ? null : { formula: `${vt('gia_ban')}${r}-${vt('phai_tra')}${r}-${vt('phai_tra_hnh')}${r}-${vt('phai_tra_ncc')}${r}`, result: v.lai }
        if (c.kieu === 'ngay') return ngayVN(x as string | null) || null
        return x === '' ? null : x
      }),
    )
  })
  const net = { style: 'thin' as const, color: { argb: 'FFBFBFBF' } }
  s.eachRow((r, n) => {
    r.eachCell({ includeEmpty: true }, (o, i) => {
      const c = COT[i - 1]
      o.font = { name: 'Times New Roman', size: 12, bold: n === 1 }
      o.border = { top: net, left: net, bottom: net, right: net }
      o.alignment = {
        vertical: 'middle', wrapText: n === 1 || c.kieu === 'doan' || c.sua === 'hang_ve',
        horizontal: n === 1 || i === 1 || i === 3 || i === 4 ? 'center' : undefined,
      }
      if (n === 1) o.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EAF3' } }
      else if (i === 1) o.numFmt = 'dd/mm/yyyy'
      else if (c.kieu === 'tien' && c.sua !== 'gia_usd' && c.sua !== 'ti_gia') o.numFmt = NF
    })
  })
  s.getRow(1).height = 32
  s.autoFilter = { from: 'A1', to: { row: l.length + 1, column: COT.length } }
  return w.xlsx.writeBuffer()
}
