import type { NextConfig } from 'next'

const config: NextConfig = {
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
    ]
  },
}

export default config
