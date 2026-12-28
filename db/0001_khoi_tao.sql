-- Flyworld Travel: khởi tạo cơ sở dữ liệu
-- Tên bảng và cột để tiếng Việt không dấu, đọc thẳng được trong Table Editor của Supabase.

-- ───────── Tài khoản ─────────
create table nguoi_dung (
  id             bigint generated always as identity primary key,
  ten_dang_nhap  text not null unique check (ten_dang_nhap ~ '^[a-z0-9]{2,30}$'),
  ho_ten         text not null check (ho_ten <> ''),
  vai_tro        text not null check (vai_tro in ('super_admin', 'quan_ly', 'nhan_vien')),
  mat_khau       text not null,                -- scrypt, không bao giờ lưu mật khẩu gốc
  khoa_luc       timestamptz,                  -- khác null là đang bị khóa
  tao_luc        timestamptz not null default now(),
  tao_boi        bigint references nguoi_dung (id) on delete set null,
  dang_nhap_cuoi timestamptz,
  doi_mk_luc     timestamptz                   -- lần cuối tự đổi mật khẩu
);
create index nguoi_dung_tao_boi_idx on nguoi_dung (tao_boi);

create table phien (
  ma_bam        text primary key,              -- sha256 của mã trong cookie
  nguoi_dung_id bigint not null references nguoi_dung (id) on delete cascade,
  tao_luc       timestamptz not null default now(),
  het_han       timestamptz not null
);
create index phien_nguoi_dung_idx on phien (nguoi_dung_id);
create index phien_het_han_idx on phien (het_han);

-- Đếm lần đăng nhập sai để chặn dò mật khẩu
create table dang_nhap_sai (
  id   bigint generated always as identity primary key,
  khoa text not null,
  luc  timestamptz not null default now()
);
create index dang_nhap_sai_idx on dang_nhap_sai (khoa, luc);

-- ───────── Vé nhân viên note ─────────
create table ve (
  id            bigint generated always as identity primary key,
  ngay_xuat     date not null,
  loai          text not null check (loai in ('Đã xuất', 'Giữ chỗ', 'Đổi vé', 'Hoàn vé', 'Hành lý thêm', 'Nâng hạng', 'Bữa ăn')),
  tuyen         text not null check (tuyen in ('QN', 'QT')),
  booker        text not null default '',
  cong_ty       text not null default '',
  phong         text not null default '',
  nguoi_dat     text not null default '',
  tau           text not null default '',
  hang          text not null default '',
  hanh_khach    text not null check (hanh_khach <> ''),   -- mỗi dòng một khách
  so_ve         text not null default '',                 -- mỗi dòng một số vé
  so_ve_chuan   text[] not null default '{}',             -- số vé bỏ dấu, dùng để đối chiếu
  code          text not null default '',
  chang         text not null default '',
  ngay_di       date,
  ngay_ve       date,
  hang_ve       text not null default '',
  chuyen_bay    text not null default '',
  gia_usd       numeric(12, 2),
  ti_gia        numeric(12, 2),
  gia_ban       numeric(14, 0),                -- doanh thu
  phi_dv        numeric(14, 0),
  gia_hd_bgt    numeric(14, 0),
  phai_tra      numeric(14, 0),                -- phải trả BGT do người dùng gõ tay
  phai_tra_hnh  numeric(14, 0),
  phai_tra_ncc  numeric(14, 0),
  hoa_hong      numeric(14, 0),
  hd_vao        text not null default '',
  hd_ra         text not null default '',
  nguoi_nhan    text not null default '',
  ngay_nhan     date,
  ghi_chu       text not null default '',

  -- Kết quả đối chiếu với bảng kê BGT, app tự tính lại mỗi khi vé hoặc bảng kê đổi
  dc_trang_thai text not null default '' check (dc_trang_thai in ('', 'ok', 'lech', 'duyet', 'khong', 'cho', 'ngoai')),
  dc_loi        jsonb not null default '[]',
  dc_phai_tra   numeric(14, 0),                -- phải trả lấy từ bảng kê
  dc_hoa_hong   numeric(14, 0),
  duyet_ky      text not null default '',      -- khác biệt đã được quản lý duyệt

  note_luc      timestamptz not null default now(),
  tao_boi       bigint references nguoi_dung (id) on delete set null,
  sua_luc       timestamptz,
  sua_boi       bigint references nguoi_dung (id) on delete set null,
  xoa_luc       timestamptz,                   -- xóa mềm, còn hoàn tác được
  xoa_boi       bigint references nguoi_dung (id) on delete set null,

  so_khach      int generated always as (
    case when loai = 'Đã xuất' then cardinality(string_to_array(hanh_khach, E'\n')) else 0 end
  ) stored,
  check (ngay_ve is null or ngay_di is null or ngay_ve >= ngay_di)
);
create index ve_ngay_idx on ve (ngay_xuat desc, id desc) where xoa_luc is null;
create index ve_code_idx on ve (code) where xoa_luc is null;
create index ve_cong_ty_idx on ve (cong_ty) where xoa_luc is null;
create index ve_so_ve_idx on ve using gin (so_ve_chuan) where xoa_luc is null;
create index ve_khach_idx on ve using gin (string_to_array(hanh_khach, E'\n')) where xoa_luc is null;
create index ve_tao_boi_idx on ve (tao_boi);
create index ve_sua_boi_idx on ve (sua_boi);
create index ve_xoa_boi_idx on ve (xoa_boi);

-- ───────── Bảng kê công nợ BGT (bên bán vé) ─────────
create table bang_ke (
  id              bigint generated always as identity primary key,
  ky              text not null unique check (ky ~ '^\d{4}-\d{2}$'),   -- mỗi tháng một bảng kê, nạp lại thì thay
  tu              date not null,
  den             date not null,
  ten_file        text not null default '',
  no_dau_ky       numeric(16, 0),
  no_cuoi_ky      numeric(16, 0),
  tong_ve         numeric(16, 0) not null default 0,
  tong_phi        numeric(16, 0) not null default 0,
  tong_thanh_toan numeric(16, 0) not null default 0,
  lech            numeric(16, 0),              -- cộng lại lệch bao nhiêu so với Nợ CK
  nap_luc         timestamptz not null default now(),
  nap_boi         bigint references nguoi_dung (id) on delete set null
);
create index bang_ke_nap_boi_idx on bang_ke (nap_boi);

create table bang_ke_dong (
  id         bigint generated always as identity primary key,
  bang_ke_id bigint not null references bang_ke (id) on delete cascade,
  loai       text not null check (loai in ('S', 'R', 'V')),            -- bán, hoàn, hủy
  so_ct      text not null,
  ngay       date not null,
  code       text not null default '',
  ten_khach  text not null default '',
  so_khach   int not null default 0,
  chang      text not null default '',
  ngay_bay   date[] not null default '{}',
  chac_ngay  boolean not null default false,
  phai_tra   numeric(14, 0) not null default 0,
  hoa_hong   numeric(14, 0) not null default 0,
  da_note    boolean not null default false
);
create index bang_ke_dong_bang_ke_idx on bang_ke_dong (bang_ke_id);
create index bang_ke_dong_so_ct_idx on bang_ke_dong (so_ct);
create index bang_ke_dong_code_idx on bang_ke_dong (code);
create index bang_ke_dong_ngay_idx on bang_ke_dong (ngay);

-- Phí BGT tính ngoài vé
create table bang_ke_phi (
  id         bigint generated always as identity primary key,
  bang_ke_id bigint not null references bang_ke (id) on delete cascade,
  ngay       date not null,
  so_ct      text not null default '',
  noi_dung   text not null default '',
  so_tien    numeric(14, 0) not null
);
create index bang_ke_phi_bang_ke_idx on bang_ke_phi (bang_ke_id);

-- ───────── Tiền thu của công ty khách ─────────
create table thu_tien (
  id        bigint generated always as identity primary key,
  cong_ty   text not null,
  ky        text not null check (ky ~ '^\d{4}-\d{2}$'),
  ngay      date not null,
  so_tien   numeric(14, 0) not null check (so_tien > 0),
  ghi_chu   text not null default '',
  nhap_boi  bigint references nguoi_dung (id) on delete set null,
  nhap_luc  timestamptz not null default now()
);
create index thu_tien_idx on thu_tien (cong_ty, ky);
create index thu_tien_nhap_boi_idx on thu_tien (nhap_boi);

-- ───────── Chi phí công ty ─────────
create table chi_phi (
  id        bigint generated always as identity primary key,
  ngay      date not null,
  loai      text not null,
  noi_dung  text not null default '',
  so_tien   numeric(14, 0) not null check (so_tien >= 0),
  nhap_boi  bigint references nguoi_dung (id) on delete set null,
  nhap_luc  timestamptz not null default now()
);
create index chi_phi_ngay_idx on chi_phi (ngay);
create index chi_phi_nhap_boi_idx on chi_phi (nhap_boi);

-- Tỉ giá USD bán ra của Vietcombank theo ngày
create table ti_gia (
  ngay    date primary key,
  gia     numeric(12, 2) not null check (gia > 0),
  nguon   text not null default 'vcb',
  lay_luc timestamptz not null default now()
);

-- ───────── Vé kèm các số tính sẵn ─────────
-- Phải trả: ưu tiên số gõ tay, không có thì lấy theo bảng kê BGT.
-- Lãi chỉ tính khi vé đã có đủ giá bán và giá phải trả.
create view ve_tinh with (security_invoker = true) as
select
  v.*,
  to_char(v.ngay_xuat, 'YYYY-MM') as ky,
  v.loai <> 'Giữ chỗ' as da_chot,
  case when v.cong_ty ~ '^LÔ \d' then 'PVEP HCM' when v.cong_ty = '' then 'Chưa ghi công ty' else v.cong_ty end as nhom,
  coalesce(v.phai_tra, v.dc_phai_tra) as phai_tra_tinh,
  coalesce(v.hoa_hong, v.dc_hoa_hong) as hoa_hong_tinh,
  case when v.loai <> 'Giữ chỗ' and v.gia_ban is not null and coalesce(v.phai_tra, v.dc_phai_tra) is not null
    then v.gia_ban - coalesce(v.phai_tra, v.dc_phai_tra) - coalesce(v.phai_tra_hnh, 0) - coalesce(v.phai_tra_ncc, 0)
  end as lai,
  -- Hạn note: hết ngày hôm sau ngày xuất, giờ Việt Nam
  v.loai = 'Đã xuất' and v.note_luc >= ((v.ngay_xuat + 2)::timestamp at time zone 'Asia/Ho_Chi_Minh') as tre
from ve v
where v.xoa_luc is null;

-- ───────── Khóa đường vào từ Data API của Supabase ─────────
-- App chỉ vào database từ server bằng DATABASE_URL. Bật RLS mà không tạo policy nào
-- thì khóa công khai (anon, authenticated) không đọc hay ghi được dòng nào.
alter table nguoi_dung    enable row level security;
alter table phien         enable row level security;
alter table dang_nhap_sai enable row level security;
alter table ve            enable row level security;
alter table bang_ke       enable row level security;
alter table bang_ke_dong  enable row level security;
alter table bang_ke_phi   enable row level security;
alter table thu_tien      enable row level security;
alter table chi_phi       enable row level security;
alter table ti_gia        enable row level security;

do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
    end if;
  end loop;
end $$;
