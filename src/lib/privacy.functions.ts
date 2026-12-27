import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/lib/auth-middleware";
import { PRIVACY_POLICY_VERSION } from "./nova-prompts";
import { userRpc } from "./db.server";

export type GuardianConsentRecord = {
  persisted: boolean;
  isMinorMode: boolean;
  guardianAcknowledged: boolean;
  policyVersion: string;
  verificationMethod: "self_attested" | "email_otp_verified" | "school_admin_verified" | "local_only";
  updatedAt: string | null;
};

export const getGuardianConsent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<GuardianConsentRecord | null> => {
    const { data, error } = await (context.supabase as any)
      .from("guardian_consents")
      .select("is_minor_mode,guardian_acknowledged,policy_version,verification_method,updated_at")
      .eq("user_id", context.userId)
      .maybeSingle();

    if (error || !data) return null;
    return {
      persisted: true,
      isMinorMode: Boolean(data.is_minor_mode),
      guardianAcknowledged: Boolean(data.guardian_acknowledged),
      policyVersion: String(data.policy_version ?? PRIVACY_POLICY_VERSION),
      verificationMethod: (data.verification_method ?? "self_attested") as GuardianConsentRecord["verificationMethod"],
      updatedAt: typeof data.updated_at === "string" ? data.updated_at : null,
    };
  });

export const saveGuardianConsent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      isMinorMode: z.boolean(),
      guardianAcknowledged: z.boolean(),
    }).parse(d),
  )
  .handler(async ({ context, data }): Promise<GuardianConsentRecord> => {
    try {
      const row = await userRpc<{
        is_minor_mode: boolean;
        guardian_acknowledged: boolean;
        policy_version: string;
        verification_method: "self_attested" | "email_otp_verified" | "school_admin_verified";
        updated_at: string;
      }>(context.supabase, "record_guardian_consent", {
        p_is_minor: data.isMinorMode,
        p_guardian_ack: data.guardianAcknowledged,
        p_policy_version: PRIVACY_POLICY_VERSION,
      });
      return {
        persisted: true,
        isMinorMode: Boolean(row.is_minor_mode),
        guardianAcknowledged: Boolean(row.guardian_acknowledged),
        policyVersion: String(row.policy_version ?? PRIVACY_POLICY_VERSION),
        verificationMethod: row.verification_method ?? "self_attested",
        updatedAt: row.updated_at ?? new Date().toISOString(),
      };
    } catch {
      // Graceful fallback if migration 20261227000100_guardian_consent.sql has not been applied yet.
      return {
        persisted: false,
        isMinorMode: data.isMinorMode,
        guardianAcknowledged: data.guardianAcknowledged,
        policyVersion: PRIVACY_POLICY_VERSION,
        verificationMethod: "local_only",
        updatedAt: new Date().toISOString(),
      };
    }
  });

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
