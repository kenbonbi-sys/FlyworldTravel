'use client'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { NoiZalo } from '@/server/zalo'
import { guiThuZalo, ngatZalo, taoMaZalo, xemZalo } from './goi'
import { HopThoai, NutChep, useBao, type TayHop } from './khung'
import { Xuong } from './xuong'

/** Nối Zalo của người đang đăng nhập: hiện mã, đợi người đó nhắn mã cho bot. Nối rồi thì gửi thử hoặc ngắt */
export function HopZalo({ tenBot, dong }: { tenBot: string; dong: () => void }) {
  const bao = useBao()
  const hop = useRef<TayHop>(null)
  const [z, datZ] = useState<NoiZalo | null>(null)
  const [loi, datLoi] = useState('')
  const [dang, datDang] = useState(false)
  // Tăng lên một là làm lại từ đầu: xem đã nối chưa, chưa thì xin mã rồi đợi
  const [lan, datLan] = useState(0)

  useEffect(() => {
    const huy = new AbortController()
    const con = () => !huy.signal.aborted
    const chay = async () => {
      let kq = await xemZalo()
      while (con()) {
        if ('loi' in kq) return datLoi(kq.loi)
        if (!kq.noi && !kq.ma) {
          kq = await taoMaZalo()
          continue
        }
        datZ(kq)
        if (kq.noi) return
        const bat = Date.now()
        kq = await fetch('/zalo', { method: 'POST', signal: huy.signal }).then(r => r.json(), () => ({ loi: 'Mất kết nối. Kiểm tra mạng rồi thử lại.' }))
        // Zalo trả lời ngay mà không đợi thì tự nghỉ một nhịp, tránh hỏi dồn
        if (Date.now() - bat < 2000) await new Promise(r => setTimeout(r, 2000))
      }
    }
    chay()
    return () => huy.abort()
  }, [lan])

  const lam = async (f: () => Promise<{ loi: string } | object>, xong: string) => {
    datDang(true)
    const kq = await f()
    datDang(false)
    if ('loi' in kq) datLoi(String(kq.loi))
    else {
      datLoi('')
      bao(xong)
    }
    return !('loi' in kq)
  }
  return (
    <HopThoai hep x ref={hop} dong={dong}>
      <h2>Nhận tin qua Zalo</h2>
      {z?.noi ? (
        <>
          <p style={{ marginTop: 8 }}>Nhân viên tạo vé thì bot nhắn tới Zalo {z.ten ? <b>{z.ten}</b> : 'của bạn'}.</p>
          <p className="bao" role="alert">{loi}</p>
          <div className="hang chan-hop">
            <Button variant="outline" disabled={dang} onClick={async () => {
              if (await lam(ngatZalo, 'Đã ngắt Zalo')) hop.current?.dong()
            }}>Ngắt kết nối</Button>
            <Button disabled={dang} aria-busy={dang} onClick={() => lam(guiThuZalo, 'Đã gửi, mở Zalo xem thử')}>Gửi thử</Button>
          </div>
        </>
      ) : (
        <>
          <ol className="buoc-zalo">
            <li>Mở khung chat với <b>{tenBot}</b> trên Zalo.</li>
            <li>Nhắn mã này cho bot:</li>
          </ol>
          <div className="ma-zalo">{z?.ma ? <b>{z.ma}</b> : <Xuong w={150} h={34} />}{z?.ma && <NutChep nhan="Chép mã" lay={() => z.ma!} />}</div>
          {loi ? (
            <>
              <p className="bao" role="alert">{loi}</p>
              <div className="hang chan-hop"><Button onClick={() => { datLoi(''); datLan(lan + 1) }}>Thử lại</Button></div>
            </>
          ) : <p className="cho-zalo" role="status" aria-busy="true">Đang đợi tin của bạn</p>}
        </>
      )}
    </HopThoai>
  )
}
