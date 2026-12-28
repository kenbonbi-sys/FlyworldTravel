'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { tachKhach } from '@/app/actions/ve'
import { LOAI_VE, dong, ngayVN, tenKy, tien, type VeNhap } from '@/lib/co-ban'
import { taLoi, tenKhachBangKe } from '@/lib/doi-chieu'
import type { VeHien } from '@/lib/ket-qua'
import type { DongChuaNote, GoiY, LocVe, NgayCoVe } from '@/server/ve'
import { XacNhan, useBao } from './khung'
import { NoteVe, type MoiVao } from './note-ve'
import { SuaVe } from './sua-ve'
import { XuongDong } from './xuong'

type P = {
  tenToi: string; goiY: GoiY; loc: LocVe; tatCaNgay: boolean; ngay: NgayCoVe[]
  ds: { ve: VeHien[]; tongDong: number; tongKhach: number }
  chuaNote: { ds: DongChuaNote[]; tong: number } | null
  kyBangKe: { tu: string; den: string } | null
}

/** Đổi bộ lọc là đổi địa chỉ trang, nên gửi link hay bấm lùi đều đúng chỗ đang xem */
export function useLoc() {
  const r = useRouter()
  const p = usePathname()
  const [dang, bat] = useTransition()
  // Chờ quá 0,2 giây mới đổi sang khung xương, nhanh hơn thì chỉ làm mờ để màn hình không nháy
  const [lau, datLau] = useState(false)
  useEffect(() => {
    if (!dang) return datLau(false)
    const t = setTimeout(() => datLau(true), 200)
    return () => clearTimeout(t)
  }, [dang])
  const dat = (o: Record<string, string>) => {
    const q = new URLSearchParams(location.search)
    for (const [k, v] of Object.entries(o)) q.set(k, v)
    bat(() => r.replace(`${p}?${q}`, { scroll: false }))
  }
  return { dang, cham: dang && lau, dat }
}
export function OTim({ gt, nhan, goi, dat }: { gt: string; nhan: string; goi: string; dat: (q: string) => void }) {
  const [q, datQ] = useState(gt)
  const hen = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(hen.current), [])
  return (
    <label>
      {nhan}
      <input type="search" placeholder={goi} value={q} onChange={e => {
        const t = e.target.value
        datQ(t)
        clearTimeout(hen.current)
        hen.current = setTimeout(() => dat(t.trim()), 350)
      }} />
    </label>
  )
}

export function ManVe(p: P) {
  const bao = useBao()
  const { dang, cham, dat } = useLoc()
  const [sua, datSua] = useState<number | null>(null)
  const [tach, datTach] = useState<VeHien | null>(null)
  const [moiVao, datMoiVao] = useState<MoiVao>(null)
  const { loc, ds } = p
  const nhieuNgay = new Set(ds.ve.map(v => v.ngay_xuat)).size > 1
  const cacThang = [...new Set(p.ngay.map(n => n.ngay.slice(0, 7)))]

  const noteTu = (r: DongChuaNote) => {
    const bay = [...r.ngay_bay].sort()
    const nhap: VeNhap = {
      ngay_xuat: r.ngay, code: r.code, so_ve: r.so_ct, chang: r.chang, ngay_di: bay[0] ?? '',
      ngay_ve: bay.length > 1 && r.chang.split('-').length > 2 ? bay[bay.length - 1] : '',
      hanh_khach: tenKhachBangKe(r.ten_khach).join('\n'), loai: r.loai === 'R' ? 'Hoàn vé' : 'Đã xuất',
      hang: '', phong: '', nguoi_dat: '', tau: '', cong_ty: '',
    }
    datMoiVao(x => ({ luot: (x?.luot ?? 0) + 1, nhap }))
  }

  return (
    <>
      <NoteVe goiY={p.goiY} tenToi={p.tenToi} moiVao={moiVao} moVe={datSua}
        daLuu={ngay => { if (loc.ngay && !ngay.startsWith(loc.ngay)) dat({ ngay, so: '' }) }} />

      <section className="dai">
        <div className="hang">
          <h2>Vé đã note</h2>
          <span className="ghi">{p.kyBangKe ? `Bảng kê BGT: ${ngayVN(p.kyBangKe.tu)} đến ${ngayVN(p.kyBangKe.den)}` : 'Chưa có bảng kê BGT'}</span>
        </div>
        <div className="loc">
          <label>Ngày xuất
            <select value={loc.ngay} onChange={e => dat({ ngay: e.target.value || 'tat-ca', so: '' })}>
              {p.ngay.map(n => (
                <option key={n.ngay} value={n.ngay}>
                  {ngayVN(n.ngay)}: {n.khach || !n.dong ? `${n.khach} vé` : `${n.dong} dòng`}{n.chua_note ? `, chưa note ${n.chua_note}` : ''}
                </option>
              ))}
              {loc.ngay.length === 10 && !p.ngay.some(n => n.ngay === loc.ngay) && <option value={loc.ngay}>{ngayVN(loc.ngay)}: 0 vé</option>}
              {cacThang.map(m => <option key={m} value={m}>Cả tháng {tenKy(m)}</option>)}
              <option value="">Tất cả các ngày</option>
            </select>
          </label>
          <OTim gt={loc.q} nhan="Tìm" goi="Tên, code, số vé" dat={q => dat({ q, so: '' })} />
          <label>Công ty
            <select value={loc.cong_ty} onChange={e => dat({ cty: e.target.value, so: '' })}>
              <option value="">Tất cả</option>
              {p.goiY.cong_ty.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Lọc
            <select value={loc.loc} onChange={e => dat({ loc: e.target.value, so: '' })}>
              <option value="">Tất cả</option>
              {LOAI_VE.map(l => <option key={l} value={`s:${l}`}>{l}</option>)}
              <option value="x:tre">Note trễ</option>
              <option value="x:cty">Thiếu công ty</option>
              <option value="x:ban">Thiếu giá bán</option>
              <option value="x:lech">Lệch BGT</option>
            </select>
          </label>
        </div>

        {p.chuaNote && p.chuaNote.tong > 0 && (
          <details className="khoi" style={{ paddingBlock: 4 }} key={loc.q ? 'tim' : 'xem'} open={loc.q ? true : undefined}>
            <summary className="bao" style={{ fontSize: 16 }}>Chưa note: {p.chuaNote.tong} vé</summary>
            <div className="ds" style={{ margin: '0 0 12px' }} tabIndex={0} role="group" aria-label="Vé chưa note">
              {p.chuaNote.ds.map(r => (
                <div key={r.id}>
                  <p>
                    <b>{r.code || r.so_ct}</b> {tenKhachBangKe(r.ten_khach).join(', ')}{r.loai === 'R' && ' (hoàn)'}
                    <span className="phu">{r.so_ct}{loc.ngay.length !== 10 || loc.q ? `, xuất ${ngayVN(r.ngay)}` : ''}</span>
                  </p>
                  <button className="nho" onClick={() => noteTu(r)} aria-label={`Note vé ${r.code || r.so_ct}`}>Note</button>
                </div>
              ))}
            </div>
            {p.chuaNote.tong > p.chuaNote.ds.length && <p className="ghi">Chọn từng ngày để xem đủ.</p>}
          </details>
        )}

        <p className="dam" style={{ fontSize: 18, margin: '14px 0 6px' }}>
          {p.tatCaNgay ? 'Tìm thấy trong tất cả các ngày' : 'Tổng số vé đã note'}: {ds.tongKhach}
          {ds.tongDong !== ds.tongKhach && <span className="ghi"> ({ds.tongDong} dòng)</span>}
        </p>
        <table className={dang ? 'xep dang-tai' : 'xep'}>
          <thead>
            <tr><th>Ngày</th><th>Hành khách</th><th>Code</th><th>Chặng</th><th>Ngày đi</th><th>Công ty</th><th className="p">Giá bán</th><th>Loại</th><th>Người ghi</th><th>Thao tác</th></tr>
          </thead>
          <tbody>
            {cham ? <XuongDong cot={10} dong={Math.min(8, Math.max(3, ds.ve.length))} /> : ds.ve.map((v, i) => (
              <DongVe key={v.id} v={v} dauNgay={nhieuNgay && v.ngay_xuat !== ds.ve[i - 1]?.ngay_xuat} sua={() => datSua(v.id)} tach={() => datTach(v)} />
            ))}
            {!cham && !ds.ve.length && (
              <tr><td colSpan={10} className="ghi">
                {!p.ngay.length ? 'Chưa có vé nào. Ghi vé đầu tiên ở trên.' : p.tatCaNgay || loc.cong_ty || loc.loc ? 'Không có vé khớp bộ lọc.' : 'Ngày này chưa note vé nào.'}
              </td></tr>
            )}
          </tbody>
        </table>
        {ds.ve.length < ds.tongDong && <button style={{ marginTop: 14 }} disabled={dang} aria-busy={dang} onClick={() => dat({ so: String(loc.so + 100) })}>Xem thêm</button>}
      </section>

      {sua != null && <SuaVe key={sua} id={sua} goiY={p.goiY} dong={() => datSua(null)} />}
      {tach && (
        <XacNhan hoi={`Tách ${tach.code} thành ${dong(tach.hanh_khach).length} dòng?`} nut="Tách khách" dong={() => datTach(null)} lam={async () => {
          const r = await tachKhach(tach.id)
          datTach(null)
          bao('loi' in r ? r.loi : `Đã tách ${tach.code} thành ${r.so} dòng`)
        }}>
          <p className="ghi" style={{ marginTop: 8 }}>Mỗi khách một dòng, giá chia đều cho {dong(tach.hanh_khach).length} khách.</p>
        </XacNhan>
      )}
    </>
  )
}

function DongVe({ v, dauNgay, sua, tach }: { v: VeHien; dauNgay: boolean; sua: () => void; tach: () => void }) {
  return (
    <>
      {dauNgay && <tr className="dong-ngay"><td colSpan={10}>Ngày {ngayVN(v.ngay_xuat)}</td></tr>}
      <tr>
        <td data-l="Ngày">{ngayVN(v.ngay_xuat)}</td>
        <td data-l="Hành khách" className="nhieu-dong">{v.hanh_khach}</td>
        <td data-l="Code"><b>{v.code}</b><span className="phu">{v.hang}</span></td>
        <td data-l="Chặng">{v.chang}</td>
        <td data-l="Ngày đi">{ngayVN(v.ngay_di)}</td>
        <td data-l="Công ty">{v.cong_ty}<span className="phu">{[v.phong, v.tau].filter(Boolean).join(', ')}</span></td>
        <td data-l="Giá bán" className="p">{v.gia_ban == null ? <span className="ghi">Chưa có</span> : tien(v.gia_ban)}</td>
        <td data-l="Loại">
          <span className="dam">{v.loai}</span>
          {v.tre && <span className="phu bao">Note trễ</span>}
          <TrangThai v={v} />
        </td>
        <td data-l="Người ghi">{v.nguoi}</td>
        <td data-l="Thao tác">
          <div className="hang">
            <button className="nho" onClick={sua}>Sửa</button>
            {v.hanh_khach.includes('\n') && <button className="nho" onClick={tach}>Tách khách</button>}
          </div>
        </td>
      </tr>
    </>
  )
}

function TrangThai({ v }: { v: VeHien }) {
  switch (v.dc_trang_thai) {
    case 'ok': return <span className="phu">Khớp BGT</span>
    case 'cho': return <span className="phu">Chờ bảng kê</span>
    case 'khong': return <span className="phu bao">Chưa có công nợ BGT</span>
    case 'duyet': return <><span className="phu">Đã duyệt</span>{v.dc_loi.map((e, i) => <span key={i} className="phu">{taLoi(e)}</span>)}</>
    case 'lech': return <><span className="phu bao">Khác BGT</span>{v.dc_loi.map((e, i) => <span key={i} className="phu bao">{taLoi(e)}</span>)}</>
    default: return null
  }
}
