// Khung xương hiện trong lúc chờ dữ liệu. Dùng lại đúng class bố cục của trang thật để lúc dữ liệu về không bị nhảy.
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

type Co = number | string
export const Xuong = ({ w = '100%', h = 16 }: { w?: Co; h?: Co }) => <Skeleton style={{ width: w, height: h }} />

// Độ rộng cố định theo vị trí, không ngẫu nhiên, để server và trình duyệt vẽ giống nhau
const RONG = ['72%', '88%', '56%', '80%', '64%', '92%', '60%']

/** Các dòng giả trong bảng, đặt thẳng vào <TableBody> đang có */
export function XuongDong({ cot, dong = 6 }: { cot: number; dong?: number }) {
  return Array.from({ length: dong }, (_, i) => (
    <TableRow key={i} aria-hidden="true">
      {Array.from({ length: cot }, (_, j) => <TableCell key={j}><Xuong w={RONG[(i * 3 + j) % RONG.length]} /></TableCell>)}
    </TableRow>
  ))
}

const XuongBang = ({ cot, dong }: { cot: number; dong: number }) => (
  <Table className="xep" style={{ marginTop: 12 }}>
    <TableHeader><TableRow>{Array.from({ length: cot }, (_, j) => <TableHead key={j}><Xuong w="60%" h={12} /></TableHead>)}</TableRow></TableHeader>
    <TableBody><XuongDong cot={cot} dong={dong} /></TableBody>
  </Table>
)
const XuongO = ({ rong }: { rong?: boolean }) => (
  <div className={rong ? 'rong' : undefined}><Xuong w={70} h={12} /><div style={{ height: 6 }} /><Xuong h={rong ? 66 : 44} /></div>
)
const XuongLoc = ({ o }: { o: number }) => (
  <div className="loc">{Array.from({ length: o }, (_, i) => <div key={i} style={{ flex: '1 1 150px' }}><XuongO /></div>)}</div>
)

export const XuongForm = () => (
  <div className="luoi-form" aria-hidden="true">
    {Array.from({ length: 8 }, (_, i) => <XuongO key={i} />)}
    <XuongO rong /><XuongO rong />
    {Array.from({ length: 8 }, (_, i) => <XuongO key={i} />)}
  </div>
)
export const XuongODem = () => (
  <div className="o-dem" aria-hidden="true">
    {Array.from({ length: 5 }, (_, i) => (
      <div key={i}><Xuong w={36} h={26} /><div style={{ height: 8 }} /><Xuong w={80} h={13} /><div style={{ height: 6 }} /><Xuong w={64} h={12} /></div>
    ))}
  </div>
)

function Khung({ ten, the, children }: { ten: string; the?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <section className="tieu-de"><h1>{ten}</h1>{the}</section>
      <p className="an-chu" role="status">Đang tải dữ liệu</p>
      <div aria-hidden="true">{children}</div>
    </>
  )
}
const TheSo = () => <div className="the-so khoi-sang" aria-hidden="true"><Xuong w={22} h={16} /><Xuong w={190} h={14} /></div>

export const XuongVe = () => (
  <Khung ten="Báo cáo xuất vé" the={<TheSo />}>
    <Card className="dai">
      <Xuong w={160} h={28} />
      <div className="khoi"><Xuong w={70} h={12} /><div style={{ height: 8 }} /><Xuong h={130} /><div style={{ height: 10 }} /><Xuong w={106} h={44} /></div>
      <XuongForm />
    </Card>
    <Card className="dai"><Xuong w={150} h={28} /><XuongLoc o={4} /><XuongBang cot={8} dong={5} /></Card>
  </Khung>
)
export const XuongCongNo = () => (
  <Khung ten="Bảng công nợ">
    <Card className="dai">
      <div className="hang" style={{ justifyContent: 'space-between' }}><Xuong w={240} h={28} /><Xuong w={140} h={44} /></div>
      <div className="khoi"><Xuong w={280} h={44} /><XuongODem /></div>
    </Card>
    <Card className="dai"><Xuong w={190} h={28} /><XuongLoc o={3} /><XuongBang cot={10} dong={10} /></Card>
  </Khung>
)
export const XuongTongQuan = ({ ten = 'Tổng quan' }: { ten?: string }) => (
  <Khung ten={ten} the={
    <Card className="chi-so" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <div key={i}><Xuong w={150} h={30} /><div style={{ height: 8 }} /><Xuong w={110} h={13} /></div>)}</Card>
  }>
    <Card className="dai">
      <div style={{ maxWidth: 220 }}><XuongO /></div>
      <div style={{ height: 24 }} />
      <Xuong w={320} h={28} />
      <div className="bieu-do"><Xuong h={220} /><Xuong h={220} /></div>
      <XuongBang cot={6} dong={6} />
    </Card>
    <Card className="dai"><Xuong w={300} h={28} /><XuongBang cot={8} dong={5} /></Card>
  </Khung>
)
export const XuongTaiKhoan = () => (
  <Khung ten="Quản lí Nhân sự" the={<TheSo />}>
    <Card className="dai"><Xuong w={160} h={28} /><XuongLoc o={3} /></Card>
    <Card className="dai">
      <Xuong w={190} h={28} />
      <div className="ds-tk">{Array.from({ length: 4 }, (_, i) => (
        <div key={i}><Xuong w={120} h={20} /><Xuong w={80} /><Xuong w={170} h={13} /><Xuong w={200} h={13} /><div style={{ height: 6 }} /><Xuong h={36} /></div>
      ))}</div>
    </Card>
  </Khung>
)
