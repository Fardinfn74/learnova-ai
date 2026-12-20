import { createFileRoute } from "@tanstack/react-router";
import { hasAnyAiKey, parseApiKeys } from "@/lib/ai-gateway";
import { isYouTubeApiConfigured } from "@/lib/youtube.server";
import { getAiTelemetrySnapshot } from "@/lib/telemetry.server";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const supabaseConfigured = Boolean(
          (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) &&
            (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY),
        );
        const groqKeyCount = parseApiKeys(process.env.GROQ_API_KEY).length;
        const geminiKeyCount = parseApiKeys(process.env.GEMINI_API_KEY).length;
        return Response.json(
          {
            status: "ok",
            service: "learnova-ai",
            timestamp: new Date().toISOString(),
            capabilities: {
              supabaseConfigured,
              serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
              aiConfigured: hasAnyAiKey(),
              preferGroq: process.env.AI_PREFER_GROQ !== "false",
              groqKeyPoolSize: groqKeyCount,
              geminiKeyPoolSize: geminiKeyCount,
              youtubeApiConfigured: isYouTubeApiConfigured(),
              piiRedaction: true,
              hybridLexicalRag: true,
              pgvectorMigrationReady: true,
            },
            telemetry: getAiTelemetrySnapshot(),
          },
          { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
        );
      },
    },
  },
});
