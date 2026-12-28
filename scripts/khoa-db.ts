// Tạo tài khoản database ít quyền cho app, rồi đổi .env.local sang dùng nó.
//   npm run khoa-db
// Lệnh npm chạy db:migrate trước, sau đó file này, cuối cùng là len-web để web thật dùng tài khoản mới.
// Mật khẩu do máy tự sinh, không hiện ra màn hình. Chạy lại lần nữa là đổi mật khẩu mới.
import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import postgres from 'postgres'
import { tuyChonKetNoi } from '../src/server/ket-noi'

const FILE = process.env.ENV_FILE ?? '.env.local'
const TEN = 'flyworld_app'
const cu = readFileSync(FILE, 'utf8')
const doc = (k: string) => new RegExp(`^${k}=(.+)$`, 'm').exec(cu)?.[1].trim()
const chu = doc('DATABASE_ADMIN_URL') ?? doc('DATABASE_URL')
if (!chu || new URL(chu).username.startsWith(TEN)) {
  console.error(`${FILE} chưa có chuỗi của tài khoản chủ. Chạy npm run noi-supabase trước.`)
  process.exit(1)
}

/** Băm sẵn theo chuẩn SCRAM của Postgres, để mật khẩu thật không nằm trong câu lệnh và log của database */
function scram(mk: string) {
  const muoi = randomBytes(16)
  const goc = pbkdf2Sync(mk, muoi, 4096, 32, 'sha256')
  const khoa = (s: string) => createHmac('sha256', goc).update(s).digest()
  return `SCRAM-SHA-256$4096:${muoi.toString('base64')}$${createHash('sha256').update(khoa('Client Key')).digest('base64')}:${khoa('Server Key').toString('base64')}`
}

const mk = randomBytes(30).toString('base64url')
const moi = new URL(chu)
// Pooler của Supabase nhận tên dạng tên-tài-khoản.mã-project
moi.username = [TEN, ...new URL(chu).username.split('.').slice(1)].join('.')
moi.password = mk

const sql = postgres(chu, { ...tuyChonKetNoi(chu), max: 1, onnotice: () => {} })
try {
  const [r] = await sql`select exists (select 1 from pg_roles where rolname = ${TEN}) as co, exists (select 1 from pg_roles where rolname = 'flyworld_quyen') as nhom`
  if (!r.nhom) throw new Error('Chưa có nhóm quyền flyworld_quyen. Chạy npm run db:migrate trước.')
  await sql.begin(async tx => {
    await tx.unsafe(`${r.co ? 'alter' : 'create'} role ${TEN} login password '${scram(mk)}'`)
    await tx.unsafe(`grant flyworld_quyen to ${TEN}`)
    await tx.unsafe(`alter role ${TEN} set statement_timeout = '60s'`)
    await tx.unsafe(`alter role ${TEN} set idle_in_transaction_session_timeout = '60s'`)
  })
} finally {
  await sql.end()
}

// Thử tài khoản mới trước khi ghi file. Pooler có thể mất vài giây mới nhận ra tài khoản vừa tạo
const url = moi.toString()
let loi = ''
for (let i = 0; i < 6; i++) {
  const s = postgres(url, { ...tuyChonKetNoi(url), max: 1, onnotice: () => {} })
  try {
    await s`select count(*) from ve`
    const cam = async (cau: string) => s.unsafe(cau).then(() => cau, () => '')
    const lot = (await Promise.all(['select 1 from _migrations', 'delete from ve where false', 'delete from nguoi_dung where false', 'create table thu_quyen (a int)'].map(cam))).filter(Boolean)
    loi = lot.length ? `tài khoản mới vẫn làm được việc bị cấm: ${lot.join('; ')}` : ''
    break
  } catch (e) {
    loi = (e as Error).message
    await new Promise(r => setTimeout(r, 4000))
  } finally {
    await s.end({ timeout: 2 })
  }
}
if (loi) {
  console.error(`Chưa đổi gì trong ${FILE}, web vẫn chạy như cũ. Lý do: ${loi}`)
  process.exit(1)
}

const dat = (t: string, k: string, v: string) => (new RegExp(`^${k}=.*$`, 'm').test(t) ? t.replace(new RegExp(`^${k}=.*$`, 'm'), () => `${k}=${v}`) : `${t.trimEnd()}\n${k}=${v}\n`)
writeFileSync(`${FILE}.tam`, dat(dat(cu, 'DATABASE_ADMIN_URL', chu), 'DATABASE_URL', url), { mode: 0o600 })
renameSync(`${FILE}.tam`, FILE)
console.log(`Xong. App dùng tài khoản ${TEN}, chỉ đọc và ghi được đúng các bảng cần dùng.`)
