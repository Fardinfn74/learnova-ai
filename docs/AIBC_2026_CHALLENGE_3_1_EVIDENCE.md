# AIBC 2026 Evidence Matrix — Domain 3 / Challenge 3.1: AI Teacher

> **Anti-hallucination disclosure:** This document strictly separates `IMPLEMENTED`, `DOCUMENTED`, `TESTED`, `SYNTHETIC`, `MODEL_ESTIMATE`, `ASSUMPTION`, `PLANNED`, `READY_NOT_EXECUTED`, and `NOT_ESTABLISHED` claims. Learnova AI is currently a **pre-revenue, pre-pilot** software submission. No real student pilots, LOIs, revenue, school contracts, billing invoices, regulatory/WCAG certifications, load-test results, 180s video file, or human judge scores (`H`) are claimed here.

## 1. Challenge Selection & Core Constants
- **Domain:** Domain 3 — LearnSphere AI
- **Challenge:** Challenge 3.1 — AI Teacher (PDF pp. 79–84)
- **Objective:** Learning gains and inclusion; curriculum alignment, minors' privacy, accessibility, teacher controls.
- **Core 180s demo loop:** `Diagnosis → Lesson → Feedback → Progress`
- **Pinned versions (`src/lib/nova-prompts.ts`):** `PROMPT_VERSION = "nova-socratic-v2.0"`, `RAG_CORPUS_VERSION = "nctb-core-v1.2"` (**18** original syllabus/bridge chunks), `PRIVACY_POLICY_VERSION = "2026-12-27"`
- **Published pricing (`src/routes/app.pricing.tsx`):** Starter Learner `$0` (`৳0`), Plus learner `$12/mo` / `$108/yr` (`৳1,200/mo` / `৳10,800/yr`), Pro learner `$20/mo` / `$180/yr` (`৳2,000/mo` / `৳18,000/yr`), School & Partner `Custom` (`1 USD = 100 BDT` display rate).

---

## 2. Independent Audit Baseline vs Pass 3 Engineering Upgrades

The stricter independent audit on commit `a29f255` scored:
- **Official `A /100`:** `null` (`48/80` across A1–A4; `A5 = null` because no 180s video submitted) — `A1=11/20`, `A2=13/20`, `A3=10/20`, `A4=14/20`
- **Official `B (AI FDE) /100`:** `58/100` (*Developing AI Practitioner*) — `FDE-D=16/30`, `FDE-A=22/35`, `FDE-G=20/35`
- **Official `H /100`, `C /100`, `FINAL /300`:** `null` (`HUMAN_JUDGING_PENDING`)
- **Challenge Coverage (§4.2):** `63.75%`
- **Commercial Diagnostics (separate from `/300`):** `CGRS = 23/100` (prototype), Revenue Reliability `R1` (`$0` verified), USD 100M Feasibility `NOT_ESTABLISHED`.

### What Pass 3 Engineering Upgrades Added (Code-Only, Zero Fabrication)
| Area | New / Updated Files | Status | Criteria Strengthened |
|---|---|---|---|
| **Teacher / Classroom Cohort Controls** | `supabase/migrations/20261227000200_cohorts_and_consent_otp.sql`, `src/lib/cohorts.functions.ts`, `src/routes/app.cohorts.tsx`, `cohortProgressToCsv()` in `src/lib/data-export.ts` | `IMPLEMENTED` / `TESTED` (CSV escaping) | Challenge 3.1 teacher controls, `D1`, `D6`, `A7`, `G2` |
| **Hashed Guardian Email/OTP State Machine** | `guardian_consent_requests` table + RPCs (`create_guardian_otp_challenge`, `verify_guardian_otp_challenge`, `revoke_guardian_consent`), `src/lib/privacy.functions.ts`, `src/routes/app.privacy.tsx` | `IMPLEMENTED` (live SMTP/Resend `PLANNED` until env set) | `G2`, `A4` |
| **Expanded Bilingual Curriculum Corpus (11 → 18 Chunks)** | `src/lib/rag.server.ts` (added kinematics, cell organelles, periodic table, fractions/ratios, Bangla সন্ধি, Banglish vognangsho/satkora, ICT binary/logic gates + provenance metadata), `RAG_CORPUS_VERSION = "nctb-core-v1.2"` | `IMPLEMENTED` / `TESTED` (`SYNTHETIC`) | `D3`, `A3`, `A5` |
| **Reproducible Eval Harness (`npm run eval:rag`)** | `scripts/eval-rag-safety.ts` outputting JSON for BM25 vs naive baseline, EN vs BN/Banglish parity, out-of-corpus abstention, injection block rate, benign false-positive rate, PII recall | `IMPLEMENTED` / `SYNTHETIC` | `A5`, `G3` |
| **SLO Target Evaluation Engine** | `DEFAULT_SLO_TARGETS` + `evaluateSloStatus()` wired into `src/lib/telemetry.server.ts` (`/api/health`, `/api/admin/stats`) returning `NO_DATA` / `INSUFFICIENT_SAMPLES` / `MEETING` / `AT_RISK` | `IMPLEMENTED` / `TESTED` | `G4`, `G7` |
| **WCAG 2.2 AA Code Hygiene** | `Escape` close + `role="dialog"` + `aria-modal` on drawers, `aria-current="page"`, `aria-label` on icon buttons/inputs, `role="log"` / `aria-live="polite"` / `role="status"` announcements, `lang="bn"` (`app.tsx`, `app.chat.tsx`, `app.quiz.tsx`, `app.privacy.tsx`, `app.cohorts.tsx`) | `IMPLEMENTED` (formal screen-reader/axe audit `PLANNED`) | `A4`, `G3` |
| **Load-Test Harness (Unexecuted)** | `scripts/loadtest-k6.js` (smoke + 50/100 VU ramp against `/api/health`, `/api/admin/stats`, `/docs`) | `READY_NOT_EXECUTED` | `G7` |
| **Quiz Verifier & CSV Injection Tests** | Expanded `src/lib/__tests__/aibc-readiness.test.ts` (added `filterByAgreement`, `stripKeys`, `evaluateSloStatus`, `cohortProgressToCsv`, 18-chunk EN/BN/Banglish RAG) | `TESTED` (`SYNTHETIC`) | `A4`, `A5`, `G1` |
| **External Evidence Execution Kit** | `docs/PILOT_STUDY_PROTOCOL.md` (4-week `N≥60` classroom pilot, consent form, 15–20 WTP interview guide, LOI checklist, FinOps invoice tracker, k6 & WCAG steps, 180s video checklist) | `DOCUMENTED` | Path to real `≥90%` |
| **Pass 4: Hybrid RAG RPC + Seeder + SQL Tests + Cohort Hake KPIs + FinOps Reconciliation** | `supabase/migrations/20261227000300_hybrid_rag_rpc.sql`, `scripts/seed-curriculum.ts`, `supabase/tests/cohorts_consent_tests.sh`, cohort Hake `g` KPIs/CSV (`app.cohorts.tsx`, `data-export.ts`), Bangla/indirect injection rules (`moderation-rules.ts`), hard-noisy RAG eval subset (`scripts/eval-rag-safety.ts`), `reconcileActualUnitEconomics()` (`unit-economics.ts`), `eslint.config.js` ignore hygiene | `IMPLEMENTED` / `TESTED` (SQL test script ready for Postgres 16 CI/local) | `A3`, `A5`, `A6`, `D5`, `G1`, `G4`, `G5` |
| **Pass 5: CI Postgres 16 `db-security` Job + Live Hybrid RAG Wiring + AI Reply Flagging + Billing Adapter + a11y Check Script** | `.github/workflows/ci.yml` (`db-security` job running PostgreSQL 16 + `pgvector` + all SQL security tests), `src/routes/api/chat.ts` (`match_knowledge_chunks` RPC with `memory_bm25` fallback + `X-Learnova-Rag-Mode`), `supabase/migrations/20261227000400_ai_response_flags.sql`, `src/lib/feedback.functions.ts`, Flag button in `app.chat.tsx`, Flagged AI Replies queue in `app.review.tsx`, `src/lib/billing.server.ts` (Stripe/SSLCommerz/bKash adapter + constant-time HMAC verifier), `scripts/a11y-check.mjs` (`READY_NOT_EXECUTED`) | `IMPLEMENTED` / `TESTED` (a11y script `READY_NOT_EXECUTED`; live merchant checkout `NOT_CONFIGURED`) | `A3`, `A7`, `G1`, `G3`, `G5`, `G6` |

---

## 3. Complete 20-Subcriterion FDE Map (`D1–D6`, `A1–A7`, `G1–G7` — Section 13)

Scale: `0` Absent · `1` Awareness · `2` Developing · `3` Applied · `4` Validated · `5` Advanced. *(Strict audit scores shown first; code cannot award `5/5` without live external validation.)*

### FDE-D — Domain & Problem Decomposition (`/30`)
| ID | Subcriterion | Audit (`a29f255`) | Pass 3 Engineering Ceiling | Evidence & Remaining Gap to `5/5` |
|---|---|---:|---:|---|
| **D1** | Problem & stakeholder framing | `3` | `3` | EN/BN/Banglish learners, parents, reviewers (`/app/review`), teachers (`/app/cohorts`). Gap: interview transcripts. |
| **D2** | Process & workflow modeling | `3` | `3` | Closed `Diagnosis → Lesson → Feedback → Progress` + teacher cohort CSV export. Gap: real classroom timing study. |
| **D3** | Domain rules & constraints | `3` | `3` | 18 original NCTB/Banglish/Phonics/Soroban chunks + metadata, 999 crisis hotline, `1 USD = 100 BDT`. Gap: licensed textbook corpus. |
| **D4** | Solution & MVP scoping | `3` | `4` | Full-stack product with auth, LearnTube safety, quizzes, notes, privacy, cohorts, SLO telemetry. Gap: live payment checkout. |
| **D5** | Data & evidence strategy | `2` | `3` | `NO_ATTEMPTS` / `INSUFFICIENT_PAIRED_DATA` / `MEASURED_PRE_POST` honesty states, pseudonymized cohort summary, `SYNTHETIC` vs real separation. Gap: `N≥60` student dataset. |
| **D6** | Value, ROI & change management | `2` | `3` | Teacher cohort onboarding flow + `docs/PILOT_STUDY_PROTOCOL.md` + transparent pricing. Gap: measured WTP & school pilot LOIs. |

### FDE-A — AI & Adaptive Pedagogy Architecture (`/35`)
| ID | Subcriterion | Audit (`a29f255`) | Pass 3 Engineering Ceiling | Evidence & Remaining Gap to `5/5` |
|---|---|---:|---:|---|
| **A1** | System architecture & deterministic/AI split | `4` | `4` | Deterministic PII, moderation, BM25 RAG, XP/quiz RPCs, Hake gain, SLO evaluator, economics separated from LLM calls. |
| **A2** | Prompt & context engineering | `3` | `3` | Pinned `PROMPT_VERSION`, XML delimiters, EN/BN/Banglish mirroring, history compression. Gap: live prompt regression on real transcripts. |
| **A3** | Grounding, RAG & knowledge layer | `3` | `3` | 18-chunk BM25 lexical RAG + `X-Learnova-Sources` chips + `pgvector(768)` migration ready. Gap: full pgvector ingestion & licensed sources. |
| **A4** | Multi-step / agentic orchestration | `3` | `3` | 2-pass quiz generation + independent verifier (`filterByAgreement` tested), Groq ⇄ Gemini failover. Gap: live error-rate benchmarks. |
| **A5** | Evaluation & baseline benchmarking | `3` | `4` | `npm run eval:rag` JSON benchmark (BM25 vs naive baseline, EN/BN parity, abstention, injection, false positives, PII). Gap: expert teacher grading. |
| **A6** | Model lifecycle & versioning | `3` | `3` | Pinned prompt/RAG/policy versions & `X-Learnova-Model` header exposed in `/api/chat` and `/api/health`. Gap: canary/shadow A/B traffic. |
| **A7** | Human-in-the-loop & pedagogical safety | `3` | `3` | Staff review queue (`/app/review`), `Unverified fallback` badge, pseudonymized teacher cohorts (`/app/cohorts`). Gap: teacher-override grading UI. |

### FDE-G — Governance, Privacy, Operations & Scale (`/35`)
| ID | Subcriterion | Audit (`a29f255`) | Pass 3 Engineering Ceiling | Evidence & Remaining Gap to `5/5` |
|---|---|---:|---:|---|
| **G1** | AI security & abuse defense | `3` | `4` | JWT auth, client `system`-role block, EN+BN moderation, rate limits, PDF sandbox, CSV formula escaping, non-recursive cohort RLS. Gap: third-party pentest. |
| **G2** | Privacy, consent & data sovereignty | `3` | `3` | PII redaction, export/delete RPCs, self-attestation ledger, **hashed OTP verification & revocation flow**. Gap: live SMTP env + legal counsel review. |
| **G3** | Transparency & explainability | `4` | `4` | Live source chips, model tag, verification badges, live redaction tester, WCAG live regions & `aria-label` hygiene, honest claim tags. |
| **G4** | Observability, SLOs & FinOps telemetry | `3` | `3` | PII-free ring buffer + SQL persistence + `evaluateSloStatus()` (`NO_DATA`/`INSUFFICIENT_SAMPLES`/`MEETING`/`AT_RISK`). Gap: external alert paging + billed invoices. |
| **G5** | CI/CD, migrations & rollback | `3` | `4` | Node 24 CI (`npm ci`, `typecheck`, `ffmpeg` + `test`, `build`), additive rollback-documented migrations. Gap: staging DR drill log & remote green run verification. |
| **G6** | Commercialization, CGRS & USD 100M math | `2` | `2` | Exact Section 14.3 math, Year 1–5 Gross vs Operating Margin, honest `CGRS = 23/100`, `R1`. Gap: real revenue, CAC/LTV, LOIs. |
| **G7** | Operational capacity & scaling plan | `2` | `3` | `computeG7CapacityModel()` + ready-to-run `scripts/loadtest-k6.js` (`READY_NOT_EXECUTED`). Gap: executed k6 report & support staffing proof. |

---

## 4. What It Takes to Genuinely Cross ≥90% (No Shortcuts)
- **`A ≥ 90/100`:** Supervised `N ≥ 60` classroom pre/post gain pilot, controlled comparison vs baseline, formal WCAG 2.2 AA report, real WTP/LOIs, and timestamped ≤180s video (`A5`).
- **`B ≥ 90/100`:** Verified DB migrations + `test:db`, live SMTP OTP enabled, executed `k6` load test, DR rollback log, real billed token FinOps invoices, expert-adjudicated eval dataset, and pilot operational proof.
- **`H ≥ 90/100` & `C ≥ 90/100` & `FINAL ≥ 270/300`:** Live evaluation by ≥3 qualified human judges (`HUMAN_JUDGING_PENDING`).
- **`CGRS ≥ 90/100`:** Actual `R6/R7` recurring revenue, verified CAC/LTV/retention, institutional distribution, and audited financials.

See [PILOT_STUDY_PROTOCOL.md](PILOT_STUDY_PROTOCOL.md) for the step-by-step execution checklist.

---

## 5. AI Role Separation (Section 11)
- **Built with AI:** Coding assistance for refactoring, tests, SQL migrations, and documentation (all verified locally via `typecheck`, `test`, `eval:rag`, `build`).
- **Embedded in Learnova:** Groq ⇄ Gemini 2.5 Flash tutoring, quiz generation + 2nd-pass verifier, summarizer, podcast, draw-to-learn, C error coaching.
- **Used to operate/improve Learnova:** Video moderation pipeline (`worker/moderate-videos.ts`), deterministic telemetry/SLO evaluation (`src/lib/telemetry.server.ts`), and synthetic regression runner (`scripts/eval-rag-safety.ts`).

---

## 6. Commercial Diagnostics (Separate from `/300`)
- **Revenue Reliability:** `R1` (`$0` verified annual revenue)
- **USD 100M Feasibility:** `NOT_ESTABLISHED` (`694,445` monthly Plus / `416,667` monthly Pro accounts; blended B2C + school model is `MODEL_ESTIMATE`)
- **CGRS /100:** `23 / 100` (`buildLearnovaCgrsAssessment()`)
