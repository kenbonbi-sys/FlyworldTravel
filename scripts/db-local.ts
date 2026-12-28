// Postgres thật chạy trên máy, không cần Docker. Dữ liệu nằm trong .pgdata, Ctrl+C để tắt.
import EmbeddedPostgres from 'embedded-postgres'
import { existsSync } from 'node:fs'
import './env'

const PORT = 54329
const pg = new EmbeddedPostgres({
  databaseDir: './.pgdata',
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
})

const moi = !existsSync('./.pgdata/PG_VERSION')
if (moi) await pg.initialise()
await pg.start()
if (moi) await pg.createDatabase('flyworld')
console.log(`Postgres đang chạy: postgresql://postgres:postgres@127.0.0.1:${PORT}/flyworld`)

for (const s of ['SIGINT', 'SIGTERM'] as const)
  process.on(s, async () => {
    await pg.stop()
    process.exit(0)
  })
