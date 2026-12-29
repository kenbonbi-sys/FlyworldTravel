-- Bảng phục vụ vận hành: lỗi của web, nhật ký sao lưu, hẹn ghi sang Google Sheet. Không có dữ liệu nghiệp vụ nên không cần sao lưu.

-- Mỗi loại lỗi một dòng, để cùng một lỗi không nhắn Zalo dồn dập
create table loi_web (
  ma      text primary key,
  viec    text not null,
  cau     text not null,
  ai      text not null default '',
  lan     int not null default 1,
  dau     timestamptz not null default now(),
  cuoi    timestamptz not null default now(),
  bao_luc timestamptz not null default now()      -- lần cuối đã nhắn
);
create index loi_web_bao_idx on loi_web (bao_luc);

create table sao_luu (
  ngay       date primary key,
  luc        timestamptz not null default now(),
  kich_thuoc int not null,
  so_ve      int not null
);

create table dong_bo (
  ten      text primary key,
  doi_luc  timestamptz not null,                  -- lần cuối dữ liệu đổi
  xong_luc timestamptz                            -- lần cuối ghi xong
);

alter table loi_web enable row level security;
alter table sao_luu enable row level security;
alter table dong_bo enable row level security;
grant select, insert, update on loi_web, sao_luu, dong_bo to flyworld_quyen;
create policy chi_app on loi_web for all to flyworld_quyen using (true) with check (true);
create policy chi_app on sao_luu for all to flyworld_quyen using (true) with check (true);
create policy chi_app on dong_bo for all to flyworld_quyen using (true) with check (true);
