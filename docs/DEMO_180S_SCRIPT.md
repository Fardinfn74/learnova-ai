# 180-Second Demo Script — Challenge 3.1: AI Teacher

**Workflow required by rubric:** `Diagnosis → Lesson → Feedback → Progress`  
**Total target duration:** `3:00` (`180 seconds` — pacing target `COMPLIANT`; recorded video status `PLANNED` until uploaded)

---

### `0:00 – 0:25` (25s) · Problem, Beneficiary & Thesis
- **Show:** Landing page (`/`) → click into `/app/dashboard` (or Judge Demo mode).
- **Say:** "Millions of Bangla and Banglish students lack affordable 1-on-1 tutoring and get pulled off-task by ad-driven video feeds. Learnova AI is a safe, multilingual AI Teacher built around one verifiable loop: **Diagnosis, Lesson, Feedback, Progress**."

### `0:25 – 0:55` (30s) · Step 1: Diagnosis (`/app/quiz`)
- **Show:** Generate a 5-question Bangla or English quiz on **Newton's Laws of Motion**. Point to the **2nd-pass verified** badge in the quiz header (or honest **Unverified fallback** pill when verification degrades), submit, and highlight the closed-loop action buttons (**Watch Lesson**, **Ask Nova About Mistakes**, **View Mastery Progress**, **Retake Same Topic**).
- **Say:** "First, Nova diagnoses the learner's baseline with a curriculum quiz. Every question runs through an independent second-opinion verification pass that drops disagreed answers, displays verification status honestly, and scores strictly on the server via Postgres RPC."

### `0:55 – 1:25` (30s) · Step 2: Lesson (`/app/videos`)
- **Show:** Click **Watch Lesson** → open LearnTube (`/app/videos`), toggle the **Safety Guardrail Inspector**, click **Prank / Meme / Brainrot** → show blocked score, then click **Valid Calculus Lesson** → show approved.
- **Say:** "Next, the student watches a focused lesson inside LearnTube — `youtube-nocookie.com` embeds with zero Shorts, strict educational filtering, and a live guardrail blocking unsafe or distracting content."

### `1:25 – 2:00` (35s) · Step 3: Feedback (`/app/chat` + Grounded Citations & PII Guard)
- **Show:** Ask Nova a physics question in **Bangla or Banglish** (`"নিউটনের দ্বিতীয় সূত্র বোঝাও"` or `"Explain Newton's second law F = ma"`). Point directly to the green **RAG source citation chip** (e.g. `NCTB Physics — Laws of Motion`) and provider badge rendered below Nova's reply via `X-Learnova-Sources` and `X-Learnova-Model`. Briefly open `/docs#privacy` to show live PII redaction on `+8801712345678` + email.
- **Say:** "In chat and voice, Nova tutors Socratically in English, Bangla, or Banglish, displaying exact NCTB syllabus citations returned by hybrid lexical RAG. Before any prompt reaches Groq or Gemini, personal identifiers are scrubbed locally — and distress messages return compassionate Bangla or English replies with Bangladesh's 999 helpline."

### `2:00 – 2:30` (30s) · Step 4: Progress, Teacher Controls & Privacy (`/app/dashboard` → `/app/cohorts` → `/app/privacy`)
- **Show:** Open **Learning Mastery & Pre/Post Gain** on `/app/dashboard` (explicitly state `Synthetic demo example` when in Judge Demo mode!), briefly show `/app/cohorts` (pseudonymized `Learner 1` KPIs + Hake `g` CSV export, no emails/chats), then open `/app/privacy` showing server-ready guardian consent ledger (hashed OTP flow ready; live SMTP `PLANNED`), JSON export, and `delete_my_learning_data()` RPC.
- **Say:** "Progress tracks baseline versus post-quiz delta using Hake's normalized gain — never fabricating gains on single attempts. Teachers see only pseudonymized cohort progress and Hake gain CSV exports. Under Privacy & Safety, families can export records, manage guardian consent, or permanently erase stored learning data."

### `2:30 – 3:00` (30s) · Unit Economics, CGRS & Honest Limitations
- **Show:** Open `/docs#economics` (USD 100M math, honest **CGRS 23/100**, Year 1–5 Gross Margin vs Operating Profit, G7 capacity) and `/app/pricing` (`$0 / $12 / $20 / Custom`, `$1 = ৳100`).
- **Say:** "Pricing is transparent: Starter `$0`, Plus `$12/mo`, Pro `$20/mo`, and Custom for schools (`1 USD = 100 BDT`). Today we are **pre-revenue (`R1`, CGRS 23/100)** — every market, capacity, and USD 100M figure is labeled `MODEL_ESTIMATE` or `NOT_ESTABLISHED`, clearly separating Gross Margin from Operating Profit. CI runs typecheck, automated baseline RAG/safety/math tests, and production builds on every push."
