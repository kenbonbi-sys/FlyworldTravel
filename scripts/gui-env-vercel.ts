// Gửi DATABASE_URL, cùng mã Zalo và Google Sheet nếu có, trong .env.local lên Vercel, chỉ cho bản chính thức (production).
//   npm run gui-env-vercel -- https://dia-chi-web.vercel.app
// Có địa chỉ web thì deploy lại và kiểm tra luôn, không có thì chỉ gửi biến.
// Giá trị đi qua stdin nên không hiện trên màn hình và không nằm trong lịch sử lệnh.
// Bản preview cố ý không có các biến này, để code đang thử không đụng vào dữ liệu thật.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const env = readFileSync(process.env.ENV_FILE ?? '.env.local', 'utf8')
const lay = (ten: string) => new RegExp(`^${ten}=(.+)$`, 'm').exec(env)?.[1].trim()
const url = lay('DATABASE_URL')
if (!url || /@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  console.error('DATABASE_URL đang trống hoặc trỏ về database trên máy. Chạy npm run noi-supabase trước.')
  process.exit(1)
}
if (!existsSync('.vercel/project.json')) {
  console.error('Thư mục này chưa nối với project Vercel. Chạy npx vercel link trước.')
  process.exit(1)
}
for (const ten of ['DATABASE_URL', 'ZALO_BOT_TOKEN', 'SHEET_URL', 'SHEET_MA']) {
  const gt = lay(ten)
  if (!gt) continue
  const r = spawnSync(`npx --yes vercel@latest env add ${ten} --environment production --sensitive --force --yes`, {
    shell: true,
    input: gt,
    stdio: ['pipe', 'inherit', 'inherit'],
  })
  if (r.status !== 0) {
    console.error(`Chưa gửi được ${ten}, xem lỗi ở trên.`)
    process.exit(1)
  }
  console.log(`Đã gửi ${ten} lên Vercel.`)
}

// Biến mới chỉ có tác dụng ở lần deploy sau, nên deploy lại đúng bản đang chạy
const web = process.argv[2]
if (web) {
  console.log('Đang deploy lại, khoảng một phút...')
  const d = spawnSync(`npx --yes vercel@latest redeploy ${new URL(web).hostname}`, { shell: true, stdio: ['ignore', 'ignore', 'inherit'] })
  if (d.status !== 0) process.exit(1)
  // App chỉ nhận trình duyệt, nên gửi đúng các header mà trình duyệt luôn gửi
  const TRINH_DUYET = {
    cookie: '__Host-flw_phien=kiem-tra',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36',
    'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document',
  }
  // Cookie bịa buộc app phải hỏi database: nối được thì đưa về trang đăng nhập, không nối được thì lỗi 500
  const t = await fetch(new URL('/ve', web), { redirect: 'manual', headers: TRINH_DUYET })
  console.log(t.status === 307 ? `XONG. Web đã nối được database: ${web}` : `Web chưa nối được database (mã ${t.status}).`)
  await t.body?.cancel()
  // Không gọi process.exit ở đây: Node trên Windows báo lỗi thừa khi kết nối fetch chưa đóng xong
  process.exitCode = t.status === 307 ? 0 : 1
}
