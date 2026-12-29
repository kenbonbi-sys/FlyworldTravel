// Chạy web trên máy với database mẫu, không đụng dữ liệu thật dù .env.local đang trỏ vào Supabase.
//   npm run db:local   (mở ở cửa sổ khác)
//   npm run xem-thu
import { spawn } from 'node:child_process'

// Biến đặt sẵn thắng .env.local, nên app chỉ thấy chuỗi kết nối của máy mình trong .env.example
delete process.env.DATABASE_URL
process.loadEnvFile('.env.example')
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? '')) {
  console.error('DATABASE_URL trong .env.example không phải database trên máy này.')
  process.exit(1)
}
spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev'], { stdio: 'inherit' }).on('exit', ma => process.exit(ma ?? 0))
