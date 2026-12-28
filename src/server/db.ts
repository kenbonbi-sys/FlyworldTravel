import 'server-only'
import postgres, { type Sql } from 'postgres'
import { tuyChonKetNoi } from './ket-noi'

const kieu = {
  // numeric và bigint của app đều nhỏ hơn 2^53 nên đọc thẳng thành number
  so: { to: 1700, from: [20, 1700], serialize: (x: unknown) => String(x), parse: (x: string) => Number(x) },
  // date giữ nguyên chữ YYYY-MM-DD, tránh lệch ngày vì múi giờ
  ngay: { to: 1082, from: [1082], serialize: (x: unknown) => String(x), parse: (x: string) => x },
}

function noi() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('Thiếu biến môi trường DATABASE_URL')
  return postgres(url, {
    ...tuyChonKetNoi(url),
    max: 5,
    idle_timeout: 20,
    // Có trục trặc thì báo lỗi sau 30 giây chứ không treo
    query_timeout: 30,
    types: kieu,
  })
}

// Next dev nạp lại module liên tục, giữ một pool duy nhất trên globalThis
const g = globalThis as unknown as { __flw_sql?: ReturnType<typeof noi> }
export const db = () => (g.__flw_sql ??= noi())
export type Db = Sql<{ so: unknown; ngay: unknown }>
