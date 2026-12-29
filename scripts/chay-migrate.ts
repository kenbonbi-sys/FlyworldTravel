import { readFileSync, readdirSync } from 'node:fs'
import type { Sql } from 'postgres'

/** Chạy lần lượt các file db/*.sql chưa chạy. Mỗi file nằm gọn trong một transaction */
export async function chayMigrate(sql: Sql) {
  await sql`create table if not exists _migrations (ten text primary key, luc timestamptz not null default now())`
  await sql`alter table _migrations enable row level security`
  const xong = new Set((await sql<{ ten: string }[]>`select ten from _migrations`).map(r => r.ten))
  const moi = readdirSync('db').filter(f => f.endsWith('.sql') && !xong.has(f)).sort()
  for (const f of moi)
    await sql.begin(async tx => {
      await tx.unsafe(readFileSync(`db/${f}`, 'utf8'))
      await tx`insert into _migrations (ten) values (${f})`
    })
  return moi
}
