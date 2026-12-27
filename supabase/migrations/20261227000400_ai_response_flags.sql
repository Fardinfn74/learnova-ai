-- Additive migration: Learner AI-response flagging & staff/teacher review queue (AIBC FDE-A7).
-- Depends on: 20261105000200_video_platform.sql (uses public.is_staff()).
-- Rollback SQL (safe additive drop):
--   drop function if exists public.review_ai_flag(uuid, text, text);
--   drop function if exists public.list_ai_flags(integer);
--   drop function if exists public.submit_ai_flag(text, text, text);
--   drop table if exists public.ai_response_flags;

create table if not exists public.ai_response_flags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  thread_ref text,
  reason text not null check (reason in ('inaccurate', 'unsafe', 'off_topic', 'language_mismatch', 'other')),
  excerpt text not null check (char_length(excerpt) <= 400),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  reviewer_id uuid references auth.users (id) on delete set null,
  reviewer_note text check (reviewer_note is null or char_length(reviewer_note) <= 500),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists ai_response_flags_status_idx on public.ai_response_flags (status, created_at desc);
create index if not exists ai_response_flags_user_idx on public.ai_response_flags (user_id, created_at desc);

alter table public.ai_response_flags enable row level security;
drop policy if exists ai_flags_select_own_or_staff on public.ai_response_flags;
create policy ai_flags_select_own_or_staff on public.ai_response_flags
  for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

-- Force all mutations through RPCs so user_id, status, and reviewer fields stay server-controlled.
revoke insert, update, delete on public.ai_response_flags from anon, authenticated;

create or replace function public.submit_ai_flag(
  p_reason text,
  p_excerpt text,
  p_thread_ref text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.ai_response_flags;
  v_recent int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_reason not in ('inaccurate', 'unsafe', 'off_topic', 'language_mismatch', 'other') then
    raise exception 'invalid flag reason';
  end if;

  select count(*) into v_recent
  from public.ai_response_flags
  where user_id = v_uid and created_at > now() - interval '1 hour';
  if v_recent >= 20 then
    raise exception 'too many flags submitted';
  end if;

  insert into public.ai_response_flags (user_id, thread_ref, reason, excerpt)
  values (
    v_uid,
    left(nullif(trim(coalesce(p_thread_ref, '')), ''), 120),
    p_reason,
    left(trim(coalesce(p_excerpt, '')), 400)
  )
  returning * into v_row;

  return jsonb_build_object('id', v_row.id, 'status', v_row.status, 'created_at', v_row.created_at);
end;
$$;

create or replace function public.list_ai_flags(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  if not public.is_staff() then
    raise exception 'staff only';
  end if;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', f.id,
          'reason', f.reason,
          'excerpt', f.excerpt,
          'status', f.status,
          'reviewer_note', f.reviewer_note,
          'created_at', f.created_at,
          'reviewed_at', f.reviewed_at
        )
        order by case f.status when 'open' then 0 else 1 end, f.created_at desc
      )
      from (
        select * from public.ai_response_flags
        order by case status when 'open' then 0 else 1 end, created_at desc
        limit v_limit
      ) f
    ),
    '[]'::jsonb
  );
end;
$$;

create or replace function public.review_ai_flag(
  p_flag_id uuid,
  p_status text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.ai_response_flags;
begin
  if not public.is_staff() then
    raise exception 'staff only';
  end if;
  if p_status not in ('reviewed', 'dismissed') then
    raise exception 'invalid status';
  end if;

  update public.ai_response_flags
  set status = p_status,
      reviewer_id = auth.uid(),
      reviewer_note = left(nullif(trim(coalesce(p_note, '')), ''), 500),
      reviewed_at = now()
  where id = p_flag_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'flag not found';
  end if;

  return jsonb_build_object('id', v_row.id, 'status', v_row.status, 'reviewed_at', v_row.reviewed_at);
end;
$$;

revoke all on function public.submit_ai_flag(text, text, text) from public, anon;
grant execute on function public.submit_ai_flag(text, text, text) to authenticated;
revoke all on function public.list_ai_flags(integer) from public, anon;
grant execute on function public.list_ai_flags(integer) to authenticated;
revoke all on function public.review_ai_flag(uuid, text, text) from public, anon;
grant execute on function public.review_ai_flag(uuid, text, text) to authenticated;
