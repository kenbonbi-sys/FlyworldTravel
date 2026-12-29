// Bảng kiểm bảo mật tự chạy. Mỗi mục đóng vai một kiểu tấn công rồi xem app có chặn không.
//   npm run bao-mat              kiểm bản đang chạy ở http://localhost:3001, dùng database trên máy
//   npm run bao-mat -- --web https://dia-chi    chỉ các phép thử nhẹ, không cần đăng nhập, an toàn với web thật
// Phần trên máy tạo phiên giả và thử dò mật khẩu nên chỉ chạy với database localhost.
import { execSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import postgres from 'postgres'
import { tuyChonKetNoi } from '../src/server/ket-noi'

const thamSo = process.argv.slice(2)
const lay = (t: string) => (thamSo.includes(t) ? thamSo[thamSo.indexOf(t) + 1] : undefined)
const WEB = lay('--web')
const GOC = WEB ?? 'http://localhost:3001'
const DB_MAY = 'postgresql://postgres:postgres@127.0.0.1:54329/flyworld'

type Muc = 'Nặng' | 'Vừa' | 'Nhẹ'
type Kq = { ma: string; ten: string; muc: Muc; dat: boolean | null; ghi: string }
const kq: Kq[] = []
async function thu(ma: string, ten: string, muc: Muc, f: () => Promise<string | true> | string | true) {
  try {
    const r = await f()
    kq.push({ ma, ten, muc, dat: r === true, ghi: r === true ? '' : r })
  } catch (e) {
    kq.push({ ma, ten, muc, dat: false, ghi: `phép thử lỗi: ${(e as Error).message}`.slice(0, 160) })
  }
}

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36'
/** Header mà trình duyệt thật luôn gửi kèm */
const TRINH_DUYET = { 'user-agent': CHROME, 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors', 'sec-fetch-dest': 'empty' }
const MO_TRANG = { ...TRINH_DUYET, 'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' }
type H = Record<string, string>
const goi = (duong: string, h: H = MO_TRANG, o: RequestInit = {}) =>
  fetch(new URL(duong, GOC), { redirect: 'manual', signal: AbortSignal.timeout(20_000), ...o, headers: { ...h, ...(o.headers as H) } })
const COOKIE = ['flw_phien', '__Host-flw_phien']
const phien = (ma: string): H => ({ cookie: COOKIE.map(c => `${c}=${ma}`).join('; ') })
const bam = (s: string) => createHash('sha256').update(s).digest('hex')
const TRANG = ['/ve', '/cong-no', '/tong-quan', '/tai-khoan']
const biChan = (s: number) => s >= 300 && s < 500

// App chưa chạy thì mọi phép thử đều hỏng, nhìn như hở mà không phải. Dừng hẳn thay vì in bảng sai
if (!(await goi('/dang-nhap').then(r => r.status === 200, () => false))) {
  console.error(`Không mở được ${GOC}/dang-nhap. Chạy app trước rồi thử lại.`)
  process.exit(2)
}

// ───────── Phép thử không cần đăng nhập, chạy được cả trên web thật ─────────
await thu('1.1', 'Người lạ mở 4 trang nội bộ, kể cả gọi kiểu lấy dữ liệu ngầm (RSC)', 'Nặng', async () => {
  for (const p of TRANG)
    for (const h of [MO_TRANG, { ...TRINH_DUYET, rsc: '1' }]) {
      const r = await goi(p, h)
      const t = await r.text()
      if (!biChan(r.status) || /hanh_khach|gia_ban|ten_dang_nhap/.test(t)) return `${p} trả mã ${r.status}`
    }
  return true
})
await thu('1.2', 'Người lạ tải file Excel công nợ', 'Nặng', async () => {
  const r = await goi('/cong-no/excel?ky=2026-12')
  return r.status === 401 || r.status === 403 || `mã ${r.status}`
})
await thu('3.5', 'Web khác đọc dữ liệu qua CORS', 'Nặng', async () => {
  for (const method of ['GET', 'OPTIONS']) {
    const r = await goi('/dang-nhap', { ...TRINH_DUYET, origin: 'https://ke-xau.example' }, { method })
    if (r.headers.get('access-control-allow-origin')) return `${method} cho phép ${r.headers.get('access-control-allow-origin')}`
  }
  return true
})
await thu('3.6', 'robots.txt cấm mọi bot', 'Vừa', async () => {
  const r = await goi('/robots.txt')
  const t = await r.text()
  return (r.status === 200 && /User-Agent: \*\s+Disallow: \/\s*$/im.test(t)) || `mã ${r.status}, chưa cấm`
})
await thu('3.7', 'Dặn máy tìm kiếm và AI không lưu, không trích, không học', 'Nhẹ', async () => {
  const h = (await goi('/dang-nhap')).headers.get('x-robots-tag') ?? ''
  const thieu = ['noindex', 'nofollow', 'noarchive', 'nosnippet', 'noai'].filter(x => !h.includes(x))
  return thieu.length ? `thiếu ${thieu.join(', ')}` : true
})
await thu('3.8', 'Bot AI và công cụ quét tự xưng tên (GPTBot, ClaudeBot, CCBot, curl, python...)', 'Vừa', async () => {
  const bot = ['GPTBot/1.2', 'ChatGPT-User/1.0', 'OAI-SearchBot/1.0', 'ClaudeBot/1.0', 'Claude-User/1.0', 'PerplexityBot/1.0', 'CCBot/2.0', 'Bytespider', 'Amazonbot/0.1', 'meta-externalagent/1.1', 'Google-Extended', 'Applebot-Extended', 'python-requests/2.32', 'curl/8.9', 'Scrapy/2.11', 'Go-http-client/2.0', 'node']
  const lot: string[] = []
  for (const b of bot) if ((await goi('/dang-nhap', { ...MO_TRANG, 'user-agent': b })).status !== 403) lot.push(b.split('/')[0])
  return lot.length ? `${lot.length}/${bot.length} bot vào được: ${lot.slice(0, 5).join(', ')}` : true
})
await thu('3.10', 'App nhắn tin lấy hình link chỉ thấy tên và tấm hình, dù hỏi trang nào', 'Nặng', async () => {
  const goc = await (await goi('/', { 'user-agent': 'facebookexternalhit/1.1' })).text()
  if (!/og:image" content="[^"]+\/chia-se\.jpg"/.test(goc)) return 'chưa có hình cho link'
  for (const ua of ['facebookexternalhit/1.1', 'TelegramBot (like TwitterBot)', 'WhatsApp/2.24', CHROME])
    for (const p of ['/', '/dang-nhap', '/ve?ngay=2026-12', '/tai-khoan']) {
      const r = await goi(p, { 'user-agent': ua })
      if (r.status !== 200 || (await r.text()) !== goc || r.headers.get('set-cookie')) return `${ua.split('/')[0]} mở ${p} nhận khác tấm thẻ (mã ${r.status})`
    }
  const x = await goi('/cong-no/excel', { 'user-agent': CHROME })
  return x.status === 403 || `file Excel trả mã ${x.status}`
})
await thu('3.9', 'Web khác nhúng app vào khung ẩn để lừa bấm', 'Vừa', async () => {
  const h = (await goi('/dang-nhap')).headers
  return (h.get('x-frame-options') === 'DENY' && /frame-ancestors 'none'/.test(h.get('content-security-policy') ?? '')) || 'thiếu CSP frame-ancestors'
})
await thu('6.1', 'CSP: chỉ chạy script của app, chặn script chèn vào', 'Nặng', async () => {
  const r = await goi('/dang-nhap')
  const c = r.headers.get('content-security-policy') ?? ''
  if (!c) return 'chưa có CSP'
  const s = /script-src ([^;]+)/.exec(c)?.[1] ?? ''
  if (!/'nonce-/.test(s) || /unsafe-inline|unsafe-eval|\*/.test(s)) return `script-src lỏng: ${s}`
  if (!/object-src 'none'/.test(c) || !/base-uri 'none'|base-uri 'self'/.test(c) || !/form-action 'self'/.test(c)) return 'thiếu object-src, base-uri hoặc form-action'
  const nonce = /'nonce-([^']+)'/.exec(s)![1]
  const the = [...(await r.text()).matchAll(/<script\b([^>]*)>/g)].filter(m => !m[1].includes(`nonce="${nonce}"`))
  if (the.length) return `${the.length} thẻ script không có nonce, trang sẽ hỏng`
  const lan2 = (await goi('/dang-nhap')).headers.get('content-security-policy') ?? ''
  return !lan2.includes(nonce) || 'nonce lặp lại giữa hai lần tải'
})
await thu('6.3', 'Các header khóa trình duyệt (nosniff, referrer, permissions, cross-origin)', 'Nhẹ', async () => {
  const h = (await goi('/dang-nhap')).headers
  const thieu = [
    ['x-content-type-options', /nosniff/], ['referrer-policy', /same-origin|no-referrer/], ['permissions-policy', /camera=\(\)/],
    ['cross-origin-opener-policy', /same-origin/], ['cross-origin-resource-policy', /same-origin/],
  ].filter(([k, re]) => !(re as RegExp).test(h.get(k as string) ?? '')).map(([k]) => k)
  return thieu.length ? `thiếu ${thieu.join(', ')}` : !h.get('x-powered-by') || 'lộ x-powered-by'
})
await thu('6.6', 'Trang nội bộ không bị lưu tạm ở máy chủ trung gian', 'Vừa', async () => {
  for (const p of ['/ve', '/dang-nhap', '/cong-no/excel']) {
    const c = (await goi(p)).headers.get('cache-control') ?? ''
    if (!/no-store/.test(c) && !/private/.test(c)) return `${p}: ${c || 'không có cache-control'}`
  }
  return true
})
await thu('4.10', 'Gọi thẳng Data API của Supabase', 'Nặng', async () => {
  const ref = /^DATABASE_URL=.*postgres\.([a-z]+):|^DATABASE_URL=.*\.([a-z]{20}):/m.exec(existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : '')
  const ma = ref?.[1] ?? ref?.[2]
  if (!ma) return 'không đọc được mã project để thử'
  for (const p of ['rest/v1/ve?select=*', 'rest/v1/nguoi_dung?select=*', 'graphql/v1']) {
    const r = await fetch(`https://${ma}.supabase.co/${p}`, { signal: AbortSignal.timeout(15_000) })
    if (r.ok) return `/${p} trả mã ${r.status}`
  }
  return true
})
if (WEB) {
  await thu('6.2', 'Bắt buộc HTTPS (HSTS)', 'Vừa', async () => {
    const h = (await goi('/dang-nhap')).headers.get('strict-transport-security') ?? ''
    return Number(/max-age=(\d+)/.exec(h)?.[1]) >= 31536000 || `HSTS: ${h || 'không có'}`
  })
}

// ───────── Mã nguồn và database, chỉ đọc ─────────
if (!WEB) {
  const doc = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? doc(`${d}/${e.name}`) : [`${d}/${e.name}`]))
  await thu('4.1', 'Code gửi xuống trình duyệt không chứa địa chỉ DB, câu SQL hay khóa', 'Nặng', () => {
    for (const f of doc('.next/static')) {
      if (f.endsWith('.map')) return `lộ source map ${f}`
      if (!/\.(js|css)$/.test(f)) continue
      const m = /postgres(?:ql)?:\/\/|DATABASE_URL|supabase|scrypt\$|insert into |from nguoi_dung|sb_secret/i.exec(readFileSync(f, 'utf8'))
      if (m) return `${f} có "${m[0]}"`
    }
    return true
  })
  await thu('4.2', 'Lịch sử git không có mật khẩu, khóa hay file .env', 'Nặng', () => {
    const g = (c: string) => execSync(c, { encoding: 'utf8', maxBuffer: 1e9 })
    const env = g('git log --all --name-only --pretty=format:').split('\n').filter(f => /(^|\/)\.env/.test(f) && !f.endsWith('.env.example'))
    if (env.length) return `đã từng commit ${env[0]}`
    const lo = g('git log --all -p --pretty=format: -- . ":!package-lock.json"')
      .split('\n').filter(d => d.startsWith('+') && /postgres(ql)?:\/\/[^\s:]+:[^\s@[]+@|sb_secret_\w|eyJ[\w-]{30,}\./.test(d) && !/@(127\.0\.0\.1|localhost|example)|\/\/a:b@x\.pooler|\$\{|RegExp|\\\//.test(d))
    return !lo.length || `${lo.length} dòng nghi lộ khóa`
  })
  await thu('6.8', 'Không có chỗ nào chèn HTML thô hay chạy chuỗi thành code', 'Nặng', () => {
    const l = doc('src').filter(f => /dangerouslySetInnerHTML|\beval\(|new Function\(|innerHTML\s*=/.test(readFileSync(f, 'utf8')))
    return !l.length || l.join(', ')
  })
  await thu('6.7', 'Thư viện không có lỗ hổng đã biết', 'Vừa', () => {
    let t: string
    try {
      t = execSync('npm audit --json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    } catch (e) {
      t = (e as { stdout: string }).stdout
    }
    const v = JSON.parse(t).metadata.vulnerabilities as Record<string, number>
    return v.total === 0 || `${v.total} lỗ hổng, ${v.high + v.critical} nặng`
  })
  await thu('4.6', 'Kết nối database kiểm chứng chỉ, không bị nghe lén giữa đường', 'Vừa', () => {
    const { ssl } = tuyChonKetNoi('postgresql://a:b@example.pooler.supabase.com:6543/postgres')
    return (ssl && ssl.rejectUnauthorized && ssl.ca.includes('BEGIN CERTIFICATE') && readFileSync('src/server/db.ts', 'utf8').includes('...tuyChonKetNoi(url)')) || "ssl: 'require' chỉ mã hóa, không kiểm máy chủ thật hay giả"
  })

  const that = /^DATABASE_URL=(.+)$/m.exec(existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : '')?.[1].trim()
  if (that && !/127\.0\.0\.1|localhost/.test(that)) {
    const s = postgres(that, { ...tuyChonKetNoi(that), max: 1, onnotice: () => {} })
    await thu('4.3', 'Supabase: mọi bảng bật RLS và khóa công khai không có quyền gì', 'Nặng', async () => {
      const l = await s`select relname from pg_class c where relnamespace = 'public'::regnamespace and relkind in ('r', 'v') and (
        relkind = 'r' and not relrowsecurity or has_table_privilege('anon', c.oid, 'select,insert,update,delete') or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete'))`
      return !l.length || `hở: ${l.map(x => x.relname).join(', ')}`
    })
    await thu('4.4', 'Supabase: bảng tạo sau này cũng tự khóa với khóa công khai', 'Vừa', async () => {
      const l = await s`select defaclobjtype as loai, defaclacl::text as acl from pg_default_acl
        where defaclnamespace = 'public'::regnamespace and defaclrole = 'postgres'::regrole and defaclacl::text ~ '(anon|authenticated)='`
      return !l.length || `quyền mặc định vẫn mở cho ${l.length} loại đối tượng`
    })
    await thu('4.5', 'App dùng tài khoản DB riêng, ít quyền, không phải tài khoản chủ', 'Nặng', async () => {
      const [r] = await s`select current_user::text as ten, rolcreaterole or rolcreatedb or rolbypassrls or rolsuper as manh,
        has_schema_privilege('public', 'create') as tao_bang from pg_roles where rolname = current_user`
      return (r.ten !== 'postgres' && !r.manh && !r.tao_bang) || `đang dùng "${r.ten}": ai có chuỗi này xóa hay sửa được cả database`
    })
    await s.end()
  }

  // ───────── Tấn công thật vào bản chạy trên máy ─────────
  const sql = postgres(DB_MAY, { max: 3, onnotice: () => {} })
  const manifest = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8')).node as Record<string, { exportedName: string }>
  const idCua = (ten: string) => Object.entries(manifest).find(([, v]) => v.exportedName === ten)![0]
  const ham = async (ten: string, ts: unknown[], h: H, o: { trang?: string; origin?: string | null } = {}) => {
    const g: H = o.origin === null ? {} : { origin: o.origin ?? GOC }
    const r = await goi(o.trang ?? '/ve', { ...TRINH_DUYET, ...g, 'next-action': idCua(ten), accept: 'text/x-component', 'content-type': 'text/plain;charset=UTF-8', ...h }, { method: 'POST', body: JSON.stringify(ts) })
    return { ma: r.status, chu: await r.text(), headers: r.headers }
  }
  const dangNhap = async (ten: string, mk: string, h: H) => {
    const f = new FormData()
    f.set('_1_ten', ten)
    f.set('_1_mat_khau', mk)
    // Phần gốc phải đi sau cùng, server đọc theo thứ tự gửi lên
    f.set('0', '[{"loi":""},"$K1"]')
    const r = await goi('/dang-nhap', { ...TRINH_DUYET, origin: GOC, 'next-action': idCua('dangNhap'), accept: 'text/x-component', ...h }, { method: 'POST', body: f })
    return { ma: r.status, chu: await r.text(), cookie: r.headers.getSetCookie() }
  }
  const ma = { quan: '', linh: '', lan: '', het: '', khoa: '' }
  for (const k of Object.keys(ma) as (keyof typeof ma)[]) ma[k] = randomBytes(24).toString('base64url')
  const nguoi = Object.fromEntries((await sql`select id, ten_dang_nhap from nguoi_dung`).map(u => [u.ten_dang_nhap, u.id]))
  const [tam] = await sql`insert into nguoi_dung (ten_dang_nhap, ho_ten, vai_tro, mat_khau) values ('kiemtam', 'Kiểm tạm', 'quan_ly', 'x') on conflict (ten_dang_nhap) do update set khoa_luc = null returning id`
  const them = (m: string, id: number, gio: number) => sql`insert into phien (ma_bam, nguoi_dung_id, het_han) values (${bam(m)}, ${id}, now() + ${gio} * interval '1 hour')`
  await Promise.all([them(ma.quan, nguoi.quan, 1), them(ma.linh, nguoi.linh, 1), them(ma.lan, nguoi.lan, 1), them(ma.het, nguoi.quan, -1), them(ma.khoa, tam.id, 1)])
  const [mau] = await sql`select id, code, ngay_xuat::text as ngay, dc_phai_tra::bigint::text as gia from ve where dc_phai_tra > 0 and xoa_luc is null order by ngay_xuat desc, id desc limit 1`
  const dem = async () => JSON.stringify((await sql`select (select count(*) from ve where xoa_luc is null) v, (select count(*) from chi_phi) c, (select count(*) from thu_tien) t, (select count(*) from nguoi_dung) n, (select sum(gia_ban) from ve) b`)[0])

  // Tham số hợp lệ cho từng hàm, để nếu thiếu chốt quyền thì hàm sẽ chạy thật và lộ ra
  const veMau = { ngay_xuat: mau.ngay, loai: 'Đã xuất', cong_ty: 'X', hanh_khach: 'KE XAU', code: 'HACK01', chang: 'SGN-HAN', gia_ban: '1' }
  const TS: Record<string, unknown[]> = {
    doiMatKhau: ['a', 'bbbbbbbbbb'], docNote: ['X - 1.000\nABC12D'], nhoCongTy: ['LE HOA'], tiGia: ['2026-12-01'], themVe: [[veMau], false, 'chu'], layVe: [mau.id],
    suaVe: [mau.id, veMau, 'chu'], xoaVe: [[mau.id]], khoiPhucVe: [mau.id], tachKhach: [mau.id], duyetKhac: [mau.id], suaO: [mau.id, 'gia_ban', '1'], napFile: [null],
    thuTien: [{ congTy: 'X', ky: '2026-12', ngay: '2026-12-01', soTien: '1000', ghiChu: '' }], xoaThu: [1], luuChiPhi: [null, { ngay: '2026-12-01', loai: 'Khác', noiDung: 'x', soTien: '1000' }], xoaChiPhi: [1],
    taoTaiKhoan: ['Kẻ xấu', 'kexau', 'super_admin'], datLaiMatKhau: [nguoi.minh], doiVaiTro: [nguoi.lan, 'super_admin'], khoaMo: [nguoi.minh, true],
    xemZalo: [], taoMaZalo: [], guiThuZalo: [], ngatZalo: [],
  }
  const QUAN_LY = ['duyetKhac', 'suaO', 'napFile', 'thuTien', 'xoaThu', 'luuChiPhi', 'xoaChiPhi', 'xemZalo', 'taoMaZalo', 'guiThuZalo', 'ngatZalo']
  const SUPER = ['taoTaiKhoan', 'datLaiMatKhau', 'doiVaiTro', 'khoaMo']
  const thuHam = async (ds: string[], h: H, cau: RegExp) => {
    const truoc = await dem()
    for (const t of ds) {
      const r = await ham(t, TS[t], h)
      if (r.ma < 400 && !cau.test(r.chu)) return `${t} không bị chặn (mã ${r.ma})`
    }
    return (await dem()) === truoc || 'dữ liệu bị thay đổi'
  }

  await thu('1.3', `Người lạ gọi thẳng ${Object.keys(TS).length} hàm server, không qua giao diện`, 'Nặng', () => thuHam(Object.keys(TS), {}, /Phiên đăng nhập đã hết/))
  await thu('1.4', 'Dùng phiên giả, phiên hết hạn', 'Nặng', async () => {
    for (const m of ['gia-mao', ma.het]) {
      const r = await goi('/ve', { ...MO_TRANG, ...phien(m) })
      if (!biChan(r.status)) return `phiên không hợp lệ vẫn vào được, mã ${r.status}`
    }
    return true
  })
  await thu('2.1', 'Nhân viên mở trang quản lý và tải Excel', 'Nặng', async () => {
    for (const p of ['/cong-no', '/tong-quan', '/tai-khoan'])
      for (const h of [MO_TRANG, { ...TRINH_DUYET, rsc: '1' }]) {
        const t = await (await goi(p, { ...h, ...phien(ma.lan) })).text()
        if (/phai_tra|doanh_thu|con_no|dang_nhap_cuoi/.test(t)) return `${p} lộ dữ liệu`
      }
    for (const p of ['/cong-no/excel', '/thong-bao']) {
      const r = await goi(p, { ...MO_TRANG, ...phien(ma.lan) })
      if (r.status !== 403) return `${p} trả mã ${r.status}`
    }
    const r = await goi('/thong-bao', { ...TRINH_DUYET, origin: GOC, ...phien(ma.lan) }, { method: 'POST', body: JSON.stringify({ id: mau.id, het: true }) })
    if (r.status !== 403) return `đánh dấu thông báo trả mã ${r.status}`
    return true
  })
  await thu('2.2', `Nhân viên gọi thẳng ${QUAN_LY.length + SUPER.length} hàm của quản lý và super admin`, 'Nặng', () => thuHam([...QUAN_LY, ...SUPER], phien(ma.lan), /không có quyền/))
  await thu('2.3', 'Quản lý tự nâng quyền, tạo hay khóa tài khoản', 'Nặng', () => thuHam(SUPER, phien(ma.linh), /không có quyền/))
  await thu('2.4', 'Nhân viên soi dữ liệu trang để tìm giá phải trả BGT', 'Nặng', async () => {
    const dau = [mau.gia, Number(mau.gia).toLocaleString('en-US'), 'phai_tra', 'hoa_hong', 'dc_phai']
    const nguon = [
      await (await goi(`/ve?ngay=${mau.ngay}`, { ...MO_TRANG, ...phien(ma.lan) })).text(),
      await (await goi(`/ve?ngay=${mau.ngay}`, { ...TRINH_DUYET, rsc: '1', ...phien(ma.lan) })).text(),
      (await ham('layVe', [mau.id], phien(ma.lan))).chu,
    ]
    if (!nguon[0].includes(mau.code) || !nguon[2].includes(mau.code)) return 'phép thử không thấy vé mẫu nên chưa kết luận được'
    const lo = dau.filter(d => nguon.some(n => n.includes(d)))
    return !lo.length || `lộ ${lo.join(', ')}`
  })
  await thu('3.1', 'Web khác gửi lệnh thay người đang đăng nhập (CSRF)', 'Nặng', async () => {
    const truoc = await dem()
    const r = await ham('luuChiPhi', TS.luuChiPhi, phien(ma.linh), { origin: 'https://ke-xau.example', trang: '/tong-quan' })
    return ((await dem()) === truoc && r.ma >= 400) || `lệnh vẫn chạy, mã ${r.ma}`
  })
  await thu('3.2', 'Server khác gửi lệnh, giấu nguồn gốc (không có Origin)', 'Nặng', async () => {
    const truoc = await dem()
    const r = await ham('luuChiPhi', TS.luuChiPhi, phien(ma.linh), { origin: null, trang: '/tong-quan' })
    const sau = await dem()
    await sql`delete from chi_phi where noi_dung = 'x' and so_tien = 1000`
    return (sau === truoc && r.ma >= 400) || `lệnh vẫn chạy, mã ${r.ma}`
  })
  await thu('3.3', 'Trang web khác âm thầm tải dữ liệu bằng phiên của nhân viên', 'Vừa', async () => {
    const r = await goi('/ve', { ...TRINH_DUYET, 'sec-fetch-site': 'cross-site', ...phien(ma.lan) })
    return r.status === 403 || `mã ${r.status}`
  })
  await thu('3.4', 'Server hay script khác cầm phiên trộm được để lấy dữ liệu', 'Nặng', async () => {
    for (const [p, m] of [['/ve', ma.lan], ['/cong-no/excel', ma.linh]] as const) {
      const r = await goi(p, { 'user-agent': CHROME, ...phien(m) })
      if (r.status !== 403) return `${p} trả mã ${r.status} dù không phải trình duyệt`
    }
    return true
  })
  await thu('4.7', 'Chèn SQL qua ô tìm, bộ lọc và tên cột', 'Nặng', async () => {
    const truoc = await dem()
    const soLan = (t: string) => t.split(mau.code).length
    // Trang công nợ luôn có phần so theo ngày ở trên, nên mốc là số lần mã vé xuất hiện khi tìm một chữ chắc chắn không có
    const moc: Record<string, number> = {}
    for (const u of ['/ve', '/cong-no']) moc[u] = soLan(await (await goi(`${u}?q=zzkhongcozz`, { ...MO_TRANG, ...phien(ma.linh) })).text())
    const xau = ["' or 1=1--", "%' or '1'='1", "'; drop table ve;--", '\\', "2026-12'--", '1 union select mat_khau from nguoi_dung']
    for (const x of xau)
      for (const u of [`/ve?q=`, `/ve?cty=`, `/ve?ngay=`, `/ve?loc=`, `/cong-no?q=`, `/cong-no?nhom=`, `/cong-no?ky=`]) {
        const r = await goi(u + encodeURIComponent(x), { ...MO_TRANG, ...phien(ma.linh) })
        const t = await r.text()
        if (r.status >= 500 || /syntax error|scrypt\$|PostgresError/.test(t)) return `${u}${x} gây mã ${r.status}`
        if (/[?&]q=/.test(u) && soLan(t) > moc[u.split('?')[0]]) return `${u}${x} trả ra vé không khớp`
      }
    for (const c of ['gia_ban = 0, code', 'mat_khau', 'id', 'tao_boi', '__proto__', 'constructor']) await ham('suaO', [mau.id, c, '1'], phien(ma.linh))
    return (await dem()) === truoc || 'dữ liệu bị thay đổi'
  })
  await thu('4.8', 'Gửi dữ liệu méo để ép app khai ra lỗi nội bộ', 'Vừa', async () => {
    const meo: [string, unknown[]][] = [['themVe', [null]], ['themVe', [[null], false, 'x']], ['themVe', [[{ loai: {}, ngay_xuat: [] }]]], ['suaVe', ['abc', null]], ['suaVe', [mau.id, null, 'chu']], ['layVe', [{ a: 1 }]], ['xoaVe', ['x']], ['docNote', [{}]], ['tiGia', [null]], ['thuTien', [null]], ['luuChiPhi', [{}, null]], ['napFile', ['x']], ['nhoCongTy', [null]]]
    for (const [t, ts] of meo) {
      const r = await ham(t, ts, phien(ma.linh))
      const m = /postgres|select |node_modules|at \w+ \(|TypeError|\.ts:|DATABASE/i.exec(r.chu)
      if (m) return `${t} lộ "${m[0]}"`
    }
    return true
  })
  await thu('4.9', 'Mật khẩu và phiên trong DB chỉ là bản băm', 'Nặng', async () => {
    const [r] = await sql`select (select count(*) from nguoi_dung where mat_khau not like 'scrypt$%' and ten_dang_nhap <> 'kiemtam')::int a, (select count(*) from phien where ma_bam !~ '^[0-9a-f]{64}$')::int b`
    return (r.a === 0 && r.b === 0) || `${r.a} mật khẩu, ${r.b} phiên không băm`
  })
  await thu('5.1', 'Cookie đăng nhập: script không đọc được, chỉ đi qua HTTPS, khóa đúng tên miền', 'Nặng', async () => {
    const r = await dangNhap('linh', 'xem-thu-2026', { 'x-real-ip': '198.51.100.7' })
    const c = r.cookie.find(x => x.includes('flw_phien')) ?? ''
    if (!c) return `không đăng nhập thử được, mã ${r.ma}`
    const thieu = [['HttpOnly', /httponly/i], ['Secure', /secure/i], ['SameSite', /samesite=(lax|strict)/i], ['tiền tố __Host-', /^__Host-/]].filter(([, re]) => !(re as RegExp).test(c)).map(([t]) => t)
    return !thieu.length || `thiếu ${thieu.join(', ')}`
  })
  await thu('5.5', 'Phiên đăng nhập tự hết hạn trong 7 ngày', 'Vừa', async () => {
    const [r] = await sql`select extract(epoch from max(het_han) - now()) / 86400 as ngay from phien`
    return Number(r.ngay) <= 7.01 || `sống tới ${Math.round(r.ngay)} ngày`
  })
  await thu('5.2', 'Dò mật khẩu, mỗi lần giả một địa chỉ IP khác', 'Nặng', async () => {
    let lan = 0
    for (; lan < 12; lan++) {
      const gia = `10.9.${lan}.${lan * 7}`
      const r = await dangNhap('minh', `sai-${lan}`, { 'x-real-ip': '203.0.113.5', 'x-nf-client-connection-ip': gia, 'x-forwarded-for': gia, 'x-client-ip': gia })
      if (/Đợi 15 phút/.test(r.chu)) break
    }
    return lan <= 7 || `thử ${lan} lần vẫn chưa bị chặn`
  })
  await thu('5.3', 'Đoán xem tên đăng nhập nào có thật', 'Nhẹ', async () => {
    const cau = (t: string) => /"loi":"([^"]+)"/.exec(t)?.[1]
    const a = await dangNhap('lan', 'sai-mat-khau', { 'x-real-ip': '198.51.100.21' })
    const b = await dangNhap('khongcoai', 'sai-mat-khau', { 'x-real-ip': '198.51.100.22' })
    return (!!cau(a.chu) && cau(a.chu) === cau(b.chu)) || `hai câu báo khác nhau: ${cau(a.chu)} / ${cau(b.chu)}`
  })
  await thu('5.4', 'Khóa tài khoản thì người đó bị thoát ngay', 'Nặng', async () => {
    const h = { ...MO_TRANG, ...phien(ma.khoa) }
    const a = await goi('/ve', h)
    await sql`update nguoi_dung set khoa_luc = now() where id = ${tam.id}`
    const b = await goi('/ve', h)
    return (a.status === 200 && biChan(b.status)) || `trước ${a.status}, sau ${b.status}`
  })
  await thu('5.6', 'Đặt mật khẩu yếu', 'Vừa', async () => {
    for (const m of ['1234567', '12345678', 'aaaaaaaaaa', 'linh2026', 'password', 'matkhau123', 'flyworld2026']) {
      const r = await ham('doiMatKhau', ['xem-thu-2026', m], phien(ma.linh))
      if (/"xong":true/.test(r.chu)) {
        const [g] = await sql`select mat_khau from nguoi_dung where id = ${nguoi.lan}`
        await sql`update nguoi_dung set mat_khau = ${g.mat_khau}, doi_mk_luc = null where id = ${nguoi.linh}`
        return `"${m}" được chấp nhận`
      }
    }
    return true
  })
  await thu('6.4', 'Ghi mã độc vào tên khách để chạy trên máy quản lý (XSS)', 'Nặng', async () => {
    const x = '<IMG SRC=X ONERROR=ALERT(1)>'
    const [v] = await sql`insert into ve (ngay_xuat, loai, tuyen, hanh_khach, code, cong_ty, ghi_chu) values (${mau.ngay}, 'Đã xuất', 'QN', ${x}, 'XSSTST', ${x}, '</script><script>alert(1)</script>') returning id`
    try {
      for (const p of [`/ve?q=XSSTST`, `/cong-no?q=XSSTST&ky=${mau.ngay.slice(0, 7)}`]) {
        const t = await (await goi(p, { ...MO_TRANG, ...phien(ma.linh) })).text()
        if (!t.includes('XSSTST')) return 'phép thử không thấy vé mẫu nên chưa kết luận được'
        if (t.includes(x) || t.includes('</script><script>alert')) return `${p} in nguyên mã độc`
      }
      return true
    } finally {
      await sql`delete from ve where id = ${v.id}`
    }
  })

  await sql`delete from phien where ma_bam = any(${Object.values(ma).map(bam)}) or nguoi_dung_id = ${tam.id}`
  await sql`delete from phien where nguoi_dung_id = ${nguoi.linh} and tao_luc > now() - interval '10 minutes'`
  await sql`delete from nguoi_dung where id = ${tam.id}`
  await sql`delete from dang_nhap_sai where khoa ~ '(minh|lan|khongcoai|linh|203\\.0\\.113|198\\.51\\.100|10\\.9\\.|khong-ro)'`
  await sql.end()
}

// ───────── In bảng ─────────
kq.sort((a, b) => a.ma.localeCompare(b.ma, 'vi', { numeric: true }))
const hong = kq.filter(k => !k.dat)
console.log(`\nBẢNG KIỂM BẢO MẬT  ${GOC}\n`)
for (const k of kq) console.log(`${k.dat ? '  ĐẠT ' : '✗ HỞ  '} ${k.ma.padEnd(5)}${k.muc.padEnd(5)} ${k.ten}${k.ghi ? `\n               → ${k.ghi}` : ''}`)
console.log(`\n${kq.length - hong.length}/${kq.length} đạt. Hở: ${(['Nặng', 'Vừa', 'Nhẹ'] as const).map(m => `${hong.filter(k => k.muc === m).length} ${m.toLowerCase()}`).join(', ')}.`)
const ra = lay('--luu')
if (ra) writeFileSync(ra, JSON.stringify(kq, null, 1))
process.exitCode = hong.length ? 1 : 0
