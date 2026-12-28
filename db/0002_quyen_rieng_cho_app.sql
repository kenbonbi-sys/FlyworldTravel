-- App không dùng tài khoản chủ nữa. Nhóm quyền này chỉ đủ để app chạy:
-- không tạo hay xóa bảng, không xóa hẳn vé và nhân viên, không đọc bảng _migrations.
-- Tài khoản đăng nhập (flyworld_app) do npm run khoa-db tạo, vì mật khẩu không được nằm trong file SQL.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'flyworld_quyen') then
    create role flyworld_quyen nologin;
  end if;
end $$;

-- Schema public mặc định mở cho mọi tài khoản, kể cả các khóa công khai của Supabase
revoke all on schema public from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on schema public from %I', r);
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      -- Bảng tạo sau này cũng tự khóa
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on sequences from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
    end if;
  end loop;
end $$;

grant usage on schema public to flyworld_quyen;
grant select, insert, update on nguoi_dung, ve, ti_gia to flyworld_quyen;
grant select, insert, update, delete on phien, bang_ke, bang_ke_dong, bang_ke_phi, thu_tien, chi_phi to flyworld_quyen;
grant select, insert, delete on dang_nhap_sai to flyworld_quyen;
grant select on ve_tinh to flyworld_quyen;

-- RLS đang bật mà không có policy nào, nghĩa là khóa hết. Chỉ mở cho đúng nhóm của app
do $$
declare t text;
begin
  foreach t in array array['nguoi_dung', 'phien', 'dang_nhap_sai', 've', 'bang_ke', 'bang_ke_dong', 'bang_ke_phi', 'thu_tien', 'chi_phi', 'ti_gia'] loop
    execute format('create policy chi_app on %I for all to flyworld_quyen using (true) with check (true)', t);
  end loop;
end $$;

-- Phiên giờ chỉ sống 7 ngày. Phiên 30 ngày tạo trước đây bị bỏ, mọi người đăng nhập lại một lần
delete from phien where het_han > now() + interval '7 days';
