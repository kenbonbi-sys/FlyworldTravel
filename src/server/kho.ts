import 'server-only'
import { del, get, list, put } from '@vercel/blob'

// Kho file riêng trên Vercel, tách khỏi Supabase: Supabase hỏng thì bản sao lưu vẫn còn. Máy mình không có kho thì các phần dùng kho tự bỏ qua
export const coKho = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN)

export const ghiKho = (ten: string, noiDung: Buffer | string, kieu: string) =>
  put(ten, noiDung, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: kieu, cacheControlMaxAge: 60 })
export async function docKho(ten: string): Promise<Buffer | null> {
  const r = await get(ten, { access: 'private', useCache: false })
  return r?.statusCode === 200 ? Buffer.from(await new Response(r.stream).arrayBuffer()) : null
}
export const dsKho = async (dau: string) => (await list({ prefix: dau, limit: 1000 })).blobs.map(b => b.pathname)
export const xoaKho = (ten: string[]) => (ten.length ? del(ten) : undefined)
