import { describe, expect, it } from "vitest";
import { evaluateEducationalContent, isQueryBlocked, isTrustedChannel } from "../youtube-curated";
import { authenticateToken } from "../auth.server";

const video = (title: string, extra: Partial<Parameters<typeof evaluateEducationalContent>[0]> = {}) =>
  evaluateEducationalContent({ title, description: "subscribe for more", channelTitle: "Random Channel", categoryId: "27", durationSeconds: 600, ...extra });

describe("LearnTube never shows entertainment or unsafe videos", () => {
  it.each([
    "Funny cats - how to make your cat laugh",
    "Minecraft gameplay tutorial",
    "Official Music Video (learn the dance)",
    "Top 10 FAILS of the week",
    "হাসির নাটক | learn",
    "মজার ভিডিও ক্লাস",
    "পর্ন learn",
  ])("rejects %s", (title) => expect(video(title).allowed).toBe(false));

  it("rejects Shorts and non-education categories", () => {
    expect(video("Algebra lesson", { durationSeconds: 60 }).allowed).toBe(false);
    expect(video("Algebra lesson", { categoryId: "24" }).allowed).toBe(false);
  });

  it.each(["Quadratic equations class", "Sex chromosomes explained", "পিথাগোরাসের উপপাদ্য | গণিত ক্লাস"])("accepts the real lesson %s", (title) =>
    expect(video(title).allowed).toBe(true),
  );

  it("trusts exact channel names only", () => {
    expect(isTrustedChannel("freeCodeCamp.org")).toBe(true);
    expect(isTrustedChannel("Unlimited Pranks")).toBe(false); // used to match the substring "ted"
  });

  it("blocks entertainment searches but not study searches", () => {
    expect(isQueryBlocked("funny videos").blocked).toBe(true);
    expect(isQueryBlocked("photosynthesis").blocked).toBe(false);
  });
});

describe("auth", () => {
  it("no longer accepts the public demo token", async () => {
    expect(await authenticateToken("learnova-judge-demo-token")).toBeNull();
  });
});
