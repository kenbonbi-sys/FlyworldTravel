import type { Metadata } from 'next'
import { QuanLyTaiKhoan } from '@/components/quan-ly-tai-khoan'
import { canTrang } from '@/server/phien'
import { dsTaiKhoan } from '@/server/tai-khoan'

export const metadata: Metadata = { title: 'Quản lí Nhân sự' }

export default async function Page() {
  const u = await canTrang('super_admin')
  const ds = await dsTaiKhoan()
  return (
    <>
      <section className="tieu-de"><h1>Quản lí Nhân sự</h1></section>
      <QuanLyTaiKhoan toi={u.id} ds={ds} />
    </>
  )
}
