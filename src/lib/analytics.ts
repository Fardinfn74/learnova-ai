/**
 * Deterministic (non-AI) learner analytics derived from stored XP events,
 * quiz attempts, and notes. Powers dashboard Recharts charts and next-step guidance.
 */

export type XpEventLite = {
  id?: string;
  amount: number;
  reason?: string | null;
  created_at?: string | null;
};

export type DailyActivityPoint = {
  date: string;
  label: string;
  xp: number;
  actions: number;
};

export type CategoryBreakdownPoint = {
  category: string;
  xp: number;
  count: number;
};

const CATEGORY_PATTERNS: Array<{ category: string; match: RegExp }> = [
  { category: "AI Tutor", match: /chat|voice|nova|room/i },
  { category: "Quizzes", match: /quiz|battle|mock/i },
  { category: "Notes & PDF", match: /summar|note|pdf|podcast/i },
  { category: "Code Lab", match: /code|c\s|python|sandbox/i },
  { category: "LearnTube", match: /video|lesson|watch/i },
  { category: "Visual & Games", match: /draw|game|course|abacus|module/i },
];

export function classifyXpReason(reason: string | null | undefined): string {
  const r = reason ?? "";
  for (const rule of CATEGORY_PATTERNS) {
    if (rule.match.test(r)) return rule.category;
  }
  return "Other";
}

export function buildDailyActivity(events: XpEventLite[], days = 7, now = new Date()): DailyActivityPoint[] {
  const buckets = new Map<string, DailyActivityPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
    buckets.set(key, { date: key, label, xp: 0, actions: 0 });
  }

  for (const ev of events) {
    if (!ev.created_at) continue;
    const key = new Date(ev.created_at).toISOString().slice(0, 10);
    const b = buckets.get(key);
    if (b) {
      b.xp += Math.max(0, Number(ev.amount) || 0);
      b.actions += 1;
    }
  }
  return Array.from(buckets.values());
}

export function buildCategoryBreakdown(events: XpEventLite[]): CategoryBreakdownPoint[] {
  const map = new Map<string, CategoryBreakdownPoint>();
  for (const ev of events) {
    const cat = classifyXpReason(ev.reason);
    const cur = map.get(cat) ?? { category: cat, xp: 0, count: 0 };
    cur.xp += Math.max(0, Number(ev.amount) || 0);
    cur.count += 1;
    map.set(cat, cur);
  }
  return Array.from(map.values()).sort((a, b) => b.xp - a.xp);
}

export function recommendNextAction(breakdown: CategoryBreakdownPoint[]): {
  title: string;
  reason: string;
  to: string;
} {
  const visited = new Set(breakdown.map((b) => b.category));
  if (!visited.has("LearnTube")) {
    return { title: "Watch a distraction-free lesson", reason: "Start a verified YouTube lesson with zero Shorts or ads.", to: "/app/videos" };
  }
  if (!visited.has("Quizzes")) {
    return { title: "Test recall with an adaptive quiz", reason: "Active recall locks concepts in faster than rereading.", to: "/app/quiz" };
  }
  if (!visited.has("Notes & PDF")) {
    return { title: "Summarize a chapter or PDF", reason: "Turn class notes into exportable Anki flashcards.", to: "/app/notes" };
  }
  const weakest = breakdown[breakdown.length - 1];
  if (weakest && weakest.category === "Code Lab") {
    return { title: "Practice in Code Lab", reason: "Hands-on coding builds muscle memory fast.", to: "/app/code-lab" };
  }
  return { title: "Keep your streak alive with Nova", reason: "Ask a Socratic follow-up question in Bangla or English.", to: "/app/chat" };
}
