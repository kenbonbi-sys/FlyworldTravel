import 'server-only'
import { hienLichSu, type DongLichSu, type LichSu } from '@/lib/lich-su'
import { db } from './db'

/** veId: lịch sử của một vé. Không có thì 100 lần sửa gần nhất của mọi vé, tiền thu và chi phí */
export async function layLichSu(veId?: number): Promise<LichSu[]> {
  const sql = db()
  const l = await sql<DongLichSu[]>`
    select l.id, l.bang, l.viec, coalesce(n.ho_ten, '') as nguoi, extract(epoch from l.luc) * 1000 as luc, l.cu, l.moi,
      coalesce(nullif(v.code, ''), v.hanh_khach, '') as ve
    from lich_su l left join nguoi_dung n on n.id = l.nguoi left join ve v on l.bang = 've' and v.id = l.dong_id
    ${veId ? sql`where l.bang = 've' and l.dong_id = ${veId}` : sql``}
    order by l.id desc limit 100`
  return l.map(hienLichSu)
}
