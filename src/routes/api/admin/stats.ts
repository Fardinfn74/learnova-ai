import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { getAiTelemetrySnapshot } from "@/lib/telemetry.server";
import { CURATED_YOUTUBE_VIDEOS } from "@/lib/youtube-curated";

export const Route = createFileRoute("/api/admin/stats")({
  server: {
    handlers: {
      GET: async () => {
        const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
        const anon = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

        let dbConnected = false;
        let users = 0;
        let quizzes = 0;
        let notes = 0;

        if (url && anon) {
          try {
            const sb = createClient(url, anon, { auth: { persistSession: false } });
            const { data, error } = await sb.rpc("public_stats");
            if (!error && data && typeof data === "object") {
              dbConnected = true;
              const row = data as Record<string, unknown>;
              users = Number(row.learners ?? row.users ?? 0);
              quizzes = Number(row.quizzes ?? 0);
              notes = Number(row.notes ?? 0);
            }
          } catch {
            dbConnected = false;
          }
        }

        // Public aggregate metrics only (no raw prompt traces, user IDs, or recent event logs).
        return Response.json(
          {
            dbConnected,
            users,
            quizzes,
            notes,
            curatedLessons: CURATED_YOUTUBE_VIDEOS.length,
            telemetry: getAiTelemetrySnapshot({ includeRecent: false }),
            checkedAt: new Date().toISOString(),
          },
          { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
        );
      },
    },
  },
});
