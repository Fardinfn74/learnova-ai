import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/lib/auth-middleware";
import { userRpc } from "./db.server";
import type { CohortProgressRow } from "./data-export";

export type CohortItem = {
  id: string;
  name: string;
  subject: string;
  grade_band: string;
  join_code: string | null;
  role: "teacher" | "student";
  member_count: number | null;
  created_at: string;
};

export type CohortProgressSummary = {
  cohortId: string;
  cohortName: string;
  subject: string;
  gradeBand: string;
  rows: CohortProgressRow[];
};

const MIGRATION_MSG = "Classroom cohorts require migration 20261227000200_cohorts_and_consent_otp.sql on Supabase.";

export const listMyCohorts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ready: boolean; teaching: CohortItem[]; enrolled: CohortItem[]; error?: string }> => {
    try {
      const res = await userRpc<{ teaching?: CohortItem[]; enrolled?: CohortItem[] }>(context.supabase, "list_my_cohorts");
      return { ready: true, teaching: res?.teaching ?? [], enrolled: res?.enrolled ?? [] };
    } catch {
      return { ready: false, teaching: [], enrolled: [], error: MIGRATION_MSG };
    }
  });

export const createCohort = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      name: z.string().trim().min(2).max(120),
      subject: z.string().trim().min(2).max(60).default("general"),
      gradeBand: z.string().trim().min(1).max(30).default("9-10"),
    }).parse(d),
  )
  .handler(async ({ context, data }): Promise<CohortItem> => {
    return userRpc<CohortItem>(context.supabase, "create_classroom_cohort", {
      p_name: data.name,
      p_subject: data.subject,
      p_grade_band: data.gradeBand,
    });
  });

export const joinCohort = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      joinCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8}$/, "Enter an 8-character join code"),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    return userRpc<{ id: string; name: string; subject: string; grade_band: string }>(
      context.supabase,
      "join_cohort_by_code",
      { p_join_code: data.joinCode },
    );
  });

export const getCohortSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ cohortId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<CohortProgressSummary> => {
    return userRpc<CohortProgressSummary>(context.supabase, "get_cohort_progress_summary", {
      p_cohort_id: data.cohortId,
    });
  });
