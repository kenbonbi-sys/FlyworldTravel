import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'

const N = 2 ** 15
const r = 8
const p = 3
const bam = (mk: string, muoi: Buffer, o: ScryptOptions) =>
  new Promise<Buffer>((ok, loi) => scrypt(mk.normalize('NFC'), muoi, 32, { ...o, maxmem: 128 * 1024 * 1024 }, (e, k) => (e ? loi(e) : ok(k))))

export async function bamMatKhau(mk: string) {
  const muoi = randomBytes(16)
  const k = await bam(mk, muoi, { N, r, p })
  return ['scrypt', N, r, p, muoi.toString('base64'), k.toString('base64')].join('$')
}

export async function dungMatKhau(mk: string, luu: string) {
  const [kieu, n, rr, pp, muoi, k] = luu.split('$')
  if (kieu !== 'scrypt' || !k) return false
  const dung = Buffer.from(k, 'base64')
  const thu = await bam(mk, Buffer.from(muoi, 'base64'), { N: +n, r: +rr, p: +pp })
  return dung.length === thu.length && timingSafeEqual(dung, thu)
}

/** Mật khẩu app tự đặt: 10 ký tự, bỏ các chữ dễ nhìn nhầm như l, 1, o, 0 */
export function taoMatKhau() {
  const A = 'abcdefghjkmnpqrstuvwxyz23456789'
  const o: string[] = []
  while (o.length < 10) for (const x of randomBytes(16)) if (x < 248 && o.length < 10) o.push(A[x % 31])
  return `${o.slice(0, 5).join('')}-${o.slice(5).join('')}`
}
