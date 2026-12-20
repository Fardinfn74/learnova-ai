import { describe, expect, it } from "vitest";
import { redactPii } from "../pii-redact";
import { evaluateEducationalContent, isQueryBlocked, CURATED_YOUTUBE_VIDEOS } from "../youtube-curated";
import { flashcardsToCsv, noteToMarkdown, xpEventsToCsv } from "../data-export";
import { buildDailyActivity, buildCategoryBreakdown, recommendNextAction } from "../analytics";
import { chunkText, retrieveRelevantChunks, CORE_CURRICULUM_CHUNKS } from "../rag.server";

describe("pii-redact", () => {
  it("redacts emails, BD phone numbers, and API keys while keeping math intact", () => {
    const out = redactPii(
      "Email rahim@example.com phone +8801712345678 key gsk_1234567890abcdefghijklmnop solve 2x + 3 = 11",
    );
    expect(out.text).toContain("[REDACTED_EMAIL]");
    expect(out.text).toContain("[REDACTED_PHONE]");
    expect(out.text).toContain("[REDACTED_KEY]");
    expect(out.text).toContain("2x + 3 = 11");
    expect(out.redactedCount).toBe(3);
  });

  it("does not redact normal numeric years or equations", () => {
    const out = redactPii("Bangladesh became independent in 1971 and 2 + 2 = 4.");
    expect(out.redactedCount).toBe(0);
    expect(out.text).toBe("Bangladesh became independent in 1971 and 2 + 2 = 4.");
  });
});

describe("LearnTube educational filter", () => {
  it("blocks pranks, cringe, memes, NSFW queries and Shorts", () => {
    expect(isQueryBlocked("24 hour prank gone wrong").blocked).toBe(true);
    expect(isQueryBlocked("nsfw leaks 18+").blocked).toBe(true);
    expect(isQueryBlocked("python loops tutorial").blocked).toBe(false);

    expect(
      evaluateEducationalContent({
        title: "Quick tiktok dance",
        durationSeconds: 20,
        categoryId: "24",
      }).allowed,
    ).toBe(false);
  });

  it("approves verified educational channels and ensures no rickroll IDs exist", () => {
    const ok = evaluateEducationalContent({
      title: "The essence of calculus",
      channelTitle: "3Blue1Brown",
      categoryId: "27",
      durationSeconds: 1024,
    });
    expect(ok.allowed).toBe(true);
    expect(ok.score).toBeGreaterThanOrEqual(85);
    expect(CURATED_YOUTUBE_VIDEOS.every((v) => !v.video_url.includes("dQw4w9WgXcQ"))).toBe(true);
    expect(CURATED_YOUTUBE_VIDEOS.every((v) => v.video_url.includes("youtube-nocookie.com"))).toBe(true);
    expect(CURATED_YOUTUBE_VIDEOS.every((v) => v.grade_band !== ("early_learning" as string))).toBe(true);
  });
});

describe("data-export", () => {
  it("prevents CSV formula injection and formats Anki flashcards and Markdown", () => {
    const csv = flashcardsToCsv([{ question: "=CMD|calc", answer: "42" }], "Physics");
    expect(csv).toContain(`"'=CMD|calc"`);
    expect(xpEventsToCsv([{ amount: 10, reason: "Quiz" }])).toContain("10");
    expect(noteToMarkdown({ title: "Laws", summary: "F=ma", flashcards: [{ question: "Q", answer: "A" }] })).toContain("## Flashcards");
  });
});

describe("analytics", () => {
  it("aggregates 7-day activity and category breakdown deterministically", () => {
    const now = new Date("2026-12-19T12:00:00Z");
    const events = [
      { amount: 20, reason: "Quiz: Motion", created_at: "2026-12-19T08:00:00Z" },
      { amount: 15, reason: "Chat with Nova", created_at: "2026-12-18T08:00:00Z" },
    ];
    const daily = buildDailyActivity(events, 7, now);
    expect(daily).toHaveLength(7);
    expect(daily[6].xp).toBe(20);
    const cats = buildCategoryBreakdown(events);
    expect(cats[0].category).toBe("Quizzes");
    expect(recommendNextAction(cats).to).toBe("/app/videos");
  });
});

describe("hybrid lexical RAG", () => {
  it("chunks notes with overlap and ranks relevant curriculum snippets", () => {
    const chunks = chunkText("Sample", "alpha ".repeat(140), 200, 40);
    expect(chunks.length).toBeGreaterThan(2);

    const hits = retrieveRelevantChunks("Explain Ohm's law voltage resistance series", CORE_CURRICULUM_CHUNKS, 2);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].id).toBe("nctb-ohm");
  });
});
