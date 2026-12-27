# AIBC 2026 Evidence Matrix — Domain 3 / Challenge 3.1: AI Teacher

> **Anti-hallucination disclosure:** This document strictly distinguishes `IMPLEMENTED`, `TESTED`, `MODEL_ESTIMATE`, `SYNTHETIC`, `PLANNED`, and `NOT_ESTABLISHED` items. Learnova AI is currently a **pre-revenue, pre-pilot** software submission. No customer revenue, LOIs, school contracts, or clinical/regulatory certifications are claimed.

## 1. Challenge Selection & Core Objective
- **Domain:** Domain 3 — LearnSphere AI
- **Challenge:** Challenge 3.1 — AI Teacher
- **Challenge objective:** Learning gains and inclusion; curriculum, minors' privacy, accessibility.
- **Core demonstration flow (180 seconds):** `Diagnosis → Lesson → Feedback → Progress`
- **Pricing tiers:** Starter Learner `$0` (`৳0`), Plus learner `$12/mo` / `$108/yr` (`৳1,200/mo` / `৳10,800/yr`), Pro learner `$20/mo` / `$180/yr` (`৳2,000/mo` / `৳18,000/yr`), School & Partner `Custom` (`1 USD = 100 BDT` display rate).

## 2. Challenge 3.1 Requirement Matrix (Weights Sum = 100%)

| Requirement | Weight | Status | Primary Evidence |
|---|---:|---|---|
| Multilingual adaptive tutoring (English, Bangla, Banglish) | 20% | `IMPLEMENTED` / `TESTED` | `src/lib/nova-prompts.ts`, `src/lib/moderation-rules.ts`, `src/routes/api/chat.ts`, `src/routes/api/voice.ts` |
| Grounded curriculum alignment & citations (NCTB + STEM + Phonics + Soroban) | 15% | `IMPLEMENTED` / `TESTED` | `src/lib/rag.server.ts` (11 chunks), `X-Learnova-Sources` header in `src/routes/api/chat.ts`, `supabase/migrations/20261219000100_data_lifecycle_and_rag.sql` |
| Diagnostic → Post-quiz mastery & learning-gain measurement | 15% | `IMPLEMENTED` / `TESTED` | `src/lib/mastery.ts` (Hake's normalized gain + delta), `listQuizAttempts` in `src/lib/learnova.functions.ts`, `src/routes/app.dashboard.tsx` |
| Assessment validity & anti-hallucination verification | 10% | `IMPLEMENTED` / `TESTED` | `src/lib/quiz-verify.ts` (second-opinion agreement filter), server-scored DB RPC `submit_quiz_attempt` |
| Minors' privacy, content safety & data rights | 15% | `IMPLEMENTED` / `TESTED` (consent log `PLANNED`) | `src/routes/app.privacy.tsx`, `src/lib/privacy.functions.ts` (`delete_my_learning_data`), `src/lib/pii-redact.ts`, `src/lib/moderation-rules.ts` (EN+BN 999 crisis reply), `src/lib/youtube-curated.ts` |
| Accessibility (WCAG basics) & mobile usability | 5% | `IMPLEMENTED` | Skip-to-content link & `#main-content` in `src/routes/app.tsx`, `prefers-reduced-motion` in `src/styles.css`, mobile bottom nav + More drawer |
| Security, reliability, CI & PII-free observability | 10% | `IMPLEMENTED` / `TESTED` | `.github/workflows/ci.yml`, `src/lib/ai-gateway.ts` (Groq ⇄ Gemini failover + key rotation), `src/lib/telemetry.server.ts` (p95, errors, token/cost estimate), hardened `/api/health` & `/api/admin/stats` |
| Commercial viability, pricing & USD 100M math | 10% | `MODEL_ESTIMATE` / `NOT_ESTABLISHED` | `src/lib/unit-economics.ts`, `src/routes/app.pricing.tsx`, `src/routes/docs.tsx#economics` |
| **Total** | **100%** | | |

## 3. FDE Extension Mapping (D / A / G)

### FDE-D — Domain & Problem Decomposition (max 30)
- **Beneficiaries:** Bangladeshi and global K–12 / early learners (ages 3–15+ plus SSC/HSC/intro coding), underserved Bangla/Banglish speakers lacking affordable 1:1 tutoring, and teachers/schools needing moderated video + assessment workflows.
- **Workflow:** `Diagnosis` (`/app/quiz` baseline) → `Lesson` (`/app/videos` distraction-free LearnTube + `/app/courses` + `/app/library`) → `Feedback` (`/app/chat` Socratic RAG + two-pass quiz verification + Code Lab error coach) → `Progress` (`/app/dashboard` pre/post mastery delta, 7-day XP, recommended next step).
- **Stakeholders:** Learner (core workspace), Staff Reviewer (`/app/review` teacher & video queue), Parent/Guardian (`/app/privacy` consent preferences & deletion controls), Institution (`/app/pricing` Custom tier).
- **Gap vs 30/30:** No field classroom pilot data or teacher interviews attached yet.

### FDE-A — AI & Adaptive Pedagogy Architecture (max 35)
- **Multi-provider resilience:** Groq-first ⇄ Gemini 2.5 Flash failover with key-pool rotation (`src/lib/ai-gateway.ts`), token/history budgets (`src/lib/ai-budget.ts`).
- **Deterministic vs AI boundaries:**
  - Deterministic: PII redaction, moderation rules, Bangla/Banglish detection, BM25 lexical RAG, XP caps/streaks (DB RPCs), quiz scoring (DB RPC), Hake learning gain, CSV formula-injection escaping, unit-economics formulas.
  - AI: Socratic chat/voice tutoring, quiz generation + independent verification pass, summarization/podcasts, draw-to-learn vision, C error explanation, LearnTube moderation classifier.
- **Evaluation harness:** `src/lib/__tests__/aibc-readiness.test.ts` (`SYNTHETIC` benchmark for prompt injection, EN+BN crisis replies, Bangla/Banglish/English fairness, PII redaction recall, top-1 RAG citation precision across 11 English & Bangla queries, mastery math, unit economics, telemetry math).
- **Gap vs 35/35:** `CORE_CURRICULUM_CHUNKS` is 11 baseline excerpts (full NCTB textbook vector ingestion requires embedding provider key + licensed content).

### FDE-G — Governance, Privacy, Operations & Scale (max 35)
- **Security & hygiene:** Dead `src/lib/demo-token.ts` removed; unsafe repo-root GitHub Pages workflow removed; `.github/workflows/ci.yml` runs `typecheck`, `test`, and `build`; `/api/health` and `/api/admin/stats` stripped of raw key-pool counts and recent logs; RLS enforces per-user isolation in Postgres.
- **Minors' privacy:** `/app/privacy` exposes JSON export, `delete_my_learning_data()` RPC deletion, active safeguard summary, and device-level guardian acknowledgment (`PLANNED`: server-enforced verifiable parental consent workflow before public minor onboarding).
- **Observability:** `src/lib/telemetry.server.ts` tracks requests, error count, success rate, avg & p95 latency, failover count, PII redactions, and `MODEL_ESTIMATE` token/cost figures with zero raw prompt storage.
- **USD 100M operational feasibility (Section 14.3):** Modeled honestly in `src/lib/unit-economics.ts` (`NOT_ESTABLISHED`). Monthly Plus (`$144/yr`) requires `694,445` paying learners; monthly Pro (`$240/yr`) requires `416,667`; blended B2C + institutional expansion is required for realistic distribution.

## 4. Honest Commercial Diagnostics (Separate from 300-pt Score)
- **Revenue Reliability:** `R1` (Hypothetical / pre-revenue pricing model; no verified sales, LOIs, or paid pilots yet).
- **Current Verified Annual Revenue:** `$0`.
- **Feasibility Status:** `NOT_ESTABLISHED`.
- **Next Validation Experiments:**
  1. Run a 4-week supervised pilot with 2–3 classrooms (target: N ≥ 60 learners) measuring baseline vs post-quiz Hake gain and weekly retention.
  2. Interview 15–20 parents/school heads in Bangladesh on willingness to pay at `৳1,200/mo` (`$12`), `৳2,000/mo` (`$20`), and annual/school contracts.
  3. Wire payment gateway (bKash / SSLCommerz / Stripe) after pilot pricing validation and capture actual Groq/Gemini invoice cost-to-serve per active learner.

## 5. Known Technical Gaps & Production Checklist
1. Configure production env vars: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY` / `GEMINI_API_KEY`, `YOUTUBE_API_KEY`.
2. Enable Supabase anonymous sign-ins (or email/OAuth onboarding) and apply migrations through `20261219000100_data_lifecycle_and_rag.sql`.
3. Implement server-side verifiable parental consent table & audit log before public under-13 launch.
4. Persist `ai_telemetry_events` from Node server to Postgres asynchronously (ring buffer currently resets on process restart).
5. Replace synthetic RAG evaluation with an expert-adjudicated Bangla/English teacher benchmark.
