/**
 * Client- & server-safe export utilities for study notes, Anki-compatible
 * flashcard CSVs, and portable learner JSON exports (GDPR data portability).
 */
import { computeNormalizedGain } from "./mastery";

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value; // prevent CSV formula injection
  return `"${safe.replace(/"/g, '""')}"`;
}

export function flashcardsToCsv(
  cards: Array<{ question: string; answer: string }>,
  deckName = "LEARNOVA",
): string {
  const header = ["Front", "Back", "Deck"].map(escapeCsvCell).join(",");
  const rows = cards.map((c) =>
    [c.question, c.answer, deckName].map((v) => escapeCsvCell(String(v ?? ""))).join(","),
  );
  return [header, ...rows].join("\r\n");
}

export function noteToMarkdown(note: {
  title: string;
  summary: string;
  flashcards?: Array<{ question: string; answer: string }>;
}): string {
  const cardsSection = note.flashcards?.length
    ? "\n\n## Flashcards\n\n" +
      note.flashcards.map((c, i) => `### ${i + 1}. ${c.question}\n${c.answer}`).join("\n\n")
    : "";
  return `# ${note.title}\n\n${note.summary}${cardsSection}\n`;
}

export function xpEventsToCsv(
  events: Array<{ created_at?: string | null; reason?: string | null; amount?: number | null }>,
): string {
  const header = ["Timestamp", "Activity", "XP"].map(escapeCsvCell).join(",");
  const rows = events.map((e) =>
    [e.created_at ?? "", e.reason ?? "", String(e.amount ?? 0)].map(escapeCsvCell).join(","),
  );
  return [header, ...rows].join("\r\n");
}

export type CohortProgressRow = {
  learnerLabel: string;
  attempts: number;
  baselinePct: number | null;
  latestPct: number | null;
  deltaPct: number | null;
  streak: number;
};

/** Formula-injection-safe export of pseudonymized classroom cohort progress (no chat text or PII). */
export function cohortProgressToCsv(rows: CohortProgressRow[], cohortName = "Cohort"): string {
  const header = ["Cohort", "Learner", "Quiz Attempts", "Baseline %", "Latest %", "Delta (pp)", "Hake g", "Streak (days)"]
    .map(escapeCsvCell)
    .join(",");
  const body = rows.map((r) => {
    const hakeG =
      r.attempts >= 2 && r.baselinePct != null && r.latestPct != null
        ? computeNormalizedGain(r.baselinePct, r.latestPct)
        : null;
    return [
      cohortName,
      r.learnerLabel,
      String(r.attempts),
      r.baselinePct == null ? "" : String(r.baselinePct),
      r.latestPct == null ? "" : String(r.latestPct),
      r.deltaPct == null ? "" : String(r.deltaPct),
      hakeG == null ? "" : String(hakeG),
      String(r.streak),
    ]
      .map((v) => escapeCsvCell(String(v ?? "")))
      .join(",");
  });
  return [header, ...body].join("\r\n");
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
