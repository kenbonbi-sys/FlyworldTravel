import { createInterface } from 'node:readline'

/** Hỏi một dòng bí mật ở terminal. Chữ gõ hay dán vào không hiện lên màn hình */
export const hoiKin = (cau: string) =>
  new Promise<string>(ok => {
    console.log(`${cau} Chữ sẽ không hiện ra, đó là bình thường.`)
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY })
    ;(rl as unknown as { _writeToOutput: () => void })._writeToOutput = () => {}
    let xong = false
    const tra = (l: string) => {
      if (xong) return
      xong = true
      rl.close()
      ok(l.trim())
    }
    rl.once('line', tra)
    // Đóng terminal hay hết dữ liệu mà chưa bấm Enter thì coi như không nhập
    rl.once('close', () => tra(''))
  })
