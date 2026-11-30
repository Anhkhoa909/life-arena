-- Life Arena: bảng lưu dữ liệu người chơi (1 dòng / tài khoản).
-- Chạy 1 lần trong Supabase → SQL Editor → New query → dán → Run.

create table if not exists public.saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Người đã đăng nhập được dùng bảng (project mới không tự cấp quyền); người chưa đăng nhập thì không
grant select, insert, update on public.saves to authenticated;
revoke all on public.saves from anon;

-- Mỗi người chỉ đọc / ghi được dòng của chính mình
alter table public.saves enable row level security;

drop policy if exists "saves_select_own" on public.saves;
drop policy if exists "saves_insert_own" on public.saves;
drop policy if exists "saves_update_own" on public.saves;

create policy "saves_select_own" on public.saves
  for select to authenticated using (auth.uid() = user_id);
create policy "saves_insert_own" on public.saves
  for insert to authenticated with check (auth.uid() = user_id);
create policy "saves_update_own" on public.saves
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
