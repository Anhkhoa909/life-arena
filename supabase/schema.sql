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

-- ========================================================
-- GIFTCODE (01/12/2026): bạn tạo mã trong Table Editor → bảng gift_codes → Insert row.
--   code: chữ IN HOA, vd TANTHU2026 · ruby: số Ruby · skins: id skin, vd {mage_xxx} (để trống = không có)
--   max_uses: tổng lượt cho mọi người (để trống = không giới hạn) · expires_at: hạn (để trống = không hạn)
--   active: tắt mã ngay bằng cách bỏ tick
-- Người chơi KHÔNG đọc được bảng (khỏi dò mã); chỉ gọi hàm redeem_gift_code, mỗi tài khoản 1 lần / mã.
-- ========================================================
create table if not exists public.gift_codes (
  code       text primary key check (code = upper(code)),
  ruby       int  not null default 0 check (ruby >= 0),
  skins      text[] not null default '{}',
  max_uses   int  check (max_uses is null or max_uses > 0),
  uses       int  not null default 0,
  expires_at timestamptz,
  active     boolean not null default true,
  note       text,
  created_at timestamptz not null default now()
);
create table if not exists public.gift_redemptions (
  code        text not null references public.gift_codes (code) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);
alter table public.gift_codes enable row level security;
alter table public.gift_redemptions enable row level security;
revoke all on public.gift_codes, public.gift_redemptions from anon, authenticated;

create or replace function public.redeem_gift_code(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c   public.gift_codes;
  k   text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
begin
  if uid is null then return json_build_object('ok', false, 'reason', 'login'); end if;
  select * into c from public.gift_codes where code = k for update;
  if not found or not c.active then return json_build_object('ok', false, 'reason', 'invalid'); end if;
  if c.expires_at is not null and c.expires_at < now() then return json_build_object('ok', false, 'reason', 'expired'); end if;
  if exists (select 1 from public.gift_redemptions where code = k and user_id = uid) then
    return json_build_object('ok', false, 'reason', 'used');
  end if;
  if c.max_uses is not null and c.uses >= c.max_uses then return json_build_object('ok', false, 'reason', 'soldout'); end if;
  insert into public.gift_redemptions (code, user_id) values (k, uid);
  update public.gift_codes set uses = uses + 1 where code = k;
  return json_build_object('ok', true, 'code', k, 'ruby', c.ruby, 'skins', c.skins);
end $$;
revoke all on function public.redeem_gift_code(text) from public, anon;
grant execute on function public.redeem_gift_code(text) to authenticated;

-- ========================================================
-- GÓP Ý (01/12/2026): chỉ người đã đăng nhập gửi được; bạn đọc trong Table Editor → bảng feedback.
-- Chống spam: tối đa 5 góp ý / 10 phút / tài khoản, mỗi góp ý ≤ 2000 ký tự.
-- ========================================================
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users (id) on delete set null,
  email      text,
  kind       text not null check (kind in ('bug', 'idea', 'other')),
  message    text not null check (char_length(message) between 1 and 2000),
  info       text,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create or replace function public.send_feedback(p_kind text, p_message text, p_info text default null)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return json_build_object('ok', false, 'reason', 'login'); end if;
  if p_kind not in ('bug', 'idea', 'other') then return json_build_object('ok', false, 'reason', 'kind'); end if;
  if char_length(trim(coalesce(p_message, ''))) = 0 then return json_build_object('ok', false, 'reason', 'empty'); end if;
  if char_length(p_message) > 2000 then return json_build_object('ok', false, 'reason', 'long'); end if;
  if (select count(*) from public.feedback where user_id = uid and created_at > now() - interval '10 minutes') >= 5 then
    return json_build_object('ok', false, 'reason', 'spam');
  end if;
  insert into public.feedback (user_id, email, kind, message, info)
  values (uid, (select email from auth.users where id = uid), p_kind, trim(p_message), left(p_info, 300));
  return json_build_object('ok', true);
end $$;
revoke all on function public.send_feedback(text, text, text) from public, anon;
grant execute on function public.send_feedback(text, text, text) to authenticated;
