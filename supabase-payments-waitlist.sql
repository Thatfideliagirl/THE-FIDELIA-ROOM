-- ============================================================
-- FJ Room -- Coupons, payment receipts and Waitlists.
--
-- Paste this whole file into Supabase -> SQL Editor -> New query -> Run.
-- It is safe to run more than once and it never deletes anything you have.
--
--   PART 1  Applications can carry a coupon, an amount and a receipt
--   PART 2  Your private coupon list (and the check that students use)
--   PART 3  "I've paid" -- how a student hands in a receipt
--   PART 4  Waitlists (the forms you share) and the sign-ups they collect
-- ============================================================


-- ------------------------------------------------------------
-- PART 1 -- extra details on each application
-- ------------------------------------------------------------
alter table applicants add column if not exists coupon_code      text;
alter table applicants add column if not exists discount_percent integer;
alter table applicants add column if not exists amount_due       numeric;
alter table applicants add column if not exists receipt_url      text;
alter table applicants add column if not exists receipt_name     text;
alter table applicants add column if not exists receipt_at       timestamptz;


-- ------------------------------------------------------------
-- PART 2 -- coupons
--
-- Only YOUR login can see or change this list. Students never read it:
-- they can only ask "is this code valid for my course?" and get back a
-- yes/no and the percentage -- so nobody can browse your codes.
-- ------------------------------------------------------------
create table if not exists coupons (
  code             text primary key,                     -- always capital letters, e.g. MAV20
  percent          integer     not null check (percent between 1 and 100),
  owner_name       text,                                 -- whose code it is
  owner_student_id text,                                 -- set when it belongs to a registered student
  course_ids       jsonb       not null default '[]'::jsonb,   -- empty list = works on every course
  expires_at       timestamptz,                          -- empty = never expires
  max_uses         integer,                              -- empty = unlimited
  uses             integer     not null default 0,
  active           boolean     not null default true,
  created_at       timestamptz not null default now()
);
alter table coupons enable row level security;

drop policy if exists "coupons_owner_all" on coupons;
create policy "coupons_owner_all" on coupons
  for all to authenticated
  using      (auth.jwt() ->> 'email' = 'fjroomm@gmail.com')
  with check (auth.jwt() ->> 'email' = 'fjroomm@gmail.com');
grant select, insert, update, delete on coupons to authenticated;

create or replace function check_coupon(p_code text, p_course_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c coupons%rowtype;
  k text := upper(trim(coalesce(p_code, '')));
begin
  if k = '' then return jsonb_build_object('valid', false, 'reason', 'empty'); end if;
  select * into c from coupons where code = k;
  if not found or not c.active then return jsonb_build_object('valid', false, 'reason', 'not_found'); end if;
  if c.expires_at is not null and c.expires_at < now() then return jsonb_build_object('valid', false, 'reason', 'expired'); end if;
  if c.max_uses is not null and c.uses >= c.max_uses then return jsonb_build_object('valid', false, 'reason', 'used_up'); end if;
  if jsonb_array_length(c.course_ids) > 0 and not (c.course_ids ? p_course_id) then
    return jsonb_build_object('valid', false, 'reason', 'wrong_course');
  end if;
  return jsonb_build_object('valid', true, 'percent', c.percent, 'code', c.code);
end;
$$;
revoke all on function check_coupon(text, text) from public;
grant execute on function check_coupon(text, text) to authenticated;


-- ------------------------------------------------------------
-- PART 3 -- handing in a receipt
--
-- A student can only ever touch THEIR OWN application, and only while it
-- is waiting for payment. The amount is worked out here (from the course
-- fee and the coupon), not taken from the browser.
-- ------------------------------------------------------------
create or replace function submit_payment_proof(p_applicant_id uuid, p_coupon text, p_receipt_url text, p_receipt_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a         applicants%rowtype;
  price_txt text;
  price_num numeric;
  k         text := upper(trim(coalesce(p_coupon, '')));
  pct       integer := 0;
  chk       jsonb;
  amount    numeric;
  rcpt      text := nullif(trim(coalesce(p_receipt_url, '')), '');
begin
  select * into a from applicants where id = p_applicant_id;
  if not found or lower(a.email) <> lower(coalesce(auth.jwt() ->> 'email', '')) then
    return jsonb_build_object('ok', false, 'reason', 'not_yours');
  end if;
  if a.status not in ('reviewed', 'receipt') then
    return jsonb_build_object('ok', false, 'reason', 'wrong_status');
  end if;

  select data ->> 'price' into price_txt from courses where id = a.course_id;
  price_num := nullif(regexp_replace(coalesce(price_txt, ''), '[^0-9.]', '', 'g'), '')::numeric;

  if k <> '' then
    if coalesce(a.coupon_code, '') = k and a.discount_percent is not null then
      pct := a.discount_percent;                 -- same coupon they already used: keep it
    else
      chk := check_coupon(k, a.course_id);
      if not coalesce((chk ->> 'valid')::boolean, false) then
        return jsonb_build_object('ok', false, 'reason', 'coupon_' || coalesce(chk ->> 'reason', 'not_found'));
      end if;
      pct := (chk ->> 'percent')::integer;
      update coupons set uses = uses + 1 where code = k and (max_uses is null or uses < max_uses);
      if not found then return jsonb_build_object('ok', false, 'reason', 'coupon_used_up'); end if;
    end if;
  end if;

  amount := case when price_num is null then null else round(price_num * (100 - pct) / 100.0, 2) end;

  if pct < 100 and rcpt is null then
    return jsonb_build_object('ok', false, 'reason', 'receipt_required');
  end if;

  update applicants set
    coupon_code      = nullif(k, ''),
    discount_percent = case when k <> '' then pct else null end,
    amount_due       = amount,
    receipt_url      = rcpt,
    receipt_name     = left(coalesce(p_receipt_name, ''), 200),
    receipt_at       = now(),
    status           = 'receipt'
  where id = a.id;

  return jsonb_build_object('ok', true, 'amount', amount, 'percent', pct, 'free', pct = 100);
end;
$$;
revoke all on function submit_payment_proof(uuid, text, text, text) from public;
grant execute on function submit_payment_proof(uuid, text, text, text) to authenticated;


-- ------------------------------------------------------------
-- PART 4 -- waitlists
--
-- A waitlist is a small form you design. Anyone can OPEN a form that is
-- switched on; only you can see the people who filled it in.
-- ------------------------------------------------------------
create table if not exists waitlists (
  id         text primary key,
  data       jsonb       not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table waitlists enable row level security;

drop policy if exists "waitlists_read"  on waitlists;
drop policy if exists "waitlists_owner_insert" on waitlists;
drop policy if exists "waitlists_owner_update" on waitlists;
drop policy if exists "waitlists_owner_delete" on waitlists;
create policy "waitlists_read" on waitlists
  for select to anon, authenticated
  using ((data ->> 'active') = 'true' or auth.jwt() ->> 'email' = 'fjroomm@gmail.com');
create policy "waitlists_owner_insert" on waitlists
  for insert to authenticated with check (auth.jwt() ->> 'email' = 'fjroomm@gmail.com');
create policy "waitlists_owner_update" on waitlists
  for update to authenticated using (auth.jwt() ->> 'email' = 'fjroomm@gmail.com')
  with check (auth.jwt() ->> 'email' = 'fjroomm@gmail.com');
create policy "waitlists_owner_delete" on waitlists
  for delete to authenticated using (auth.jwt() ->> 'email' = 'fjroomm@gmail.com');
grant select on waitlists to anon, authenticated;
grant insert, update, delete on waitlists to authenticated;

create table if not exists waitlist_entries (
  id          uuid primary key default gen_random_uuid(),
  waitlist_id text        not null references waitlists(id) on delete cascade,
  email       text        not null,           -- lower-case, so the same person can't join twice
  name        text,
  answers     jsonb       not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  unique (waitlist_id, email)
);
alter table waitlist_entries enable row level security;

drop policy if exists "waitlist_entries_owner_read"   on waitlist_entries;
drop policy if exists "waitlist_entries_owner_delete" on waitlist_entries;
create policy "waitlist_entries_owner_read" on waitlist_entries
  for select to authenticated using (auth.jwt() ->> 'email' = 'fjroomm@gmail.com');
create policy "waitlist_entries_owner_delete" on waitlist_entries
  for delete to authenticated using (auth.jwt() ->> 'email' = 'fjroomm@gmail.com');
grant select, delete on waitlist_entries to authenticated;

-- How a visitor joins: the only door in. It checks the form is on and the
-- email looks real, and a second sign-up with the same email is simply
-- recognised ("you're already on the list") instead of creating a copy.
create or replace function submit_waitlist(p_waitlist_id text, p_name text, p_email text, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  e text := lower(trim(coalesce(p_email, '')));
  n text := left(trim(coalesce(p_name, '')), 200);
  on_ boolean;
  inserted_id uuid;
begin
  select coalesce((data ->> 'active') = 'true', false) into on_ from waitlists where id = p_waitlist_id;
  if on_ is null or not on_ then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;
  if length(n) = 0 then return jsonb_build_object('ok', false, 'reason', 'name'); end if;
  if length(e) = 0 or length(e) > 254 or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object('ok', false, 'reason', 'email');
  end if;
  insert into waitlist_entries (waitlist_id, email, name, answers)
  values (p_waitlist_id, e, n, coalesce(p_answers, '{}'::jsonb))
  on conflict (waitlist_id, email) do nothing
  returning id into inserted_id;
  return jsonb_build_object('ok', true, 'already', inserted_id is null);
end;
$$;
revoke all on function submit_waitlist(text, text, text, jsonb) from public;
grant execute on function submit_waitlist(text, text, text, jsonb) to anon, authenticated;
