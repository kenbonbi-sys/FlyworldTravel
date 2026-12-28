// Hỏi mật khẩu database rồi tự ghi DATABASE_ADMIN_URL (tài khoản chủ, chỉ dùng trên máy) vào .env.local. Mật khẩu gõ vào không hiện lên màn hình.
//   npm run noi-supabase
// Cần dòng SUPABASE_MAU trong .env.local: chuỗi Transaction pooler chép từ nút Connect, giữ nguyên [YOUR-PASSWORD].
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import postgres from 'postgres'
import { tuyChonKetNoi } from '../src/server/ket-noi'

const FILE = process.env.ENV_FILE ?? '.env.local'
const cu = readFileSync(FILE, 'utf8')
const mau = /^SUPABASE_MAU=(.+)$/m.exec(cu)?.[1].trim()
if (!mau || !/\[YOUR-[A-Z-]*PASSWORD\]/.test(mau)) {
  console.error(`Thiếu dòng SUPABASE_MAU có [YOUR-PASSWORD] trong ${FILE}.`)
  process.exit(1)
}

const mk = await new Promise<string>(ok => {
  console.log('Dán hoặc gõ mật khẩu database rồi bấm Enter. Chữ sẽ không hiện ra, đó là bình thường.')
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY })
  ;(rl as unknown as { _writeToOutput: () => void })._writeToOutput = () => {}
  rl.once('line', l => {
    rl.close()
    ok(l.trim())
  })
})
console.log('Đang thử kết nối...')
if (!mk) {
  console.error('Chưa nhập mật khẩu.')
  process.exit(1)
}

// Ký tự như @ ! # được đổi thành mã ở đây, nên mật khẩu kiểu nào cũng dùng được
const url = mau.replace(/\[YOUR-[A-Z-]*PASSWORD\]/, () => encodeURIComponent(mk))
const sql = postgres(url, { ...tuyChonKetNoi(url), max: 1 })
try {
  await sql`select 1`
} catch (e) {
  const m = e instanceof Error ? e.message : ''
  console.error(/password|authentication/i.test(m) ? 'Sai mật khẩu. Quên thì bấm Reset database password trong trang Connect của Supabase.' : `Không kết nối được: ${m}`)
  process.exit(1)
} finally {
  await sql.end({ timeout: 2 })
}
const dongMoi = `DATABASE_ADMIN_URL=${url}`
writeFileSync(FILE, /^DATABASE_ADMIN_URL=/m.test(cu) ? cu.replace(/^DATABASE_ADMIN_URL=.*$/m, () => dongMoi) : `${cu.trimEnd()}\n${dongMoi}\n`)
console.log(`Kết nối được. Đã ghi vào ${FILE}. Tiếp theo: npm run db:migrate rồi npm run khoa-db.`)
