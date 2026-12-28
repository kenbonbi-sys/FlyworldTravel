import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Các app nhắn tin lấy hình khi có người dán link. Lớp chặn chỉ đưa cho chúng tên web và tấm hình, xem src/proxy.ts
      { userAgent: ['facebookexternalhit', 'Facebot', 'Twitterbot', 'TelegramBot', 'WhatsApp', 'Slackbot-LinkExpanding', 'Discordbot', 'LinkedInBot'], allow: '/' },
      { userAgent: '*', disallow: '/' },
    ],
  }
}
