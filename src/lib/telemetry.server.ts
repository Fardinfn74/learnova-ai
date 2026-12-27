/**
 * Lightweight in-process AI observability & telemetry ring buffer.
 * Records only PII-free metadata (model, provider, task, latency, char counts,
 * failover flag, PII redaction count, and estimated token/cost figures).
 * Never logs raw prompts, responses, or learner identifiers.
 */

export type AiTelemetryEvent = {
  ts: string;
  task: string;
  provider: string;
  model: string;
  latencyMs: number;
  ok: boolean;
  failoverUsed: boolean;
  piiRedactedCount: number;
  inputChars: number;
  outputChars: number;
};

/** Approximate USD per 1M tokens (blended order-of-magnitude MODEL_ESTIMATE, not billed invoices). */
const ESTIMATED_USD_PER_1M_TOKENS: Record<string, { input: number; output: number }> = {
  groq: { input: 0.25, output: 0.45 },
  gemini: { input: 0.15, output: 0.6 },
  local: { input: 0, output: 0 },
  none: { input: 0, output: 0 },
};

const CHARS_PER_TOKEN_EST = 4;
const MAX_EVENTS = 250;
const ring: AiTelemetryEvent[] = [];

export function estimateTokens(chars: number): number {
  return Math.max(0, Math.ceil(Math.max(0, chars) / CHARS_PER_TOKEN_EST));
}

export function estimateEventCostUsd(provider: string, inputChars: number, outputChars: number): number {
  const rate = ESTIMATED_USD_PER_1M_TOKENS[provider] ?? { input: 0.3, output: 0.6 };
  const inTok = estimateTokens(inputChars);
  const outTok = estimateTokens(outputChars);
  return (inTok * rate.input + outTok * rate.output) / 1_000_000;
}

export function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx]);
}

async function persistAiTelemetryEvent(event: Omit<AiTelemetryEvent, "ts">): Promise<void> {
  if (typeof process === "undefined") return;
  if (process.env.VITEST || process.env.NODE_ENV === "test") return;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)) return;
  try {
    const { admin, adminConfigured } = await import("./db.server");
    if (!adminConfigured()) return;
    await admin().from("ai_telemetry_events").insert({
      task: event.task,
      provider: event.provider,
      model: event.model,
      latency_ms: Math.max(0, Math.round(event.latencyMs)),
      ok: event.ok,
      failover_used: event.failoverUsed,
      pii_redacted_count: Math.max(0, Math.round(event.piiRedactedCount)),
      input_chars: Math.max(0, Math.round(event.inputChars)),
      output_chars: Math.max(0, Math.round(event.outputChars)),
    });
  } catch {
    /* telemetry persistence must never disrupt tutoring */
  }
}

export function recordAiTelemetry(event: Omit<AiTelemetryEvent, "ts">): void {
  ring.push({ ...event, ts: new Date().toISOString() });
  if (ring.length > MAX_EVENTS) ring.splice(0, ring.length - MAX_EVENTS);
  void persistAiTelemetryEvent(event);
}

/** Test-only helper to isolate ring-buffer assertions. */
export function resetAiTelemetryForTests(): void {
  ring.length = 0;
}

export type SloTargets = {
  availabilityTargetPct: number;
  p95LatencyTargetMs: number;
  errorRateTargetPct: number;
  minSamplesForEvaluation: number;
};

export const DEFAULT_SLO_TARGETS: SloTargets = {
  availabilityTargetPct: 99.5,
  p95LatencyTargetMs: 2500,
  errorRateTargetPct: 2.0,
  minSamplesForEvaluation: 20,
};

export type SloEvaluation = {
  status: "NO_DATA" | "INSUFFICIENT_SAMPLES" | "MEETING" | "AT_RISK";
  targets: SloTargets;
  breaches: string[];
};

export function evaluateSloStatus(
  snapshot: { totalRequests: number; errorCount: number; successRate: number; p95LatencyMs: number },
  targets: SloTargets = DEFAULT_SLO_TARGETS,
): SloEvaluation {
  if (snapshot.totalRequests === 0) {
    return { status: "NO_DATA", targets, breaches: [] };
  }
  if (snapshot.totalRequests < targets.minSamplesForEvaluation) {
    return { status: "INSUFFICIENT_SAMPLES", targets, breaches: [] };
  }
  const breaches: string[] = [];
  const errorRatePct = Math.round((snapshot.errorCount / snapshot.totalRequests) * 1000) / 10;
  if (snapshot.successRate < targets.availabilityTargetPct) {
    breaches.push(`availability ${snapshot.successRate}% < ${targets.availabilityTargetPct}%`);
  }
  if (snapshot.p95LatencyMs > targets.p95LatencyTargetMs) {
    breaches.push(`p95_latency ${snapshot.p95LatencyMs}ms > ${targets.p95LatencyTargetMs}ms`);
  }
  if (errorRatePct > targets.errorRateTargetPct) {
    breaches.push(`error_rate ${errorRatePct}% > ${targets.errorRateTargetPct}%`);
  }
  return {
    status: breaches.length > 0 ? "AT_RISK" : "MEETING",
    targets,
    breaches,
  };
}

export function getAiTelemetrySnapshot(options?: { includeRecent?: boolean }) {
  const includeRecent = options?.includeRecent ?? true;
  const total = ring.length;
  if (total === 0) {
    const base = {
      totalRequests: 0,
      errorCount: 0,
      successRate: 100,
      avgLatencyMs: 0,
      p95LatencyMs: 0,
      failoverCount: 0,
      piiRedactionsTotal: 0,
      estimatedInputTokens: 0,
      estimatedOutputTokens: 0,
      estimatedCostUsd: 0,
      costBasis: "MODEL_ESTIMATE" as const,
      byProvider: {} as Record<string, number>,
      byTask: {} as Record<string, number>,
    };
    return {
      ...base,
      slo: evaluateSloStatus(base),
      ...(includeRecent ? { recent: [] as AiTelemetryEvent[] } : {}),
    };
  }

  let okCount = 0;
  let errorCount = 0;
  let latencySum = 0;
  let failoverCount = 0;
  let piiRedactionsTotal = 0;
  let estimatedInputTokens = 0;
  let estimatedOutputTokens = 0;
  let estimatedCostUsd = 0;
  const latencies: number[] = [];
  const byProvider: Record<string, number> = {};
  const byTask: Record<string, number> = {};

  for (const ev of ring) {
    if (ev.ok) okCount += 1;
    else errorCount += 1;
    latencySum += ev.latencyMs;
    latencies.push(ev.latencyMs);
    if (ev.failoverUsed) failoverCount += 1;
    piiRedactionsTotal += ev.piiRedactedCount;
    estimatedInputTokens += estimateTokens(ev.inputChars);
    estimatedOutputTokens += estimateTokens(ev.outputChars);
    estimatedCostUsd += estimateEventCostUsd(ev.provider, ev.inputChars, ev.outputChars);
    byProvider[ev.provider] = (byProvider[ev.provider] ?? 0) + 1;
    byTask[ev.task] = (byTask[ev.task] ?? 0) + 1;
  }

  const metrics = {
    totalRequests: total,
    errorCount,
    successRate: Math.round((okCount / total) * 1000) / 10,
    avgLatencyMs: Math.round(latencySum / total),
    p95LatencyMs: percentile(latencies, 95),
    failoverCount,
    piiRedactionsTotal,
    estimatedInputTokens,
    estimatedOutputTokens,
    estimatedCostUsd: Math.round(estimatedCostUsd * 1_000_000) / 1_000_000,
    costBasis: "MODEL_ESTIMATE" as const,
    byProvider,
    byTask,
  };

  return {
    ...metrics,
    slo: evaluateSloStatus(metrics),
    ...(includeRecent ? { recent: ring.slice(-20).reverse() } : {}),
  };
}
