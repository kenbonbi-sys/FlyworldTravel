// Gửi DATABASE_URL trong .env.local lên Vercel, chỉ cho bản chính thức (production).
//   npm run gui-env-vercel -- https://dia-chi-web.vercel.app
// Có địa chỉ web thì deploy lại và kiểm tra luôn, không có thì chỉ gửi biến.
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
if (r.status !== 0) {
  console.error('Chưa gửi được, xem lỗi ở trên.')
  process.exit(1)
}
console.log('Đã gửi DATABASE_URL lên Vercel.')

// Biến mới chỉ có tác dụng ở lần deploy sau, nên deploy lại đúng bản đang chạy
const web = process.argv[2]
if (web) {
  console.log('Đang deploy lại, khoảng một phút...')
  const d = spawnSync(`npx --yes vercel@latest redeploy ${new URL(web).hostname}`, { shell: true, stdio: ['ignore', 'ignore', 'inherit'] })
  if (d.status !== 0) process.exit(1)
  // Cookie bịa buộc app phải hỏi database: nối được thì đưa về trang đăng nhập, không nối được thì lỗi 500
  const t = await fetch(new URL('/ve', web), { redirect: 'manual', headers: { cookie: 'flw_phien=kiem-tra' } })
  console.log(t.status === 307 ? `XONG. Web đã nối được database: ${web}` : `Web chưa nối được database (mã ${t.status}).`)
  await t.body?.cancel()
  // Không gọi process.exit ở đây: Node trên Windows báo lỗi thừa khi kết nối fetch chưa đóng xong
  process.exitCode = t.status === 307 ? 0 : 1
}
