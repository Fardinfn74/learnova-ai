# LEARNOVA AI — Multilingual AI Teacher

**Domain 3 (LearnSphere AI) · Challenge 3.1: AI Teacher**

Learnova AI is a multilingual, curriculum-grounded AI Teacher built with **React 19, TanStack Start, TypeScript, Tailwind CSS v4, Supabase PostgreSQL (RLS), Groq, and Gemini 2.5 Flash**. It guides learners through a measurable loop: **Diagnosis → Lesson → Feedback → Progress**, in **English, Bangla, and Banglish**.

## Key Features
- **Socratic AI Tutor (`/app/chat`, `/app/voice`):** Groq-first ⇄ Gemini failover, key rotation, hybrid lexical RAG citations (`X-Learnova-Sources`), deterministic PII scrubbing before inference, and EN/BN crisis support referencing Bangladesh's `999` helpline.
- **Diagnostic Quizzes & Mastery (`/app/quiz`, `/app/dashboard`):** Two-pass quiz verification (`src/lib/quiz-verify.ts`), server-side scoring (`submit_quiz_attempt`), and Hake's normalized learning gain (`src/lib/mastery.ts`) separating real pre/post evidence from missing or demo data.
- **LearnTube (`/app/videos`):** Distraction-free `youtube-nocookie.com` embeds with strict educational filtering, anti-NSFW/brainrot blocking, and a live guardrail inspector.
- **Interactive Practice:** 15 learning games, Soroban Abacus & Phonics courses, PDF Summarizer with Anki CSV export, Audio Podcast generator, Draw-to-Learn vision, Code Lab, Study Rooms, and server-scored Brain Battles.
- **Minors' Privacy & Data Controls (`/app/privacy`):** Active safeguard disclosure, device-level guardian consent preference (server-enforced consent audit log `PLANNED`), portable JSON export, and permanent deletion via `delete_my_learning_data()`.
- **Transparent Architecture & Economics (`/docs`):** Live capability health check, 10-point data lifecycle matrix, live PII redaction demo, and deterministic AIBC Section 14.3 unit-economics / USD 100M feasibility model (`MODEL_ESTIMATE` / `NOT_ESTABLISHED`).

## Pricing (`1 USD = 100 BDT` display rate)
| Tier | Monthly | Annual |
|---|---:|---:|
| Starter Learner | `$0` (`৳0`) | `$0` (`৳0`) |
| Plus learner | `$12/mo` (`৳1,200/mo`) | `$108/yr` (`৳10,800/yr`) |
| Pro learner | `$20/mo` (`৳2,000/mo`) | `$180/yr` (`৳18,000/yr`) |
| School & Partner | `Custom` | `Custom` |

> **Maturity disclosure:** Learnova AI is currently a **pre-revenue / pre-pilot prototype (`R1`)**. All USD 100M revenue projections are modeled estimates (`NOT_ESTABLISHED`), with zero fabricated sales, LOIs, or school contracts.

## Documentation
- [AIBC 2026 Challenge 3.1 Evidence Matrix](docs/AIBC_2026_CHALLENGE_3_1_EVIDENCE.md)
- [180-Second Demo Script](docs/DEMO_180S_SCRIPT.md)
- [Architecture & Operations Guide](docs/ARCHITECTURE_AND_OPERATIONS.md)

## Quick Start & Verification
```bash
npm install
# Copy .env.example to .env and configure Supabase + GROQ_API_KEY / GEMINI_API_KEY
npm run dev
```

Run checks (also executed automatically by `.github/workflows/ci.yml`):
```bash
npm run build
npm test
npm run typecheck
```
