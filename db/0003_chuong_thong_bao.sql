-- Chuông thông báo. Tin là một lần nhân viên lưu vé, nhận ra nhau bằng note_luc.
-- Tin chưa đọc: mới hơn lần bấm "Đọc hết" gần nhất (tb_doc_het) và chưa từng bấm vào (không có trong tb_da_doc).
alter table nguoi_dung add column tb_doc_het timestamptz not null default now();

create table tb_da_doc (
  nguoi_dung_id bigint not null references nguoi_dung (id) on delete cascade,
  note_luc      timestamptz not null,
  primary key (nguoi_dung_id, note_luc)
);
alter table tb_da_doc enable row level security;
grant select, insert, delete on tb_da_doc to flyworld_quyen;
create policy chi_app on tb_da_doc for all to flyworld_quyen using (true) with check (true);

-- Chuông hỏi vé mới nhất liên tục, không có index này thì mỗi lần hỏi phải đọc cả bảng
create index ve_note_luc_idx on ve (note_luc desc) where xoa_luc is null;
