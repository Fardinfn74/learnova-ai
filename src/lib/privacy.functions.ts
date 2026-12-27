import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/lib/auth-middleware";
import { userRpc } from "./db.server";

export const exportMyLearningData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [profileRes, threadsRes, notesRes, quizzesRes, attemptsRes, badgesRes, xpRes] = await Promise.all([
      supabase.from("profiles").select("id,display_name,preferred_language,xp,level,current_streak,last_active_date,created_at").eq("id", userId).maybeSingle(),
      supabase.from("threads").select("id,title,subject,created_at,updated_at").eq("user_id", userId).order("updated_at", { ascending: false }).limit(200),
      supabase.from("notes").select("id,title,summary,flashcards,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
      supabase.from("quizzes").select("id,topic,difficulty,language,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
      supabase.from("quiz_attempts").select("id,quiz_id,score,total,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
      supabase.from("badges").select("id,name,icon,earned_at").eq("user_id", userId).order("earned_at", { ascending: false }).limit(100),
      supabase.from("xp_events").select("id,amount,reason,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(500),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: "1.0",
      dataOwnerId: userId,
      profile: profileRes.data ?? null,
      threads: threadsRes.data ?? [],
      notes: notesRes.data ?? [],
      quizzes: quizzesRes.data ?? [],
      quizAttempts: attemptsRes.data ?? [],
      badges: badgesRes.data ?? [],
      xpEvents: xpRes.data ?? [],
    };
  });

export const deleteMyLearningData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const result = await userRpc<{
      notes_deleted: number;
      threads_deleted: number;
      quizzes_deleted: number;
    }>(context.supabase, "delete_my_learning_data");
    return result;
  });
