'use server'
import { refresh } from 'next/cache'
import { headers } from 'next/headers'
import { after } from 'next/server'
import type { VeNhap } from '@/lib/co-ban'
import type { CachLuu, KetQuaLuu } from '@/lib/ket-qua'
import { chay } from '@/server/chay'
import { canQuyen } from '@/server/phien'
import { LoiNguoiDung } from '@/server/quyen'
import { layTiGia } from '@/server/ti-gia'
import * as ve from '@/server/ve'
import { nhanVeMoi } from '@/server/zalo'

const cachLuu = (c: unknown): CachLuu => (c === 'xac_nhan' || c === 'chu' ? c : 'thuong')
const maVe = (id: unknown) => {
  const n = Number(id)
  if (!Number.isSafeInteger(n) || n <= 0) throw new LoiNguoiDung('Vé không hợp lệ.')
  return n
}

export async function docNote(chu: string) {
  return chay(async () => {
    await canQuyen()
    if (!String(chu).trim()) throw new LoiNguoiDung('Chưa có note.')
    return ve.docNoteDan(String(chu))
  })
}
export async function tiGia(ngay: string) {
  return chay(async () => {
    await canQuyen()
    return { tiGia: await layTiGia(String(ngay)) }
  })
}
export async function nhoCongTy(hanhKhach: string) {
  return chay(async () => {
    await canQuyen()
    return { ve: await ve.nhoCongTy(String(hanhKhach).slice(0, 2000)) }
  })
}
export async function themVe(ds: VeNhap[], tach: boolean, cach: CachLuu): Promise<KetQuaLuu> {
  return chay(async () => {
    const kq = await ve.themVe(await canQuyen(), Array.isArray(ds) ? ds : [], { tach: tach === true, cach: cachLuu(cach) })
    if ('xong' in kq) {
      refresh()
      // Nhắn Zalo sau khi đã trả lời, người lưu vé không phải đợi và Zalo hỏng cũng không ảnh hưởng tới vé
      const may = (await headers()).get('host') ?? ''
      after(() => nhanVeMoi(kq.ids, /^(localhost|127\.|\[::1\])/.test(may) || !may ? '' : `https://${may}`).catch(e => console.error('Không nhắn được Zalo:', e instanceof Error ? e.message : e)))
    }
    return kq
  })
}
export async function layVe(id: number) {
  return chay(async () => {
    const v = await ve.layVe(maVe(id), await canQuyen())
    if (!v) throw new LoiNguoiDung('Vé này đã bị xóa. Tải lại trang.')
    return { ve: v }
  })
}
export async function suaVe(id: number, n: VeNhap, cach: CachLuu): Promise<KetQuaLuu> {
  return chay(async () => {
    const kq = await ve.suaVe(await canQuyen(), maVe(id), n, cachLuu(cach))
    if ('xong' in kq) refresh()
    return kq
  })
}
export async function xoaVe(ids: number[]) {
  return chay(async () => {
    await ve.xoaVe(await canQuyen(), (Array.isArray(ids) ? ids : []).slice(0, 200).map(maVe))
    refresh()
    return { xong: true as const }
  })
}
export async function khoiPhucVe(id: number) {
  return chay(async () => {
    await ve.khoiPhucVe(await canQuyen(), maVe(id))
    refresh()
    return { xong: true as const }
  })
}
export async function tachKhach(id: number) {
  return chay(async () => {
    const n = await ve.tachKhach(await canQuyen(), maVe(id))
    refresh()
    return { so: n }
  })
}
