// Chép cả database ra một file trên máy này, trong thư mục sao-luu (không đưa lên git).
//   npm run sao-luu
// Web thật đã tự sao lưu mỗi đêm. Lệnh này để có thêm một bản cầm trong tay, nhất là trước khi làm việc gì lớn.
import './env'
import { mkdirSync, writeFileSync } from 'node:fs'
import { db } from '../src/server/db'
import { chupDuLieu, moBanSao } from '../src/server/sao-luu'

const { dem, file } = await chupDuLieu()
moBanSao(file)
mkdirSync('sao-luu', { recursive: true })
const ten = `sao-luu/${new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 16).replace('T', '-').replace(':', '')}.json.gz`
writeFileSync(ten, file)
console.log(`Đã ghi ${ten}, ${Math.ceil(file.length / 1024)} KB: ${dem.ve} vé, ${dem.nguoi_dung} tài khoản, ${dem.bang_ke} bảng kê, ${dem.thu_tien} lần thu, ${dem.chi_phi} chi phí.`)
await db().end()
