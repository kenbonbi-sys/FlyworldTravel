// Nối web với một file Google Sheet, để dữ liệu tự ghi sang đó mỗi khi có người lưu.
//   npm run noi-sheet
// Lệnh chép sẵn đoạn Apps Script kèm mã bí mật vào clipboard. Bạn dán vào file Sheet, triển khai, rồi dán địa chỉ nhận được vào đây.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { FILE_ENV, ghiEnv, layEnv } from './ghi-env'

const FILE = 'dan-vao-sheet.gs'
// Chạy lại thì dùng mã cũ, khỏi phải dán lại vào Sheet
const ma = layEnv('SHEET_MA') ?? randomBytes(24).toString('base64url')
ghiEnv('SHEET_MA', ma)
const doan = readFileSync('scripts/google-sheet.gs', 'utf8').replace('__MA__', ma)
writeFileSync(FILE, doan)
const chep = process.platform === 'win32' && spawnSync('clip', { input: doan }).status === 0

console.log(`
Trước tiên: mở file Google Sheet, bấm Chia sẻ, đổi "Bất kỳ ai có đường liên kết" thành "Hạn chế". File sẽ có tên khách và giá tiền.

1. Trong file đó, bấm Tiện ích mở rộng > Apps Script.
2. Xóa hết chữ đang có, dán đoạn ${chep ? 'vừa được chép sẵn (Ctrl+V)' : `trong file ${FILE}`}, bấm Lưu.
3. Bấm Triển khai > Tùy chọn triển khai mới > bánh răng > Ứng dụng web.
   Thực thi bằng tên: Tôi. Ai có quyền truy cập: Bất kỳ ai. Bấm Triển khai rồi cho phép.
4. Chép "URL của ứng dụng web", dán vào đây rồi bấm Enter.
`)
const rl = createInterface({ input: process.stdin, output: process.stdout })
const url = /https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/.exec(await rl.question('URL: '))?.[0] ?? process.env.SHEET_THU // SHEET_THU: chỉ để thử lệnh này với một Sheet giả trên máy
rl.close()
if (!url) {
  console.error('Địa chỉ chưa đúng. Địa chỉ bắt đầu bằng https://script.google.com/macros/s/ và kết thúc bằng /exec.')
  process.exitCode = 1
} else {
  const r = (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ma, thu: true }), signal: AbortSignal.timeout(30_000) }).then(x => x.json(), () => null)) as { ok?: boolean; ten?: string; loi?: string } | null
  if (!r?.ok) {
    console.error(r?.loi ? `Sheet trả lời: ${r.loi}. Dán lại đoạn mã rồi triển khai lại.` : 'Google chưa cho gọi vào. Xem lại bước 3, phần "Ai có quyền truy cập" phải là Bất kỳ ai.')
    process.exitCode = 1
  } else {
    ghiEnv('SHEET_URL', url)
    console.log(`Nối được với file "${r.ten}". Đã ghi vào ${FILE_ENV}. Chưa có dữ liệu nào được ghi sang.`)
  }
}
