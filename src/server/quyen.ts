import type { VaiTro } from '@/lib/co-ban'

export type NguoiDung = { id: number; ten_dang_nhap: string; ho_ten: string; vai_tro: VaiTro }

const BAC: Record<VaiTro, number> = { nhan_vien: 0, quan_ly: 1, super_admin: 2 }
/** Quyền cao hơn thì làm được mọi việc của quyền thấp hơn */
export const duQuyen = (u: Pick<NguoiDung, 'vai_tro'>, can: VaiTro) => BAC[u.vai_tro] >= BAC[can]

/** Lỗi do thao tác của người dùng. Câu trong lỗi hiện thẳng lên màn hình */
export class LoiNguoiDung extends Error {}
