-- Additive migration: Server-side guardian consent preference ledger.
-- Purpose: Persist minor-safe defaults & guardian acknowledgment per authenticated learner account
--          with policy version and timestamp (AIBC 2026 Sections 34 & 36).
-- Limitation (honest disclosure): This records user/guardian self-attestation only. Verified adult
--          identity (email/OTP or school-admin consent workflow) remains PLANNED before public under-13 launch.
--
-- Rollback SQL (safe additive drop):
--   drop function if exists public.record_guardian_consent(boolean, boolean, text);
--   drop table if exists public.guardian_consents;

create table if not exists public.guardian_consents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  is_minor_mode boolean not null default true,
  guardian_acknowledged boolean not null default false,
  policy_version text not null,
  verification_method text not null default 'self_attested'
    check (verification_method in ('self_attested', 'email_otp_verified', 'school_admin_verified')),
  updated_at timestamptz not null default now()
);

alter table public.guardian_consents enable row level security;

drop policy if exists guardian_consents_select_own on public.guardian_consents;
create policy guardian_consents_select_own on public.guardian_consents
  for select to authenticated
  using (auth.uid() = user_id);

-- Force all mutations through the RPC so policy_version & verification_method stay controlled server-side.
revoke insert, update, delete on public.guardian_consents from anon, authenticated;

create or replace function public.record_guardian_consent(
  p_is_minor boolean,
  p_guardian_ack boolean,
  p_policy_version text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_version text := left(coalesce(nullif(trim(p_policy_version), ''), '2026-12-27'), 40);
  v_row public.guardian_consents;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  insert into public.guardian_consents (
    user_id, is_minor_mode, guardian_acknowledged, policy_version, verification_method, updated_at
  )
  values (
    v_uid, coalesce(p_is_minor, true), coalesce(p_guardian_ack, false), v_version, 'self_attested', now()
  )
  on conflict (user_id) do update set
    is_minor_mode = excluded.is_minor_mode,
    guardian_acknowledged = excluded.guardian_acknowledged,
    policy_version = excluded.policy_version,
    updated_at = now()
  returning * into v_row;

  return jsonb_build_object(
    'is_minor_mode', v_row.is_minor_mode,
    'guardian_acknowledged', v_row.guardian_acknowledged,
    'policy_version', v_row.policy_version,
    'verification_method', v_row.verification_method,
    'updated_at', v_row.updated_at
  );
end;
$$;

revoke all on function public.record_guardian_consent(boolean, boolean, text) from public, anon;
grant execute on function public.record_guardian_consent(boolean, boolean, text) to authenticated;
