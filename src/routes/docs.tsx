import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Database, ShieldCheck, Layers, Activity, Lock } from "lucide-react";
import { Nova } from "@/components/Nova";
import { ThemeToggle } from "@/components/ThemeToggle";
import { redactPii } from "@/lib/pii-redact";
import {
  buildIllustrativeFiveYearProjection,
  buildLearnovaCgrsAssessment,
  buildLearnovaFeasibilityReport,
  computeG7CapacityModel,
  TAM_SAM_SOM_DISCLOSURE,
} from "@/lib/unit-economics";

export const Route = createFileRoute("/docs")({
  component: DocsPage,
  head: () => ({ meta: [{ title: "Architecture & Data Lifecycle · LEARNOVA" }] }),
});

type HealthResponse = {
  status: string;
  versions?: {
    promptVersion: string;
    ragCorpusVersion: string;
    privacyPolicyVersion: string;
  };
  capabilities: {
    supabaseConfigured: boolean;
    aiConfigured: boolean;
    youtubeApiConfigured: boolean;
    piiRedaction: boolean;
    hybridLexicalRag: boolean;
    pgvectorMigrationReady: boolean;
  };
  telemetry: {
    totalRequests: number;
    errorCount: number;
    successRate: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    failoverCount: number;
    piiRedactionsTotal: number;
    estimatedCostUsd: number;
  };
};

type StatsResponse = {
  dbConnected: boolean;
  users: number;
  quizzes: number;
  notes: number;
  curatedLessons: number;
};

const DATA_LIFECYCLE_MATRIX: Array<{ area: string; status: "Live" | "Env-Ready" | "Roadmap"; details: string }> = [
  { area: "1. Data Sources", status: "Live", details: "Supabase PostgreSQL app records, YouTube Education catalog / API v3, learner PDF/voice/drawing input, Groq + Gemini inference outputs." },
  { area: "2. Acquisition Methods", status: "Live", details: "YouTube Data API v3 (categoryId=27, safeSearch=strict), sandboxed client PDF.js (50 pages / 10MB cap), Web Speech STT, AI SDK integrations. No unconsented scraping." },
  { area: "3. Parsing, Formats & Cleaning", status: "Live", details: "PDF.js text extraction (eval disabled), JSON/JSONB, Markdown + KaTeX, Zod schema validation on inputs & AI outputs, deterministic PII redaction before LLM calls." },
  { area: "4. Storage Targets", status: "Live", details: "Supabase PostgreSQL with UUIDs, foreign keys, RLS policies, JSONB, GIN tsvector + optional pgvector(768) migration (`knowledge_chunks`)." },
  { area: "5. Visualization", status: "Live", details: "Recharts interactive 7-day XP area chart and learning-mode bar breakdown inside /app/dashboard plus live system cards below." },
  { area: "6. Insights (AI + RAG + Rules)", status: "Live", details: "Groq-first + Gemini 2.5 Flash failover, BM25-inspired hybrid lexical RAG over syllabus chunks, two-pass quiz verification, rule-based streak/XP/next-step engine." },
  { area: "7. Pipelines & Orchestration", status: "Live", details: "TanStack Start server functions, Supabase Realtime (study rooms & battles), plus standalone video moderation worker (ffmpeg + Whisper + Gemini vision)." },
  { area: "8. Outbound APIs & Exports", status: "Live", details: "/api/health, /api/admin/stats (PII-free public_stats), Markdown note export, Anki-compatible flashcard CSV export, activity CSV export (formula-injection safe)." },
  { area: "9. Open-Source Stack", status: "Live", details: "React 19, TanStack Start, TypeScript, Tailwind CSS v4, Radix UI, Vercel AI SDK, PDF.js, Recharts, KaTeX, Zod, Supabase JS SDK, Vitest." },
  { area: "10. Quality, Privacy & Observability", status: "Live", details: "RLS user isolation, rate limits, moderation rules, PII redaction, ring-buffer + SQL telemetry ledger (`ai_telemetry_events`), GDPR deletion RPC (`delete_my_learning_data`)." },
  { area: "Embedding Vector Sync", status: "Env-Ready", details: "SQL migration enables `vector(768)` + GIN index on `knowledge_chunks`; wire an embedding provider key to populate vectors alongside lexical RAG." },
  { area: "Live YouTube API Search", status: "Env-Ready", details: "Set `YOUTUBE_API_KEY` on server to search live YouTube Education videos; otherwise serves 20 oEmbed-verified curated videos." },
  { area: "Payments & Teacher Payouts", status: "Roadmap", details: "Pre-launch pricing preview only; bKash/SSLCommerz/Stripe checkout and automated creator payouts launch post-pilot." },
];

function StatusPill({ status }: { status: "Live" | "Env-Ready" | "Roadmap" }) {
  const cls =
    status === "Live"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : status === "Env-Ready"
        ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
        : "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${cls}`}>
      {status === "Live" ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : <Clock className="h-3 w-3" aria-hidden />}
      {status}
    </span>
  );
}

function DocsPage() {
  const [sampleText, setSampleText] = useState("Hi Nova, my email is rahim@example.com and my phone is +8801712345678. Help me solve F = ma!");
  const redacted = redactPii(sampleText);
  const economics = buildLearnovaFeasibilityReport();
  const cgrs = buildLearnovaCgrsAssessment();
  const fiveYear = buildIllustrativeFiveYearProjection();
  const capacityBase = computeG7CapacityModel({
    activeLearners: 65_000,
    dailyActiveFraction: 0.35,
    peakConcurrencyFractionOfDau: 0.12,
    avgAiCallsPerDau: 6,
    avgTokensPerCall: 900,
    supportLearnersPerAgent: 2_500,
    monthlyGrossRevenueUsd: 900_000,
    paymentProcessingFeeRate: 0.025,
  });

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-background/60 border-b border-border/40">
        <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between">
          <Link to="/" className="font-bold text-lg gradient-text font-display tracking-tight">LEARNOVA</Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link to="/app/videos" className="text-xs font-semibold px-3.5 py-2 rounded-full border border-border hover:bg-muted">LearnTube</Link>
            <Link to="/auth" className="text-sm font-semibold px-5 py-2 rounded-full gradient-hero text-primary-foreground shadow-glow">Get started</Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 md:p-10 space-y-10">
        <div className="text-center space-y-3">
          <Nova size={96} glow={false} />
          <h1 className="text-3xl md:text-5xl font-bold gradient-text tracking-tight">Architecture & Data Lifecycle</h1>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto">
            Transparent engineering documentation for judges, educators, and auditors — every capability below reflects what is actually implemented in code.
          </p>
        </div>

        <section id="health" className="glass rounded-3xl p-6 md:p-8 space-y-5">
          <h2 className="text-xl font-bold flex items-center gap-2"><Activity className="h-5 w-5 text-primary" aria-hidden /> Live System Health & Metrics</h2>
          <LiveStats />
        </section>

        <section id="lifecycle" className="glass rounded-3xl p-6 md:p-8 space-y-5">
          <h2 className="text-xl font-bold flex items-center gap-2"><Database className="h-5 w-5 text-primary" aria-hidden /> 10-Point Data Lifecycle & Engineering Matrix</h2>
          <div className="divide-y divide-border/40">
            {DATA_LIFECYCLE_MATRIX.map((row) => (
              <div key={row.area} className="py-3.5 grid md:grid-cols-[220px_96px_1fr] gap-2 md:gap-4 items-start text-sm">
                <div className="font-semibold">{row.area}</div>
                <div><StatusPill status={row.status} /></div>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">{row.details}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="privacy" className="glass rounded-3xl p-6 md:p-8 space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2"><Lock className="h-5 w-5 text-emerald-500" aria-hidden /> Live PII Redaction Demo (Runs Before LLM Calls)</h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            Learner emails, Bangladesh/international phone numbers, API keys, card numbers (Luhn-checked), and labeled IDs are scrubbed locally before leaving the server for Groq or Gemini inference.
          </p>
          <textarea
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            rows={2}
            className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm"
            aria-label="Test text for PII redaction"
          />
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-sm space-y-1">
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Sanitized output ({redacted.redactedCount} redacted{redacted.categories.length ? `: ${redacted.categories.join(", ")}` : ""})
            </div>
            <div className="font-mono text-xs break-words">{redacted.text}</div>
          </div>
        </section>

        <section id="architecture" className="glass rounded-3xl p-6 md:p-8 space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2"><Layers className="h-5 w-5 text-primary" aria-hidden /> AI-Native System Architecture</h2>
          <div className="bg-card/60 rounded-xl p-5 border border-border/50 font-mono text-xs overflow-x-auto leading-relaxed">
            <pre>{`Learner (Browser: React 19 + TanStack Start + PDF.js Sandbox + Web Speech + Recharts)
   │
   ├──► /app/videos ──► YouTube Data API v3 (cat=27, safeSearch=strict) + Curated Fallback
   │                    └──► Education Score & Anti-Cringe/NSFW Guardrail
   │
   ├──► /api/chat & /api/voice ──► Auth + Rate Limit + Safety Rules + PII Redaction
   │                               └──► Hybrid Lexical RAG (NCTB + Notes)
   │                               └──► AI Gateway (Groq-first ⇄ Gemini 2.5 Flash failover + Key Rotation)
   │                               └──► Telemetry Ring Buffer + SQL ai_telemetry_events
   │
   └──► Server Functions ──► Supabase PostgreSQL (RLS, UUIDs, JSONB, pgvector-ready, Realtime)`}</pre>
          </div>
        </section>

        <section id="security" className="glass rounded-3xl p-6 md:p-8 space-y-3">
          <h2 className="text-xl font-bold flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" aria-hidden /> Responsible AI & Data Sovereignty Commitments</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-muted-foreground">
            <li>Client-supplied XP endpoints cannot mint arbitrary points; authoritative grants run inside Postgres RPCs with daily caps.</li>
            <li>Uploaded PDFs are parsed strictly inside the browser with JS evaluation disabled (`isEvalSupported: false`), 10 MB / 50-page hard caps.</li>
            <li>Every external LLM prompt passes safety moderation (with compassionate Bangla/English crisis responses) and deterministic PII scrubbing.</li>
            <li>Students can export study notes as Markdown, flashcards as Anki CSV, full learner records as JSON, and activity logs as formula-safe CSV, or delete learning data via <Link to="/app/privacy" className="text-primary font-semibold hover:underline">/app/privacy</Link> (`delete_my_learning_data()`).</li>
            <li>LearnTube uses `youtube-nocookie.com` embeds with `rel=0` so students stay focused without algorithmic entertainment feeds.</li>
          </ul>
        </section>

        <section id="economics" className="glass rounded-3xl p-6 md:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">Unit Economics &amp; USD 100M Feasibility (Honest Model)</h2>
            <span className="text-[11px] font-bold rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-3 py-1">
              {economics.currentRevenueReliability} · {economics.feasibilityStatus} · MODEL_ESTIMATE
            </span>
          </div>
          <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
            Computed deterministically using the AIBC 2026 Section 14.3 formulas. Display FX: {economics.fxNote}. Verified annual revenue today: <strong>${economics.currentVerifiedAnnualRevenueUsd}</strong> (pre-revenue prototype; no fabricated LOIs or sales).
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs md:text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b border-border/40">
                  <th className="py-2 pr-3 font-semibold">Tier / Scenario</th>
                  <th className="py-2 pr-3 font-semibold">ARPC / Revenue</th>
                  <th className="py-2 pr-3 font-semibold">Accounts / Gross Margin</th>
                  <th className="py-2 font-semibold">Tag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {economics.tiers.map((t) => (
                  <tr key={t.name}>
                    <td className="py-2 pr-3 font-medium">{t.name}</td>
                    <td className="py-2 pr-3">${t.arpcUsd.toLocaleString()}/yr</td>
                    <td className="py-2 pr-3">{t.requiredFor100M?.toLocaleString() ?? "—"} needed for $100M</td>
                    <td className="py-2"><span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">{t.tag}</span></td>
                  </tr>
                ))}
                {economics.scenarios.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-3 font-medium">{s.label}</td>
                    <td className="py-2 pr-3">${(s.annualRevenueUsd / 1_000_000).toFixed(2)}M/yr</td>
                    <td className="py-2 pr-3">
                      {s.totalPayingAccounts.toLocaleString()} accts · {s.grossMarginPct ?? "—"}% GM · {s.cacPaybackMonths ?? "—"} mo payback
                    </td>
                    <td className="py-2"><span className="rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[11px] font-semibold">{s.tag}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-muted-foreground">
            {economics.limitations.map((lim) => (
              <li key={lim}>{lim}</li>
            ))}
          </ul>

          <div className="pt-4 border-t border-border/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold">CGRS /100 Self-Diagnostic (AIBC Section 14.2)</h3>
              <span className="text-[11px] font-bold rounded-full bg-muted px-3 py-1">
                {cgrs.totalScore ?? `${cgrs.observedPoints}/${cgrs.scoredMaxPoints}`} / {cgrs.maxTotal} · {cgrs.stage}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground border-b border-border/40">
                    <th className="py-1.5 pr-3 font-semibold">Dimension</th>
                    <th className="py-1.5 pr-3 font-semibold">Maturity (0–5)</th>
                    <th className="py-1.5 pr-3 font-semibold">Points</th>
                    <th className="py-1.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {cgrs.dimensions.map((d) => (
                    <tr key={d.id}>
                      <td className="py-1.5 pr-3 font-medium">{d.label}</td>
                      <td className="py-1.5 pr-3">{d.maturity ?? "null"}/5</td>
                      <td className="py-1.5 pr-3">{d.points ?? "null"} / {d.maxPoints}</td>
                      <td className="py-1.5"><span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">{d.tag}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-4 border-t border-border/40 space-y-3">
            <h3 className="text-base font-bold">Year 1–5 Projection — Gross Margin vs Operating Profit (MODEL_ESTIMATE)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground border-b border-border/40">
                    <th className="py-1.5 pr-3 font-semibold">Year</th>
                    <th className="py-1.5 pr-3 font-semibold">Revenue</th>
                    <th className="py-1.5 pr-3 font-semibold">Gross Margin</th>
                    <th className="py-1.5 pr-3 font-semibold">OpEx (R&amp;D/GTM)</th>
                    <th className="py-1.5 font-semibold">Operating Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {fiveYear.map((row) => (
                    <tr key={row.year}>
                      <td className="py-1.5 pr-3 font-medium">Y{row.year}</td>
                      <td className="py-1.5 pr-3">${(row.revenueUsd / 1_000_000).toFixed(2)}M</td>
                      <td className="py-1.5 pr-3">{row.grossMarginPct ?? "—"}%</td>
                      <td className="py-1.5 pr-3">${(row.operatingExpensesUsd / 1_000_000).toFixed(2)}M</td>
                      <td className="py-1.5">
                        ${(row.operatingProfitUsd / 1_000_000).toFixed(2)}M ({row.operatingMarginPct ?? "—"}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs text-muted-foreground pt-1">
              <div className="rounded-xl border border-border/50 bg-card/50 p-3 space-y-1">
                <div className="font-semibold text-foreground">G7 Operational Capacity (Base 65k learners · ASSUMPTION)</div>
                <div>DAU: {capacityBase.dau.toLocaleString()} · Peak concurrent: {capacityBase.peakConcurrent.toLocaleString()}</div>
                <div>AI calls/day: {capacityBase.aiCallsPerDay.toLocaleString()} · ~{(capacityBase.tokensPerDay / 1_000_000).toFixed(1)}M tokens/day</div>
                <div>Support staff (1:2,500): {capacityBase.requiredSupportAgents} · Est. payment fees (2.5%): ${capacityBase.monthlyPaymentFeesUsd?.toLocaleString()}/mo</div>
              </div>
              <div className="rounded-xl border border-border/50 bg-card/50 p-3 space-y-1">
                <div className="font-semibold text-foreground">TAM / SAM / SOM ({TAM_SAM_SOM_DISCLOSURE.status})</div>
                <div><strong>TAM:</strong> {TAM_SAM_SOM_DISCLOSURE.tamNote}</div>
                <div><strong>SOM:</strong> {TAM_SAM_SOM_DISCLOSURE.somNote}</div>
              </div>
            </div>
          </div>
        </section>

        <footer className="pt-4 pb-12 text-center text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground transition">← Back to Home</Link>
        </footer>
      </main>
    </div>
  );
}

function LiveStats() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [sRes, hRes] = await Promise.all([fetch("/api/admin/stats"), fetch("/api/health")]);
        if (mounted && sRes.ok) setStats(await sRes.json());
        if (mounted && hRes.ok) setHealth(await hRes.json());
      } catch {
        /* show honest offline notice */
      }
    }
    void load();
    const id = setInterval(load, 30_000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Metric label="Verified Lessons" value={stats?.curatedLessons ?? 20} sub="LearnTube curated" />
        <Metric label="Learners" value={stats?.dbConnected ? stats.users : "—"} sub={stats?.dbConnected ? "Live DB count" : "DB not connected"} />
        <Metric label="Quizzes Created" value={stats?.dbConnected ? stats.quizzes : "—"} sub={stats?.dbConnected ? "Live DB count" : "DB not connected"} />
        <Metric label="AI Calls (session)" value={health?.telemetry.totalRequests ?? 0} sub={health ? `${health.telemetry.avgLatencyMs}ms avg · p95 ${health.telemetry.p95LatencyMs}ms` : "Checking..."} />
      </div>
      {health && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2 text-[11px]">
            <Badge ok={health.capabilities.supabaseConfigured} label="Supabase" />
            <Badge ok={health.capabilities.aiConfigured} label="AI Gateway (Groq / Gemini)" />
            <Badge ok={health.capabilities.youtubeApiConfigured} label="YouTube API v3" />
            <Badge ok={health.capabilities.piiRedaction} label="PII Redaction" />
            <Badge ok={health.capabilities.hybridLexicalRag} label="Hybrid RAG" />
            <Badge ok={health.capabilities.pgvectorMigrationReady} label="pgvector Schema" />
          </div>
          {health.versions && (
            <div className="text-[11px] font-mono text-muted-foreground">
              prompt={health.versions.promptVersion} · rag={health.versions.ragCorpusVersion} · privacy={health.versions.privacyPolicyVersion}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className="bg-card/60 rounded-2xl p-4 text-center border border-border/50">
      <div className="text-3xl font-bold gradient-text">{value}</div>
      <div className="text-xs font-semibold mt-1">{label}</div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}

function Badge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold border ${ok ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300" : "bg-muted border-border text-muted-foreground"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-500" : "bg-muted-foreground/60"}`} />
      {label}
    </span>
  );
}
