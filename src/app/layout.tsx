import type { Metadata } from 'next'
import { Google_Sans_Flex } from 'next/font/google'
import { giaoDien } from '@/server/giao-dien'
import './globals.css'

const phong = Google_Sans_Flex({ subsets: ['vietnamese', 'latin'], variable: '--phong', display: 'swap', adjustFontFallback: false })

export const metadata: Metadata = {
  title: { default: 'Flyworld Travel nội bộ', template: '%s | Flyworld Travel' },
  robots: { index: false, follow: false },
}

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { nen } = await giaoDien()
  return (
    <html lang="vi" className={phong.variable} data-nen={nen ?? undefined}>
      <body>{children}</body>
    </html>
  )
}
