-- Additive Data Lifecycle, Observability & Hybrid RAG migration
-- Safe to apply on top of 20261105000100_security_hardening.sql and 20261105000200_video_platform.sql

-- 1. Optional pgvector extension (supported natively on Supabase Postgres)
create extension if not exists vector;

-- 2. Grounded curriculum & learner-note knowledge chunks for RAG
create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade, -- null = shared public curriculum
  source_type text not null check (source_type in ('curriculum', 'note', 'video_transcript')),
  source_ref text not null,
  title text not null,
  subject text,
  content text not null,
  tsv tsvector generated always as (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, ''))) stored,
  embedding vector(768),
  created_at timestamptz not null default now()
);

create index if not exists knowledge_chunks_tsv_idx on public.knowledge_chunks using gin (tsv);
create index if not exists knowledge_chunks_owner_idx on public.knowledge_chunks (owner_id, created_at desc);

alter table public.knowledge_chunks enable row level security;
drop policy if exists kc_read_own_or_public on public.knowledge_chunks;
create policy kc_read_own_or_public on public.knowledge_chunks
  for select to authenticated
  using (owner_id is null or owner_id = auth.uid());
drop policy if exists kc_write_own on public.knowledge_chunks;
create policy kc_write_own on public.knowledge_chunks
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- 3. PII-free AI observability & cost/latency ledger
create table if not exists public.ai_telemetry_events (
  id bigserial primary key,
  task text not null,
  provider text not null,
  model text not null,
  latency_ms integer not null check (latency_ms >= 0),
  ok boolean not null default true,
  failover_used boolean not null default false,
  pii_redacted_count integer not null default 0,
  input_chars integer not null default 0,
  output_chars integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists ai_telemetry_created_idx on public.ai_telemetry_events (created_at desc);
alter table public.ai_telemetry_events enable row level security;
drop policy if exists ai_telemetry_staff_read on public.ai_telemetry_events;
create policy ai_telemetry_staff_read on public.ai_telemetry_events
  for select to authenticated
  using (public.is_staff());
revoke insert, update, delete on public.ai_telemetry_events from anon, authenticated;

-- 4. Additional query performance indexes for analytics & history
create index if not exists quiz_attempts_user_idx on public.quiz_attempts (user_id, created_at desc);
create index if not exists notes_user_idx on public.notes (user_id, created_at desc);

-- 5. Learner right-to-be-forgotten helper (deletes own learning records; keeps auth account deletion separate)
create or replace function public.delete_my_learning_data()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_notes int;
  v_threads int;
  v_quizzes int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  delete from public.knowledge_chunks where owner_id = v_uid;
  delete from public.notes where user_id = v_uid; get diagnostics v_notes = row_count;
  delete from public.threads where user_id = v_uid; get diagnostics v_threads = row_count;
  delete from public.quizzes where user_id = v_uid; get diagnostics v_quizzes = row_count;
  delete from public.video_progress where user_id = v_uid;
  return jsonb_build_object('notes_deleted', v_notes, 'threads_deleted', v_threads, 'quizzes_deleted', v_quizzes);
end;
$$;

revoke all on function public.delete_my_learning_data() from public, anon;
grant execute on function public.delete_my_learning_data() to authenticated;
