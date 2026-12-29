// Hỏi mã Zalo Bot (Bot Token), thử với Zalo rồi tự ghi ZALO_BOT_TOKEN vào .env.local. Mã dán vào không hiện lên màn hình.
//   npm run noi-zalo
// Mã do Zalo Bot Manager nhắn cho bạn lúc tạo bot. Ai có mã này thì nhắn tin được dưới tên bot, nên giữ kín như mật khẩu.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { hoiKin } from './hoi-kin'

const FILE = process.env.ENV_FILE ?? '.env.local'
const GOC = process.env.ZALO_BOT_API ?? 'https://bot-api.zaloplatforms.com'

const dan = await hoiKin('Dán Bot Token của Zalo rồi bấm Enter.')
// Lỡ chép dư chữ trong tin nhắn thì chỉ lấy đúng phần mã, dạng số:chữ
const ma = /\d{6,}:[\w-]{8,}/.exec(dan)?.[0]
if (!ma) {
  console.error(dan ? 'Đoạn vừa dán không có mã bot. Mã có dạng một dãy số, dấu hai chấm, rồi một dãy chữ.' : 'Chưa nhập mã.')
  process.exitCode = 1
} else {
  console.log('Đang thử với Zalo...')
  // Địa chỉ có chứa mã, nên không in lỗi gốc ra màn hình
  const r = (await fetch(`${GOC}/bot${ma}/getMe`, { method: 'POST', signal: AbortSignal.timeout(15_000) }).then(x => x.json(), () => null)) as { ok?: boolean; description?: string; result?: { account_name?: string } } | null
  if (!r?.ok) {
    console.error(r ? `Zalo không nhận mã này${r.description ? `: ${r.description}` : ''}.` : 'Không gọi được Zalo. Kiểm tra mạng rồi thử lại.')
    process.exitCode = 1
  } else {
    const cu = existsSync(FILE) ? readFileSync(FILE, 'utf8') : ''
    const dong = `ZALO_BOT_TOKEN=${ma}`
    writeFileSync(FILE, /^ZALO_BOT_TOKEN=/m.test(cu) ? cu.replace(/^ZALO_BOT_TOKEN=.*$/m, () => dong) : `${cu.trimEnd()}\n${dong}\n`.trimStart())
    console.log(`Đúng mã, bot ${r.result?.account_name ?? ''}. Đã ghi vào ${FILE}.`)
  }
}
