'use client'
import { Button } from '@/components/ui/button'

export default function Loi({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="dai">
      <h2>Không mở được trang này</h2>
      <p className="ghi" style={{ margin: '8px 0 16px' }}>Có thể mạng hoặc database đang chập chờn. Dữ liệu đã lưu không bị mất.</p>
      <Button onClick={reset}>Thử lại</Button>
    </section>
  )
}
