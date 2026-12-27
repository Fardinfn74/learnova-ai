/**
 * Idempotent curriculum chunk seeder for Supabase public.knowledge_chunks.
 * Usage:
 *   npx tsx scripts/seed-curriculum.ts --dry-run
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed-curriculum.ts
 *
 * Requires migrations 20261219000100_data_lifecycle_and_rag.sql and
 * 20261227000300_hybrid_rag_rpc.sql. Never invents copyrighted textbook content —
 * inserts only the original syllabus summaries in CORE_CURRICULUM_CHUNKS.
 */
import { createClient } from "@supabase/supabase-js";
import { CORE_CURRICULUM_CHUNKS } from "../src/lib/rag.server";
import { RAG_CORPUS_VERSION } from "../src/lib/nova-prompts";

const isDryRun = process.argv.includes("--dry-run");
const rows = CORE_CURRICULUM_CHUNKS.map((chunk) => ({
  owner_id: null,
  source_type: "curriculum",
  source_ref: chunk.id,
  title: chunk.sourceTitle,
  subject: chunk.subject ?? "general",
  content: chunk.text,
  corpus_version: chunk.version ?? RAG_CORPUS_VERSION,
}));

async function main() {
  if (isDryRun) {
    console.log(
      JSON.stringify(
        {
          mode: "DRY_RUN",
          corpusVersion: RAG_CORPUS_VERSION,
          chunkCount: rows.length,
          sourceRefs: rows.map((r) => r.source_ref),
        },
        null,
        2,
      ),
    );
    return;
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRole) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Re-run with --dry-run to preview.");
    process.exit(1);
  }

  const sb = createClient(url, serviceRole, { auth: { persistSession: false } });
  let upserted = 0;
  for (const row of rows) {
    const { data: existing, error: selErr } = await sb
      .from("knowledge_chunks")
      .select("id")
      .is("owner_id", null)
      .eq("source_ref", row.source_ref)
      .maybeSingle();
    if (selErr) throw selErr;

    if (existing?.id) {
      const { error } = await sb.from("knowledge_chunks").update(row).eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await sb.from("knowledge_chunks").insert(row);
      if (error) throw error;
    }
    upserted += 1;
  }

  console.log(JSON.stringify({ mode: "APPLIED", corpusVersion: RAG_CORPUS_VERSION, upserted }, null, 2));
}

main().catch((err) => {
  console.error("[seed-curriculum] failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
