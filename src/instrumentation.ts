import type { Instrumentation } from 'next'

/** Mọi lỗi server mà không chỗ nào bắt: mở trang hỏng, tải Excel hỏng. Lỗi trong các nút bấm đã được src/server/chay.ts lo */
export const onRequestError: Instrumentation.onRequestError = async (e, _req, ctx) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { baoLoi } = await import('./server/bao-loi')
  await baoLoi(`mở ${ctx.routePath.replace(/\/\([^)]*\)/g, '').replace(/\/(page|route)$/, '') || '/'}`, e)
}
