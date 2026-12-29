// Khôi phục bản sao lưu vào một database TRỐNG, ví dụ một project Supabase mới tạo.
//   $env:KHOI_PHUC_VAO = "postgresql://..."; npm run khoi-phuc -- sao-luu/2026-12-30.json.gz
// Database đã có vé hay tài khoản thì lệnh dừng lại, không ghi đè.
import { readFileSync } from 'node:fs'
import postgres from 'postgres'
import { tuyChonKetNoi } from '../src/server/ket-noi'
import { moBanSao } from '../src/server/sao-luu'
import { chayMigrate } from './chay-migrate'
import { doVao } from './do-vao'

const file = process.argv[2]
const vao = process.env.KHOI_PHUC_VAO
if (!file || !vao) {
  console.error('Cách dùng: đặt KHOI_PHUC_VAO là chuỗi kết nối của database trống, rồi chạy npm run khoi-phuc -- <file sao lưu>')
  process.exit(1)
}
const b = moBanSao(readFileSync(file))
const sql = postgres(vao, { ...tuyChonKetNoi(vao), max: 1, onnotice: () => {} })
try {
  await chayMigrate(sql)
  const dem = await doVao(sql, b)
  console.log(`Đã khôi phục bản chụp lúc ${b.luc}: ${dem.ve} vé, ${dem.nguoi_dung} tài khoản, ${dem.bang_ke} bảng kê, ${dem.thu_tien} lần thu, ${dem.chi_phi} chi phí.`)
  console.log('Tiếp theo: trỏ .env.local sang database này rồi chạy npm run khoa-db để web dùng nó.')
} catch (e) {
  console.error(`Chưa khôi phục được: ${e instanceof Error ? e.message : e}`)
  process.exitCode = 1
} finally {
  await sql.end()
}
