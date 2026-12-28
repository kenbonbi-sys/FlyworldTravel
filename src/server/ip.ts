/**
 * Địa chỉ người gọi, dùng để đếm lần đăng nhập sai. Chỉ tin header do chính nơi chạy web đặt:
 * Vercel luôn ghi đè x-real-ip, Netlify luôn ghi đè x-nf-client-connection-ip. Header khác thì ai cũng gửi giả được.
 */
export function ipCua(h: Pick<Headers, 'get'>, moiTruong: Record<string, string | undefined> = process.env) {
  if (moiTruong.VERCEL) return h.get('x-real-ip') ?? 'khong-ro'
  if (moiTruong.NETLIFY) return h.get('x-nf-client-connection-ip') ?? 'khong-ro'
  return 'may-minh'
}
