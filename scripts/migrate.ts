// Chạy lần lượt các file db/*.sql chưa chạy.
import postgres from 'postgres'
import { tuyChonKetNoi } from '../src/server/ket-noi'
import { chayMigrate } from './chay-migrate'
import { chuoiQuanTri } from './env'

const sql = postgres(chuoiQuanTri(), { ...tuyChonKetNoi(chuoiQuanTri()), max: 1, onnotice: () => {} })
try {
  const moi = await chayMigrate(sql)
  for (const f of moi) console.log('Đã chạy', f)
  console.log(moi.length ? `Xong ${moi.length} file.` : 'Database đã mới nhất.')
} finally {
  await sql.end()
}
