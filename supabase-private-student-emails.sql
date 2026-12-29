-- ============================================================
-- FJ Room: keep students' emails private when they sign in by number
--
-- WHY
-- Students can sign in with their student number. To do that, the site
-- asks the database which email belongs to the number, and the database
-- was answering anybody who asked, even without a password.
--
-- WHAT THIS DOES
-- The database now answers only when the password is right too. After 10
-- wrong passwords for one number, it waits 15 minutes before that number
-- can be tried again. (Signing in with an email is never affected.)
--
-- WHAT STAYS THE SAME
-- Students sign in exactly as before, by email or by student number.
-- Nobody's password, email or account is changed.
--
-- HOW TO RUN IT
-- Supabase, SQL Editor, New query, paste ALL of this, press Run.
-- You should see "It worked" at the bottom. Running it twice is fine.
-- ============================================================

begin;

create extension if not exists pgcrypto with schema extensions;

-- Counts wrong tries. Nobody can read it from the website.
create table if not exists public.fj_login_tries (
  student_code text primary key,
  tries int not null default 0,
  since timestamptz not null default now()
);
alter table public.fj_login_tries enable row level security;
revoke all on public.fj_login_tries from anon, authenticated;

create or replace function public.login_email(p_identifier text, p_password text)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  code text; found_email text; seen fj_login_tries%rowtype;
begin
  select lower(student_code) into code from students where lower(student_code) = lower(trim(coalesce(p_identifier, ''))) limit 1;
  if code is null then return jsonb_build_object('reason', 'no'); end if;

  insert into fj_login_tries (student_code) values (code) on conflict (student_code) do nothing;
  select * into seen from fj_login_tries where student_code = code for update;
  if seen.since < now() - interval '15 minutes' then
    update fj_login_tries set tries = 0, since = now() where student_code = code; seen.tries := 0;
  end if;
  if seen.tries >= 10 then return jsonb_build_object('reason', 'wait'); end if;

  select u.email into found_email
    from students s join auth.users u on u.id = s.auth_user_id or lower(u.email) = lower(s.email)
    where lower(s.student_code) = code and coalesce(u.encrypted_password, '') <> ''
      and u.encrypted_password = crypt(coalesce(p_password, ''), u.encrypted_password)
    limit 1;
  if found_email is null then
    update fj_login_tries set tries = tries + 1 where student_code = code;
    return jsonb_build_object('reason', 'no');
  end if;
  delete from fj_login_tries where student_code = code;
  return jsonb_build_object('email', found_email);
end
$$;
revoke all on function public.login_email(text, text) from public;
grant execute on function public.login_email(text, text) to anon, authenticated;

-- The old one, which answered without a password.
drop function if exists public.email_for_login(text);

commit;
notify pgrst, 'reload schema';

select case when to_regprocedure('public.email_for_login(text)') is null and to_regprocedure('public.login_email(text,text)') is not null
  then 'It worked. A student number no longer gives away an email.' else 'Something is not right. Send a screenshot to Claude.' end as result;
