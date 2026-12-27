# Architecture & Operations Guide

## System Flow
```text
Browser (React 19 · TanStack Start · Tailwind v4 · PDF.js Sandbox · Recharts · Web Speech)
   │
   ├── /app/videos ──► YouTube Data API v3 (cat=27, safeSearch=strict) + Curated Fallback
   │                   └── Educational Score & Anti-NSFW/Brainrot Guardrail
   │
   ├── /api/chat & /api/voice ──► Bearer Auth + Rate Limit + Safety Rules (EN/BN 999)
   │                               └── Deterministic PII Redaction
   │                               └── Hybrid Lexical RAG (11 NCTB/Soroban/Phonics chunks)
   │                               └── AI Gateway (Groq-first ⇄ Gemini 2.5 Flash + key rotation)
   │                               └── X-Learnova-Sources header + PII-free Telemetry Ring Buffer
   │
   └── Server Functions ──► Supabase PostgreSQL (RLS, UUIDs, server-scored RPCs, pgvector-ready)
```

## Security & Privacy Controls
- **No static demo bearer token:** `src/lib/auth.server.ts` validates Supabase JWTs only (`src/lib/demo-token.ts` removed).
- **Hardened public API endpoints:** `/api/health` and `/api/admin/stats` return capability booleans and aggregate counts only — no raw API key pool sizes, service-role flags, or recent call traces.
- **Database isolation & integrity:** Row-Level Security isolates user rows; XP grants, streaks, quiz scoring, battle scoring, and `delete_my_learning_data()` execute inside Postgres functions.
- **Formula-safe exports:** `src/lib/data-export.ts` neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`).
- **PDF parsing sandbox:** Client-side PDF.js runs with JS evaluation disabled (`isEvalSupported: false`), 10 MB / 50-page limits.

## Environment Variables
| Variable | Required | Purpose |
|---|---|---|
| `SUPABASE_URL` / `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | Public anon key (subject to RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Production | Server-only RPCs (answer keys, XP engine, room bot) |
| `GROQ_API_KEY` | One of Groq/Gemini | Comma-separated key pool for fast/quality inference |
| `GEMINI_API_KEY` | One of Groq/Gemini | Comma-separated key pool; required for Draw-to-Learn vision |
| `YOUTUBE_API_KEY` | Optional | Enables live YouTube Education search; falls back to curated lessons |
| `AI_PREFER_GROQ` | Optional | Default `true`; set `false` to try Gemini first |
| `QUIZ_VERIFY` | Optional | Default enabled; set `false` to skip second-opinion quiz verification |

## CI/CD & Verification
- `.github/workflows/ci.yml` runs on every push/PR to `main`: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
- Unsafe default GitHub Pages static repo upload workflow (`.github/workflows/static.yml`) was removed.
- Local verification:
  ```bash
  npm run build
  npm test
  npm run typecheck
  ```

## Observability & Rollback
- In-process telemetry ring buffer (`src/lib/telemetry.server.ts`, capped at 250 PII-free events) tracks request count, errors, success rate, avg & p95 latency, failovers, PII redactions, and `MODEL_ESTIMATE` token/cost totals.
- **Rollback procedure:** Revert the offending commit on `main` (`git revert <sha> && git push origin main`), wait for CI green, and redeploy the previous verified artifact. Database migrations are additive (`if not exists`); avoid destructive drops without taking a Supabase snapshot first.
