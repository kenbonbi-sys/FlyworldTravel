'use client'
import { ChevronLeft, ChevronRight, Upload } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { homNay, ngayVN, tenKy, tien } from '@/lib/co-ban'
import { tenKhachBangKe } from '@/lib/doi-chieu'
import type { TomTatBangKe, khoangNgay, soNgay } from '@/server/bang-ke'
import type { XemSo } from '@/server/so-cong-no'
import type { GoiY } from '@/server/ve'
import { duyetKhac, napFile } from './goi'
import { MoRa, XacNhan, useBao } from './khung'
import { useLoc } from './man-ve'
import { OChon } from './o-chon'
import { SuaVe, type MoSua } from './sua-ve'
import { XuongODem } from './xuong'

type Muc = 'chua' | 'lech' | 'phi'
export function DoiChieuBgt(p: {
  khoang: Awaited<ReturnType<typeof khoangNgay>>; ngay: string | null; kq: Awaited<ReturnType<typeof soNgay>> | null; bangKe: TomTatBangKe[]; goiY: GoiY
}) {
  const bao = useBao()
  const { dang, cham, dat } = useLoc()
  const [duyet, datDuyet] = useState<number | null>(null)
  const [nap, datNap] = useState(false)
  const [loi, datLoi] = useState('')
  const [kqNap, datKqNap] = useState('')
  const [cho, datCho] = useState<{ file: File; so: XemSo } | null>(null)
  const [mo, datMo] = useState<Muc | ''>('')
  const [sua, datSua] = useState<MoSua | null>(null)
  const { khoang, ngay, kq } = p

  const guiFile = async (f: File | undefined, xacNhan = false) => {
    if (!f) return
    datNap(true)
    datLoi('')
    datKqNap('')
    const d = new FormData()
    d.set('file', f)
    if (xacNhan) d.set('xac_nhan', '1')
    const r = await napFile(d).catch(() => ({ loi: 'Không gửi được file. Kiểm tra mạng, hoặc file quá 3.9 MB.' }))
    datNap(false)
    datCho(null)
    if ('loi' in r) return datLoi(r.loi)
    if ('xemSo' in r && r.xemSo) return datCho({ file: f, so: r.xemSo })
    if ('thongBao' in r && r.thongBao) datKqNap(r.thongBao)
  }
  const tong = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0)
  const o = (k: Muc | null, nhan: string, so: number, phu: string, canh = false) => {
    const than = <><b className={canh && so ? 'bao' : undefined}>{so}</b><span>{nhan}</span><small>{phu}</small></>
    return k && so ? <button key={nhan} aria-expanded={mo === k} onClick={() => datMo(mo === k ? '' : k)}>{than}</button> : <div key={nhan}>{than}</div>
  }

  return (
    <Card className="dai">
      <div className="hang">
        <h2>Đối chiếu với BGT</h2>
        <Button asChild>
          <label className="tep" aria-busy={nap}>
            {!nap && <Upload size={18} aria-hidden="true" />}{nap ? 'Đang đọc file' : 'Nạp file Excel'}
            <input type="file" accept=".xls,.xlsx" disabled={nap} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; guiFile(f) }} />
          </label>
        </Button>
      </div>
      {loi && <p className="bao" role="alert" style={{ marginTop: 10 }}>{loi}</p>}
      {kqNap && <p className="khoi dam" role="status">{kqNap}</p>}

      {!khoang || !ngay || !kq ? (
        <div className="khoi">
          <p className="dam">Chưa có bảng kê BGT để so.</p>
          <p className="ghi" style={{ marginTop: 6 }}>Bấm <b>Nạp file Excel</b>. App tự nhận ra hai loại file:</p>
          <ul className="ghi list-disc" style={{ margin: '6px 0 0', paddingLeft: 20 }}>
            <li><b>Bảng kê của BGT</b> (bên bán vé gửi qua mail): app so với vé đã note, chỉ ra vé nào chưa note, vé nào lệch.</li>
            <li><b>Sổ CÔNG NỢ của công ty</b> (file bạn đang dùng, có công ty khách và giá bán): app đưa các vé đó vào danh sách.</li>
          </ul>
        </div>
      ) : (
        <div className={dang ? 'khoi dang-tai' : 'khoi'}>
          <div className="so-ngay">
            <Button variant="outline" size="icon" aria-label="Ngày trước" disabled={ngay <= khoang.tu} onClick={() => dat({ ngay: khoang.ngay[khoang.ngay.findIndex(x => x.ngay === ngay) + 1]?.ngay ?? ngay })}><ChevronLeft size={20} aria-hidden="true" /></Button>
            <OChon nhan="So với BGT ngày" gt={ngay} ds={khoang.ngay.map(x => ({ v: x.ngay, t: ngayVN(x.ngay) + (x.thieu ? `, chưa note ${x.thieu}` : '') }))} doi={v => dat({ ngay: v })} />
            <Button variant="outline" size="icon" aria-label="Ngày sau" disabled={ngay >= khoang.den} onClick={() => dat({ ngay: khoang.ngay[khoang.ngay.findIndex(x => x.ngay === ngay) - 1]?.ngay ?? ngay })}><ChevronRight size={20} aria-hidden="true" /></Button>
          </div>
          {cham ? <XuongODem /> : <div className="o-dem">
            {o(null, 'Vé BGT', kq.coTien.length, tien(tong(kq.coTien, r => r.phai_tra)))}
            {o(null, 'Đã note', kq.coTien.length - kq.chuaNote.length, tien(tong(kq.coTien, r => r.phai_tra) - tong(kq.chuaNote, r => r.phai_tra)))}
            {o('chua', 'Chưa note', kq.chuaNote.length, kq.chuaNote.length ? tien(tong(kq.chuaNote, r => r.phai_tra)) : '', true)}
            {o('lech', 'Lệch', kq.lech.length, '', true)}
            {o('phi', 'Phí khác', kq.phi.length, kq.phi.length ? tien(tong(kq.phi, x => x.so_tien)) : '')}
          </div>}
          {kq.khongTien > 0 && <p className="ghi" style={{ marginTop: 8 }}>Không tính {kq.khongTien} vé hủy, 0 đồng</p>}

          {!cham && mo === 'chua' && kq.chuaNote.length > 0 && (
            <>
              <div className="ds">
                {kq.chuaNote.map(r => (
                  <div key={r.id}>
                    <p><b>{r.code || r.so_ct}</b> {tenKhachBangKe(r.ten_khach).join(', ')}{r.loai === 'R' && ' (hoàn)'}<span className="phu">Số vé {r.so_ct}</span></p>
                    <span className="p">{tien(r.phai_tra)}</span>
                  </div>
                ))}
              </div>
              <p style={{ marginTop: 10 }}><Link href={`/ve?ngay=${ngay}`}>Mở trang Vé xuất ngày này để note</Link></p>
            </>
          )}
          {!cham && mo === 'lech' && kq.lech.length > 0 && (
            <div className="ds">
              {kq.lech.map(v => (
                <div key={v.id}>
                  <p>
                    <b>{v.code}</b> {v.hanh_khach.replace(/\n/g, ', ')}{v.nguoi && <span className="ghi"> ({v.nguoi})</span>}
                    {v.dc_trang_thai === 'khong' ? <span className="phu bao">BGT không có vé này</span> : v.dc_loi.map((e, i) => (
                      <span key={i} className="phu">{e.nhan}: ghi {e.ghi.replace(/\n/g, ', ') || 'trống'}, {/^BGT /.test(e.bgt) ? '' : 'BGT '}<b>{e.bgt.replace(/\n/g, ', ')}</b></span>
                    ))}
                  </p>
                  <Button variant="outline" size="sm" onClick={e => datSua({ id: v.id, tu: e.currentTarget })}>Sửa</Button>
                  {v.dc_trang_thai === 'lech' && v.dc_phai_tra != null && (
                    <Button variant="outline" size="sm" disabled={duyet != null} aria-busy={duyet === v.id} title="Giữ thông tin trên web, giá phải trả lấy theo BGT" onClick={async () => {
                      datDuyet(v.id)
                      const r = await duyetKhac(v.id)
                      datDuyet(null)
                      bao('loi' in r ? r.loi : `Đã giữ thông tin trên web và lấy giá BGT cho ${v.code}`)
                    }}>Web đúng</Button>
                  )}
                </div>
              ))}
            </div>
          )}
          {!cham && mo === 'phi' && kq.phi.length > 0 && (
            <div className="ds">{kq.phi.map(x => <div key={x.id}><p>{x.noi_dung || x.so_ct}</p><span className="p">{tien(x.so_tien)}</span></div>)}</div>
          )}
        </div>
      )}

      {p.bangKe.length > 0 && (
        <MoRa nhan="Công nợ của mình với BGT theo từng bảng kê">
          <Table className="xep">
            <TableHeader><TableRow><TableHead>Tháng</TableHead><TableHead>Từ, đến</TableHead><TableHead className="p">Nợ đầu kỳ</TableHead><TableHead className="p">Tiền vé</TableHead><TableHead className="p">Phí khác</TableHead><TableHead className="p">Đã trả BGT</TableHead><TableHead className="p">Nợ cuối kỳ</TableHead><TableHead>Nạp</TableHead></TableRow></TableHeader>
            <TableBody>
              {p.bangKe.map(b => (
                <TableRow key={b.id}>
                  <TableCell data-l="Tháng"><b>{tenKy(b.ky)}</b></TableCell>
                  <TableCell data-l="Từ, đến">{ngayVN(b.tu)} đến {ngayVN(b.den)}</TableCell>
                  <TableCell data-l="Nợ đầu kỳ" className="p">{b.no_dau_ky == null ? '' : tien(b.no_dau_ky)}</TableCell>
                  <TableCell data-l="Tiền vé" className="p">{tien(b.tong_ve)}</TableCell>
                  <TableCell data-l="Phí khác" className="p">{tien(b.tong_phi)}</TableCell>
                  <TableCell data-l="Đã trả BGT" className="p">{tien(b.tong_thanh_toan)}</TableCell>
                  <TableCell data-l="Nợ cuối kỳ" className="p"><b>{b.no_cuoi_ky == null ? '' : tien(b.no_cuoi_ky)}</b>{!!b.lech && <span className="phu bao">File cộng lại lệch {tien(b.lech)}</span>}</TableCell>
                  <TableCell data-l="Nạp">{ngayVN(homNay(new Date(b.nap_luc).getTime()))}<span className="phu">{b.nguoi}</span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </MoRa>
      )}
      {cho && (
        <XacNhan hoi={`Nhập ${cho.so.tong} vé từ sổ công nợ?`} nut={cho.so.moi || cho.so.themO ? 'Nhập vào app' : 'Đóng'} khong="Thôi" dong={() => datCho(null)}
          lam={async () => { if (cho.so.moi || cho.so.themO) await guiFile(cho.file, true); else datCho(null) }}>
          <p className="ghi" style={{ marginTop: 8 }}>File này là sổ công nợ của công ty, không phải bảng kê BGT.</p>
          <Table style={{ marginTop: 8 }}><TableBody>
            <TableRow><TableCell>Ngày xuất</TableCell><TableCell className="p">{ngayVN(cho.so.tu)} đến {ngayVN(cho.so.den)}</TableCell></TableRow>
            <TableRow><TableCell><b>Vé mới</b></TableCell><TableCell className="p"><b>{cho.so.moi}</b></TableCell></TableRow>
            {cho.so.themO > 0 && <TableRow><TableCell>Vé đã có, điền thêm ô trống</TableCell><TableCell className="p">{cho.so.themO}</TableCell></TableRow>}
            {cho.so.daCo > 0 && <TableRow><TableCell>Vé đã có đủ, giữ nguyên</TableCell><TableCell className="p">{cho.so.daCo}</TableCell></TableRow>}
            {cho.so.boQua > 0 && <TableRow><TableCell>Dòng thiếu tên khách hoặc ngày, bỏ qua</TableCell><TableCell className="p">{cho.so.boQua}</TableCell></TableRow>}
            <TableRow><TableCell>Tổng giá bán trong file</TableCell><TableCell className="p">{tien(cho.so.gia_ban)}</TableCell></TableRow>
          </TableBody></Table>
        </XacNhan>
      )}
      {sua && <SuaVe key={sua.id} {...sua} goiY={p.goiY} dong={() => datSua(null)} />}
    </Card>
  )
}
