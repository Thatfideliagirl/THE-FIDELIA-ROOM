-- ============================================================
-- FJ Room: lock scores, certificates, courses and bank details
--
-- WHY
-- Your screens never let a student change a score. But the database
-- itself was not checking, so someone signed in who knows how to write
-- code could have gone around your screens and changed:
--   1. task and capstone scores (theirs or anyone's)
--   2. a certificate you are holding back
--   3. your courses, cohorts, library, FAQs, testimonials and Branding,
--      which includes your bank details
--
-- WHAT THIS DOES
--   1. Tasks: a student can only hand in their OWN work. They cannot
--      score it, approve it, or touch anybody else's.
--   2. Certificates: only you or your team can hold or release one.
--   3. Courses, cohorts, library, FAQs, testimonials and Branding: only
--      you and your team can change them. Everyone can still read them.
--
-- WHAT STAYS THE SAME
-- You, your team and your students use the site exactly as before.
-- Nothing is deleted, and no student, score or course is changed.
--
-- HOW TO RUN IT
-- Supabase, SQL Editor, New query, paste ALL of this, press Run.
-- You should see one line at the bottom that says it worked.
-- Running it twice is fine.
-- ============================================================

begin;

do $check$
begin
  if to_regclass('public.tasks') is null or to_regclass('public.students') is null or to_regclass('public.team_members') is null then
    raise exception 'STOP: this is not the FJ Room database, or a table is missing. Nothing was changed. Send this message to Claude.';
  end if;
end
$check$;

-- Who may change everything: you, your team, and the website's own background jobs.
create or replace function public.fj_is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'role', '') not in ('authenticated', 'anon')
      or lower(coalesce(auth.jwt() ->> 'email', '')) = 'fjroomm@gmail.com'
      or exists (select 1 from team_members where auth_user_id = auth.uid());
$$;
revoke all on function public.fj_is_staff() from public;
grant execute on function public.fj_is_staff() to authenticated, anon, service_role;

-- ---- 1) Tasks and capstones ----
create or replace function public.fj_guard_tasks()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  me text; was jsonb; sent jsonb; mine jsonb; grades jsonb := '{}'::jsonb; k text; g jsonb;
begin
  if fj_is_staff() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then raise exception 'Only Fidelia or her team can delete a task.'; end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from tasks where id = new.id) then return new; end if; -- an ordinary save of a task that is already there
    raise exception 'Only Fidelia or her team can add a task.';
  end if;

  select id::text into me from students where auth_user_id = auth.uid() limit 1;
  if me is null then raise exception 'Only a student can hand in a task.'; end if;
  was := old.data #> array['submissions', me];
  sent := new.data #> array['submissions', me];
  new.id := old.id; new.created_at := old.created_at;

  -- Nothing of theirs changed, they tried to remove it, or it is already approved: leave everything as it was.
  if sent is null or jsonb_typeof(sent) <> 'object' or sent = was or was ->> 'status' = 'approved' then
    new.data := old.data; return new;
  end if;

  -- A mark she already gave stays exactly as it is. Anything else counts as not marked yet.
  if jsonb_typeof(sent -> 'linkGrades') = 'object' then
    for k, g in select key, value from jsonb_each(sent -> 'linkGrades') loop
      grades := grades || jsonb_build_object(k, case when g = was #> array['linkGrades', k] then g else '{"decision": null, "score": null, "feedback": ""}'::jsonb end);
    end loop;
  end if;

  mine := (sent - array['draft', 'comment', 'notifiedRound', 'score', 'linkGrades', 'status', 'round'])
    || jsonb_build_object(
      'status', case when sent ->> 'status' in ('in review', 'needs review', 'waiting on student') then sent ->> 'status' else 'needs review' end,
      'score', case when was is not null and sent -> 'score' = was -> 'score' then was -> 'score' else 'null'::jsonb end,
      'round', case when was is null then 0 when jsonb_typeof(was -> 'round') = 'number' then (was ->> 'round')::numeric + 1 else 1 end);
  if sent ? 'linkGrades' then mine := mine || jsonb_build_object('linkGrades', grades); end if;
  if was ? 'comment' then mine := mine || jsonb_build_object('comment', was -> 'comment'); end if;
  if was ? 'notifiedRound' then mine := mine || jsonb_build_object('notifiedRound', was -> 'notifiedRound'); end if;

  -- The task itself and everybody else's work always come from what is already saved.
  new.data := old.data || jsonb_build_object('submissions', coalesce(old.data -> 'submissions', '{}'::jsonb) || jsonb_build_object(me, mine));
  return new;
end
$$;
drop trigger if exists fj_guard_tasks on public.tasks;
create trigger fj_guard_tasks before insert or update or delete on public.tasks for each row execute function public.fj_guard_tasks();

-- ---- 2) Holding and releasing certificates ----
create or replace function public.fj_guard_certificates()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.enrollments is not distinct from old.enrollments or fj_is_staff() then return new; end if;
  if jsonb_typeof(new.enrollments) <> 'array' or jsonb_typeof(old.enrollments) <> 'array' then return new; end if;
  select coalesce(jsonb_agg(
      case when o.e is null then n.e - array['certificateHeld', 'certificateReady', 'certificateFile']
      else (n.e - array['certificateHeld', 'certificateReady', 'certificateFile', 'restrictedTabs'])
        || coalesce((select jsonb_object_agg(key, value) from jsonb_each(o.e) where key in ('certificateHeld', 'certificateReady', 'certificateFile', 'restrictedTabs')), '{}'::jsonb) end
      order by n.i), '[]'::jsonb)
    into new.enrollments
    from jsonb_array_elements(new.enrollments) with ordinality as n(e, i)
    left join lateral (select x as e from jsonb_array_elements(old.enrollments) x where x ->> 'id' = n.e ->> 'id' limit 1) o on true;
  return new;
end
$$;
drop trigger if exists fj_guard_certificates on public.students;
create trigger fj_guard_certificates before update on public.students for each row execute function public.fj_guard_certificates();

-- ---- 3) Courses, cohorts, library, FAQs, testimonials, Branding and bank details ----
create or replace function public.fj_staff_only()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not fj_is_staff() then raise exception 'Only Fidelia or her team can change this.'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;
do $each$
declare t text;
begin
  foreach t in array array['courses', 'cohorts', 'resources', 'site_settings', 'testimonials', 'faqs'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists fj_staff_only on public.%I', t);
      execute format('create trigger fj_staff_only before insert or update or delete on public.%I for each row execute function public.fj_staff_only()', t);
    end if;
  end loop;
end
$each$;

commit;

select 'It worked. Scores, certificates, courses and bank details are now locked (' || count(*) || ' locks in place).' as result
from pg_trigger where tgname in ('fj_guard_tasks', 'fj_guard_certificates', 'fj_staff_only');

-- ============================================================
-- ONLY IF YOU EVER NEED TO UNDO IT
-- Paste just these lines, without the two dashes at the start:
--
-- drop trigger if exists fj_guard_tasks on public.tasks;
-- drop trigger if exists fj_guard_certificates on public.students;
-- drop trigger if exists fj_staff_only on public.courses;
-- drop trigger if exists fj_staff_only on public.cohorts;
-- drop trigger if exists fj_staff_only on public.resources;
-- drop trigger if exists fj_staff_only on public.site_settings;
-- drop trigger if exists fj_staff_only on public.testimonials;
-- drop trigger if exists fj_staff_only on public.faqs;
-- ============================================================
