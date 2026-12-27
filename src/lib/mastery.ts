/**
 * Deterministic (non-AI) learning-gain and topic mastery calculator.
 * Implements Hake's normalized gain g = (post - pre) / (100 - pre) alongside
 * raw percentage-point delta so Impact and Validity claims distinguish real
 * baseline-to-post improvement from missing or single-attempt evidence.
 */

export type QuizAttemptLite = {
  id?: string;
  topic: string;
  score: number;
  total: number;
  created_at?: string | null;
};

export type MasteryStatus =
  | "Not Started"
  | "Needs Practice"
  | "Developing"
  | "Proficient"
  | "Mastered";

export type TopicMastery = {
  topic: string;
  attempts: number;
  baselinePct: number;
  latestPct: number;
  deltaPct: number | null;
  normalizedGain: number | null;
  status: MasteryStatus;
  lastAttemptAt: string | null;
};

export function scoreToPct(score: number, total: number): number | null {
  if (!Number.isFinite(score) || !Number.isFinite(total) || total <= 0) return null;
  const clamped = Math.max(0, Math.min(total, score));
  return Math.round((clamped / total) * 1000) / 10;
}

export function classifyMastery(pct: number | null): MasteryStatus {
  if (pct == null) return "Not Started";
  if (pct >= 85) return "Mastered";
  if (pct >= 70) return "Proficient";
  if (pct >= 50) return "Developing";
  return "Needs Practice";
}

/** Hake's normalized learning gain in [-inf, 1], guarded when baseline is 100%. */
export function computeNormalizedGain(baselinePct: number, latestPct: number): number | null {
  const denom = 100 - baselinePct;
  if (!Number.isFinite(denom) || denom <= 0) return null;
  return Math.round(((latestPct - baselinePct) / denom) * 1000) / 1000;
}

export function normalizeTopicKey(topic: string): string {
  return topic.trim().toLowerCase().replace(/\s+/g, " ");
}

export function buildTopicMastery(attempts: QuizAttemptLite[]): TopicMastery[] {
  const groups = new Map<string, { displayTopic: string; rows: Array<{ pct: number; ts: string | null; order: number }> }>();

  attempts.forEach((a, order) => {
    const pct = scoreToPct(a.score, a.total);
    if (pct == null) return;
    const rawTopic = (a.topic || "General").trim() || "General";
    const key = normalizeTopicKey(rawTopic);
    const existing = groups.get(key) ?? { displayTopic: rawTopic, rows: [] };
    existing.rows.push({ pct, ts: a.created_at ?? null, order });
    groups.set(key, existing);
  });

  const out: TopicMastery[] = [];
  for (const { displayTopic, rows } of groups.values()) {
    rows.sort((a, b) => {
      if (a.ts && b.ts) return new Date(a.ts).getTime() - new Date(b.ts).getTime();
      return a.order - b.order;
    });
    const baselinePct = rows[0].pct;
    const latestPct = rows[rows.length - 1].pct;
    const hasPaired = rows.length >= 2;
    out.push({
      topic: displayTopic,
      attempts: rows.length,
      baselinePct,
      latestPct,
      deltaPct: hasPaired ? Math.round((latestPct - baselinePct) * 10) / 10 : null,
      normalizedGain: hasPaired ? computeNormalizedGain(baselinePct, latestPct) : null,
      status: classifyMastery(latestPct),
      lastAttemptAt: rows[rows.length - 1].ts,
    });
  }

  return out.sort((a, b) => {
    if (a.status !== b.status) {
      const rank: Record<MasteryStatus, number> = {
        "Needs Practice": 0,
        Developing: 1,
        "Not Started": 2,
        Proficient: 3,
        Mastered: 4,
      };
      return rank[a.status] - rank[b.status];
    }
    return a.latestPct - b.latestPct;
  });
}

export function summarizeLearningGains(topics: TopicMastery[]) {
  const paired = topics.filter((t) => t.deltaPct != null);
  if (!paired.length) {
    return {
      topicsTracked: topics.length,
      pairedTopics: 0,
      avgDeltaPct: null as number | null,
      avgNormalizedGain: null as number | null,
      masteredCount: topics.filter((t) => t.status === "Mastered").length,
      evidenceStatus: topics.length ? ("INSUFFICIENT_PAIRED_DATA" as const) : ("NO_ATTEMPTS" as const),
    };
  }
  const avgDelta = paired.reduce((s, t) => s + (t.deltaPct ?? 0), 0) / paired.length;
  const normValues = paired.map((t) => t.normalizedGain).filter((v): v is number => v != null);
  const avgNorm = normValues.length ? normValues.reduce((s, v) => s + v, 0) / normValues.length : null;
  return {
    topicsTracked: topics.length,
    pairedTopics: paired.length,
    avgDeltaPct: Math.round(avgDelta * 10) / 10,
    avgNormalizedGain: avgNorm != null ? Math.round(avgNorm * 1000) / 1000 : null,
    masteredCount: topics.filter((t) => t.status === "Mastered").length,
    evidenceStatus: "MEASURED_PRE_POST" as const,
  };
}
