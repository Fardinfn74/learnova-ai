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

const DAY_MS = 86_400_000;
/** Per-instance cache: one search costs 101 of the 10,000 daily quota units. */
const searchCache = new Map<string, { at: number; value: YouTubeSearchResponse }>();

type VideoItem = {
  id: string;
  snippet?: { title?: string; description?: string; channelTitle?: string; categoryId?: string };
  contentDetails?: { duration?: string; contentRating?: { ytRating?: string } };
  status?: { embeddable?: boolean; privacyStatus?: string };
  statistics?: { viewCount?: string };
};

async function fetchDetails(ids: string[], apiKey: string): Promise<VideoItem[]> {
  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "snippet,contentDetails,status,statistics");
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("key", apiKey);
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error(`YouTube details status ${res.status}`);
  return ((await res.json()) as { items?: VideoItem[] }).items ?? [];
}

/** Returns null unless the video passes every check. */
function toVideo(item: VideoItem, params: { subject?: string; grade?: string }): EducationalVideo | null {
  if (item.contentDetails?.contentRating?.ytRating === "ytAgeRestricted") return null;
  if (item.status && (item.status.embeddable === false || item.status.privacyStatus !== "public")) return null;
  const title = item.snippet?.title ?? "";
  const description = item.snippet?.description ?? "";
  const channelTitle = item.snippet?.channelTitle ?? "";
  const duration = parseIsoDuration(item.contentDetails?.duration);
  const check = evaluateEducationalContent({ title, description, channelTitle, categoryId: item.snippet?.categoryId ?? "unknown", durationSeconds: duration });
  if (!check.allowed || !duration) return null;
  const combined = `${title} ${description}`;
  return {
    id: `yt-${item.id}`, youtubeId: item.id, title, description: description.slice(0, 320),
    subject: params.subject || inferSubject(combined),
    grade_band: (params.grade as EducationalVideo["grade_band"]) || "secondary",
    language: inferLanguage(combined), duration_seconds: duration, view_count: Number(item.statistics?.viewCount ?? 0),
    thumbnail_url: buildYouTubeThumb(item.id), video_url: buildEduEmbedUrl(item.id), source: "youtube_api",
    education_score: check.score, trusted_channel: check.trusted, creator: { display_name: channelTitle, bio: check.reason }, concepts: [],
  };
}

/** Server-side check for a single video id, so a typed URL cannot bypass the filter. */
export async function fetchVerifiedVideo(youtubeId: string): Promise<EducationalVideo | null> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey || !/^[A-Za-z0-9_-]{11}$/.test(youtubeId)) return null;
  const [item] = await fetchDetails([youtubeId], apiKey).catch(() => []);
  return item ? toVideo(item, {}) : null;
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

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey && query.length >= 2) {
    const key = `${query.toLowerCase()}|${params.subject ?? ""}`;
    const hit = searchCache.get(key);
    if (hit && Date.now() - hit.at < DAY_MS) return hit.value;
    try {
      const url = new URL("https://www.googleapis.com/youtube/v3/search");
      const topic = params.subject && params.subject !== "all" ? params.subject.replace(/_/g, " ") : "";
      for (const [k, v] of Object.entries({
        part: "snippet", type: "video", videoCategoryId: "27", safeSearch: "strict", videoEmbeddable: "true",
        maxResults: String(Math.min(20, params.maxResults ?? 12)), q: `${query} ${topic} lesson`.replace(/\s+/g, " ").trim(), key: apiKey,
      })) url.searchParams.set(k, v);
      const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (!res.ok) throw new Error(`YouTube search status ${res.status}`);
      const json = (await res.json()) as { items?: Array<{ id?: { videoId?: string } }> };
      const ids = (json.items ?? []).map((i) => i.id?.videoId).filter((x): x is string => Boolean(x));
      const details = ids.length ? await fetchDetails(ids, apiKey) : [];
      const videos = details.map((d) => toVideo(d, params)).filter((v): v is EducationalVideo => v !== null);
      videos.sort((a, b) => Number(b.trusted_channel) - Number(a.trusted_channel) || b.education_score - a.education_score);
      const value: YouTubeSearchResponse = { mode: "live_youtube_api", blockedCount: details.length - videos.length, videos, apiConfigured };
      if (searchCache.size >= 200) searchCache.clear();
      searchCache.set(key, { at: Date.now(), value });
      return value;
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
