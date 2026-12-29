'use server'
import { after } from 'next/server'
import { baoLoi, chepNguoiNhan } from '@/server/bao-loi'
import { chay } from '@/server/chay'
import { canQuyen } from '@/server/phien'
import * as z from '@/server/zalo'

export async function xemZalo() {
  return chay(async () => z.xemZalo(await canQuyen('quan_ly')), 'nối Zalo')
}
export async function taoMaZalo() {
  return chay(async () => z.taoMaZalo(await canQuyen('quan_ly')), 'nối Zalo')
}
export async function guiThuZalo() {
  return chay(async () => {
    await z.guiThuZalo(await canQuyen('quan_ly'))
    return { xong: true as const }
  }, 'gửi thử Zalo')
}
export async function ngatZalo() {
  return chay(async () => {
    await z.ngatZalo(await canQuyen('quan_ly'))
    after(() => chepNguoiNhan().catch(e => baoLoi('chép danh sách người nhận báo lỗi', e)))
    return { xong: true as const }
  }, 'ngắt Zalo')
}
