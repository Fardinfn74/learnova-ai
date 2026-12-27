import { createFileRoute } from "@tanstack/react-router";
import { hasAnyAiKey } from "@/lib/ai-gateway";
import { isYouTubeApiConfigured } from "@/lib/youtube.server";
import { getAiTelemetrySnapshot } from "@/lib/telemetry.server";
import { PRIVACY_POLICY_VERSION, PROMPT_VERSION, RAG_CORPUS_VERSION } from "@/lib/nova-prompts";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const supabaseConfigured = Boolean(
          (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) &&
            (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY),
        );
        return Response.json(
          {
            status: "ok",
            service: "learnova-ai",
            timestamp: new Date().toISOString(),
            versions: {
              promptVersion: PROMPT_VERSION,
              ragCorpusVersion: RAG_CORPUS_VERSION,
              privacyPolicyVersion: PRIVACY_POLICY_VERSION,
            },
            // Public endpoint exposes capability booleans only — never secret configuration details or key pool counts.
            capabilities: {
              supabaseConfigured,
              aiConfigured: hasAnyAiKey(),
              youtubeApiConfigured: isYouTubeApiConfigured(),
              piiRedaction: true,
              hybridLexicalRag: true,
              pgvectorMigrationReady: true,
            },
            telemetry: getAiTelemetrySnapshot({ includeRecent: false }),
          },
          { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
        );
      },
    },
  },
});
