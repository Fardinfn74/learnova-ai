# AIBC 2026 Evidence Matrix — Domain 3 / Challenge 3.1: AI Teacher

> **Anti-hallucination disclosure:** This document strictly distinguishes `IMPLEMENTED`, `DEMONSTRATED`, `DOCUMENTED`, `TESTED`, `SYNTHETIC`, `MODEL_ESTIMATE`, `ASSUMPTION`, `PLANNED`, and `NOT_ESTABLISHED` claims. Learnova AI is currently a **pre-revenue, pre-pilot** software submission. No customer revenue, LOIs, school contracts, clinical/regulatory approvals, or unverified individual credentials are claimed.

## 1. Challenge Selection & Core Constants
- **Domain:** Domain 3 — LearnSphere AI
- **Challenge:** Challenge 3.1 — AI Teacher (PDF pp. 79–84)
- **Objective:** Learning gains and inclusion; curriculum alignment, minors' privacy, accessibility.
- **Core 180s demo loop:** `Diagnosis → Lesson → Feedback → Progress`
- **Pinned versions (`src/lib/nova-prompts.ts`):** `PROMPT_VERSION = "nova-socratic-v2.0"`, `RAG_CORPUS_VERSION = "nctb-core-v1.1"`, `PRIVACY_POLICY_VERSION = "2026-12-27"`
- **Published pricing (`src/routes/app.pricing.tsx`):** Starter Learner `$0` (`৳0`), Plus learner `$12/mo` / `$108/yr` (`৳1,200/mo` / `৳10,800/yr`), Pro learner `$20/mo` / `$180/yr` (`৳2,000/mo` / `৳18,000/yr`), School & Partner `Custom` (`1 USD = 100 BDT` display rate).

---

## 2. Core Judging Rubric (`A /100` — A1–A5, 4 Checkpoints Each)

| Criterion | Self-Audit Anchor (out of 20) | Checkpoints (`0–5` diagnostic) | Supporting Evidence | Gap / Why Next Higher Anchor Is Not Yet Met |
|---|---:|---|---|---|
| **A1 — Relevance** | `15` (target; `10–15` range) | Problem clarity `4`, Beneficiary fit `4`, Workflow fit `4`, Field validation `1` | Multilingual K–12 EN/BN/Banglish gap, LearnTube safety, minors' privacy controls (`/app/privacy`), `supabase/migrations/20261227000100_guardian_consent.sql` | Anchor `20` requires documented classroom pilot demand, teacher interviews, and real retention metrics (`NOT_ESTABLISHED`). |
| **A2 — Creativity** | `15` | Novel workflow `4`, Differentiation `4`, Safety-first design `4`, Moat proof `1` | Combined Socratic Bangla/Banglish tutor + visible `X-Learnova-Sources` RAG chips in `/app/chat` + 2nd-pass quiz verification badge + anti-brainrot LearnTube + Soroban/Phonics + C Code Lab | Anchor `20` requires proprietary validated pedagogy/data moat and measurable advantage vs existing tutors. |
| **A3 — Validity** | `15` | Architecture `4`, Baseline eval `4`, Security/privacy `4`, Field outcome validity `1` | `src/lib/__tests__/aibc-readiness.test.ts` compares BM25 RAG vs `naiveKeywordRetrieve` baseline (`MRR = 1.0`, `0` out-of-corpus hallucinations), PII redaction, EN/BN safety + benign-academic false-positive checks, client `system`-role rejection, server-scored quiz/XP RPCs, Hake gain | Anchor `20` requires expert-adjudicated real learner dataset, measured pre/post classroom gain, and live production load/SLO validation. |
| **A4 — Usability** | `15` | End-to-end UX `4`, Accessibility `3`, Bilingual polish `4`, User-tested usability `1` | Closed-loop buttons post-quiz (`Watch Lesson`, `Ask Nova About Mistakes`, `View Mastery Progress`, `Retake Same Topic`), skip-to-content link & `#main-content`, `prefers-reduced-motion`, mobile drawer/bottom nav, live header citations in `/app/chat` | Anchor `20` requires formal WCAG 2.2 AA audit (screen-reader/contrast report) and moderated usability testing with students/parents. |
| **A5 — Presentation** | `15` (pre-recording) | Problem/value `4`, Demo script & live loop `3`, Honest evidence/limits `4`, Business/comms `3` | `docs/DEMO_180S_SCRIPT.md` (`180s`, `COMPLIANT` plan), `/docs#economics` honest `MODEL_ESTIMATE` & `CGRS`, explicit limitations disclosures | Actual recorded 180s video file is `PLANNED` (not verified inside repo); presenter delivery scored live by judges. |

> Note: Checkpoint scores (`0–5`) are self-diagnostic estimates to surface gaps — **never** official judge awards. `C = (A + H) / 2` depends on the live presentation/pitch score `H` (`NOT_ESTABLISHED`).

---

## 3. Complete 20-Subcriterion FDE Extension Map (`D1–D6`, `A1–A7`, `G1–G7` — Section 13 Anchors)

Anchor scale: `0` Absent · `1` Awareness · `2` Developing · `3` Applied · `4` Validated · `5` Advanced.

### FDE-D — Domain & Problem Decomposition (`/30`)

| ID | Subcriterion | Self-Audit (`0–5`) | Anchor | Concrete Evidence & Honest Gap |
|---|---|---:|---|---|
| **D1** | Problem & stakeholder framing | `3` | Applied | Clear EN/BN/Banglish K–12 learner, parent, teacher/reviewer (`/app/review`), and school buyers (`docs/DEMO_180S_SCRIPT.md`). Gap: no interview transcripts. |
| **D2** | Process & workflow modeling | `3` | Applied | Closed `Diagnosis → Lesson → Feedback → Progress` workflow wired end-to-end across `/app/quiz`, `/app/videos`, `/app/chat`, `/app/dashboard`. Gap: no BPMN timing study. |
| **D3** | Domain rules & constraints | `3` | Applied | NCTB syllabus excerpts (`CORE_CURRICULUM_CHUNKS`), age-3–10 helper prompt, Bangladesh 999 crisis hotline, `1 USD = 100 BDT` pricing rules. Gap: full NCTB licensing pending. |
| **D4** | Solution & MVP scoping | `4` | Validated | Working full-stack product with real auth, quizzes, notes/PDF.js, LearnTube guardrails, privacy controls, and deterministic fallback paths. Gap: live billing deferred. |
| **D5** | Data & evidence strategy | `3` | Applied | Explicit `NO_ATTEMPTS` / `INSUFFICIENT_PAIRED_DATA` / `MEASURED_PRE_POST` honesty states in `src/lib/mastery.ts`, `ai_telemetry_events` schema, PII-free export. Gap: zero real student cohort data yet. |
| **D6** | Value, ROI & change management | `2` | Developing | Transparent pricing & Section 14.3 model in `src/lib/unit-economics.ts`. Gap: no school onboarding playbook or measured willingness-to-pay. |

### FDE-A — AI & Adaptive Pedagogy Architecture (`/35`)

| ID | Subcriterion | Self-Audit (`0–5`) | Anchor | Concrete Evidence & Honest Gap |
|---|---|---:|---|---|
| **A1** | System architecture & deterministic/AI split | `4` | Validated | Deterministic guards (PII, moderation, RAG, XP/quiz RPCs, Hake gain, FX/economics) cleanly separated from LLM generation (`src/lib/ai-gateway.ts`). |
| **A2** | Prompt & context engineering | `3` | Applied | Pinned `PROMPT_VERSION = "nova-socratic-v2.0"`, untrusted `<material>` delimiters, language mirroring (EN/BN/Banglish), history compression (`src/lib/ai-budget.ts`). |
| **A3** | Grounding, RAG & knowledge layer | `3` | Applied | 11-chunk BM25 lexical RAG (`src/lib/rag.server.ts`), live `X-Learnova-Sources` chips in `/app/chat`, `pgvector(768)` migration ready. Gap: licensed full-textbook embeddings pending. |
| **A4** | Multi-step / agentic orchestration | `3` | Applied | Two-pass quiz generation + independent verifier (`src/lib/quiz-verify.ts`) surfaced in `/app/quiz` UI badge; Groq ⇄ Gemini failover chain + key rotation. |
| **A5** | Evaluation & baseline benchmarking | `4` | Validated | Automated Vitest suite compares BM25 vs `naiveKeywordRetrieve` baseline (`MRR=1.0`, zero false citations on out-of-corpus queries), safety/injection EN+BN, benign academic false-positive checks, PII recall (`SYNTHETIC`). Gap: human teacher grading pending. |
| **A6** | Model lifecycle & versioning | `3` | Applied | Pinned `PROMPT_VERSION`, `RAG_CORPUS_VERSION`, `PRIVACY_POLICY_VERSION`, and `X-Learnova-Model` exposed in `/api/chat` and `/api/health`. Gap: automated A/B canary eval pipeline pending. |
| **A7** | Human-in-the-loop & pedagogical safety | `3` | Applied | Staff review queue (`/app/review`), LearnTube guardrail inspector, transparent `Unverified fallback` quiz badge, guardian self-attestation controls (`/app/privacy`). Gap: teacher-override grading UI pending. |

### FDE-G — Governance, Privacy, Operations & Scale (`/35`)

| ID | Subcriterion | Self-Audit (`0–5`) | Anchor | Concrete Evidence & Honest Gap |
|---|---|---:|---|---|
| **G1** | AI security & abuse defense | `4` | Validated | JWT-only auth (`demo-token.ts` removed), client `system`-role rejection, EN+BN prompt-injection/distress filters, rate limits, PDF.js `isEvalSupported: false`, CSV formula escaping, RLS. |
| **G2** | Privacy, consent & data sovereignty | `3` | Applied | Local PII redaction before LLM calls, JSON export + `delete_my_learning_data()` RPC, additive `guardian_consents` migration + RPC (`20261227000100_guardian_consent.sql`). Gap: adult email/OTP verification `PLANNED`. |
| **G3** | Transparency & explainability | `4` | Validated | Live RAG source chips & provider tag in `/app/chat`, quiz 2nd-pass verification badge, `/docs#privacy` live redaction tester, explicit claim tags everywhere. |
| **G4** | Observability, SLOs & FinOps telemetry | `3` | Applied | `src/lib/telemetry.server.ts` tracks errors, success rate, avg/p95 latency, failovers, PII redactions, `MODEL_ESTIMATE` tokens/cost, plus non-blocking SQL persistence to `ai_telemetry_events`. Gap: external alert routing/dashboards pending. |
| **G5** | CI/CD, migrations & rollback | `4` | Validated | `.github/workflows/ci.yml` (`npm ci`, `typecheck`, `test`, `build`), unsafe static Pages workflow deleted, additive migrations with documented rollback SQL. Gap: staging environment canary pending. |
| **G6** | Commercialization, CGRS & USD 100M math | `3` | Applied | Exact Section 14.3 math, Year 1–5 projection separating **Gross Margin vs Operating Profit**, churn modeling, and honest `CGRS` (`23/100`, `R1`, `NOT_ESTABLISHED`). Gap: zero revenue/LOIs. |
| **G7** | Operational capacity & scaling plan | `2` | Developing | `computeG7CapacityModel()` (DAU, peak concurrency, daily tokens, `1:2,500` support staff ratio, 2.5% payment fee estimate) surfaced on `/docs#economics`. Gap: load testing (`k6`/Locust) not yet run. |

---

## 4. Explicit AI Role Separation (Section 11, p. 342)

- **AI used to *build* Learnova:** Coding assistance / authoring support for architecture refactoring, automated tests, and documentation (all code verified locally via `npm run build`, `npm test`, `npm run typecheck`).
- **AI *embedded in* Learnova (runtime product):**
  - Groq-first ⇄ Gemini 2.5 Flash tutoring (`src/routes/api/chat.ts`, `src/routes/api/voice.ts`), quiz generation + independent verification pass (`src/lib/learn-ai.functions.ts`), notes/podcast summarization, draw-to-learn vision, C error coaching.
- **AI used to *operate / improve* Learnova:** Video moderation pipeline (`src/lib/video-moderation.ts`, standalone Whisper + Gemini vision worker) and automated safety/eval harnesses (`src/lib/__tests__/aibc-readiness.test.ts`). Deterministic telemetry (`src/lib/telemetry.server.ts`) monitors latency, errors, failovers, and PII scrubbing without sending raw prompts to an AI judge.

---

## 5. Section 13 Verified Skills Inventory (16 Skills — Repository-Evidenced Only)

> *Note:* Table reflects capabilities demonstrably evidenced in repository code/artifacts — **not** unverified personal certifications or years of experience.

| # | Skill Area | Repo Status | Primary Code/Doc Evidence |
|---:|---|---|---|
| 1 | Domain analysis | `DOCUMENTED` / `IMPLEMENTED` | Challenge 3.1 EN/BN/Banglish K–12 scope & NCTB excerpts |
| 2 | Process modeling | `IMPLEMENTED` | `Diagnosis → Lesson → Feedback → Progress` route flow |
| 3 | AI product engineering | `IMPLEMENTED` | Full-stack TanStack Start + Vercel AI SDK multi-mode workspace |
| 4 | Prompt & context engineering | `IMPLEMENTED` | `src/lib/nova-prompts.ts`, `src/lib/ai-budget.ts`, XML data delimiters |
| 5 | RAG | `IMPLEMENTED` / `TESTED` | `src/lib/rag.server.ts` (BM25 + baseline comparison), `pgvector` SQL ready |
| 6 | Agents / multi-step orchestration | `IMPLEMENTED` | 2-pass quiz generation/verification + provider failover chain |
| 7 | Knowledge graphs | `PLANNED` | Not implemented (relational syllabus chunking only) |
| 8 | ML / data engineering | `DEVELOPING` | Postgres schemas, JSONB, GIN tsvector, `ai_telemetry_events`; no custom trained ML model |
| 9 | API implementation | `IMPLEMENTED` | `/api/chat`, `/api/voice`, `/api/health`, `/api/admin/stats`, server functions |
| 10 | Evaluation | `TESTED` (`SYNTHETIC`) | `src/lib/__tests__/aibc-readiness.test.ts` (BM25 vs baseline, safety, PII, math) |
| 11 | AI security | `IMPLEMENTED` / `TESTED` | Injection rules, `validateMessages`, JWT auth, PII redaction, RLS, PDF sandbox |
| 12 | Cloud architecture | `DOCUMENTED` / `ENV-READY` | Supabase + stateless Node/TanStack Start deployment targets |
| 13 | DevOps / MLOps | `IMPLEMENTED` | `.github/workflows/ci.yml`, pinned prompt/RAG/policy versions, rollback SQL |
| 14 | Governance | `IMPLEMENTED` (OTP `PLANNED`) | `/app/privacy`, `guardian_consents` migration, delete/export RPCs |
| 15 | FinOps | `IMPLEMENTED` (`MODEL_ESTIMATE`) | Token/cost telemetry estimation + Year 1–5 Gross vs Operating Margin |
| 16 | Commercial solution design | `MODEL_ESTIMATE` / `NOT_ESTABLISHED` | `src/lib/unit-economics.ts`, `CGRS`, `G7` capacity, `/app/pricing` |

---

## 6. Commercial Diagnostics (Separate from 300-pt Score — Sections 14.2 & 14.3)

- **Revenue Reliability:** `R1` (Pre-revenue prototype pricing model; `$0` verified annual revenue).
- **USD 100M Feasibility Status:** `NOT_ESTABLISHED` (Monthly Plus `$144/yr` → `694,445` accounts; Monthly Pro `$240/yr` → `416,667` accounts; blended B2C + school contracts modeled as `MODEL_ESTIMATE`).
- **CGRS /100 (`buildLearnovaCgrsAssessment()`):** **23 / 100** (`Pre-revenue working prototype / pre-pilot`):
  - Market & Problem `3/15` (`1/5`, `ASSUMPTION`) · Customer Evidence `3/15` (`1/5`, `NOT_ESTABLISHED`) · Revenue Model `4/20` (`1/5`, `MODEL_ESTIMATE`) · Unit Economics `3/15` (`1/5`, `MODEL_ESTIMATE`) · Distribution/GTM `0/10` (`0/5`, `NOT_ESTABLISHED`) · Scalability `4/10` (`2/5`, `OBSERVED`) · Differentiation `4/10` (`2/5`, `OBSERVED`) · Execution/Governance `2/5` (`2/5`, `OBSERVED`).
- **Year 1–5 Projection & G7 Capacity:** Live interactive tables on `/docs#economics` distinguish **Gross Margin** (revenue minus direct AI/hosting/support costs) from **Operating Profit** (Gross Profit minus R&D/GTM OpEx), with zero-denominator guards and annual churn applied.

---

## 7. Individual Project Self-Report (Section 31)
- **Verified Facts:** Codebase builds cleanly, passes TypeScript checks and automated Vitest suites (including baseline BM25 vs keyword-overlap comparison, EN/BN safety, PII redaction, CGRS, Year 1–5, G7, telemetry, and mastery gain formulas).
- **Assumptions (`ASSUMPTION` / `MODEL_ESTIMATE`):** FX display rate `1 USD = 100 BDT`, LLM token rates, B2C/school churn rates, CAC, support ratio `1:2,500`, payment fee `2.5%`, and hypothetical school ACVs.
- **Unverified / Projections (`NOT_ESTABLISHED` / `PLANNED`):** Real student pre/post classroom gains, willingness-to-pay interviews, pilot LOIs, audited cloud/LLM invoices, adult email/OTP guardian consent verification, load testing, and full licensed NCTB embedding corpus.
- **Recommended Next Steps:**
  1. Run a supervised 4-week pilot (`N ≥ 60` learners, 2–3 classrooms) to replace synthetic benchmarks with real paired pre/post Hake gain data.
  2. Apply `supabase/migrations/20261227000100_guardian_consent.sql` and add adult email/OTP verification prior to public under-13 onboarding.
  3. Capture real billed Groq/Gemini token invoices per DAU to replace `MODEL_ESTIMATE` cost assumptions before activating checkout (bKash/SSLCommerz/Stripe).
