import { existsSync } from 'node:fs'

// Script chạy ngoài Next nên phải tự nạp .env.local. Biến đã đặt sẵn ngoài terminal được ưu tiên.
for (const f of ['.env.local', '.env']) if (existsSync(f)) process.loadEnvFile(f)

export function chuoiKetNoi() {
  const url = process.env.DATABASE_URL
  if (!url) {
    console.error('Thiếu DATABASE_URL. Chép .env.example thành .env.local rồi điền chuỗi kết nối.')
    process.exit(1)
  }
  return url
}
