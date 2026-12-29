'use client'
import { Save, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { VeNhap } from '@/lib/co-ban'
import type { CachLuu, KetQuaLuu } from '@/lib/ket-qua'
import type { LichSu } from '@/lib/lich-su'
import type { GoiY } from '@/server/ve'
import { CacO, KhungChuaLuu, tuTinh, useTiGia, type Truong } from './form-ve'
import { khoiPhucVe, layVe, suaVe, xoaVe } from './goi'
import { HopThoai, MoRa, XacNhan, useBao, type TayHop } from './khung'
import { DsLichSu } from './lich-su'
import { XuongForm } from './xuong'

export type MoSua = { id: number; tu: Element }
export function SuaVe({ id, tu, goiY, dong }: MoSua & { goiY: GoiY; dong: () => void }) {
  const bao = useBao()
  const hop = useRef<TayHop>(null)
  const [v, datV] = useState<VeNhap | null>(null)
  const [lichSu, datLichSu] = useState<LichSu[]>([])
  const [kq, datKq] = useState<KetQuaLuu | null>(null)
  const [tb, datTb] = useState('')
  const [dang, datDang] = useState(false)
  const [xoa, datXoa] = useState(false)
  const { tay, lay } = useTiGia(f => datV(x => x && f(x)))

  useEffect(() => {
    let con = true
    layVe(id).then(r => {
      if (!con) return
      if ('loi' in r) {
        bao(r.loi)
        dong()
      } else {
        // Vé cũ đã có tỉ giá thì giữ nguyên, không tự lấy lại
        tay.current = !!r.ve.ti_gia
        datV(r.ve)
        datLichSu(r.lichSu)
      }
    })
    return () => { con = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const doi = (k: Truong, gt: string) => {
    if (k === 'ti_gia') tay.current = !!gt.trim()
    datV(x => x && tuTinh({ ...x, [k]: gt }, k))
  }
  const luu = async (cach: CachLuu) => {
    if (!v) return
    datDang(true)
    const r = await suaVe(id, v, cach)
    datDang(false)
    if ('xong' in r) {
      bao(r.thongBao)
      return hop.current?.dong()
    }
    if ('loi' in r) datTb(r.loi)
    else {
      datTb('')
      datKq(r)
    }
  }

  return (
    <>
      <HopThoai ref={hop} x tu={tu} dong={dong}>
        <h2>Sửa vé</h2>
        {!v ? <><p className="an-chu" role="status">Đang mở vé</p><XuongForm /></> : (
          <form className="luoi-form" onSubmit={e => { e.preventDefault(); luu('thuong') }}>
            <CacO v={v} doi={doi} goiY={goiY} coChuyenBay roi={async k => { if (k === 'gia_usd' || k === 'ngay_xuat') datTb((await lay(v)).cau) }} />
            {kq && <KhungChuaLuu kq={kq} dang={dang} luu={luu} nut="Lưu" layTheoBgt={e => doi(e.truong as Truong, e.sua!)} />}
            <div className="hang het chan-hop">
              <Button variant="destructive" type="button" className="trai" onClick={() => datXoa(true)}><Trash2 size={18} aria-hidden="true" />Xóa vé</Button>
              <span className="ghi" role="status">{tb}</span>
              <Button disabled={dang} aria-busy={dang}>{!dang && <Save size={18} aria-hidden="true" />}{dang ? 'Đang lưu' : 'Lưu'}</Button>
            </div>
          </form>
        )}
        {lichSu.length > 0 && <MoRa nhan={`Lịch sử sửa, ${lichSu.length} lần`}><DsLichSu ds={lichSu} ngan /></MoRa>}
      </HopThoai>
      {xoa && v && (
        <XacNhan
          hoi={`Xóa vé ${v.code ?? ''}?`} nut="Xóa vé" khong="Không xóa" bieuTuong={<Trash2 size={18} aria-hidden="true" />} xong="Đã xóa vé" dong={() => datXoa(false)}
          lam={async () => {
            const r = await xoaVe([id])
            if (!('loi' in r)) return
            datTb(r.loi)
            datXoa(false)
            return false
          }}
          sau={() => {
            hop.current?.dong()
            bao(`Đã xóa ${v.code || 'vé'}`, async () => { const k = await khoiPhucVe(id); if ('loi' in k) bao(k.loi) })
          }}
        >
          <p style={{ marginTop: 8 }}>{(v.hanh_khach ?? '').replace(/\n/g, ', ')}</p>
        </XacNhan>
      )}
    </>
  )
}
