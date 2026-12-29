-- Nối tài khoản trên web với Zalo để bot nhắn tin khi nhân viên tạo vé.
-- Người dùng bấm nối thì có một mã, nhắn mã đó cho bot thì app biết khung chat nào là của ai.
create table zalo (
  nguoi_dung_id bigint primary key references nguoi_dung (id) on delete cascade,
  chat_id       text,                          -- khung chat với bot, null là chưa nối
  ten           text not null default '',      -- tên hiện trên Zalo
  noi_luc       timestamptz,
  ma            text unique,                   -- mã đang chờ nhắn, dùng một lần
  ma_het        timestamptz
);
alter table zalo enable row level security;
grant select, insert, update, delete on zalo to flyworld_quyen;
create policy chi_app on zalo for all to flyworld_quyen using (true) with check (true);
