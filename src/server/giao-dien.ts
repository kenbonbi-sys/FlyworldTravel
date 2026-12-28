import 'server-only'
import { cookies } from 'next/headers'

export type Nen = 'sang' | 'toi'
/** Lựa chọn giao diện nằm trong cookie để server vẽ đúng ngay từ đầu, tải trang không bị nháy. nen null là theo cài đặt của máy */
export async function giaoDien(): Promise<{ thu: boolean; nen: Nen | null }> {
  const kho = await cookies()
  const nen = kho.get('flw_nen')?.value
  return { thu: kho.get('flw_menu')?.value === 'thu', nen: nen === 'sang' || nen === 'toi' ? nen : null }
}
