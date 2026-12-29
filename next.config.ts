import { createHash } from 'node:crypto'
import type { NextConfig } from 'next'

/**
 * Mã của từng lệnh server tính từ khóa này. Next tự sinh khóa mới khi build, nên cứ cập nhật web là trang đang mở sẵn
 * của nhân viên gọi nhầm mã cũ và bấm nút nào cũng hỏng. Lấy khóa từ chuỗi database (bí mật, ít đổi) để các bản dùng chung mã.
 */
if (process.env.DATABASE_URL) process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY ??= createHash('sha256').update(`lenh-server|${process.env.DATABASE_URL}`).digest('base64')

const config: NextConfig = {
  // Tailwind cho shadcn. Xem node_modules/next/dist/docs/app/getting-started/css.md
  turbopack: { rules: { '*.css': { loaders: ['@tailwindcss/turbopack'] } } },
  // Đọc và ghi Excel chạy trong Node, không gói vào bundle
  serverExternalPackages: ['exceljs', 'xlsx'],
  experimental: {
    // Bảng kê BGT là file XLS cả tháng. Vercel chặn ở 4,5 MB nên để dưới mức đó
    serverActions: { bodySizeLimit: '4mb' },
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          // Dặn máy tìm kiếm và AI không lưu, không trích, không dùng để học
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet, noimageindex, noai, noimageai' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
        ],
      },
      // Tấm hình cho link chia sẻ thì web khác được phép hiện
      { source: '/chia-se.jpg', headers: [{ key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' }] },
    ]
  },
}

export default config
