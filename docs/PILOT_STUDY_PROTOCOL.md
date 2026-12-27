# Learnova AI — Pilot Study, Validation & Evidence Collection Protocol

> **Why this file exists:** Under AIBC 2026 Master Judging & FDE Framework v4.0, code alone **cannot** push scores past ~65–72/100. Breaking **≥90%** across `A`, `B`, `H`, `C`, `FINAL /300`, and `CGRS` requires **real, independently verifiable external evidence**. Never fabricate any metric below — fill in only measured observations with timestamps and redacted source records.

---

## 1. Apply Database Migrations & Verify Live Stack
1. Apply additive migrations in order on your Supabase project:
   - `supabase/migrations/20261219000100_data_lifecycle_and_rag.sql`
   - `supabase/migrations/20261227000100_guardian_consent.sql`
   - `supabase/migrations/20261227000200_cohorts_and_consent_otp.sql`
   - `supabase/migrations/20261227000300_hybrid_rag_rpc.sql`
   - `supabase/migrations/20261227000400_ai_response_flags.sql`
2. Seed the 18 original syllabus chunks into Postgres (`npm run seed:curriculum -- --dry-run` first, then run with `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`).
3. Run DB security tests: `npm run test:db` (includes `cohorts_consent_tests.sh`; archive console output).
3. Configure production env vars for verified adult email OTP:
   - `RESEND_API_KEY`
   - `GUARDIAN_EMAIL_FROM` (verified sender domain)
4. Verify `/api/health` returns `status: "ok"`, `versions.ragCorpusVersion: "nctb-core-v1.2"`, and `capabilities.supabaseConfigured: true`.

---

## 2. 4-Week Supervised Classroom Pilot (`N ≥ 60` Learners, Target `A1/A3 ≥ 18/20`)
- **Cohort setup:** Use `/app/cohorts` to create 2–3 class cohorts (`Class 8–10 Math/Physics/Bangla`, 20–30 students each). Teachers see only pseudonymized labels (`Learner 1`, `Learner 2`, …).
- **Mandatory pre-pilot consent:** Collect signed parent/guardian consent (or verified email OTP inside `/app/privacy`) for **every** student under 18 before enrollment.
- **Comparison arm (optional but gold-standard):** Compare Learnova Socratic + verified quizzes against a control study arm (textbook/worksheet or generic chatbot baseline).
- **Measurement schedule:**
  - Day 1: 10-question diagnostic pre-test (`Topic A` + `Topic B`) inside `/app/quiz`.
  - Weeks 1–4: ≥3 sessions/week (`Watch Lesson → Chat with Nova → Retake Quiz`).
  - Day 28: Matched post-test (same difficulty, non-identical items).
- **Metric formula (matches `src/lib/mastery.ts`):**
  - Hake's normalized gain: `g = (post% - pre%) / (100 - pre%)`
  - Record: sample size `N`, completion/attrition rate, mean `pre%`, mean `post%`, median/mean `g`, p-value / 95% CI, and teacher-graded accuracy check on 50 sampled AI responses.
- **Archive artifact:** Export pseudonymized cohort CSV from `/app/cohorts` (no names, emails, or chat text).

---

## 3. Parent & School Consent Form Template (Summary — Have Local Counsel Review)
- **Organization / Pilot Lead:** ___________________
- **Duration:** 4 weeks (Dates: ________ to ________)
- **Data collected:** Pseudonymized quiz scores, XP streak, time-on-task; PII redacted before AI API calls; zero ads; zero third-party ad tracking.
- **Right to export / delete:** Guardian may export JSON or permanently erase learning history anytime via `/app/privacy`.
- **Adult Guardian Name & Signature / Email OTP Verified At:** ___________________

---

## 4. WTP Interviews, School LOIs & Commercial Evidence (Target `A3/G6/CGRS ≥ 90`)
- Conduct **15–20 structured interviews** (parents, tutoring centers, school principals):
  1. How do you currently pay for tutoring/edtech in BDT per month?
  2. Would you try a **14-day pilot** at `$12/mo` (`৳1,200/mo` Plus) or `$20/mo` (`৳2,000/mo` Pro) or school bulk license (`Custom`)?
  3. What single blocker prevents paying today (curriculum alignment, safety, Bangla accuracy, device access)?
- Collect **2–3 signed School Pilot LOIs** stating: school name, student count, pilot dates, success threshold, and proposed post-pilot ACV (even conditional).
- Track **real billed cloud & AI invoices** (Groq, Gemini, Supabase, Vercel) for 30 days → compute actual `cost / DAU` and `Gross Margin %` to replace `MODEL_ESTIMATE`.

---

## 5. Technical Verification: Load Test, Accessibility & Security
1. **Load test (do NOT claim executed until run):**
   ```bash
   k6 run -e BASE_URL=https://YOUR_VERCEL_DOMAIN scripts/loadtest-k6.js --summary-export=loadtest-summary.json
   ```
   Target thresholds: `http_req_failed < 2%`, `p(95) < 2500ms`.
2. **Automated eval regression:**
   ```bash
   npm run eval:rag
   ```
3. **Formal WCAG 2.2 AA check:** Run axe DevTools / Lighthouse Accessibility on `/`, `/docs`, `/app/chat`, `/app/quiz`, `/app/privacy`, `/app/cohorts`; test keyboard-only tab order + NVDA/VoiceOver screen-reader pass; log and fix any contrast or focus defects.
4. **Incident & DR drill:** Document one timed rollback rehearsal of a test migration (`supabase/migrations/20261227000200_cohorts_and_consent_otp.sql` rollback SQL comment) and archive timestamped log.

---

## 6. Timestamped 180s Demo Video Checklist (Target `A5 ≥ 18/20`)
Follow `docs/DEMO_180S_SCRIPT.md` strictly (≤ `3:00` total, live deployed URL, visible system clock or commit hash):
- `0:00–0:25`: Bilingual K–12 problem + who pays (students/parents/schools).
- `0:25–0:55`: **Diagnosis** — generate a quiz in `/app/quiz`, highlight `2nd-pass verified` badge.
- `0:55–1:25`: **Lesson** — click `Watch Lesson` to curated safe LearnTube (`youtube-nocookie.com`).
- `1:25–2:00`: **Feedback** — ask Nova in Bangla/Banglish in `/app/chat`, show live `X-Learnova-Sources` RAG citation chips + PII redaction demo.
- `2:00–2:30`: **Progress & Teacher Control** — `/app/dashboard` Hake gain + `/app/cohorts` pseudonymized CSV export + `/app/privacy` consent/delete controls.
- `2:30–3:00`: Honest limitations, real pilot results (or pre-pilot disclosure), pricing (`$0 / $12 / $20 / Custom`), and next 90-day milestones.
