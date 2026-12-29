// Chạy trên Postgres thật (npm run db:local), trong database riêng flyworld_test nên không đụng dữ liệu đang dùng
import { readFileSync, readdirSync } from 'node:fs'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { fileBangKe, type DongMau } from '../scripts/bang-ke-mau'
import { congNgay, homNay, type VeNhap } from '@/lib/co-ban'

const GOC = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54329/postgres'
const coDb = await (async () => {
  const s = postgres(GOC, { max: 1, connect_timeout: 3, onnotice: () => {} })
  try {
    await s`drop database if exists flyworld_test with (force)`
    await s`create database flyworld_test`
    return true
  } catch {
    return false
  } finally {
    await s.end()
  }
})()
if (!coDb && process.env.BAT_BUOC_DB) throw new Error('Không nối được Postgres để chạy test database')
const TEST = GOC.replace(/\/[^/]*$/, '/flyworld_test')
// App chạy bằng tài khoản ít quyền như trên web thật. Tài khoản chủ chỉ để tạo bảng và dọn dữ liệu thử
process.env.DATABASE_URL = TEST.replace(/\/\/[^@]+@/, '//flyworld_test_app:thu@')

describe.skipIf(!coDb)('ghi vé, nạp bảng kê, báo cáo', async () => {
  const { db } = await import('@/server/db')
  const veS = await import('@/server/ve')
  const bk = await import('@/server/bang-ke')
  const bc = await import('@/server/bao-cao')
  const tk = await import('@/server/tai-khoan')
  const so = await import('@/server/so-cong-no')
  const { docThongBao, dsThongBao } = await import('@/server/thong-bao')
  const { docSoCongNo } = await import('@/lib/so-cong-no')
  const { fileCongNo } = await import('@/server/excel')
  const chuDb = postgres(TEST, { max: 1, onnotice: () => {} })
  type U = Parameters<typeof veS.themVe>[0]
  let chu: U, ql: U, nv: U
  // Lấy ngày đã qua hạn mở note để không phụ thuộc giờ chạy test
  const den = congNgay(homNay(), -2)
  const ngay = congNgay(den, -1)
  const ky = ngay.slice(0, 7)
  const tu = `${ky}-01`
  const bay = congNgay(homNay(), 20)
  const dmy = (s: string) => s.split('-').reverse().join('/')
  const dong = (o: Partial<DongMau>): DongMau => ({ ngay, so_ct: '738-1112223334', t: 'S', ten: 'NGUYEN/VAN AN MR', hanh_trinh: 'SGNVNHAN', ngay_bay: dmy(bay), code: 'ABC12D', hoa_hong: 50000, tien: 4_500_000, ...o })
  const nap = (l: DongMau[], o: { den?: string; tu?: string } = {}) => bk.napBangKe(ql, 'bk.xls', fileBangKe({ tu: o.tu ?? tu, den: o.den ?? den, dong: l }).buffer as ArrayBuffer)
  const nhap = (o: VeNhap = {}): VeNhap => ({ ngay_xuat: ngay, loai: 'Đã xuất', cong_ty: 'AN PHÁT', hanh_khach: 'NGUYEN VAN AN', so_ve: '738-1112223334', code: 'ABC12D', chang: 'SGN-HAN', ngay_di: bay, gia_ban: '5,000,000', ...o })
  const ve = async (id: number) => (await db()`select * from ve_tinh where id = ${id}`)[0]
  const luu = async (u: U, n: VeNhap, cach: 'thuong' | 'xac_nhan' | 'chu' = 'thuong', tach = false) => {
    const r = await veS.themVe(u, [n], { cach, tach })
    if (!('xong' in r)) throw new Error(JSON.stringify(r))
    return r.ids
  }

  beforeAll(async () => {
    for (const f of readdirSync('db').sort()) await chuDb.unsafe(readFileSync(`db/${f}`, 'utf8'))
    await chuDb`drop role if exists flyworld_test_app`
    await chuDb`create role flyworld_test_app login password 'thu' in role flyworld_quyen`
    const l = await db()<U[]>`
      insert into nguoi_dung (ten_dang_nhap, ho_ten, vai_tro, mat_khau) values ('chu', 'Chủ', 'super_admin', 'x'), ('ql', 'Quản Lý', 'quan_ly', 'x'), ('lan', 'Lan', 'nhan_vien', 'x')
      returning id, ten_dang_nhap, ho_ten, vai_tro`
    ;[chu, ql, nv] = l
  })
  afterAll(async () => {
    await db().end()
    await chuDb`drop role if exists flyworld_test_app`
    await chuDb.end()
  })

  it('chưa có bảng kê thì nhân viên bị chặn, super admin vượt được, vé chờ tự khớp khi nạp bảng kê', async () => {
    const r = await veS.themVe(nv, [nhap()], { cach: 'thuong' })
    expect(r).toMatchObject({ chan: { vuotDuoc: false } })
    expect(await veS.themVe(nv, [nhap()], { cach: 'chu' })).toMatchObject({ chan: { vuotDuoc: false } })
    expect((await db()`select count(*) as n from ve`)[0].n).toBe(0)

    const [id] = await luu(chu, nhap(), 'chu')
    expect(await nap([dong({}), dong({ so_ct: '738-9990001112', code: 'CHUA01', ten: 'LE/THI HOA MS', tien: 2_000_000 }), dong({ so_ct: 'PHI1', t: 'F', ten: 'Phí', code: '', tien: 100_000 })])).toContain('3 dòng'.replace('3', '2'))
    expect(await ve(id)).toMatchObject({ dc_trang_thai: 'ok', phai_tra_tinh: 4_500_000, lai: 500_000, hoa_hong_tinh: 50_000 })
    expect((await veS.dsChuaNote({ ngay, q: '' })).ds.map(x => x.code)).toEqual(['CHUA01'])
  })

  it('nhân viên không thấy giá phải trả, kể cả khi vé lệch giá', async () => {
    const [v] = await db()`select id from ve where code = 'ABC12D'`
    await veS.suaO(ql, v.id, 'phai_tra', '4,400,000')
    expect(await ve(v.id)).toMatchObject({ dc_trang_thai: 'lech', phai_tra_tinh: 4_400_000 })
    const xem = await veS.dsVe({ ngay, q: '', cong_ty: '', loc: '', so: 50 }, nv)
    expect(JSON.stringify(xem)).not.toMatch(/phai_tra|4,400,000|4,500,000/)
    expect(xem.ve[0].dc_trang_thai).toBe('ok')
    expect(Object.keys((await veS.layVe(v.id, nv))!)).not.toContain('phai_tra')
    // Nhân viên sửa vé không làm mất giá quản lý đã gõ, và không tự gõ được giá phải trả
    await veS.suaVe(nv, v.id, { ...(await veS.layVe(v.id, nv))!, ghi_chu: 'x', phai_tra: '1' }, 'xac_nhan')
    expect(await ve(v.id)).toMatchObject({ phai_tra: 4_400_000, ghi_chu: 'x' })
    await veS.duyetKhac(ql, v.id)
    expect(await ve(v.id)).toMatchObject({ dc_trang_thai: 'ok', phai_tra: 4_500_000 })
  })

  it('khác BGT thì hỏi lại, không lưu nửa chừng. Vé trùng thì báo', async () => {
    const truoc = (await db()`select count(*) as n from ve`)[0].n
    const r = await veS.themVe(nv, [nhap({ code: 'CHUA01', so_ve: '738-9990001112', hanh_khach: 'LE THI HOA', chang: 'SGN-DAD' })], { cach: 'thuong' })
    expect(r).toMatchObject({ hoi: { khac: [{ loi: [{ truong: 'chang', sua: 'SGN-HAN' }] }] } })
    expect(await veS.themVe(nv, [nhap()], { cach: 'thuong' })).toMatchObject({ hoi: { trung: [{ nguoi: 'Chủ' }] } })
    expect((await db()`select count(*) as n from ve`)[0].n).toBe(truoc)
    // Dòng BGT vẫn còn nằm trong danh sách chưa note
    expect((await veS.dsChuaNote({ ngay, q: '' })).tong).toBe(1)
  })

  it('xóa thì dòng BGT quay lại chưa note, hoàn tác thì khớp lại', async () => {
    const [id] = await luu(nv, nhap({ code: 'CHUA01', so_ve: '738-9990001112', hanh_khach: 'LE THI HOA', gia_ban: '2,300,000' }))
    expect((await veS.dsChuaNote({ ngay, q: '' })).tong).toBe(0)
    await veS.xoaVe(nv, [id])
    expect((await veS.dsChuaNote({ ngay, q: '' })).tong).toBe(1)
    await veS.khoiPhucVe(nv, id)
    expect(await ve(id)).toMatchObject({ dc_trang_thai: 'ok', lai: 300_000 })
  })

  it('nạp lại bảng kê mới: thay bản cũ, báo vé đổi giá, chặn bản cũ hơn', async () => {
    const l = [dong({ tien: 4_600_000 }), dong({ so_ct: '738-9990001112', code: 'CHUA01', ten: 'LE/THI HOA MS', tien: 2_000_000 })]
    expect(await nap(l, { den: congNgay(den, 1) })).toContain('1 vé BGT đổi giá')
    await expect(nap(l)).rejects.toThrow('mới hơn')
    expect((await db()`select count(*) as n from bang_ke_dong`)[0].n).toBe(2)
    // Giá gõ tay 4,500,000 nay khác bảng kê mới
    expect(await db()`select dc_trang_thai from ve_tinh where code = 'ABC12D'`).toMatchObject([{ dc_trang_thai: 'lech' }])
  })

  it('tách khách: chia tiền không mất đồng nào', async () => {
    expect(await nap([dong({ tien: 4_600_000 })], { den: congNgay(den, 1) })).toContain('1 vé ở bản trước không còn')
    await nap([dong({ so_ct: 'VJAQWE34R', code: 'QWE34R', ten: 'TRAN/BINH MS+LE/CUONG MR+VO/DUNG MR', tien: 1_000_000 }), dong({ tien: 4_600_000 })], { den: congNgay(den, 1) })
    const [id] = await luu(nv, nhap({ code: 'QWE34R', so_ve: 'QWE34R', hanh_khach: 'TRAN BINH\nLE CUONG\nVO DUNG', gia_ban: '1,300,000' }))
    expect(await veS.tachKhach(nv, id)).toBe(3)
    const l = await db()`select gia_ban, phai_tra_tinh, dc_trang_thai, so_khach from ve_tinh where code = 'QWE34R' order by id`
    expect(l.reduce((a, x) => a + x.gia_ban, 0)).toBe(1_300_000)
    expect(l.reduce((a, x) => a + x.phai_tra_tinh, 0)).toBe(1_000_000)
    expect(l.every(x => x.dc_trang_thai === 'ok' && x.so_khach === 1)).toBe(true)
  })

  it('hoàn vé ghi số âm và trừ vào doanh thu, báo cáo cộng đúng', async () => {
    await luu(chu, nhap({ loai: 'Hoàn vé', code: 'ABC12D', gia_ban: '1,000,000', cong_ty: 'Lô 10' }), 'xac_nhan')
    await db()`insert into chi_phi (ngay, loai, so_tien) values (${ngay}, 'Lương', 700000)`
    await db()`insert into thu_tien (cong_ty, ky, ngay, so_tien) values ('AN PHÁT', ${ky}, ${ngay}, 3000000)`
    const [t] = await db()`select sum(gia_ban) as dt, sum(lai) as lai from ve_tinh where da_chot`
    const thang = (await bc.theoThang(ky)).at(-1)!
    expect(thang).toMatchObject({ doanh_thu: 5_000_000 + 2_300_000 + 1_300_000 - 1_000_000, chi_phi: 700_000 })
    expect(thang.doanh_thu).toBe(t.dt)
    expect(thang.lai).toBe(t.lai - 700_000)
    const cn = await bc.congNoCongTy(ky)
    expect(cn.find(c => c.ten === 'AN PHÁT')).toMatchObject({ doanh_thu: 8_600_000, da_thu: 3_000_000, con_no: 5_600_000, tong_no: 5_600_000 })
    expect(cn.find(c => c.ten === 'PVEP HCM')).toMatchObject({ gom: ['LÔ 10'], doanh_thu: -1_000_000 })
    expect((await bc.tongKetThang(ky)).tong_no).toBe(cn.reduce((a, c) => a + c.tong_no, 0))
    // Lưới công nợ và báo cáo phải ra cùng một số lãi
    expect((await bc.bangCongNo({ ky, nhom: '', q: '' })).tong.lai).toBe(thang.lai_gop)
  })

  it('tải Excel ra rồi nạp lại: không sinh vé trùng, vào database trống thì ra y nguyên', async () => {
    const truoc = await bc.bangCongNo({ ky: '', nhom: '', q: '' })
    const file = docSoCongNo(new Uint8Array((await fileCongNo(truoc.ve, 'Công nợ')) as ArrayBuffer))!
    expect(file).toMatchObject({ boQua: 0, ve: { length: truoc.tong.dong } })
    expect(await so.xemSo(file)).toMatchObject({ moi: 0, tong: truoc.tong.dong })
    await so.nhapSo(ql, file)
    expect((await bc.bangCongNo({ ky: '', nhom: '', q: '' })).tong).toEqual(truoc.tong)

    // Bỏ hết vé cũ rồi nhập từ file
    const cu = await db()`update ve set xoa_luc = now() where xoa_luc is null returning id`
    expect(await so.nhapSo(ql, file)).toContain(`Đã nhập ${truoc.tong.dong} vé mới`)
    const sau = await bc.bangCongNo({ ky: '', nhom: '', q: '' })
    expect(sau.tong).toEqual(truoc.tong)
    const cot = (v: (typeof sau.ve)[number]) => [v.ngay_xuat, v.loai, v.tuyen, v.tre, v.code, v.hanh_khach, v.so_ve, v.chang, v.ngay_di, v.cong_ty, v.gia_ban, v.phai_tra_tinh, v.lai, v.nguoi].join('|')
    expect(sau.ve.map(cot).sort()).toEqual(truoc.ve.map(cot).sort())
    await chuDb`delete from ve where xoa_luc is null`
    await db()`update ve set xoa_luc = null where id = any(${cu.map(v => v.id)})`
  })

  it('nạp sổ vào vé đang có thì chỉ điền ô trống, không ghi đè', async () => {
    const [v] = await db()`select * from ve_tinh where code = 'CHUA01'`
    const [dongSo] = docSoCongNo(new Uint8Array((await fileCongNo((await bc.bangCongNo({ ky: '', nhom: '', q: 'CHUA01' })).ve, 'x')) as ArrayBuffer))!.ve
    expect(await so.nhapSo(ql, { ve: [{ ...dongSo, gia_ban: 9, hd_vao: 'HD77' }], boQua: 0 })).toContain('1 vé đã có được điền thêm')
    expect((await db()`select gia_ban, hd_vao from ve where id = ${v.id}`)[0]).toMatchObject({ gia_ban: v.gia_ban, hd_vao: 'HD77' })
  })

  it('hai người lưu cùng lúc vẫn đối chiếu đúng', async () => {
    const l = Array.from({ length: 6 }, (_, i) => dong({ so_ct: `738-70000000${10 + i}`, code: `SONG${10 + i}`, ten: `KHACH/SO ${'ABCDEF'[i]} MR`, tien: 1_000_000 }))
    await nap(l, { den: congNgay(den, 1) })
    await Promise.all(l.map((_, i) => luu(nv, nhap({ code: `SONG${10 + i}`, so_ve: `738-70000000${10 + i}`, hanh_khach: `KHACH SO ${'ABCDEF'[i]}` }))))
    expect(await db()`select dc_trang_thai, count(*) as n from ve_tinh where code like 'SONG%' group by 1`).toMatchObject([{ dc_trang_thai: 'ok', n: 6 }])
    expect((await veS.dsChuaNote({ ngay, q: '' })).tong).toBe(0)
  })

  it('tài khoản: tạo, đăng nhập, khóa, chặn dò mật khẩu', async () => {
    const m = await tk.taoTaiKhoan(chu, 'Hân', 'han', 'nhan_vien')
    await expect(tk.taoTaiKhoan(chu, 'Hân 2', 'han', 'nhan_vien')).rejects.toThrow('đã có')
    const id = await tk.kiemTraDangNhap('han', m.mk, '1.1.1.1')
    await expect(tk.khoaMo(chu, chu.id, true)).rejects.toThrow('chính mình')
    await tk.khoaMo(chu, id, true)
    await expect(tk.kiemTraDangNhap('han', m.mk, '1.1.1.1')).rejects.toThrow('đang bị khóa')
    await tk.khoaMo(chu, id, false)
    for (let i = 0; i < 6; i++) await expect(tk.kiemTraDangNhap('han', 'sai', '2.2.2.2')).rejects.toThrow('Sai tên')
    await expect(tk.kiemTraDangNhap('han', m.mk, '2.2.2.2')).rejects.toThrow('Đợi 15 phút')
    // Người khác dò không khóa được người dùng thật ở máy khác
    expect(await tk.kiemTraDangNhap('han', m.mk, '1.1.1.1')).toBe(id)
  })

  it('chuông: nhân viên tạo vé thì quản lý và super admin đều thấy, mỗi người tự nhớ đã đọc tin nào, nhân viên luôn trống', async () => {
    const docHet = async (u: U) => docThongBao(u, (await dsThongBao(u))[0].id, true)
    const giu = { loai: 'Giữ chỗ', so_ve: '', ngay_xuat: homNay() } as const
    const tao = async (...n: VeNhap[]) => {
      const r = await veS.themVe(nv, n.map(o => nhap({ ...giu, ...o })), { cach: 'thuong' })
      if (!('xong' in r)) throw new Error(JSON.stringify(r))
      return r.ids
    }
    const chuaDoc = async (u: U) => (await dsThongBao(u)).filter(t => t.moi).map(t => t.code.join())
    await docHet(chu)
    await docHet(ql)
    expect(await chuaDoc(chu)).toEqual([])
    const cu = (await dsThongBao(chu)).length

    const ids = await tao({ code: 'CHUON1' }, { code: 'CHUON2', cong_ty: 'SAO MAI' })
    ids.push(...(await tao({ code: 'CHUON4' })))
    // Vé quản lý tự tạo thì không báo
    await luu(ql, nhap({ ...giu, code: 'CHUON3' }))
    for (const u of [chu, ql]) {
      const l = await dsThongBao(u)
      expect(l).toHaveLength(cu + 2)
      expect(l[1]).toMatchObject({ nguoi: 'Lan', moi: true, code: ['CHUON1', 'CHUON2'], loai: 'Giữ chỗ', cong_ty: 'AN PHÁT, SAO MAI', chang: 'SGN-HAN', ngay: homNay() })
      expect(Math.abs(Date.now() - l[1].luc)).toBeLessThan(60_000)
      expect(await chuaDoc(u)).toEqual(['CHUON4', 'CHUON1,CHUON2'])
    }

    // Đọc một tin thì chỉ tin đó hết mới, bấm lại lần nữa không lỗi, người kia vẫn còn nguyên
    const tin = (await dsThongBao(chu))[0]
    await docThongBao(chu, tin.id)
    await docThongBao(chu, tin.id)
    expect(await chuaDoc(chu)).toEqual(['CHUON1,CHUON2'])
    // Xem thêm: chỉ các tin cũ hơn tin đang đứng cuối
    expect((await dsThongBao(chu, tin.id)).map(t => t.id)).toEqual((await dsThongBao(chu)).slice(1).map(t => t.id))
    expect(await chuaDoc(ql)).toEqual(['CHUON4', 'CHUON1,CHUON2'])
    // Đọc hết chỉ tính tới tin mới nhất đang thấy. Tin tới sau đó vẫn là chưa đọc, và đọc hết theo tin cũ không kéo lùi lại
    ids.push(...(await tao({ code: 'CHUON5' })))
    await docThongBao(chu, tin.id, true)
    expect(await chuaDoc(chu)).toEqual(['CHUON5'])
    expect((await db()`select count(*) as n from tb_da_doc where nguoi_dung_id = ${chu.id}`)[0].n).toBe(0)
    await docHet(chu)
    await docThongBao(chu, tin.id, true)
    expect(await chuaDoc(chu)).toEqual([])

    expect(await dsThongBao(nv)).toEqual([])
    await docThongBao(nv, tin.id)
    expect((await db()`select count(*) as n from tb_da_doc where nguoi_dung_id = ${nv.id}`)[0].n).toBe(0)

    // Quản lý đổi vé giữ chỗ thành đã xuất thì không tính là nhân viên vừa tạo. Vé xóa thì tin cũng mất
    await chuDb`update ve set loai = 'Đã xuất', note_luc = now() + interval '1 second', sua_luc = now() + interval '1 second', sua_boi = ${ql.id} where id = ${ids[0]}`
    expect(await chuaDoc(ql)).toEqual(['CHUON5', 'CHUON4', 'CHUON2'])
    await veS.xoaVe(chu, ids)
    expect(await dsThongBao(chu)).toHaveLength(cu)
  })

  it('Zalo: nhắn đúng mã thì nối, nhân viên tạo vé thì chỉ quản lý và super admin còn dùng được tài khoản mới nhận tin', async () => {
    const zl = await import('@/server/zalo')
    const gui: { chat_id: string; text: string }[] = []
    let hop: object[] = []
    vi.stubEnv('ZALO_BOT_TOKEN', '123456789:ma-thu')
    vi.stubGlobal('fetch', async (u: string, o: { body: string }) => {
      expect(u).toContain('/bot123456789:ma-thu/')
      if (u.endsWith('/getUpdates')) return Response.json(hop.length ? { ok: true, result: hop.shift() } : { ok: false, error_code: 408, description: 'Request timeout' })
      const than = JSON.parse(o.body)
      if (than.chat_id === 'hong') throw new Error(`fetch failed ${u}`)
      gui.push(than)
      return Response.json({ ok: true, result: { message_id: '1' } })
    })
    const nhan = (chat: string, text: string, o: object = {}) => ({ event_name: 'message.text.received', message: { text, from: { display_name: `Zalo ${chat}`, is_bot: false }, chat: { id: chat, chat_type: 'PRIVATE' }, ...o } })
    const loi = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(await zl.xemZalo(chu)).toEqual({ noi: false, ten: '', ma: null })
      const { ma } = await zl.taoMaZalo(chu)
      const maQl = (await zl.taoMaZalo(ql)).ma!
      expect(ma).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
      // Không ai nhắn, nhắn bừa, nhắn trong nhóm thì không nối
      hop = [nhan('la', 'xin chao ABC234'), nhan('nhom', ma!, { chat: { id: 'nhom', chat_type: 'GROUP' } })]
      for (let i = 0; i < 3; i++) await zl.nhanMaZalo()
      expect((await zl.xemZalo(chu)).noi).toBe(false)
      // Gõ chữ thường, kèm chữ khác vẫn nhận. Mã dùng một lần
      hop = [nhan('c-chu', `ma ${ma!.toLowerCase()} nha`), nhan('ke-trom', ma!)]
      await zl.nhanMaZalo()
      await zl.nhanMaZalo()
      expect(await zl.xemZalo(chu)).toEqual({ noi: true, ten: 'Zalo c-chu', ma: null })
      expect(gui).toHaveLength(1)
      expect(gui[0]).toMatchObject({ chat_id: 'c-chu', text: expect.stringContaining('tài khoản Chủ') })
      // Mã quá 10 phút thì hết dùng được
      await chuDb`update zalo set ma_het = now() - interval '1 second' where nguoi_dung_id = ${ql.id}`
      hop = [nhan('c-ql', maQl)]
      await zl.nhanMaZalo()
      expect((await zl.xemZalo(ql))).toMatchObject({ noi: false, ma: null })
      hop = [nhan('c-ql', (await zl.taoMaZalo(ql)).ma!)]
      await zl.nhanMaZalo()
      await zl.guiThuZalo(ql)
      await expect(zl.guiThuZalo(nv)).rejects.toThrow('chưa nối')

      gui.length = 0
      const giu = { loai: 'Giữ chỗ', so_ve: '', ngay_xuat: homNay() } as const
      const r = await veS.themVe(nv, [nhap({ ...giu, code: 'ZALO12' })], { cach: 'thuong' })
      if (!('xong' in r)) throw new Error(JSON.stringify(r))
      await zl.nhanVeMoi(r.ids, 'https://web.example')
      expect(gui.map(g => g.chat_id).sort()).toEqual(['c-chu', 'c-ql'])
      expect(gui[0].text).toBe('Lan đã giữ chỗ ZALO12 cho AN PHÁT, chặng SGN-HAN.\nhttps://web.example/ve?ngay=tat-ca&q=ZALO12')
      // Tin không mang tên khách và giá tiền ra ngoài
      expect(gui[0].text).not.toMatch(/NGUYEN|5,000,000|5000000/)

      // Vé quản lý tạo thì không nhắn. Người bị khóa hoặc xuống nhân viên thì thôi nhận. Zalo hỏng một người thì người kia vẫn nhận
      gui.length = 0
      await zl.nhanVeMoi(await luu(ql, nhap({ ...giu, code: 'ZALO13' })), '')
      expect(gui).toHaveLength(0)
      await chuDb`update zalo set chat_id = 'hong' where nguoi_dung_id = ${ql.id}`
      await zl.nhanVeMoi(r.ids, '')
      expect(gui.map(g => g.chat_id)).toEqual(['c-chu'])
      expect(gui[0].text).not.toContain('http')
      expect(JSON.stringify(loi.mock.calls)).not.toContain('ma-thu')
      gui.length = 0
      await chuDb`update nguoi_dung set khoa_luc = now() where id = ${chu.id}`
      await chuDb`update nguoi_dung set vai_tro = 'nhan_vien' where id = ${ql.id}`
      await chuDb`update zalo set chat_id = 'c-ql' where nguoi_dung_id = ${ql.id}`
      await zl.nhanVeMoi(r.ids, '')
      expect(gui).toHaveLength(0)
      await zl.ngatZalo(chu)
      expect((await zl.xemZalo(chu)).noi).toBe(false)
      vi.stubEnv('ZALO_BOT_TOKEN', '')
      expect(zl.coZalo()).toBe(false)
    } finally {
      await chuDb`update nguoi_dung set khoa_luc = null where id = ${chu.id}`
      await chuDb`update nguoi_dung set vai_tro = 'quan_ly' where id = ${ql.id}`
      loi.mockRestore()
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
    }
  })

  it('lịch sử sửa: ghi số cũ, số mới, ai sửa, dù sửa bằng đường nào. App không xóa được lịch sử', async () => {
    const { layLichSu } = await import('@/server/lich-su')
    const { ghiTen } = await import('@/server/doi-chieu')
    const giu = { loai: 'Giữ chỗ', so_ve: '', ngay_xuat: homNay() } as const
    const [id] = await luu(nv, nhap({ ...giu, code: 'LICHSU', gia_ban: '3,000,000' }))
    // Vừa tạo, và lúc app tự đối chiếu, thì chưa có gì để ghi
    expect(await layLichSu(id)).toEqual([])
    await veS.suaO(ql, id, 'gia_ban', '3,500,000')
    await veS.suaVe(chu, id, nhap({ ...giu, code: 'LICHSU', gia_ban: '3,500,000', phai_tra: '3,100,000', cong_ty: 'SAO MAI' }), 'thuong')
    // Lưu mà không đổi gì thì không ghi
    await veS.suaVe(chu, id, nhap({ ...giu, code: 'LICHSU', gia_ban: '3,500,000', phai_tra: '3,100,000', cong_ty: 'SAO MAI' }), 'thuong')
    await veS.xoaVe(nv, [id])
    await veS.khoiPhucVe(chu, id)
    const l = await layLichSu(id)
    expect(l.map(x => [x.nguoi, x.viec])).toEqual([['Chủ', 'khôi phục vé'], ['Lan', 'xóa vé'], ['Chủ', 'sửa vé'], ['Quản Lý', 'sửa vé']])
    expect(l[3]).toMatchObject({ ten: 'LICHSU', doi: [{ nhan: 'Giá bán', cu: '3,000,000', moi: '3,500,000' }] })
    expect(l[2].doi).toEqual([{ nhan: 'Phải trả BGT', cu: 'trống', moi: '3,100,000' }, { nhan: 'Công ty', cu: 'AN PHÁT', moi: 'SAO MAI' }])
    expect(Math.abs(Date.now() - l[0].luc)).toBeLessThan(60_000)

    // Xóa tiền thu là mất hẳn dòng, nên lịch sử phải giữ đủ để biết đã xóa gì
    const [t] = await db()`insert into thu_tien (cong_ty, ky, ngay, so_tien, nhap_boi) values ('SAO MAI', ${ky}, ${ngay}, 10000000, ${ql.id}) returning id`
    await db().begin(async tx => {
      await ghiTen(tx, ql)
      await tx`delete from thu_tien where id = ${t.id}`
    })
    expect((await layLichSu())[0]).toMatchObject({ nguoi: 'Quản Lý', viec: 'xóa tiền thu', ten: `SAO MAI, công nợ ${ky.slice(5)}/${ky.slice(0, 4)}, 10,000,000` })
    // Tên người làm không dính sang transaction sau trên cùng kết nối
    const [r] = await db()`select current_setting('flw.nguoi', true) as nguoi`
    expect(r.nguoi || '').toBe('')
    for (const cau of ['delete from lich_su', 'update lich_su set cu = cu', 'truncate lich_su', 'drop trigger ve_lich_su on ve', 'alter table ve disable trigger ve_lich_su']) await expect(db().unsafe(cau), cau).rejects.toThrow(/permission denied|must be owner/)
    await veS.xoaVe(chu, [id])
  })

  it('sao lưu: chụp rồi khôi phục vào database trống thì giống hệt, không đè lên database đang có dữ liệu', async () => {
    const { BANG, KHONG_SAO_LUU, chupDuLieu, moBanSao, banCanXoa } = await import('@/server/sao-luu')
    const { doVao } = await import('../scripts/do-vao')
    const { chayMigrate } = await import('../scripts/chay-migrate')
    // Thêm bảng mới mà quên xếp chỗ thì test này hỏng, để không có bảng nào lặng lẽ nằm ngoài bản sao lưu
    const that = (await chuDb`select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace`).map(r => r.relname)
    expect([...BANG, ...KHONG_SAO_LUU].filter(b => b !== '_migrations').sort()).toEqual(that.filter(b => b !== '_migrations').sort())

    const { dem, file } = await chupDuLieu()
    const ban = moBanSao(file)
    expect(dem.ve).toBeGreaterThan(5)
    expect(ban.bang.ve).toHaveLength(dem.ve)
    await expect(doVao(chuDb, ban)).rejects.toThrow('đã có dữ liệu')

    const KP = TEST.replace('flyworld_test', 'flyworld_khoi_phuc')
    const goc = postgres(GOC, { max: 1, onnotice: () => {} })
    await goc`drop database if exists flyworld_khoi_phuc with (force)`
    await goc`create database flyworld_khoi_phuc`
    const kp = postgres(KP, { max: 1, onnotice: () => {} })
    try {
      await chayMigrate(kp)
      // Bản chụp từ trước khi có một cột mới thì vẫn khôi phục được
      expect(await doVao(kp, { ...ban, bang: { ...ban.bang, nguoi_dung: ban.bang.nguoi_dung.map(({ tb_doc_het: _, ...n }) => n) } })).toEqual(dem)
      const bam = (s: typeof kp, b: string) => s`select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) as m from ${s(b)} t`.then(r => r[0].m)
      for (const b of BANG) if (b !== 'nguoi_dung') expect(await bam(kp, b), b).toBe(await bam(chuDb, b))
      // Vé thêm sau khi khôi phục nhận số mới, không trùng số cũ
      const [m] = await kp`select max(id)::int as m from ve`
      const [v] = await kp`insert into ve (ngay_xuat, loai, tuyen, hanh_khach) values (${homNay()}, 'Giữ chỗ', 'QN', 'A') returning id::int as id`
      expect(v.id).toBe(m.m + 1)
      await expect(doVao(kp, ban)).rejects.toThrow('đã có dữ liệu')
    } finally {
      await kp.end()
      await goc`drop database if exists flyworld_khoi_phuc with (force)`
      await goc.end()
    }
    const f = (n: string) => `sao-luu/${n}.json.gz`
    expect(banCanXoa([f('2026-12-30'), f('2026-11-25'), f('2026-11-24'), f('2026-10-01'), 'sao-luu/la.txt'], '2026-12-30')).toEqual([f('2026-11-24')])
  })

  it('báo lỗi: nhắn super admin, cùng một lỗi không nhắn dồn, không lộ mã bí mật, database hỏng vẫn không ném lỗi', async () => {
    const { baoLoi, tomTatLoi } = await import('@/server/bao-loi')
    const gui: { chat_id: string; text: string }[] = []
    vi.stubEnv('ZALO_BOT_TOKEN', '123456789:ma-thu')
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubGlobal('fetch', async (_: string, o: { body: string }) => { gui.push(JSON.parse(o.body)); return Response.json({ ok: true, result: {} }) })
    const im = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await chuDb`delete from zalo`
      await chuDb`insert into zalo (nguoi_dung_id, chat_id) values (${chu.id}, 'c-chu'), (${ql.id}, 'c-ql')`
      await baoLoi('lưu vé', new Error('hỏng ở vé 12'), { ai: 'Lan' })
      await baoLoi('lưu vé', new Error('hỏng ở vé 99'))
      expect(gui.map(g => g.chat_id)).toEqual(['c-chu'])
      expect(gui[0].text).toMatch(/gặp lỗi khi lưu vé\.\nLan gặp lúc .*\nError: hỏng ở vé 12$/)
      // Một giờ sau còn gặp thì nhắn lại, kèm số lần
      await chuDb`update loi_web set bao_luc = now() - interval '61 minutes'`
      await baoLoi('lưu vé', new Error('hỏng ở vé 7'))
      expect(gui).toHaveLength(2)
      expect(gui[1].text).toContain('đã gặp 3 lần')
      // Bão lỗi: mỗi giờ không quá 10 tin
      for (let i = 0; i < 20; i++) await baoLoi(`mở trang ${'abcdefghijklmnopqrst'[i]}`, new Error('x'))
      expect(gui).toHaveLength(11)
      await chuDb`delete from loi_web`
      await baoLoi('bấm nút', new Error('Failed to find Server Action "x"'))
      await baoLoi('mở /tong-quan', new Error('The destination stream errored while writing data.'))
      expect(gui).toHaveLength(11)
      expect(tomTatLoi(new Error('nối postgresql://a:bi-mat@may:1/x hỏng, mã 123456789:abcdefghijk'))).toBe('Error: nối [địa chỉ] hỏng, mã [mã]')
      expect(tomTatLoi(await db().unsafe('select * from khong_co').catch(e => e))).toBe('Database 42P01: relation "khong_co" does not exist')
    } finally {
      im.mockRestore()
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
      await chuDb`delete from loi_web`
      await chuDb`delete from zalo`
    }
  })

  it('sao lưu mỗi đêm: cất, đọc lại, dọn bản cũ, thấy mất vé thì báo. Database chết hẳn vẫn nhắn được', async () => {
    const kho = new Map<string, Buffer>()
    vi.resetModules()
    vi.doMock('@/server/kho', () => ({
      coKho: () => true, ghiKho: async (t: string, n: Buffer | string) => void kho.set(t, Buffer.from(n)), docKho: async (t: string) => kho.get(t) ?? null,
      dsKho: async (d: string) => [...kho.keys()].filter(k => k.startsWith(d)), xoaKho: async (l: string[]) => l.forEach(k => kho.delete(k)),
    }))
    const { saoLuu, kiemSaoLuu, moBanSao } = await import('@/server/sao-luu')
    const { baoLoi } = await import('@/server/bao-loi')
    const gui: { chat_id: string; text: string }[] = []
    vi.stubEnv('ZALO_BOT_TOKEN', '123456789:ma-thu')
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubGlobal('fetch', async (_: string, o: { body: string }) => { gui.push(JSON.parse(o.body)); return Response.json({ ok: true, result: {} }) })
    const im = vi.spyOn(console, 'error').mockImplementation(() => {})
    const g = globalThis as { __flw_sql?: unknown }
    const that = g.__flw_sql
    try {
      await chuDb`insert into zalo (nguoi_dung_id, chat_id) values (${chu.id}, 'c-chu')`
      kho.set('sao-luu/2020-05-07.json.gz', Buffer.from('x'))
      kho.set('sao-luu/2020-05-01.json.gz', Buffer.from('x'))
      await kiemSaoLuu()
      const r = await saoLuu()
      expect([...kho.keys()].sort()).toEqual(['bao-loi/nguoi-nhan.json', 'sao-luu/2020-05-01.json.gz', `sao-luu/${homNay()}.json.gz`])
      expect(moBanSao(kho.get(r.ten)!).bang.ve).toHaveLength(r.dem.ve)
      expect(gui).toHaveLength(0)
      // Hôm qua nhiều vé hơn hôm nay: có người xóa thẳng trong database
      await chuDb`insert into sao_luu (ngay, kich_thuoc, so_ve) values (${congNgay(homNay(), -1)}, 1, ${r.dem.ve + 5})`
      await saoLuu()
      expect(gui.at(-1)!.text).toContain(`giảm từ ${r.dem.ve + 5} xuống ${r.dem.ve}`)
      // Lịch chạy chết lặng lẽ
      await chuDb`update sao_luu set luc = now() - interval '3 days'`
      await kiemSaoLuu()
      expect(gui.at(-1)!.text).toContain('hơn hai ngày chưa có bản sao lưu')
      // Database không nối được: người nhận lấy từ bản chép ngoài database, nhiều lỗi liền nhau chỉ nhắn một tin
      gui.length = 0
      g.__flw_sql = () => { throw new Error('connect ECONNREFUSED postgresql://u:mat-khau@may/db') }
      await baoLoi('lưu vé', new Error('connect ECONNREFUSED postgresql://u:mat-khau@may/db'))
      await baoLoi('mở /tong-quan', new Error('connect ECONNREFUSED'))
      expect(gui).toHaveLength(1)
      expect(gui[0]).toMatchObject({ chat_id: 'c-chu', text: expect.stringContaining('không nối được database') })
      expect(gui[0].text).not.toContain('mat-khau')
    } finally {
      g.__flw_sql = that
      im.mockRestore()
      vi.doUnmock('@/server/kho')
      vi.resetModules()
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
      await chuDb`delete from sao_luu`
      await chuDb`delete from loi_web`
      await chuDb`delete from zalo`
    }
  })

  it('Google Sheet: gửi đủ vé kèm mã, ngày thành số, lưu dồn thì chỉ ghi lần cuối', async () => {
    const { henGhiSheet, soNgay } = await import('@/server/sheet')
    expect([soNgay('1899-12-30'), soNgay('2026-12-30'), soNgay(null)]).toEqual([0, 46386, null])
    const nhan: { ma: string; trang: { ten: string; kieu: string[]; dong: unknown[][] }[] }[] = []
    await henGhiSheet(0)
    vi.stubEnv('SHEET_URL', 'https://sheet.example/exec')
    vi.stubEnv('SHEET_MA', 'ma-sheet')
    vi.stubGlobal('fetch', async (_: string, o: { body: string }) => { nhan.push(JSON.parse(o.body)); return Response.json({ ok: true }) })
    try {
      await Promise.all([henGhiSheet(400), new Promise(r => setTimeout(r, 100)).then(() => henGhiSheet(400))])
      expect(nhan).toHaveLength(1)
      expect(nhan[0].ma).toBe('ma-sheet')
      expect(nhan[0].trang.map(t => t.ten)).toEqual(['Vé', 'Tiền thu', 'Chi phí', 'Lịch sử sửa', 'Cập nhật'])
      for (const t of nhan[0].trang) for (const d of t.dong) expect(d, t.ten).toHaveLength(t.kieu.length)
      const [n] = await db()`select count(*) as n from ve_tinh`
      expect(nhan[0].trang[0].dong).toHaveLength(n.n + 1)
      expect(nhan[0].trang[0].dong[1][0]).toBeGreaterThan(46000)
    } finally {
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
    }
  })

  it('khóa công khai của Supabase không đọc được bảng nào', async () => {
    const l = await db()`select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity`
    expect(l).toHaveLength(0)
  })

  it('tài khoản của app không xóa hẳn được vé, nhân viên, không đụng được cấu trúc database', async () => {
    for (const cau of ['delete from ve', 'delete from nguoi_dung', 'truncate ve', 'drop table ve', 'create table la (a int)', 'alter table ve disable row level security', 'create role la'])
      await expect(db().unsafe(cau), cau).rejects.toThrow(/permission denied|must be owner/)
  })

  it('tự đổi mật khẩu: chặn cái dễ đoán, đổi xong thì dùng mật khẩu mới', async () => {
    const m = await tk.taoTaiKhoan(chu, 'Phúc', 'phuc', 'nhan_vien')
    const id = await tk.kiemTraDangNhap('phuc', m.mk, '3.3.3.3')
    const u = { id, ten_dang_nhap: 'phuc', ho_ten: 'Phúc', vai_tro: 'nhan_vien' } as U
    for (const yeu of ['ngan', 'password123', 'Flyworld2026', 'phuc-dep-trai', '1234567890', 'aaaaaaaaaaaa']) await expect(tk.doiMatKhau(u, m.mk, yeu, ''), yeu).rejects.toThrow()
    await tk.doiMatKhau(u, m.mk, 'ga-nuong-la-chanh', '')
    expect(await tk.kiemTraDangNhap('phuc', 'ga-nuong-la-chanh', '3.3.3.3')).toBe(id)
  })
})
