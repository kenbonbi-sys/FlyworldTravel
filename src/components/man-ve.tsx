'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { LOAI_VE, dong, ngayVN, tenKy, tien, type VeNhap } from '@/lib/co-ban'
import { taLoi, tenKhachBangKe } from '@/lib/doi-chieu'
import type { VeHien } from '@/lib/ket-qua'
import type { DongChuaNote, GoiY, LocVe, NgayCoVe } from '@/server/ve'
import { tachKhach } from './goi'
import { MoRa, XacNhan, useBao } from './khung'
import { NoteVe, type MoiVao } from './note-ve'
import { OChon, mucTu } from './o-chon'
import { SuaVe, type MoSua } from './sua-ve'
import { XuongDong } from './xuong'

const LOC = [
  { v: '', t: 'Tất cả' }, ...LOAI_VE.map(l => ({ v: `s:${l}`, t: l })),
  { v: 'x:tre', t: 'Note trễ' }, { v: 'x:cty', t: 'Thiếu công ty' }, { v: 'x:ban', t: 'Thiếu giá bán' }, { v: 'x:lech', t: 'Lệch BGT' },
]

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
    <Label>
      {nhan}
      <Input type="search" placeholder={goi} value={q} onChange={e => {
        const t = e.target.value
        datQ(t)
        clearTimeout(hen.current)
        hen.current = setTimeout(() => dat(t.trim()), 350)
      }} />
    </Label>
  )
}

export function ManVe(p: P) {
  const bao = useBao()
  const { dang, cham, dat } = useLoc()
  const [sua, datSua] = useState<MoSua | null>(null)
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
      <NoteVe goiY={p.goiY} tenToi={p.tenToi} moiVao={moiVao} moVe={(id, tu) => datSua({ id, tu })}
        daLuu={ngay => { if (loc.ngay && !ngay.startsWith(loc.ngay)) dat({ ngay, so: '' }) }} />

      <Card className="dai">
        <div className="hang">
          <h2>Vé đã note</h2>
          <span className="ghi">{p.kyBangKe ? `Bảng kê BGT: ${ngayVN(p.kyBangKe.tu)} đến ${ngayVN(p.kyBangKe.den)}` : 'Chưa có bảng kê BGT'}</span>
        </div>
        <div className="loc">
          <OChon nhan="Ngày xuất" gt={loc.ngay} doi={v => dat({ ngay: v || 'tat-ca', so: '' })} ds={[
            ...p.ngay.map(n => ({ v: n.ngay, t: `${ngayVN(n.ngay)}: ${n.khach || !n.dong ? `${n.khach} vé` : `${n.dong} dòng`}${n.chua_note ? `, chưa note ${n.chua_note}` : ''}` })),
            ...(loc.ngay.length === 10 && !p.ngay.some(n => n.ngay === loc.ngay) ? [{ v: loc.ngay, t: `${ngayVN(loc.ngay)}: 0 vé` }] : []),
            ...cacThang.map(m => ({ v: m, t: `Cả tháng ${tenKy(m)}` })),
            { v: '', t: 'Tất cả các ngày' },
          ]} />
          <OTim gt={loc.q} nhan="Tìm" goi="Tên, code, số vé" dat={q => dat({ q, so: '' })} />
          <OChon nhan="Công ty" gt={loc.cong_ty} ds={[{ v: '', t: 'Tất cả' }, ...mucTu(p.goiY.cong_ty)]} doi={v => dat({ cty: v, so: '' })} />
          <OChon nhan="Lọc" gt={loc.loc} ds={LOC} doi={v => dat({ loc: v, so: '' })} />
        </div>

        {p.chuaNote && p.chuaNote.tong > 0 && (
          <MoRa nhan={`Chưa note: ${p.chuaNote.tong} vé`} lop="bao" key={loc.q ? 'tim' : 'xem'} moSan={!!loc.q}>
            <div className="ds" style={{ margin: '0 0 12px' }} tabIndex={0} role="group" aria-label="Vé chưa note">
              {p.chuaNote.ds.map(r => (
                <div key={r.id}>
                  <p>
                    <b>{r.code || r.so_ct}</b> {tenKhachBangKe(r.ten_khach).join(', ')}{r.loai === 'R' && ' (hoàn)'}
                    <span className="phu">{r.so_ct}{loc.ngay.length !== 10 || loc.q ? `, xuất ${ngayVN(r.ngay)}` : ''}</span>
                  </p>
                  <Button variant="outline" size="sm" onClick={() => noteTu(r)} aria-label={`Note vé ${r.code || r.so_ct}`}>Note</Button>
                </div>
              ))}
            </div>
            {p.chuaNote.tong > p.chuaNote.ds.length && <p className="ghi">Chọn từng ngày để xem đủ.</p>}
          </MoRa>
        )}

        <p className="dam" style={{ fontSize: 18, margin: '14px 0 6px' }}>
          {p.tatCaNgay ? 'Tìm thấy trong tất cả các ngày' : 'Tổng số vé đã note'}: {ds.tongKhach}
          {ds.tongDong !== ds.tongKhach && <span className="ghi"> ({ds.tongDong} dòng)</span>}
        </p>
        <Table className={dang ? 'xep dang-tai' : 'xep'}>
          <TableHeader>
            <TableRow><TableHead>Ngày</TableHead><TableHead>Hành khách</TableHead><TableHead>Code</TableHead><TableHead>Chặng</TableHead><TableHead>Ngày đi</TableHead><TableHead>Công ty</TableHead><TableHead className="p">Giá bán</TableHead><TableHead>Loại</TableHead><TableHead>Người ghi</TableHead><TableHead>Thao tác</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {cham ? <XuongDong cot={10} dong={Math.min(8, Math.max(3, ds.ve.length))} /> : ds.ve.map((v, i) => (
              <DongVe key={v.id} v={v} dauNgay={nhieuNgay && v.ngay_xuat !== ds.ve[i - 1]?.ngay_xuat} sua={tu => datSua({ id: v.id, tu })} tach={() => datTach(v)} />
            ))}
            {!cham && !ds.ve.length && (
              <TableRow><TableCell colSpan={10} className="ghi">
                {!p.ngay.length ? 'Chưa có vé nào. Ghi vé đầu tiên ở trên.' : p.tatCaNgay || loc.cong_ty || loc.loc ? 'Không có vé khớp bộ lọc.' : 'Ngày này chưa note vé nào.'}
              </TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        {ds.ve.length < ds.tongDong && <Button variant="outline" style={{ marginTop: 14 }} disabled={dang} aria-busy={dang} onClick={() => dat({ so: String(loc.so + 100) })}>Xem thêm</Button>}
      </Card>

      {sua && <SuaVe key={sua.id} {...sua} goiY={p.goiY} dong={() => datSua(null)} />}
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

function DongVe({ v, dauNgay, sua, tach }: { v: VeHien; dauNgay: boolean; sua: (tu: Element) => void; tach: () => void }) {
  return (
    <>
      {dauNgay && <TableRow className="dong-ngay"><TableCell colSpan={10}>Ngày {ngayVN(v.ngay_xuat)}</TableCell></TableRow>}
      <TableRow>
        <TableCell data-l="Ngày">{ngayVN(v.ngay_xuat)}</TableCell>
        <TableCell data-l="Hành khách" className="nhieu-dong">{v.hanh_khach}</TableCell>
        <TableCell data-l="Code"><b>{v.code}</b><span className="phu">{v.hang}</span></TableCell>
        <TableCell data-l="Chặng">{v.chang}</TableCell>
        <TableCell data-l="Ngày đi">{ngayVN(v.ngay_di)}</TableCell>
        <TableCell data-l="Công ty">{v.cong_ty}<span className="phu">{[v.phong, v.tau].filter(Boolean).join(', ')}</span></TableCell>
        <TableCell data-l="Giá bán" className="p">{v.gia_ban == null ? <span className="ghi">Chưa có</span> : tien(v.gia_ban)}</TableCell>
        <TableCell data-l="Loại">
          <span className="dam">{v.loai}</span>
          {v.tre && <span className="phu bao">Note trễ</span>}
          <TrangThai v={v} />
        </TableCell>
        <TableCell data-l="Người ghi">{v.nguoi}</TableCell>
        <TableCell data-l="Thao tác">
          <div className="hang">
            <Button variant="outline" size="sm" onClick={e => sua(e.currentTarget)}>Sửa</Button>
            {v.hanh_khach.includes('\n') && <Button variant="outline" size="sm" onClick={tach}>Tách khách</Button>}
          </div>
        </TableCell>
      </TableRow>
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
