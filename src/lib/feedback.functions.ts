import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/lib/auth-middleware";
import { userRpc } from "./db.server";
import { redactPii } from "./pii-redact";

export type AiFlagReason = "inaccurate" | "unsafe" | "off_topic" | "language_mismatch" | "other";

export type AiFlagItem = {
  id: string;
  reason: AiFlagReason;
  excerpt: string;
  status: "open" | "reviewed" | "dismissed";
  reviewer_note: string | null;
  created_at: string;
  reviewed_at: string | null;
};

export const flagAiResponse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        reason: z.enum(["inaccurate", "unsafe", "off_topic", "language_mismatch", "other"]),
        excerpt: z.string().trim().min(1).max(1200),
        threadRef: z.string().trim().max(120).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    // Scrub any incidental PII before persisting excerpts to the human review queue.
    const cleanExcerpt = redactPii(data.excerpt).text.slice(0, 400);
    return userRpc<{ id: string; status: string; created_at: string }>(context.supabase, "submit_ai_flag", {
      p_reason: data.reason,
      p_excerpt: cleanExcerpt,
      p_thread_ref: data.threadRef ?? null,
    });
  });

export const listAiFlags = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AiFlagItem[]> => {
    try {
      const rows = await userRpc<AiFlagItem[]>(context.supabase, "list_ai_flags", { p_limit: 50 });
      return Array.isArray(rows) ? rows : [];
    } catch {
      // Gracefully return empty if migration 20261227000400 hasn't been applied yet or caller isn't staff.
      return [];
    }
  });

export const reviewAiFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        flagId: z.string().uuid(),
        status: z.enum(["reviewed", "dismissed"]),
        note: z.string().trim().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    return userRpc<{ id: string; status: string; reviewed_at: string }>(context.supabase, "review_ai_flag", {
      p_flag_id: data.flagId,
      p_status: data.status,
      p_note: data.note ?? null,
    });
  });
