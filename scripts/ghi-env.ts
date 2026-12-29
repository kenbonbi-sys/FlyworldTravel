import { existsSync, readFileSync, writeFileSync } from 'node:fs'

export const FILE_ENV = process.env.ENV_FILE ?? '.env.local'
export const docEnv = () => (existsSync(FILE_ENV) ? readFileSync(FILE_ENV, 'utf8') : '')
export const layEnv = (ten: string) => new RegExp(`^${ten}=(.+)$`, 'm').exec(docEnv())?.[1].trim()
/** Thêm hoặc thay một dòng, các dòng khác giữ nguyên */
export function ghiEnv(ten: string, gt: string) {
  const cu = docEnv()
  const re = new RegExp(`^${ten}=.*$`, 'm')
  writeFileSync(FILE_ENV, re.test(cu) ? cu.replace(re, () => `${ten}=${gt}`) : `${cu.trimEnd()}\n${ten}=${gt}\n`.trimStart())
}
