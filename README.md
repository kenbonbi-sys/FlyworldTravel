# Flyworld Travel nội bộ

Web app cho phòng vé: nhân viên note vé theo từng công ty, quản lý nạp bảng kê công nợ của bên bán vé (BGT), app tự đối chiếu hai bên rồi tổng hợp doanh thu, chi phí, lãi.

Next.js 16, Postgres, đăng nhập bằng tài khoản do super admin tạo.

## Ai làm được gì

| | Nhân viên | Quản lý | Super admin |
|---|---|---|---|
| Note vé, sửa vé, xem vé chưa note | có | có | có |
| Xem giá phải trả BGT, công nợ, lãi | không | có | có |
| Nạp bảng kê BGT hoặc sổ công nợ, đối chiếu, tải Excel | không | có | có |
| Ghi tiền thu của khách, chi phí | không | có | có |
| Lưu vé khi chưa tới giờ note hoặc chưa có công nợ BGT | không | không | có |
| Tạo, khóa, đổi quyền, đặt lại mật khẩu | không | không | có |

Không có trang đăng ký. Ai chưa được super admin tạo tài khoản thì không vào được.

## Chạy thử trên máy

Cần Node.js 22 trở lên. Không cần cài Postgres hay Docker.

```powershell
npm install
copy .env.example .env.local
npm run db:local
```

Để cửa sổ đó mở, mở cửa sổ khác:

```powershell
npm run db:migrate
npm run du-lieu-mau
npm run dev
```

Nếu `.env.local` đã trỏ vào Supabase thì dùng `npm run xem-thu` thay cho `npm run dev`: app chỉ thấy database mẫu trên máy, bấm thử thoải mái.

Mở http://localhost:3000. Tài khoản xem thử ghi ở đầu file `scripts/du-lieu-mau.ts`. Script này chỉ chạy với database trên máy, không đổ được vào Supabase.

Chạy test: `npm test` (cần `npm run db:local` đang mở, không có thì bỏ qua phần test database).

## Đưa lên mạng miễn phí

App gồm hai phần: database (Supabase) và web (Netlify hoặc Vercel).

| | Miễn phí | Cần biết |
|---|---|---|
| Supabase Free | 500 MB database, 5 GB tải ra mỗi tháng, tối đa 2 project | Không ai dùng 7 ngày thì bị tạm dừng. **Không có sao lưu tự động** |
| Netlify Free | 300 credit mỗi tháng, mỗi lần deploy tốn 15 | Server cố định ở Ohio (Mỹ), xa database ở Tokyo |
| Vercel Hobby | 100 GB tải, 1 triệu lượt gọi mỗi tháng | Điều khoản **chỉ cho dùng cá nhân, phi thương mại**. Dùng cho công ty thì phải lên Pro, 20 USD mỗi tháng |

Muốn 0 đồng thì dùng Supabase + Netlify. Database Flyworld đang đặt ở **Tokyo** còn server Netlify Free cố định ở Ohio, nên app sẽ chậm hơn. Sau này lên Vercel Pro thì nhanh hẳn, vì `vercel.json` đã trỏ server về Tokyo (`hnd1`), cùng chỗ với database. Không phải sửa code.

### 1. Tạo database Supabase

1. Vào https://supabase.com/dashboard, bấm New project. Region chọn cùng chỗ với server chạy web, tạo rồi không đổi được. Bỏ chọn Enable Data API vì app không dùng. Lưu lại mật khẩu database.
2. Bấm **Connect**, chọn **Transaction pooler** (cổng 6543), chép chuỗi kết nối.
3. Trên máy, dán chuỗi đó vào dòng `SUPABASE_MAU=` trong `.env.local`, giữ nguyên chỗ `[YOUR-PASSWORD]`. Rồi chạy lần lượt, lệnh đầu sẽ hỏi mật khẩu và tự ghi `DATABASE_ADMIN_URL`. Đây là chuỗi của tài khoản chủ, chỉ để trên máy mình, không đưa lên web:

```powershell
npm run noi-supabase
npm run db:migrate
npm run tao-admin -- quan "Quân"
```

Lệnh sau in ra mật khẩu super admin **một lần duy nhất**. Đăng nhập xong nên đổi. Quên mật khẩu thì chạy `npm run tao-admin -- quan --dat-lai`.

### 2. Đưa web lên

1. Đẩy code lên GitHub. **Nên để repo private**, vì code có tên công ty khách và cách tính công nợ.
2. Netlify: Add new project, Import from GitHub, chọn repo. Vercel: Add New, Project, chọn repo. Cả hai tự nhận ra Next.js.
3. Thêm biến môi trường `DATABASE_URL` chép từ `.env.local` trên máy. Đây là biến duy nhất cần có. **Không** đưa `DATABASE_ADMIN_URL` lên. Không đặt tên bắt đầu bằng `NEXT_PUBLIC_`, vì như vậy mật khẩu database sẽ lộ ra trình duyệt.
   Với Vercel thì chạy `npm run khoa-db`: lệnh tạo tài khoản database ít quyền cho app, ghi vào `DATABASE_URL`, gửi biến này lên Vercel, deploy lại rồi tự kiểm tra web đã nối được database chưa. Chạy lại lệnh này là đổi mật khẩu của tài khoản đó.
4. Deploy, mở địa chỉ web, đăng nhập, vào **Quản lí Nhân sự** tạo tài khoản cho nhân viên.

### Bảo mật

`npm run bao-mat` chạy 40 phép thử tấn công vào bản trên máy (cần `npm run db:local`, `npm run du-lieu-mau`, `npm run build`, rồi chạy app ở cổng 3001 với `VERCEL=1` và `DATABASE_URL` trỏ về database trên máy). `npm run bao-mat -- --web https://dia-chi` chỉ chạy các phép thử nhẹ, không cần đăng nhập, dùng được với web thật.

- `src/proxy.ts` chặn bot AI, máy quét, server gọi vào và web khác gọi vào. Bot giả y hệt trình duyệt thì qua được lớp này, nhưng không có tài khoản thì vẫn không lấy được dữ liệu.
- App dùng tài khoản database `flyworld_app`: không xóa hẳn được vé và nhân viên, không đổi được cấu trúc bảng.
- Thêm bảng mới thì viết file `db/0007_*.sql`, nhớ `grant` và tạo policy cho `flyworld_quyen` như trong `db/0002_quyen_rieng_cho_app.sql`.

### Nhắn tin qua Zalo

Nhân viên tạo vé thì Zalo Bot nhắn cho quản lý và super admin. Không nhập mã bot thì app vẫn chạy, chỉ không hiện phần này.

1. Trong Zalo, tìm **Zalo Bot Manager**, tạo bot. Để trống phần Webhook: app tự hỏi Zalo khi có người đang nối, có webhook thì cách này không chạy.
2. Chạy `npm run noi-zalo`, dán Bot Token mà Zalo nhắn cho bạn. Mã được thử rồi ghi vào `.env.local`. Chạy `npm run len-web` để đưa lên Vercel.
3. Mỗi người tự nối: bấm tên mình ở góc phải, chọn **Nhận tin qua Zalo**, nhắn mã hiện ra cho bot.

Bot miễn phí nhắn được tối đa 50 người, 3.000 tin mỗi tháng, mỗi vé tính một tin cho mỗi người nhận. Bị lộ mã thì bấm **Reset token** trong Zalo Bot Manager rồi làm lại bước 2.

### Sao lưu và khôi phục

Mỗi đêm khoảng 1:30 web tự chép cả database ra một file, cất trong kho file riêng của Vercel, tách khỏi Supabase. Giữ 35 ngày gần nhất và ngày đầu mỗi tháng. File ghi xong được đọc lại để chắc là mở ra được. Hỏng, hoặc quá hai ngày chưa có bản mới, thì Zalo báo cho super admin.

- Lấy một bản về máy ngay lúc này: `npm run sao-luu`.
- Tải bản trong kho: vào Vercel, project flyworld-travel, tab Storage, mở kho `flyworld-sao-luu`, vào thư mục `sao-luu`, tải file của ngày cần lấy.
- Khôi phục: tạo một project Supabase mới, đặt chuỗi kết nối của nó vào `KHOI_PHUC_VAO`, chạy `npm run khoi-phuc -- <file>`. Lệnh chỉ ghi vào database trống. Mọi người đăng nhập lại bằng mật khẩu cũ.
- Lịch chạy khai ở `vercel.json`. Chạy ngay: `npx vercel schedules invoke sao-luu`.

### Google Sheet

`npm run noi-sheet` nối web với một file Google Sheet. Từ đó mỗi lần có người lưu, khoảng nửa phút sau file tự có số mới, gồm vé, tiền thu, chi phí và lịch sử sửa. Đây là bản để xem: sửa trong Sheet không đổi dữ liệu trên web và sẽ bị ghi đè. File phải để chế độ **Hạn chế**, vì có tên khách và giá tiền. Xong thì `npm run len-web` để web thật dùng.

### Lỗi và lịch sử sửa

- Web gặp lỗi thì Zalo nhắn super admin đã nối Zalo, cùng một lỗi mỗi giờ một tin. Sổ lỗi nằm ở bảng `loi_web`.
- Sửa hay xóa vé, tiền thu, chi phí đều được trigger trong database ghi vào bảng `lich_su`. Quản lý xem trong hộp Sửa vé và cuối Bảng công nợ. App không có quyền sửa hay xóa bảng này.

### Kiểm tra tự động

`.github/workflows/kiem-tra.yml` chạy test, build và kiểm kiểu mỗi lần push. Vercel dựng bản mới xong thì đợi kiểm tra này đạt mới đưa lên web, không đạt thì web giữ nguyên bản cũ. Cần lên gấp thì vào bản đó trên Vercel, bấm **Force Promote**. Bật tắt ở Settings, Build and Deployment, Deployment Checks.

## Quy định nghiệp vụ đang áp dụng

- Vé xuất ngày nào thì từ **15:00 hôm sau** mới note được. Đổi số này ở `GIO_MO_NOTE` trong `src/lib/co-ban.ts`.
- Note sau khi hết ngày hôm sau thì tính là **note trễ**.
- Vé loại "Đã xuất" phải có trong bảng kê BGT mới lưu được. Vé đổi, hoàn, giữ chỗ, mua thêm thì không chặn.
- Giá phải trả BGT và hoa hồng tự lấy từ bảng kê. Quản lý gõ tay thì ưu tiên số gõ tay.
- Lãi gộp = giá bán - phải trả BGT - phải trả HNH - phải trả NCC khác. Hoa hồng và phí BGT tính ngoài vé không tự trừ hay cộng vào lãi, trang Tổng quan có nhắc số này.
- Các "LÔ ..." ghi riêng ở từng vé nhưng công nợ cộng chung vào PVEP HCM.
- Nút **Nạp file Excel** nhận hai loại file và tự phân biệt: bảng kê của BGT, hoặc sổ CÔNG NỢ của công ty (cũng là file app tải ra). Sổ công nợ thì app cho xem trước rồi mới nhập, vé đã có chỉ được điền ô còn trống nên nạp lại không sinh vé trùng.
- Mỗi tháng một bảng kê. Nạp bản mới thì thay bản cũ của tháng đó. App báo số vé BGT đổi giá và số vé biến mất so với bản trước.

## Code nằm ở đâu

- `src/lib`: nghiệp vụ thuần, không đụng database. `doc-note.ts` đọc note, `bang-ke.ts` đọc file BGT, `so-cong-no.ts` đọc sổ công nợ công ty, `doi-chieu.ts` so hai bên.
- `src/server`: đọc ghi database, đăng nhập, phân quyền.
- `src/app`: các trang và server action. `src/components`: giao diện.
- `db`: schema. Muốn đổi bảng thì thêm file `0002_...sql`, không sửa file đã chạy.
