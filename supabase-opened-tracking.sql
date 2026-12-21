-- FJ Room: "who has opened their reviewed page" tracking
-- ------------------------------------------------------------
-- What this does, in plain words:
--   When you mark someone as reviewed, they get an email and click through to
--   their page. This lets the website quietly remember the FIRST time they open
--   that page, so you can see "Opened the page" next to their name in
--   Applicants (people who clicked but haven't finished confirming yet).
--
-- It changes nothing that exists already. It adds one new column and one new
-- small function. Safe to run more than once.
--
-- How to run it: Supabase -> SQL Editor -> New query -> paste all of this -> Run.

alter table public.applicants add column if not exists opened_at timestamptz;

create or replace function public.mark_application_opened(p_applicant_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only the person the application belongs to can mark it, and only the first time.
  update public.applicants
     set opened_at = coalesce(opened_at, now())
   where id = p_applicant_id
     and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
     and status in ('reviewed', 'receipt');
end;
$$;

revoke all on function public.mark_application_opened(uuid) from public;
grant execute on function public.mark_application_opened(uuid) to authenticated;
