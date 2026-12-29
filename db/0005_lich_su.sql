-- Lịch sử sửa: mỗi lần vé, tiền thu, chi phí bị sửa hoặc xóa thì ghi lại số cũ, số mới và người làm.
-- Ghi bằng trigger nên sửa bằng đường nào trong app cũng bị ghi, không trông vào từng chỗ code nhớ gọi.
create table lich_su (
  id      bigint generated always as identity primary key,
  bang    text not null check (bang in ('ve', 'thu_tien', 'chi_phi')),
  dong_id bigint not null,
  viec    text not null check (viec in ('sua', 'xoa', 'khoi_phuc')),
  nguoi   bigint references nguoi_dung (id) on delete set null,
  luc     timestamptz not null default now(),
  cu      jsonb not null default '{}',   -- chỉ các cột bị đổi. Xóa tiền thu, chi phí thì là cả dòng
  moi     jsonb not null default '{}'
);
create index lich_su_dong_idx on lich_su (bang, dong_id, id desc);
create index lich_su_nguoi_idx on lich_su (nguoi);
alter table lich_su enable row level security;
-- App chỉ được thêm và đọc. Không ai dùng app mà sửa hay xóa được lịch sử
grant select, insert on lich_su to flyworld_quyen;
create policy chi_app on lich_su for all to flyworld_quyen using (true) with check (true);

create function ghi_lich_su() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  -- Cột app tự tính hoặc tự ghi, không phải người dùng sửa
  bo constant text[] := array['id', 'so_ve_chuan', 'so_khach', 'dc_trang_thai', 'dc_loi', 'dc_hoa_hong', 'duyet_ky', 'note_luc', 'tao_boi', 'sua_luc', 'sua_boi', 'xoa_luc', 'xoa_boi', 'nhap_boi', 'nhap_luc'];
  -- App báo ai đang làm trước mỗi lần ghi, xem ghiTen trong src/server/doi-chieu.ts
  ai bigint := nullif(current_setting('flw.nguoi', true), '')::bigint;
  c jsonb := to_jsonb(old);
  m jsonb;
  dc jsonb;
  dm jsonb;
  v text := 'sua';
begin
  if tg_op = 'DELETE' then
    insert into lich_su (bang, dong_id, viec, nguoi, cu) values (tg_table_name, old.id, 'xoa', ai, c - bo);
    return null;
  end if;
  m := to_jsonb(new);
  if tg_table_name = 've' and (c -> 'xoa_luc' = 'null') <> (m -> 'xoa_luc' = 'null') then
    v := case when m -> 'xoa_luc' = 'null' then 'khoi_phuc' else 'xoa' end;
  end if;
  -- Giá phải trả lấy từ bảng kê chỉ đáng ghi khi BGT đổi giá, không ghi lúc vé mới khớp hay hết khớp
  select coalesce(jsonb_object_agg(k, c -> k), '{}'), coalesce(jsonb_object_agg(k, m -> k), '{}') into dc, dm
  from jsonb_object_keys(m) k
  where k <> all (bo) and c -> k is distinct from m -> k and (k <> 'dc_phai_tra' or (c -> k <> 'null' and m -> k <> 'null'));
  if v <> 'sua' or dc <> '{}' then
    insert into lich_su (bang, dong_id, viec, nguoi, cu, moi) values (tg_table_name, old.id, v, ai, dc, dm);
  end if;
  return null;
end $$;

create trigger ve_lich_su after update on ve for each row when (old.* is distinct from new.*) execute function ghi_lich_su();
create trigger thu_tien_lich_su after update or delete on thu_tien for each row execute function ghi_lich_su();
create trigger chi_phi_lich_su after update or delete on chi_phi for each row execute function ghi_lich_su();
