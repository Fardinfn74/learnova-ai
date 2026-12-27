-- Additive migration: Classroom Cohorts (teacher controls) & hashed Guardian Consent OTP ledger.
-- Purpose:
--   1. Enable teacher/school pilot cohorts with pseudonymized aggregate progress reporting
--      (NO learner chat logs, NO private emails/phones exposed to teachers).
--   2. Provide server-side hashed email/OTP verification & revocation state machine for
--      under-13 guardian consent (email delivery requires SMTP/Resend env outside SQL).
--
-- Rollback SQL (safe additive drop):
--   drop function if exists public.revoke_guardian_consent();
--   drop function if exists public.verify_guardian_otp_challenge(text);
--   drop function if exists public.create_guardian_otp_challenge(text, text, integer);
--   drop function if exists public.get_cohort_progress_summary(uuid);
--   drop function if exists public.join_cohort_by_code(text);
--   drop function if exists public.list_my_cohorts();
--   drop function if exists public.create_classroom_cohort(text, text, text);
--   drop table if exists public.guardian_consent_requests;
--   drop table if exists public.cohort_members;
--   drop table if exists public.classroom_cohorts;

-- 1. Classroom cohorts & memberships (no recursive RLS policies: student reads use direct filter;
--    cross-table views go through SECURITY DEFINER RPCs with explicit ownership checks).
create table if not exists public.classroom_cohorts (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  subject text not null default 'general' check (char_length(subject) between 2 and 60),
  grade_band text not null default '9-10' check (char_length(grade_band) between 1 and 30),
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{8}$'),
  created_at timestamptz not null default now()
);

create index if not exists classroom_cohorts_teacher_idx on public.classroom_cohorts (teacher_id, created_at desc);

alter table public.classroom_cohorts enable row level security;
drop policy if exists cohorts_teacher_select on public.classroom_cohorts;
create policy cohorts_teacher_select on public.classroom_cohorts
  for select to authenticated
  using (teacher_id = auth.uid());
drop policy if exists cohorts_teacher_delete on public.classroom_cohorts;
create policy cohorts_teacher_delete on public.classroom_cohorts
  for delete to authenticated
  using (teacher_id = auth.uid());
revoke insert, update on public.classroom_cohorts from anon, authenticated;

create table if not exists public.cohort_members (
  cohort_id uuid not null references public.classroom_cohorts (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (cohort_id, student_id)
);

create index if not exists cohort_members_student_idx on public.cohort_members (student_id, joined_at desc);

alter table public.cohort_members enable row level security;
drop policy if exists cohort_members_select_self on public.cohort_members;
create policy cohort_members_select_self on public.cohort_members
  for select to authenticated
  using (student_id = auth.uid());
drop policy if exists cohort_members_delete_self on public.cohort_members;
create policy cohort_members_delete_self on public.cohort_members
  for delete to authenticated
  using (student_id = auth.uid());
revoke insert, update on public.cohort_members from anon, authenticated;

create or replace function public.create_classroom_cohort(
  p_name text,
  p_subject text default 'general',
  p_grade_band text default '9-10'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_row public.classroom_cohorts;
  v_try int := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if coalesce((select count(*) from public.classroom_cohorts where teacher_id = v_uid), 0) >= 25 then
    raise exception 'maximum cohorts reached';
  end if;

  loop
    v_try := v_try + 1;
    v_code := upper(substr(replace(encode(gen_random_bytes(6), 'hex'), '-', ''), 1, 8));
    begin
      insert into public.classroom_cohorts (teacher_id, name, subject, grade_band, join_code)
      values (
        v_uid,
        left(trim(p_name), 120),
        left(coalesce(nullif(trim(p_subject), ''), 'general'), 60),
        left(coalesce(nullif(trim(p_grade_band), ''), '9-10'), 30),
        v_code
      )
      returning * into v_row;
      exit;
    exception when unique_violation then
      if v_try >= 5 then
        raise exception 'could not generate join code';
      end if;
    end;
  end loop;

  return jsonb_build_object(
    'id', v_row.id,
    'name', v_row.name,
    'subject', v_row.subject,
    'grade_band', v_row.grade_band,
    'join_code', v_row.join_code,
    'role', 'teacher',
    'member_count', 0,
    'created_at', v_row.created_at
  );
end;
$$;

create or replace function public.list_my_cohorts()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_teaching jsonb;
  v_enrolled jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select coalesce(jsonb_agg(row_json order by created_at desc), '[]'::jsonb)
  into v_teaching
  from (
    select
      c.created_at,
      jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'subject', c.subject,
        'grade_band', c.grade_band,
        'join_code', c.join_code,
        'role', 'teacher',
        'member_count', (select count(*)::int from public.cohort_members m where m.cohort_id = c.id),
        'created_at', c.created_at
      ) as row_json
    from public.classroom_cohorts c
    where c.teacher_id = v_uid
  ) t;

  select coalesce(jsonb_agg(row_json order by joined_at desc), '[]'::jsonb)
  into v_enrolled
  from (
    select
      m.joined_at,
      jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'subject', c.subject,
        'grade_band', c.grade_band,
        'join_code', null,
        'role', 'student',
        'member_count', null,
        'created_at', m.joined_at
      ) as row_json
    from public.cohort_members m
    join public.classroom_cohorts c on c.id = m.cohort_id
    where m.student_id = v_uid
  ) s;

  return jsonb_build_object('teaching', v_teaching, 'enrolled', v_enrolled);
end;
$$;

create or replace function public.join_cohort_by_code(p_join_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_join_code, '')));
  v_cohort public.classroom_cohorts;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if v_code !~ '^[A-Z0-9]{8}$' then
    raise exception 'invalid join code';
  end if;

  select * into v_cohort from public.classroom_cohorts where join_code = v_code;
  if v_cohort.id is null then
    raise exception 'cohort not found';
  end if;

  insert into public.cohort_members (cohort_id, student_id)
  values (v_cohort.id, v_uid)
  on conflict (cohort_id, student_id) do nothing;

  return jsonb_build_object(
    'id', v_cohort.id,
    'name', v_cohort.name,
    'subject', v_cohort.subject,
    'grade_band', v_cohort.grade_band
  );
end;
$$;

create or replace function public.get_cohort_progress_summary(p_cohort_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cohort public.classroom_cohorts;
  v_rows jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select * into v_cohort from public.classroom_cohorts where id = p_cohort_id and teacher_id = v_uid;
  if v_cohort.id is null then
    raise exception 'cohort not found';
  end if;

  with ranked_members as (
    select
      m.student_id,
      row_number() over (order by m.joined_at asc, m.student_id asc) as rn
    from public.cohort_members m
    where m.cohort_id = v_cohort.id
  ),
  member_attempts as (
    select
      rm.rn,
      rm.student_id,
      qa.created_at,
      case when qa.total > 0 then round((qa.score::numeric / qa.total::numeric) * 100.0, 1) else null end as pct
    from ranked_members rm
    left join public.quiz_attempts qa on qa.user_id = rm.student_id
  ),
  agg as (
    select
      ma.rn,
      ma.student_id,
      count(ma.pct)::int as attempts,
      (array_agg(ma.pct order by ma.created_at asc) filter (where ma.pct is not null))[1] as baseline_pct,
      (array_agg(ma.pct order by ma.created_at desc) filter (where ma.pct is not null))[1] as latest_pct
    from member_attempts ma
    group by ma.rn, ma.student_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'learnerLabel', 'Learner ' || agg.rn,
        'attempts', agg.attempts,
        'baselinePct', agg.baseline_pct,
        'latestPct', agg.latest_pct,
        'deltaPct', case when agg.attempts >= 2 then round(agg.latest_pct - agg.baseline_pct, 1) else null end,
        'streak', coalesce((select p.current_streak from public.profiles p where p.id = agg.student_id), 0)
      )
      order by agg.rn asc
    ),
    '[]'::jsonb
  )
  into v_rows
  from agg;

  return jsonb_build_object(
    'cohortId', v_cohort.id,
    'cohortName', v_cohort.name,
    'subject', v_cohort.subject,
    'gradeBand', v_cohort.grade_band,
    'rows', v_rows
  );
end;
$$;

revoke all on function public.create_classroom_cohort(text, text, text) from public, anon;
grant execute on function public.create_classroom_cohort(text, text, text) to authenticated;
revoke all on function public.list_my_cohorts() from public, anon;
grant execute on function public.list_my_cohorts() to authenticated;
revoke all on function public.join_cohort_by_code(text) from public, anon;
grant execute on function public.join_cohort_by_code(text) to authenticated;
revoke all on function public.get_cohort_progress_summary(uuid) from public, anon;
grant execute on function public.get_cohort_progress_summary(uuid) to authenticated;

-- 2. Hashed adult guardian email/OTP challenge ledger (no plaintext emails or codes stored).
create table if not exists public.guardian_consent_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  guardian_email_hash text not null check (char_length(guardian_email_hash) = 64),
  otp_hash text not null check (char_length(otp_hash) = 64),
  expires_at timestamptz not null,
  verified_at timestamptz,
  revoked_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0 and attempts <= 5),
  created_at timestamptz not null default now()
);

create index if not exists guardian_otp_user_idx on public.guardian_consent_requests (user_id, created_at desc);

alter table public.guardian_consent_requests enable row level security;
drop policy if exists guardian_otp_select_own on public.guardian_consent_requests;
create policy guardian_otp_select_own on public.guardian_consent_requests
  for select to authenticated
  using (auth.uid() = user_id);
revoke insert, update, delete on public.guardian_consent_requests from anon, authenticated;

create or replace function public.create_guardian_otp_challenge(
  p_email_hash text,
  p_otp_hash text,
  p_ttl_seconds integer default 900
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ttl int := least(greatest(coalesce(p_ttl_seconds, 900), 180), 3600);
  v_exp timestamptz := now() + make_interval(secs => v_ttl);
  v_recent int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_email_hash !~ '^[a-f0-9]{64}$' or p_otp_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid hash format';
  end if;

  select count(*) into v_recent
  from public.guardian_consent_requests
  where user_id = v_uid and created_at > now() - interval '15 minutes';
  if v_recent >= 5 then
    raise exception 'too many verification requests';
  end if;

  insert into public.guardian_consent_requests (user_id, guardian_email_hash, otp_hash, expires_at)
  values (v_uid, p_email_hash, p_otp_hash, v_exp);

  return jsonb_build_object('expires_at', v_exp);
end;
$$;

create or replace function public.verify_guardian_otp_challenge(p_otp_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.guardian_consent_requests;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_otp_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid verification code';
  end if;

  select * into v_req
  from public.guardian_consent_requests
  where user_id = v_uid and verified_at is null and revoked_at is null
  order by created_at desc
  limit 1;

  if v_req.id is null or v_req.expires_at < now() then
    raise exception 'verification challenge expired';
  end if;
  if v_req.attempts >= 5 then
    raise exception 'too many attempts';
  end if;

  update public.guardian_consent_requests
  set attempts = attempts + 1
  where id = v_req.id;

  if v_req.otp_hash <> p_otp_hash then
    return jsonb_build_object('verified', false);
  end if;

  update public.guardian_consent_requests
  set verified_at = now()
  where id = v_req.id;

  insert into public.guardian_consents (
    user_id, is_minor_mode, guardian_acknowledged, policy_version, verification_method, updated_at
  )
  values (v_uid, true, true, '2026-12-27', 'email_otp_verified', now())
  on conflict (user_id) do update set
    guardian_acknowledged = true,
    verification_method = 'email_otp_verified',
    updated_at = now();

  return jsonb_build_object('verified', true, 'verification_method', 'email_otp_verified');
end;
$$;

create or replace function public.revoke_guardian_consent()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  update public.guardian_consent_requests
  set revoked_at = now()
  where user_id = v_uid and revoked_at is null;

  update public.guardian_consents
  set guardian_acknowledged = false,
      verification_method = 'self_attested',
      updated_at = now()
  where user_id = v_uid;

  return jsonb_build_object('revoked', true, 'verification_method', 'self_attested');
end;
$$;

revoke all on function public.create_guardian_otp_challenge(text, text, integer) from public, anon;
grant execute on function public.create_guardian_otp_challenge(text, text, integer) to authenticated;
revoke all on function public.verify_guardian_otp_challenge(text) from public, anon;
grant execute on function public.verify_guardian_otp_challenge(text) to authenticated;
revoke all on function public.revoke_guardian_consent() from public, anon;
grant execute on function public.revoke_guardian_consent() to authenticated;
