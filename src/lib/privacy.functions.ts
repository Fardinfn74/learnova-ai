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
    const db = context.supabase as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: unknown }>;
          };
        };
      };
    };
    const { data, error } = await db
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

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateSixDigitOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

export const requestGuardianOtp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ guardianEmail: z.string().trim().email().max(254) }).parse(d))
  .handler(async ({ context, data }): Promise<{
    sent: boolean;
    deliveryMode: "resend_email" | "smtp_not_configured" | "migration_pending";
    message: string;
  }> => {
    const resendKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.GUARDIAN_EMAIL_FROM;
    // Honest disclosure: never fake email delivery or return OTP codes in API responses.
    if (!resendKey || !fromEmail) {
      return {
        sent: false,
        deliveryMode: "smtp_not_configured",
        message: "Email OTP delivery requires RESEND_API_KEY and GUARDIAN_EMAIL_FROM env vars (currently PLANNED).",
      };
    }

    const emailNormalized = data.guardianEmail.toLowerCase();
    const otp = generateSixDigitOtp();
    const emailHash = await sha256Hex(`learnova-email:${emailNormalized}`);
    const otpHash = await sha256Hex(`learnova-otp:${context.userId}:${otp}`);

    try {
      await userRpc(context.supabase, "create_guardian_otp_challenge", {
        p_email_hash: emailHash,
        p_otp_hash: otpHash,
        p_ttl_seconds: 900,
      });
    } catch {
      return {
        sent: false,
        deliveryMode: "migration_pending",
        message: "Apply migration 20261227000200_cohorts_and_consent_otp.sql to enable OTP challenges.",
      };
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [emailNormalized],
        subject: "LEARNOVA parent/guardian consent verification code",
        text: `Your LEARNOVA guardian verification code is ${otp}. It expires in 15 minutes. If you did not request this, ignore this email.`,
      }),
    });
    if (!res.ok) {
      throw new Error("Could not dispatch verification email. Check mail provider configuration.");
    }
    return {
      sent: true,
      deliveryMode: "resend_email",
      message: "Verification code sent to the guardian email address (expires in 15 minutes).",
    };
  });

export const verifyGuardianOtp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") }).parse(d))
  .handler(async ({ context, data }): Promise<{ verified: boolean; verificationMethod: string }> => {
    const otpHash = await sha256Hex(`learnova-otp:${context.userId}:${data.code}`);
    const row = await userRpc<{ verified?: boolean; verification_method?: string }>(
      context.supabase,
      "verify_guardian_otp_challenge",
      { p_otp_hash: otpHash },
    );
    return {
      verified: Boolean(row?.verified),
      verificationMethod: row?.verification_method ?? "self_attested",
    };
  });

export const revokeGuardianConsent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ revoked: boolean; verificationMethod: string }> => {
    const row = await userRpc<{ revoked?: boolean; verification_method?: string }>(
      context.supabase,
      "revoke_guardian_consent",
    );
    return {
      revoked: Boolean(row?.revoked),
      verificationMethod: row?.verification_method ?? "self_attested",
    };
  });
