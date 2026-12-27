#!/bin/bash
# Security & privacy regression tests for migrations:
#   20261227000100_guardian_consent.sql
#   20261227000200_cohorts_and_consent_otp.sql
#   20261227000300_hybrid_rag_rpc.sql
# Run after supabase/tests/reset.sh on PostgreSQL 16 (Ubuntu / CI).
A=11111111-1111-1111-1111-111111111111
B=22222222-2222-2222-2222-222222222222
pass=0; fail=0
psqlq() { su postgres -c "psql -d lt -At -v ON_ERROR_STOP=0 -q" 2>&1; }
as() {
  psqlq <<SQL
set role $2;
select set_config('request.jwt.claim.sub','$1',false) is not null;
select set_config('request.jwt.claims','{"sub":"$1","role":"$2"}',false) is not null;
$3
SQL
}
admin() { psqlq <<SQL
$1
SQL
}
expect_denied() {
  if echo "$2" | grep -qiE "permission denied|violates row-level|not found|not authenticated|invalid|staff only"; then
    echo "PASS  $1  (blocked)"; pass=$((pass+1))
  else
    echo "FAIL  $1  -> $2"; fail=$((fail+1))
  fi
}
expect_eq() {
  a=$(echo "$2" | grep -v "^t$" | tail -1 | tr -d ' ')
  if [ "$a" == "$3" ]; then
    echo "PASS  $1  ($a)"; pass=$((pass+1))
  else
    echo "FAIL  $1  expected '$3' got '$a' :: $2"; fail=$((fail+1))
  fi
}

admin "insert into auth.users(id,email) values ('$A','teacher@x.com'),('$B','student@x.com') on conflict do nothing;" >/dev/null

echo "=== 1. Direct table mutations blocked ==="
expect_denied "B cannot insert guardian_consents directly" "$(as $B authenticated "insert into public.guardian_consents(user_id,policy_version) values ('$B','2026-12-27');")"
expect_denied "B cannot insert guardian_consent_requests directly" "$(as $B authenticated "insert into public.guardian_consent_requests(user_id,guardian_email_hash,otp_hash,expires_at) values ('$B',repeat('a',64),repeat('b',64),now()+interval '10 minutes');")"
expect_denied "A cannot insert classroom_cohorts directly" "$(as $A authenticated "insert into public.classroom_cohorts(teacher_id,name,join_code) values ('$A','Direct','AAAAAAAA');")"
expect_denied "B cannot insert cohort_members directly" "$(as $B authenticated "insert into public.cohort_members(cohort_id,student_id) values (gen_random_uuid(),'$B');")"
expect_denied "anon cannot call match_knowledge_chunks" "$(as $B anon "select * from public.match_knowledge_chunks('newton');")"

echo "=== 2. Guardian consent OTP & revocation ==="
EMAIL_H=$(printf '0%.0s' {1..64})
OTP_H=$(printf '1%.0s' {1..64})
WRONG_H=$(printf '2%.0s' {1..64})
as $B authenticated "select public.record_guardian_consent(true,false,'2026-12-27');" >/dev/null
as $B authenticated "select public.create_guardian_otp_challenge('$EMAIL_H','$OTP_H',600);" >/dev/null
expect_eq "Wrong OTP rejected" "$(as $B authenticated "select (public.verify_guardian_otp_challenge('$WRONG_H'))->>'verified';")" "false"
expect_eq "Valid OTP verifies" "$(as $B authenticated "select (public.verify_guardian_otp_challenge('$OTP_H'))->>'verification_method';")" "email_otp_verified"
expect_eq "Revoke resets to self_attested" "$(as $B authenticated "select (public.revoke_guardian_consent())->>'verification_method';")" "self_attested"
expect_eq "A sees 0 of B's OTP requests" "$(as $A authenticated "select count(*) from public.guardian_consent_requests;")" "0"

echo "=== 3. Classroom cohort isolation & pseudonymization ==="
COHORT=$(as $A authenticated "select public.create_classroom_cohort('Physics 9A','physics','9-10');")
CID=$(echo "$COHORT" | grep -oE '"id": "[^"]+"' | head -1 | sed 's/.*"id": "\([^"]*\)"/\1/')
JCODE=$(echo "$COHORT" | grep -oE '"join_code": "[^"]+"' | head -1 | sed 's/.*"join_code": "\([^"]*\)"/\1/')
expect_eq "Join code length = 8" "$(echo -n "$JCODE" | wc -c)" "8"
expect_denied "Invalid code denied" "$(as $B authenticated "select public.join_cohort_by_code('ZZZZZZZZ');")"
as $B authenticated "select public.join_cohort_by_code('$JCODE');" >/dev/null
expect_denied "Student B cannot read teacher progress summary" "$(as $B authenticated "select public.get_cohort_progress_summary('$CID');")"
SUMMARY=$(as $A authenticated "select public.get_cohort_progress_summary('$CID');")
if echo "$SUMMARY" | grep -q "Learner 1" && ! echo "$SUMMARY" | grep -q "student@x.com"; then
  echo "PASS  Teacher summary pseudonymized (no email leaked)"; pass=$((pass+1))
else
  echo "FAIL  Teacher summary leak check -> $SUMMARY"; fail=$((fail+1))
fi

echo "=== 4. Hybrid RAG isolation ==="
admin "insert into public.knowledge_chunks(owner_id,source_type,source_ref,title,subject,content) values ('$A','note','private-a','Alice Private Force Note','physics','UniquePrivateNewtonToken');" >/dev/null
admin "insert into public.knowledge_chunks(owner_id,source_type,source_ref,title,subject,content) values (null,'curriculum','public-c','Public Force Note','physics','UniquePublicNewtonToken');" >/dev/null
expect_eq "B sees only public chunk (not A's private note)" "$(as $B authenticated "select count(*) from public.match_knowledge_chunks('UniquePrivateNewtonToken',null,5,null);")" "0"
expect_eq "B sees public curriculum chunk" "$(as $B authenticated "select count(*) from public.match_knowledge_chunks('UniquePublicNewtonToken',null,5,null);")" "1"

echo "=== 5. AI response flag queue & staff-only adjudication ==="
M=33333333-3333-3333-3333-333333333333
admin "insert into auth.users(id,email) values ('$M','mod@x.com') on conflict do nothing;" >/dev/null
admin "insert into public.user_roles(user_id,role) values ('$M','moderator') on conflict do nothing;" >/dev/null
expect_denied "B cannot insert ai_response_flags directly" "$(as $B authenticated "insert into public.ai_response_flags(user_id,reason,excerpt) values ('$B','inaccurate','hi');")"
FLAG_RES=$(as $B authenticated "select public.submit_ai_flag('inaccurate','Test AI excerpt','thread-1');")
FID=$(echo "$FLAG_RES" | grep -oE '"id": "[^"]+"' | head -1 | sed 's/.*"id": "\([^"]*\)"/\1/')
expect_denied "Student B cannot list full review queue" "$(as $B authenticated "select public.list_ai_flags(10);")"
expect_eq "Teacher A sees 0 of B's flags via RLS" "$(as $A authenticated "select count(*) from public.ai_response_flags;")" "0"
expect_eq "Moderator sees 1 open flag" "$(as $M authenticated "select jsonb_array_length(public.list_ai_flags(10));")" "1"
expect_eq "Moderator marks flag reviewed" "$(as $M authenticated "select (public.review_ai_flag('$FID','reviewed','Checked'))->>'status';")" "reviewed"

echo; echo "RESULT: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
