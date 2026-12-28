'use client'
import { useEffect, useState } from 'react'
import { khoiPhucVe, layVe, suaVe, xoaVe } from '@/app/actions/ve'
import type { VeNhap } from '@/lib/co-ban'
import type { CachLuu, KetQuaLuu } from '@/lib/ket-qua'
import type { GoiY } from '@/server/ve'
import { CacO, KhungChuaLuu, tuTinh, useTiGia, type Truong } from './form-ve'
import { HopThoai, useBao } from './khung'
import { XuongForm } from './xuong'

export function SuaVe({ id, goiY, dong }: { id: number; goiY: GoiY; dong: () => void }) {
  const bao = useBao()
  const [v, datV] = useState<VeNhap | null>(null)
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
      return dong()
    }
    if ('loi' in r) datTb(r.loi)
    else {
      datTb('')
      datKq(r)
    }
  }

  return (
    <HopThoai dong={dong}>
      <h2>Sửa vé</h2>
      {!v ? <><p className="an-chu" role="status">Đang mở vé</p><XuongForm /></> : (
        <form className="luoi-form" onSubmit={e => { e.preventDefault(); luu('thuong') }}>
          <CacO v={v} doi={doi} goiY={goiY} coChuyenBay roi={async k => { if (k === 'gia_usd' || k === 'ngay_xuat') datTb((await lay(v)).cau) }} />
          {kq && <KhungChuaLuu kq={kq} dang={dang} luu={luu} nut="Lưu" layTheoBgt={e => doi(e.truong as Truong, e.sua!)} />}
          {xoa ? (
            <div className="khung-bao" role="alertdialog" aria-label="Xóa vé">
              <h3>Xóa vé {v.code}, {(v.hanh_khach ?? '').replace(/\n/g, ', ')}?</h3>
              <div className="hang">
                <button type="button" autoFocus onClick={() => datXoa(false)}>Không xóa</button>
                <button type="button" className="chinh" disabled={dang} aria-busy={dang} onClick={async () => {
                  datDang(true)
                  const r = await xoaVe([id])
                  datDang(false)
                  if ('loi' in r) return datTb(r.loi)
                  bao(`Đã xóa ${v.code || 'vé'}`, async () => { const k = await khoiPhucVe(id); if ('loi' in k) bao(k.loi) })
                  dong()
                }}>Xóa</button>
              </div>
            </div>
          ) : (
            <div className="hang het">
              <button className="chinh" disabled={dang} aria-busy={dang}>{dang ? 'Đang lưu' : 'Lưu'}</button>
              <button type="button" onClick={dong}>Đóng</button>
              <button type="button" onClick={() => datXoa(true)}>Xóa</button>
              <span className="ghi" role="status">{tb}</span>
            </div>
          )}
        </form>
      )}
    </HopThoai>
  )
}
