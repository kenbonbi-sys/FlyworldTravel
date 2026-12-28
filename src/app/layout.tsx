import type { Metadata } from 'next'
import { Be_Vietnam_Pro } from 'next/font/google'
import { giaoDien } from '@/server/giao-dien'
import './globals.css'

const phong = Be_Vietnam_Pro({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600', '700'], variable: '--phong', display: 'swap' })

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
