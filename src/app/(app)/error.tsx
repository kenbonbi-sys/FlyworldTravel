'use client'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'

export default function Loi({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Có digest là lỗi ở server, server đã tự báo. Còn lại là lỗi ngay trong trình duyệt này, không ai biết nếu không gửi đi
  useEffect(() => {
    if (!error.digest) fetch('/bao-loi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cau: `${error.name}: ${error.message}`, trang: location.pathname }) }).catch(() => {})
  }, [error])
  return (
    <section className="dai">
      <h2>Không mở được trang này</h2>
      <p className="ghi" style={{ margin: '8px 0 16px' }}>Có thể mạng hoặc database đang chập chờn. Dữ liệu đã lưu không bị mất.</p>
      <Button onClick={reset}>Thử lại</Button>
    </section>
  )
}
