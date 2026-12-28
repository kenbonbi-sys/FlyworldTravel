// Lớp chặn ngoài cùng, chạy trước mọi trang. Các trang và hàm server vẫn tự kiểm tra quyền lại lần nữa.
import { NextResponse, type NextRequest } from 'next/server'

// Bot AI, bot tìm kiếm và công cụ tải tự động. Không dùng chữ "claude" trơn vì trình duyệt trong app Claude cũng có chữ đó
const BOT =
  /bot\b|bot\/|crawl|spider|slurp|scrap|gptbot|chatgpt|openai|oai-|anthropic|claudebot|claude-(user|web|searchbot)|perplexity|ccbot|bytespider|bytedance|meta-external|facebookexternal|google-extended|googleother|applebot|cohere|diffbot|ai2|youbot|duckassist|python|curl|wget|httpx|aiohttp|go-http|java\/|okhttp|axios|undici|^node|node-fetch|libwww|ruby|php\/|headless|phantom|puppeteer|playwright|selenium|postman|insomnia|httpie/i

// Bot lấy hình xem trước khi có người dán link vào Messenger, Telegram, Slack... Tên chúng có chữ "bot" nên phải xét trước BOT
const XEM_TRUOC = /facebookexternalhit|facebot|twitterbot|telegrambot|slackbot|discordbot|linkedinbot|pinterestbot|redditbot/i

/** Thẻ cho link chia sẻ: chỉ có tên web và tấm hình, viết sẵn ở đây nên không chạm tới trang nào hay database */
const theChiaSe = (goc: string) =>
  new NextResponse(
    `<!doctype html><html lang="vi" prefix="og: https://ogp.me/ns#"><head><meta charset="utf-8"><title>Flyworld Travel</title>
<meta name="description" content="Báo cáo xuất vé nội bộ">
<meta property="og:type" content="website"><meta property="og:site_name" content="Flyworld Travel"><meta property="og:locale" content="vi_VN">
<meta property="og:url" content="${goc}/"><meta property="og:title" content="Flyworld Travel"><meta property="og:description" content="Báo cáo xuất vé nội bộ">
<meta property="og:image" content="${goc}/chia-se.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Tấm vé máy bay đang cười và chiếc máy bay giấy, cạnh tên Flyworld Travel">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#1597b6"><link rel="icon" href="/icon.svg"></head>
<body>Flyworld Travel. Trang nội bộ, chỉ mở được bằng trình duyệt bản mới.</body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; frame-ancestors 'none'" } },
  )

const chan = () =>
  new NextResponse('Trang nội bộ. Chỉ mở được bằng trình duyệt, bản mới.', {
    status: 403,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store' },
  })

export function proxy(req: NextRequest) {
  const duong = req.nextUrl.pathname
  if (duong === '/robots.txt') return NextResponse.next()

  const h = req.headers
  const ua = h.get('user-agent') ?? ''
  const xem = req.method === 'GET' || req.method === 'HEAD'
  const coPhien = req.cookies.has('__Host-flw_phien') || req.cookies.has('flw_phien')
  if (xem && XEM_TRUOC.test(ua)) return theChiaSe(req.nextUrl.origin)
  if (!ua || BOT.test(ua)) return chan()

  // Trình duyệt luôn tự gắn Sec-Fetch-Site và trang web không sửa được. Server khác gọi vào thì thiếu, web khác gọi thì là cross-site
  const tu = h.get('sec-fetch-site')
  if (xem) {
    // Zalo và nhiều app nhắn tin không khai tên bot. Ai không phải trình duyệt mà cũng không cầm phiên thì chỉ nhận tấm thẻ
    if (!tu && !coPhien && duong !== '/cong-no/excel') return theChiaSe(req.nextUrl.origin)
    const moTrang = h.get('sec-fetch-mode') === 'navigate' && h.get('sec-fetch-dest') === 'document'
    if (!tu || (tu !== 'same-origin' && tu !== 'none' && !moTrang)) return chan()
  } else {
    // Gửi lệnh thì chỉ nhận từ chính trang này. Next bỏ qua bước so Origin khi header đó vắng mặt, nên chặn ở đây
    const goc = h.get('origin')
    if (req.method !== 'POST' || tu !== 'same-origin' || !goc || goc === 'null' || new URL(goc).host !== h.get('host')) return chan()
  }

  if (!coPhien && req.method !== 'POST' && duong !== '/dang-nhap') {
    if (duong === '/cong-no/excel') return new NextResponse('Cần đăng nhập.', { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
    return NextResponse.redirect(new URL('/dang-nhap', req.url), { headers: { 'Cache-Control': 'private, no-store' } })
  }

  // CSP: trình duyệt chỉ chạy script mang đúng mã dùng một lần này, script bị chèn vào thì không chạy
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString('base64')
  const dev = process.env.NODE_ENV === 'development'
  const csp = [
    "default-src 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    // Giao diện đặt bề rộng, vị trí qua thuộc tính style nên phải cho phép. Style không chạy được code
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
  const vao = new Headers(h)
  vao.set('content-security-policy', csp)
  const ra = NextResponse.next({ request: { headers: vao } })
  ra.headers.set('Content-Security-Policy', csp)
  return ra
}

export const config = { matcher: '/((?!_next/static|favicon.ico|icon.svg|apple-icon.png|chia-se.jpg).*)' }
