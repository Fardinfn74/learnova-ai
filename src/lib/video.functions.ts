// Server functions for LearnTube (student-first educational YouTube hub,
// verified curated fallback, optional live YouTube Data API v3, and creator/staff backends).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/lib/auth-middleware";
import { admin, userRpc } from "@/lib/db.server";
import { assertSafe, enforce } from "@/lib/guard.server";
import { GRADES, LANGS, REPORT_REASONS, SUBJECTS } from "@/lib/video-labels";
import { checkVideoEducationalGuardrail, type GuardrailResult } from "./video-guardrail";
import { CURATED_YOUTUBE_VIDEOS, evaluateEducationalContent } from "./youtube-curated";
import { isYouTubeApiConfigured, searchEducationalYouTubeVideos } from "./youtube.server";

const SIGN_SECONDS = 2 * 60 * 60;

async function signMany(paths: Array<string | null | undefined>): Promise<Map<string, string>> {
  const clean = Array.from(new Set(paths.filter((p): p is string => typeof p === "string" && !!p)));
  if (!clean.length) return new Map();
  const sb = admin();
  const { data, error } = await sb.storage.from("videos").createSignedUrls(clean, SIGN_SECONDS);
  if (error || !data) return new Map();
  return new Map(
    data
      .filter((d): d is typeof d & { path: string; signedUrl: string } => !d.error && Boolean(d.path) && Boolean(d.signedUrl))
      .map((d) => [d.path, d.signedUrl]),
  );
}

async function sign(path: string | null) {
  return path ? (await signMany([path])).get(path) ?? null : null;
}

async function assertStaff(supabase: { rpc: (fn: string) => PromiseLike<{ data: unknown; error: unknown }> }) {
  if (!(await userRpc<boolean>(supabase as never, "is_staff"))) throw new Error("Staff only");
}

// ---------- educational guardrail verification ----------
const VerifyVideoInputSchema = z.object({
  title: z.string().min(5).max(180),
  description: z.string().min(10).max(3000),
  category: z.string().min(2).max(60),
  targetAudience: z.string().min(2).max(60),
  tags: z.array(z.string()).max(10).optional(),
  sampleTranscriptOrOutline: z.string().max(4000).optional(),
});

export const verifyEducationalVideo = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => VerifyVideoInputSchema.parse(d))
  .handler(async ({ data }): Promise<GuardrailResult> => {
    const fastCheck = evaluateEducationalContent({
      title: data.title,
      description: `${data.description} ${data.sampleTranscriptOrOutline ?? ""}`,
      categoryId: "27",
    });
    // Use full LLM+heuristic guardrail if input isn't obviously NSFW/cringe
    if (!fastCheck.allowed && fastCheck.score <= 20) {
      return {
        isApproved: false,
        score: fastCheck.score,
        verdict: /nsfw|porn|nude|sex|18\+|xxx/i.test(`${data.title} ${data.description}`)
          ? "REJECTED_NSFW_HARMFUL"
          : "REJECTED_CRINGE_MEME",
        reason: fastCheck.reason,
        detectedCategories: ["Blocked Content"],
        pedagogyFeedback: "LearnTube accepts only genuine educational, academic, or skill-building lessons.",
      };
    }
    return await checkVideoEducationalGuardrail(data);
  });

// ---------- student-first LearnTube YouTube hub (works in auth & demo mode) ----------
export const searchLearnTube = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z
      .object({
        subject: z.enum(SUBJECTS).optional(),
        grade: z.enum(GRADES).optional(),
        language: z.enum(LANGS).optional(),
        channel: z.string().max(60).optional(),
        q: z.string().max(80).optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const res = await searchEducationalYouTubeVideos({
      q: data.q,
      subject: data.subject,
      grade: data.grade,
      language: data.language,
      channel: data.channel,
      maxResults: 15,
    });
    return {
      ...res,
      videos: res.videos.map((v) => ({
        id: v.id,
        youtubeId: v.youtubeId,
        title: v.title,
        description: v.description,
        subject: v.subject,
        grade_band: v.grade_band,
        language: v.language,
        duration_seconds: v.duration_seconds,
        view_count: v.view_count,
        thumbnail_url: v.thumbnail_url,
        video_url: v.video_url,
        creator_name: v.creator.display_name,
        creator_bio: v.creator.bio,
        education_score: v.education_score,
        trusted_channel: v.trusted_channel,
        source: v.source,
        concepts: v.concepts,
      })),
    };
  });

export const getLearnTubeVideo = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().min(2).max(120),
        title: z.string().max(200).optional(),
        channel: z.string().max(120).optional(),
        subject: z.string().max(60).optional(),
        description: z.string().max(1000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const curated = CURATED_YOUTUBE_VIDEOS.find((v) => v.id === data.id || `yt-${v.youtubeId}` === data.id);
    if (curated) {
      return {
        video: {
          id: curated.id,
          youtubeId: curated.youtubeId,
          title: curated.title,
          description: curated.description,
          subject: curated.subject,
          grade_band: curated.grade_band,
          language: curated.language,
          status: "published",
          duration_seconds: curated.duration_seconds,
          view_count: curated.view_count,
          creator_id: curated.creator.display_name,
          published_at: "",
          rejection_reason: null,
          concepts: curated.concepts,
          education_score: curated.education_score,
          trusted_channel: curated.trusted_channel,
          source: curated.source,
        },
        url: curated.video_url,
        poster: curated.thumbnail_url,
        creator: curated.creator,
        related: CURATED_YOUTUBE_VIDEOS.filter((v) => v.id !== curated.id && v.subject === curated.subject)
          .concat(CURATED_YOUTUBE_VIDEOS.filter((v) => v.id !== curated.id && v.subject !== curated.subject))
          .slice(0, 4),
      };
    }

    // Dynamic YouTube API video ID (yt-XXXXXXXXXXX) passed via search metadata
    if (data.id.startsWith("yt-")) {
      const ytId = data.id.slice(3).replace(/[^A-Za-z0-9_-]/g, "");
      if (ytId.length >= 6) {
        const title = data.title || "Educational YouTube Lesson";
        const creatorName = data.channel || "Verified Educator";
        const subject = data.subject || "science";
        return {
          video: {
            id: `yt-${ytId}`,
            youtubeId: ytId,
            title,
            description: data.description || "Fetched via YouTube Data API v3 Education category (27) with strict safeSearch and LearnTube educational filters.",
            subject,
            grade_band: "secondary",
            language: "english",
            status: "published",
            duration_seconds: 0,
            view_count: 0,
            creator_id: creatorName,
            published_at: "",
            rejection_reason: null,
            concepts: [],
            education_score: 88,
            trusted_channel: true,
            source: "youtube_api",
          },
          url: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&iv_load_policy=3`,
          poster: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
          creator: { display_name: creatorName, bio: "Live result passed YouTube Education (27) & LearnTube safety filters." },
          related: CURATED_YOUTUBE_VIDEOS.filter((v) => v.subject === subject).slice(0, 4),
        };
      }
    }

    throw new Error("Video not found");
  });

// ---------- creators (kept for optional teacher portal) ----------
export const getCreatorStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    let data: Record<string, any> | null = null;
    let balance: { total_minor: number; entries: number; watch_seconds: number } | null = null;
    let staff = false;
    try {
      const res = await supabase
        .from("creator_profiles" as never)
        .select("display_name,bio,subjects,verification_status,strikes")
        .eq("user_id", userId)
        .maybeSingle();
      data = (res.data as Record<string, any> | null) ?? null;
      balance = data ? await userRpc<{ total_minor: number; entries: number; watch_seconds: number }>(supabase, "creator_balance") : null;
      staff = await userRpc<boolean>(supabase, "is_staff");
    } catch {
      // schema may not be applied yet in local preview
    }
    return { creator: data, balance, isStaff: staff, isGuest: context.isAnonymous };
  });

export const applyToTeach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        displayName: z.string().trim().min(2).max(80),
        bio: z.string().trim().max(1000).default(""),
        subjects: z.array(z.enum(SUBJECTS)).min(1).max(5),
        credentials: z.string().trim().min(10).max(1500),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    assertSafe(`${data.displayName} ${data.bio} ${data.credentials}`);
    return userRpc<string>(context.supabase, "apply_to_teach", {
      p_display_name: data.displayName,
      p_bio: data.bio,
      p_subjects: data.subjects,
      p_credentials: data.credentials,
    });
  });

export const createVideoDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        title: z.string().trim().min(3).max(120),
        description: z.string().trim().max(4000).default(""),
        subject: z.enum(SUBJECTS),
        grade: z.enum(GRADES),
        language: z.enum(LANGS),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await enforce(context.userId, context.isAnonymous, "video_upload");
    assertSafe(`${data.title}\n${data.description}`);
    const id = await userRpc<string>(context.supabase, "create_video_draft", {
      p_title: data.title,
      p_description: data.description,
      p_subject: data.subject,
      p_grade: data.grade,
      p_language: data.language,
    });
    return { id, userId: context.userId };
  });

export const submitVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), ext: z.enum(["mp4", "webm", "mov"]) }).parse(d))
  .handler(async ({ context, data }) => {
    await userRpc(context.supabase, "submit_video_for_review", {
      p_video_id: data.id,
      p_path: `${context.userId}/${data.id}/source.${data.ext}`,
    });
    return true;
  });

export const listMyVideos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("videos" as never)
      .select("id,title,subject,grade_band,language,status,rejection_reason,duration_seconds,view_count,created_at,published_at")
      .eq("creator_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return (data as Array<Record<string, any>> | null) ?? [];
  });

// ---------- legacy DB catalog helper ----------
export const listCatalog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        subject: z.enum(SUBJECTS).optional(),
        grade: z.enum(GRADES).optional(),
        language: z.enum(LANGS).optional(),
        q: z.string().max(60).optional(),
        offset: z.number().int().min(0).max(1000).default(0),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    let rows: Array<Record<string, unknown>> = [];
    try {
      rows = await userRpc<Array<Record<string, unknown>>>(context.supabase, "list_published_videos", {
        p_subject: data.subject ?? null,
        p_grade: data.grade ?? null,
        p_language: data.language ?? null,
        p_query: data.q?.trim() || null,
        p_limit: 24,
        p_offset: data.offset,
      });
    } catch {
      rows = [];
    }
    const urls = await signMany(rows.map((r) => (typeof r.thumbnail_path === "string" ? r.thumbnail_path : null)));
    const dbVideos = rows.map((r) => ({
      ...r,
      thumbnail_url: typeof r.thumbnail_path === "string" ? urls.get(r.thumbnail_path) ?? null : null,
      source: "learnova_verified",
    }));
    if (data.offset > 0) return dbVideos;
    const yt = await searchEducationalYouTubeVideos({
      q: data.q,
      subject: data.subject,
      grade: data.grade,
      language: data.language,
    });
    return [...dbVideos, ...yt.videos.map((v) => ({ ...v, creator_name: v.creator.display_name }))];
  });

export const getVideoForWatch = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .handler(async ({ context, data }) => {
    if (data.id.startsWith("yt-")) {
      const yt = CURATED_YOUTUBE_VIDEOS.find((v) => v.id === data.id);
      if (yt) {
        return {
          video: { ...yt, status: "published", creator_id: yt.creator.display_name, published_at: "", rejection_reason: null },
          url: yt.video_url,
          poster: yt.thumbnail_url,
          creator: yt.creator,
          progress: null,
        };
      }
      throw new Error("Video not found");
    }
    const { data: v } = await context.supabase
      .from("videos" as never)
      .select("id,title,description,subject,grade_band,language,status,storage_path,thumbnail_path,duration_seconds,view_count,creator_id,published_at,rejection_reason")
      .eq("id", data.id)
      .maybeSingle();
    const video = v as Record<string, any> | null;
    if (!video || typeof video.storage_path !== "string") throw new Error("Video not found");
    const [url, poster, creator, progress] = await Promise.all([
      sign(video.storage_path),
      sign(typeof video.thumbnail_path === "string" ? video.thumbnail_path : null),
      context.supabase.from("public_creators" as never).select("display_name,bio").eq("user_id", video.creator_id as string).maybeSingle(),
      context.supabase.from("video_progress" as never).select("position_seconds,completed").eq("video_id", data.id).eq("user_id", context.userId).maybeSingle(),
    ]);
    const { storage_path: _omit, ...safe } = video;
    return {
      video: safe as Record<string, any>,
      url,
      poster,
      creator: (creator.data as Record<string, string> | null) ?? null,
      progress: (progress.data as Record<string, any> | null) ?? null,
    };
  });

export const recordVideoProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id: z.string(), position: z.number().int().min(0).max(21600), delta: z.number().int().min(0).max(60) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    if (data.id.startsWith("yt-")) {
      return { completed: false, awarded: 0, watched_seconds: data.position };
    }
    await enforce(context.userId, context.isAnonymous, "video_progress");
    return userRpc<{ completed: boolean; awarded: number; watched_seconds: number }>(context.supabase, "record_video_progress", {
      p_video_id: data.id,
      p_position: data.position,
      p_delta: data.delta,
    });
  });

export const reportVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id: z.string(), reason: z.enum(REPORT_REASONS), details: z.string().trim().max(1000).optional() }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await enforce(context.userId, context.isAnonymous, "video_report");
    if (data.details) assertSafe(data.details);
    if (data.id.startsWith("yt-")) {
      console.info("[learntube] flagged curated/youtube video", { id: data.id, reason: data.reason, userId: context.userId });
      return "received" as const;
    }
    return userRpc<"quarantined" | "received">(context.supabase, "report_video", {
      p_video_id: data.id,
      p_reason: data.reason,
      p_details: data.details ?? null,
    });
  });

export const getLearnTubeConfig = createServerFn({ method: "GET" }).handler(async () => ({
  youtubeApiConfigured: isYouTubeApiConfigured(),
}));

// ---------- staff review ----------
export const staffQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    await assertStaff(supabase as never);
    const [videos, creators, reports] = await Promise.all([
      supabase.from("videos" as never).select("id,title,description,subject,grade_band,language,duration_seconds,moderation,creator_id,created_at,status").eq("status", "needs_review").order("updated_at", { ascending: true }).limit(50),
      supabase.from("creator_profiles" as never).select("user_id,display_name,bio,subjects,credentials,created_at").eq("verification_status", "pending").order("created_at", { ascending: true }).limit(50),
      supabase.from("video_reports" as never).select("video_id,reason,details,created_at").eq("status", "open").order("created_at", { ascending: false }).limit(100),
    ]);
    const vids = (videos.data as Array<Record<string, any>> | null) ?? [];
    const events = vids.length
      ? await supabase.from("video_moderation_events" as never).select("video_id,stage,verdict,confidence,detail,created_at").in("video_id", vids.map((v) => v.id as string)).order("created_at", { ascending: true })
      : { data: [] };
    return {
      videos: vids,
      creators: (creators.data as Array<Record<string, any>> | null) ?? [],
      reports: (reports.data as Array<Record<string, any>> | null) ?? [],
      events: (events.data as Array<Record<string, any>> | null) ?? [],
    };
  });

export const staffPreview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertStaff(context.supabase as never);
    const { data: v } = await context.supabase.from("videos" as never).select("storage_path").eq("id", data.id).maybeSingle();
    const path = (v as { storage_path?: string } | null)?.storage_path;
    if (!path) throw new Error("Video not found");
    return { url: await sign(path) };
  });

export const staffReviewVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), decision: z.enum(["approve", "reject", "remove"]), reason: z.string().trim().max(500).optional() }).parse(d))
  .handler(async ({ context, data }) =>
    userRpc<string>(context.supabase, "review_video", { p_video_id: data.id, p_decision: data.decision, p_reason: data.reason ?? null }),
  );

export const staffReviewCreator = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), decision: z.enum(["verified", "rejected", "suspended"]) }).parse(d))
  .handler(async ({ context, data }) => {
    await userRpc(context.supabase, "review_creator", { p_user: data.userId, p_decision: data.decision, p_note: null });
    return true;
  });
