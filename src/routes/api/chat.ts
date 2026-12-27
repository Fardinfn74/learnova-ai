import { createFileRoute } from "@tanstack/react-router";
import "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { bearerToken, supabaseAnonKey, supabaseUrl } from "@/lib/auth.server";
import { convertToModelMessages, createUIMessageStream, createUIMessageStreamResponse, type UIMessage } from "ai";
import { compressConversationHistory, hasAnyAiKey, streamTextWithFailover } from "@/lib/ai-gateway";
import { buildChatSystem, PROMPT_VERSION, RAG_CORPUS_VERSION } from "@/lib/nova-prompts";
import { requireUser, clientIp, validateMessages, logEvent } from "@/lib/api-guards.server";
import { detectBangla, moderate, SAFETY_REPLIES } from "@/lib/moderation-rules";
import { enforce, RateLimitError } from "@/lib/guard.server";
import { grantXp } from "@/lib/db.server";
import { redactPii } from "@/lib/pii-redact";
import { CORE_CURRICULUM_CHUNKS, retrieveRelevantChunks } from "@/lib/rag.server";
import { recordAiTelemetry } from "@/lib/telemetry.server";

const jsonError = (status: number, error: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json", ...headers } });

function normalizeMessages(messages: any[]): any[] {
  return messages.map((m: any) => {
    const parts =
      Array.isArray(m.parts) && m.parts.length > 0
        ? m.parts.map((p: any) => ({ type: p?.type || "text", text: p?.text != null ? String(p.text) : "" }))
        : [{ type: "text", text: typeof m.content === "string" ? m.content : "" }];
    const content =
      typeof m.content === "string" ? m.content : parts.map((p: any) => (p?.type === "text" ? p.text || "" : "")).join("");
    return { ...m, role: m.role, content, parts };
  });
}

/** Text of a UI message, whether the client sent `parts` or plain `content`. */
function messageText(m: any): string {
  if (Array.isArray(m?.parts) && m.parts.length) return m.parts.map((p: any) => (p?.type === "text" ? p.text || "" : "")).join("");
  return typeof m?.content === "string" ? m.content : "";
}

/** A complete assistant reply delivered through the normal UI-message stream protocol. */
function staticReply(text: string): Response {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      const id = crypto.randomUUID();
      writer.write({ type: "start" });
      writer.write({ type: "start-step" });
      writer.write({ type: "text-start", id });
      writer.write({ type: "text-delta", id, delta: text });
      writer.write({ type: "text-end", id });
      writer.write({ type: "finish-step" });
      writer.write({ type: "finish", finishReason: "stop" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const auth = await requireUser(request);
        if (auth instanceof Response) return auth;

        let body: { messages?: UIMessage[] };
        try {
          body = await request.json();
        } catch {
          return jsonError(400, "bad json");
        }
        const messages = body.messages || [];
        const err = validateMessages(messages as never);
        if (err) return jsonError(400, err);

        const last = messages.slice().reverse().find((m) => m.role === "user");
        const lastText = messageText(last);

        const mod = moderate(lastText);
        if (!mod.ok) {
          logEvent("moderation_block", { route: "chat", userId: auth.userId, ip: clientIp(request), category: mod.category, preview: lastText.slice(0, 120) });
          if (mod.category === "self_harm") {
            // Never answer distress with an error: respond with care.
            return staticReply(detectBangla(lastText) ? SAFETY_REPLIES.self_harm.bn : SAFETY_REPLIES.self_harm.en);
          }
          return jsonError(400, "Request blocked by safety filter.");
        }

        try {
          await enforce(auth.userId, auth.isAnonymous, "chat");
        } catch (e) {
          if (e instanceof RateLimitError) return jsonError(429, e.message, { "Retry-After": String(e.retryAfter) });
          throw e;
        }

        logEvent("chat_request", { userId: auth.userId, guest: auth.isAnonymous, ip: clientIp(request), msgs: messages.length, chars: lastText.length });

        if (!hasAnyAiKey()) return jsonError(500, "AI not configured on server.");

        const isBangla = detectBangla(lastText);
        const startedAt = Date.now();
        let totalRedacted = 0;

        try {
          const sanitizedMessages = normalizeMessages(messages).map((m) => {
            if (m.role !== "user") return m;
            const red = redactPii(messageText(m));
            totalRedacted += red.redactedCount;
            if (!red.redactedCount) return m;
            return { ...m, content: red.text, parts: [{ type: "text", text: red.text }] };
          });
          let ragMode: "supabase_fts" | "memory_bm25" = "memory_bm25";
          let ragHits: Array<{ sourceTitle: string; text: string }> = [];
          const sbUrl = supabaseUrl();
          const sbAnon = supabaseAnonKey();
          const rawToken = bearerToken(request);
          if (sbUrl && sbAnon && rawToken) {
            try {
              const userClient = createClient(sbUrl, sbAnon, {
                auth: { persistSession: false, autoRefreshToken: false },
                global: { headers: { Authorization: `Bearer ${rawToken}` } },
              });
              const { data: dbChunks, error: ragErr } = await userClient.rpc("match_knowledge_chunks", {
                p_query: lastText.slice(0, 400),
                p_embedding: null,
                p_match_count: 2,
                p_subject: null,
              });
              if (!ragErr && Array.isArray(dbChunks) && dbChunks.length > 0) {
                ragMode = "supabase_fts";
                ragHits = dbChunks.map((row: Record<string, unknown>) => ({
                  sourceTitle: String(row.title ?? "Curriculum"),
                  text: String(row.content ?? ""),
                }));
              }
            } catch {
              /* fall back cleanly to in-memory BM25 corpus */
            }
          }
          if (ragHits.length === 0) {
            ragHits = retrieveRelevantChunks(lastText, CORE_CURRICULUM_CHUNKS, 2);
            ragMode = "memory_bm25";
          }
          const ragContext = ragHits.length
            ? `\n\nGrounded syllabus references (cite by title when relevant):\n${ragHits.map((h) => `- [${h.sourceTitle}]: ${h.text}`).join("\n")}`
            : "";

          const history = compressConversationHistory(sanitizedMessages, "chat");
          const modelMessages = await convertToModelMessages(history);
          const { modelId, failoverUsed, stream: deltas } = await streamTextWithFailover({
            tier: "quality",
            budget: "chat",
            system: buildChatSystem(isBangla) + ragContext,
            messages: modelMessages,
          });

          const stream = createUIMessageStream({
            execute: async ({ writer }) => {
              const id = crypto.randomUUID();
              let outputChars = 0;
              let streamOk = true;
              writer.write({ type: "start" });
              writer.write({ type: "start-step" });
              writer.write({ type: "text-start", id });
              try {
                for await (const delta of deltas) {
                  outputChars += delta.length;
                  writer.write({ type: "text-delta", id, delta });
                }
              } catch (e) {
                streamOk = false;
                console.error("[chat] stream interrupted:", modelId, e instanceof Error ? e.message : e);
                writer.write({ type: "text-delta", id, delta: isBangla ? "\n\n…(সংযোগে সমস্যা হয়েছে, আবার চেষ্টা করো)" : "\n\n…(connection hiccup — please try again)" });
              } finally {
                recordAiTelemetry({
                  task: "chat",
                  provider: modelId.split(":")[0] || "unknown",
                  model: modelId,
                  latencyMs: Date.now() - startedAt,
                  ok: streamOk,
                  failoverUsed,
                  piiRedactedCount: totalRedacted,
                  inputChars: lastText.length,
                  outputChars,
                });
              }
              writer.write({ type: "text-end", id });
              writer.write({ type: "finish-step" });
              writer.write({ type: "finish", finishReason: "stop" });
              void grantXp(auth.userId, "chat_reply");
            },
          });
          const responseHeaders: Record<string, string> = {
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "X-Learnova-Prompt-Version": PROMPT_VERSION,
            "X-Learnova-Rag-Version": RAG_CORPUS_VERSION,
            "X-Learnova-Rag-Mode": ragMode,
            "X-Learnova-Model": modelId,
          };
          if (ragHits.length) {
            responseHeaders["X-Learnova-Sources"] = encodeURIComponent(
              ragHits.map((h) => h.sourceTitle).join(" | "),
            );
          }
          return createUIMessageStreamResponse({ stream, headers: responseHeaders });
        } catch (e: unknown) {
          recordAiTelemetry({
            task: "chat",
            provider: "none",
            model: "all_failed",
            latencyMs: Date.now() - startedAt,
            ok: false,
            failoverUsed: true,
            piiRedactedCount: totalRedacted,
            inputChars: lastText.length,
            outputChars: 0,
          });
          const msg = e instanceof Error ? e.message : String(e);
          const isQuota = /429|quota|RESOURCE_EXHAUSTED|rate.?limit|overloaded/i.test(msg);
          console.error("[chat] error:", isQuota ? "QUOTA_EXCEEDED" : msg, "ip:", clientIp(request));
          return jsonError(
            isQuota ? 429 : 500,
            isQuota ? "Nova is resting for a moment (all API keys busy). Please try again in a minute! 🌙" : "Something went wrong. Please try again.",
            isQuota ? { "Retry-After": "60" } : {},
          );
        }
      },
    },
  },
});
