import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const p = (s: string) => fileURLToPath(new URL(s, import.meta.url))
export default defineConfig({
  resolve: { alias: { '@': p('./src'), 'server-only': p('./tests/trong.ts') } },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 20_000, hookTimeout: 30_000 },
})
