// Tạo tài khoản super admin đầu tiên, hoặc đặt lại mật khẩu khi quên.
//   npm run tao-admin -- quan "Quân"
//   npm run tao-admin -- quan --dat-lai
import postgres from 'postgres'
import { bamMatKhau, taoMatKhau } from '../src/server/mat-khau'
import { tuyChonKetNoi } from '../src/server/ket-noi'
import { chuoiQuanTri } from './env'

const [ten, ...con] = process.argv.slice(2)
const datLai = con.includes('--dat-lai')
const hoTen = con.filter(x => !x.startsWith('--')).join(' ') || ten
if (!ten || !/^[a-z0-9]{2,30}$/.test(ten)) {
  console.error('Cách dùng: npm run tao-admin -- <tên đăng nhập, chữ thường không dấu> "<Họ tên>"')
  process.exit(1)
}
const sql = postgres(chuoiQuanTri(), { ...tuyChonKetNoi(chuoiQuanTri()), max: 1 })
try {
  const mk = taoMatKhau()
  const h = await bamMatKhau(mk)
  const [cu] = await sql`select id, vai_tro from nguoi_dung where ten_dang_nhap = ${ten}`
  if (cu && !datLai) {
    console.error(`Tên đăng nhập ${ten} đã có. Quên mật khẩu thì thêm --dat-lai.`)
    process.exitCode = 1
  } else if (cu) {
    await sql.begin(async tx => {
      await tx`update nguoi_dung set mat_khau = ${h}, khoa_luc = null where id = ${cu.id}`
      await tx`delete from phien where nguoi_dung_id = ${cu.id}`
    })
    console.log(`Đã đặt lại mật khẩu cho ${ten} (${cu.vai_tro}).\nMật khẩu mới: ${mk}`)
  } else {
    await sql`insert into nguoi_dung (ten_dang_nhap, ho_ten, vai_tro, mat_khau) values (${ten}, ${hoTen}, 'super_admin', ${h})`
    console.log(`Đã tạo super admin.\nTên đăng nhập: ${ten}\nMật khẩu: ${mk}\nĐăng nhập xong nên bấm Đổi mật khẩu.`)
  }
} finally {
  await sql.end()
}
