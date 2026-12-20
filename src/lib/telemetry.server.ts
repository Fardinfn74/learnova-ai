/**
 * Lightweight in-process AI observability & telemetry ring buffer.
 * Records only PII-free metadata (model, provider, task, latency, char counts,
 * failover flag, PII redaction count). Never logs raw prompts or responses.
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

const MAX_EVENTS = 250;
const ring: AiTelemetryEvent[] = [];

export function recordAiTelemetry(event: Omit<AiTelemetryEvent, "ts">): void {
  ring.push({ ...event, ts: new Date().toISOString() });
  if (ring.length > MAX_EVENTS) ring.splice(0, ring.length - MAX_EVENTS);
}

export function getAiTelemetrySnapshot() {
  const total = ring.length;
  if (total === 0) {
    return {
      totalRequests: 0,
      successRate: 100,
      avgLatencyMs: 0,
      failoverCount: 0,
      piiRedactionsTotal: 0,
      byProvider: {} as Record<string, number>,
      byTask: {} as Record<string, number>,
      recent: [] as AiTelemetryEvent[],
    };
  }
  let okCount = 0;
  let latencySum = 0;
  let failoverCount = 0;
  let piiRedactionsTotal = 0;
  const byProvider: Record<string, number> = {};
  const byTask: Record<string, number> = {};

  for (const ev of ring) {
    if (ev.ok) okCount += 1;
    latencySum += ev.latencyMs;
    if (ev.failoverUsed) failoverCount += 1;
    piiRedactionsTotal += ev.piiRedactedCount;
    byProvider[ev.provider] = (byProvider[ev.provider] ?? 0) + 1;
    byTask[ev.task] = (byTask[ev.task] ?? 0) + 1;
  }

  return {
    totalRequests: total,
    successRate: Math.round((okCount / total) * 1000) / 10,
    avgLatencyMs: Math.round(latencySum / total),
    failoverCount,
    piiRedactionsTotal,
    byProvider,
    byTask,
    recent: ring.slice(-20).reverse(),
  };
}
