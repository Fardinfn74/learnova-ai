# 180-Second Demo Script — Challenge 3.1: AI Teacher

**Workflow required by rubric:** `Diagnosis → Lesson → Feedback → Progress`  
**Total target duration:** `3:00` (`180 seconds`)

---

### `0:00 – 0:25` (25s) · Problem, Beneficiary & Thesis
- **Show:** Landing page (`/`) → click into `/app/dashboard` (or Judge Demo mode).
- **Say:** "Millions of Bangla and Banglish students lack affordable 1-on-1 tutoring and get pulled off-task by ad-driven video feeds. Learnova AI is a safe, multilingual AI Teacher built around one verifiable loop: **Diagnosis, Lesson, Feedback, Progress**."

### `0:25 – 0:55` (30s) · Step 1: Diagnosis (`/app/quiz`)
- **Show:** Generate a 5-question Bangla or English quiz on **Newton's Laws of Motion**. Point out second-opinion verification in code (`quiz-verify.ts`) and server-side grading (`submit_quiz_attempt`).
- **Say:** "First, Nova diagnoses the learner's baseline with a curriculum quiz. Every question runs through an independent verification pass that drops disagreed answers, and scoring runs strictly on the server so scores can't be spoofed."

### `0:55 – 1:25` (30s) · Step 2: Lesson (`/app/videos`)
- **Show:** Open LearnTube (`/app/videos`), toggle the **Safety Guardrail Inspector**, click **Prank / Meme / Brainrot** → show blocked score, then click **Valid Calculus Lesson** → show approved.
- **Say:** "Next, the student watches a focused lesson inside LearnTube — `youtube-nocookie.com` embeds with zero Shorts, strict educational filtering, and a live guardrail blocking unsafe or distracting content."

### `1:25 – 2:00` (35s) · Step 3: Feedback (`/app/chat` + PII & Crisis Safety)
- **Show:** Ask Nova a physics question in **Bangla or Banglish** (`"নিউটনের দ্বিতীয় সূত্র বোঝাও"`). Briefly open `/docs#privacy` to show live PII redaction on `+8801712345678` + email before LLM calls.
- **Say:** "In chat and voice, Nova uses Socratic tutoring in English, Bangla, or Banglish, grounded by hybrid lexical RAG over NCTB syllabus snippets and returning source titles. Before any prompt reaches Groq or Gemini, personal identifiers are scrubbed locally — and distress messages return compassionate Bangla or English replies with Bangladesh's 999 helpline."

### `2:00 – 2:30` (30s) · Step 4: Progress & Privacy (`/app/dashboard` → `/app/privacy`)
- **Show:** Scroll to **Learning Mastery & Pre/Post Gain** on `/app/dashboard` (explicitly note `Synthetic demo example` when in Judge Demo mode!), then open `/app/privacy` showing JSON export and `delete_my_learning_data()` RPC.
- **Say:** "Progress tracks baseline versus post-quiz delta using Hake's normalized gain — never fabricating gains on single attempts. Under Privacy & Safety, learners can export their records or permanently erase them."

### `2:30 – 3:00` (30s) · Unit Economics, Architecture & Honest Limitations
- **Show:** Open `/docs#economics` and `/app/pricing` (`$0 / $12 / $20 / Custom`, `$1 = ৳100`).
- **Say:** "Our pricing is transparent: Starter `$0`, Plus `$12/mo`, Pro `$20/mo`, and Custom for schools (`1 USD = 100 BDT`). Today we are **pre-revenue (`R1`)** — our USD 100M feasibility model is labeled `MODEL_ESTIMATE` and `NOT_ESTABLISHED`, showing we need classroom pilots and institutional sales alongside B2C. Automated tests cover safety, Bangla/English RAG, mastery math, and unit economics, and CI runs typecheck, tests, and production builds on every push."
