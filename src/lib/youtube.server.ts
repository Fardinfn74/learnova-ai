/**
 * Server-only YouTube Data API v3 educational search connector.
 * Strictly queries videoCategoryId=27 (Education), safeSearch=strict,
 * videoEmbeddable=true, excludes YouTube Shorts, and applies our
 * educational scoring & anti-cringe/NSFW guardrail to every result.
 */
import {
  buildEduEmbedUrl,
  buildYouTubeThumb,
  CURATED_YOUTUBE_VIDEOS,
  evaluateEducationalContent,
  isQueryBlocked,
  type EducationalVideo,
} from "./youtube-curated";

export type YouTubeSearchResponse = {
  mode: "live_youtube_api" | "curated_fallback";
  blockedQuery?: string;
  blockedCount: number;
  videos: EducationalVideo[];
  apiConfigured: boolean;
};

function parseIsoDuration(iso: string | undefined): number {
  if (!iso) return 0;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

function inferSubject(text: string): string {
  const t = text.toLowerCase();
  if (/python|javascript|coding|program|algorithm|sql|html|css|neural|computer|c\+\+/.test(t)) return "ict_programming";
  if (/physics|gravity|velocity|newton|quantum|electric|circuit|optics/.test(t)) return "physics";
  if (/chem|molecule|atom|periodic|acid|bond|organic/.test(t)) return "chemistry";
  if (/bio|cell|dna|photosynthesis|plant|human body|genetics/.test(t)) return "biology";
  if (/math|calculus|algebra|geometry|equation|fraction|abacus|number|matrix/.test(t)) return "mathematics";
  if (/phonics|alphabet|counting|kids|toddler|kindergarten/.test(t)) return "early_learning";
  if (/bangla|bengali|বাংলা/.test(t)) return "bangla";
  if (/english|grammar|ielts|vocabulary/.test(t)) return "english";
  if (/history|economics|geography|civics/.test(t)) return "social_science";
  return "science";
}

function inferLanguage(text: string): "bangla" | "english" | "mixed" {
  const hasBn = /[\u0980-\u09FF]/.test(text);
  const hasEn = /[A-Za-z]{3,}/.test(text);
  if (hasBn && hasEn) return "mixed";
  if (hasBn) return "bangla";
  return "english";
}

export function isYouTubeApiConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY?.trim());
}

export async function searchEducationalYouTubeVideos(params: {
  q?: string;
  subject?: string;
  grade?: string;
  language?: string;
  channel?: string;
  maxResults?: number;
}): Promise<YouTubeSearchResponse> {
  const query = (params.q ?? "").trim();
  const apiConfigured = isYouTubeApiConfigured();

  if (query) {
    const check = isQueryBlocked(query);
    if (check.blocked) {
      return {
        mode: apiConfigured ? "live_youtube_api" : "curated_fallback",
        blockedQuery: check.reason,
        blockedCount: 1,
        videos: [],
        apiConfigured,
      };
    }
  }

  // If YOUTUBE_API_KEY is configured and user typed a search query, hit live YouTube Data API v3
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey && query.length >= 2) {
    try {
      const searchUrl = new URL("https://www.googleapis.com/youtube/v3/search");
      searchUrl.searchParams.set("part", "snippet");
      searchUrl.searchParams.set("type", "video");
      searchUrl.searchParams.set("videoCategoryId", "27"); // Education ONLY
      searchUrl.searchParams.set("safeSearch", "strict");
      searchUrl.searchParams.set("videoEmbeddable", "true");
      searchUrl.searchParams.set("videoDuration", "medium"); // Excludes <4m clickbait/Shorts; learners get focused lessons
      searchUrl.searchParams.set("maxResults", String(Math.min(20, params.maxResults ?? 12)));
      searchUrl.searchParams.set("q", `${query} ${params.subject && params.subject !== "all" ? params.subject.replace(/_/g, " ") : ""} lesson tutorial`.trim());
      searchUrl.searchParams.set("key", apiKey);

      const sRes = await fetch(searchUrl, { signal: AbortSignal.timeout(7000) });
      if (!sRes.ok) throw new Error(`YouTube search status ${sRes.status}`);
      const sJson = (await sRes.json()) as {
        items?: Array<{ id?: { videoId?: string }; snippet?: { title?: string; description?: string; channelTitle?: string } }>;
      };

      const ids = (sJson.items ?? []).map((i) => i.id?.videoId).filter((x): x is string => Boolean(x));
      if (!ids.length) {
        return { mode: "live_youtube_api", blockedCount: 0, videos: [], apiConfigured };
      }

      const vUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
      vUrl.searchParams.set("part", "snippet,contentDetails,statistics");
      vUrl.searchParams.set("id", ids.join(","));
      vUrl.searchParams.set("key", apiKey);
      const vRes = await fetch(vUrl, { signal: AbortSignal.timeout(7000) });
      if (!vRes.ok) throw new Error(`YouTube details status ${vRes.status}`);
      const vJson = (await vRes.json()) as {
        items?: Array<{
          id: string;
          snippet?: { title?: string; description?: string; channelTitle?: string; categoryId?: string };
          contentDetails?: { duration?: string };
          statistics?: { viewCount?: string };
        }>;
      };

      let blockedCount = 0;
      const accepted: EducationalVideo[] = [];
      for (const item of vJson.items ?? []) {
        const title = item.snippet?.title ?? "";
        const description = item.snippet?.description ?? "";
        const channelTitle = item.snippet?.channelTitle ?? "Verified Educator";
        const duration = parseIsoDuration(item.contentDetails?.duration);
        const evalResult = evaluateEducationalContent({
          title,
          description,
          channelTitle,
          categoryId: item.snippet?.categoryId,
          durationSeconds: duration,
        });
        if (!evalResult.allowed) {
          blockedCount += 1;
          continue;
        }
        const combined = `${title} ${description}`;
        accepted.push({
          id: `yt-${item.id}`,
          youtubeId: item.id,
          title,
          description: description.slice(0, 320),
          subject: params.subject || inferSubject(combined),
          grade_band: (params.grade as EducationalVideo["grade_band"]) || "secondary",
          language: inferLanguage(combined),
          duration_seconds: duration,
          view_count: Number(item.statistics?.viewCount ?? 0),
          thumbnail_url: buildYouTubeThumb(item.id),
          video_url: buildEduEmbedUrl(item.id),
          source: "youtube_api",
          education_score: evalResult.score,
          trusted_channel: evalResult.trusted,
          creator: { display_name: channelTitle, bio: evalResult.reason },
          concepts: [],
        });
      }

      accepted.sort((a, b) => Number(b.trusted_channel) - Number(a.trusted_channel) || b.education_score - a.education_score);
      return { mode: "live_youtube_api", blockedCount, videos: accepted, apiConfigured };
    } catch (e) {
      console.warn("[youtube.server] live search failed, falling back to curated catalog:", e instanceof Error ? e.message : e);
    }
  }

  // Fallback: filter verified curated YouTube educational catalog
  const ql = query.toLowerCase();
  const ch = (params.channel ?? "").toLowerCase();
  const filtered = CURATED_YOUTUBE_VIDEOS.filter((v) => {
    if (params.subject && v.subject !== params.subject) return false;
    if (params.grade && v.grade_band !== params.grade) return false;
    if (params.language && v.language !== params.language) return false;
    if (ch && !v.creator.display_name.toLowerCase().includes(ch)) return false;
    if (ql) {
      const hay = `${v.title} ${v.description} ${v.creator.display_name} ${v.subject} ${v.concepts.join(" ")}`.toLowerCase();
      return ql.split(/\s+/).every((tok) => hay.includes(tok));
    }
    return true;
  });

  return {
    mode: "curated_fallback",
    blockedCount: 0,
    videos: filtered,
    apiConfigured,
  };
}
