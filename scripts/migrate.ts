// Chạy lần lượt các file db/*.sql chưa chạy. Mỗi file nằm gọn trong một transaction.
import { readdirSync, readFileSync } from 'node:fs'
import postgres from 'postgres'
import { tuyChonKetNoi } from '../src/server/ket-noi'
import { chuoiQuanTri } from './env'

const sql = postgres(chuoiQuanTri(), { ...tuyChonKetNoi(chuoiQuanTri()), max: 1, onnotice: () => {} })
try {
  await sql`create table if not exists _migrations (ten text primary key, luc timestamptz not null default now())`
  await sql`alter table _migrations enable row level security`
  const xong = new Set((await sql<{ ten: string }[]>`select ten from _migrations`).map(r => r.ten))
  const files = readdirSync('db').filter(f => f.endsWith('.sql')).sort()
  let n = 0
  for (const f of files) {
    if (xong.has(f)) continue
    await sql.begin(async tx => {
      await tx.unsafe(readFileSync(`db/${f}`, 'utf8'))
      await tx`insert into _migrations (ten) values (${f})`
    })
    console.log('Đã chạy', f)
    n++
  }
  console.log(n ? `Xong ${n} file.` : 'Database đã mới nhất.')
} finally {
  await sql.end()
}
