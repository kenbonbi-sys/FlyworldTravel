// Gửi DATABASE_URL trong .env.local lên Vercel, chỉ cho bản chính thức (production).
//   npm run gui-env-vercel
// Giá trị đi qua stdin nên không hiện trên màn hình và không nằm trong lịch sử lệnh.
// Bản preview cố ý không có biến này, để code đang thử không đụng vào dữ liệu thật.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const url = /^DATABASE_URL=(.+)$/m.exec(readFileSync(process.env.ENV_FILE ?? '.env.local', 'utf8'))?.[1].trim()
if (!url || /@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  console.error('DATABASE_URL đang trống hoặc trỏ về database trên máy. Chạy npm run noi-supabase trước.')
  process.exit(1)
}
if (!existsSync('.vercel/project.json')) {
  console.error('Thư mục này chưa nối với project Vercel. Chạy npx vercel link trước.')
  process.exit(1)
}
const r = spawnSync('npx --yes vercel@latest env add DATABASE_URL --environment production --sensitive --force --yes', {
  shell: true,
  input: url,
  stdio: ['pipe', 'inherit', 'inherit'],
})
console.log(r.status === 0 ? 'Đã gửi DATABASE_URL lên Vercel.' : 'Chưa gửi được, xem lỗi ở trên.')
process.exit(r.status ?? 1)
