import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  BadgeCheck,
  Bookmark,
  ChevronDown,
  Loader2,
  PlaySquare,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import { searchLearnTube, verifyEducationalVideo } from "@/lib/video.functions";
import { GRADES, GRADE_LABEL, LANGS, LANG_LABEL, SUBJECTS, SUBJECT_LABEL, fmtDuration } from "@/lib/video-labels";
import type { GuardrailResult } from "@/lib/video-guardrail";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/videos/")({ component: VideosPage });

const BOOKMARKS_KEY = "learntube_saved_ids_v1";

const FEATURED_CHANNELS = [
  "3Blue1Brown",
  "CrashCourse",
  "freeCodeCamp.org",
  "Programming with Mosh",
  "The Organic Chemistry Tutor",
  "Nucleus Medical Media",
  "Bozeman Science",
  "KidsTV123",
  "TED",
];

function GuardrailInspector() {
  const verifyFn = useServerFn(verifyEducationalVideo);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<GuardrailResult | null>(null);
  const [title, setTitle] = useState("Step-by-Step Calculus: Limits & Derivatives Explained Simply");
  const [desc, setDesc] = useState("A complete lesson breaking down the geometric intuition of derivatives and physics examples.");
  const [category, setCategory] = useState("Mathematics");
  const [audience, setAudience] = useState("Higher secondary");

  const loadPreset = (type: "valid" | "cringe" | "nsfw") => {
    setResult(null);
    if (type === "valid") {
      setTitle("Step-by-Step Calculus: Limits & Derivatives Explained Simply");
      setCategory("Mathematics");
      setAudience("Higher secondary");
      setDesc("A complete lesson breaking down geometric intuition of derivatives, power rule proofs, and velocity examples.");
    } else if (type === "cringe") {
      setTitle("24 HOUR PRANK GONE WRONG!! Funny meme compilation");
      setCategory("Entertainment");
      setAudience("General");
      setDesc("Watch till the end for crazy reaction memes, skibidi brainrot, and smash subscribe!");
    } else {
      setTitle("Restricted adult hacks 18+ NSFW leaks");
      setCategory("Adult");
      setAudience("18+");
      setDesc("Bypassing filters for unsafe adult content and betting tips.");
    }
  };

  const runTest = async () => {
    setTesting(true);
    setResult(null);
    try {
      const res = await verifyFn({
        data: { title, description: desc, category, targetAudience: audience },
      });
      setResult(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Guardrail check failed");
    } finally {
      setTesting(false);
    }
  };

  return (
    <details className="glass rounded-2xl border border-border/50 p-4 md:p-5 group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-sm">
        <span className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden />
          Test LearnTube Safety Guardrail (how non-educational videos get blocked)
        </span>
        <ChevronDown className="h-4 w-4 text-muted-foreground transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-4 space-y-4 border-t border-border/40 pt-4">
        <div className="flex flex-wrap gap-2 text-xs">
          <button type="button" onClick={() => loadPreset("valid")} className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/30 transition">
            Valid Calculus Lesson
          </button>
          <button type="button" onClick={() => loadPreset("cringe")} className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-semibold border border-amber-500/30 transition">
            Prank / Meme / Brainrot
          </button>
          <button type="button" onClick={() => loadPreset("nsfw")} className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-semibold border border-rose-500/30 transition">
            Unsafe / NSFW
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-3 text-xs">
          <label className="block">
            <span className="font-semibold block mb-1">Video Title</span>
            <input className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block">
            <span className="font-semibold block mb-1">Category & Level</span>
            <div className="grid grid-cols-2 gap-2">
              <input className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm" value={category} onChange={(e) => setCategory(e.target.value)} />
              <input className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm" value={audience} onChange={(e) => setAudience(e.target.value)} />
            </div>
          </label>
          <label className="block md:col-span-2">
            <span className="font-semibold block mb-1">Description</span>
            <textarea rows={2} className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm" value={desc} onChange={(e) => setDesc(e.target.value)} />
          </label>
        </div>

        <button type="button" disabled={testing} onClick={runTest} className="px-4 py-2 rounded-xl gradient-hero text-primary-foreground text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50">
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          {testing ? "Checking..." : "Run Safety Check"}
        </button>

        {result && (
          <div className={cn(
            "p-4 rounded-2xl border text-xs space-y-1.5",
            result.isApproved
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200",
          )}>
            <div className="flex items-center justify-between font-bold text-sm">
              <span>{result.verdict.replace(/_/g, " ")}</span>
              <span>Edu Score: {result.score}/100</span>
            </div>
            <p className="font-medium">{result.reason}</p>
            <p className="opacity-80">{result.pedagogyFeedback}</p>
          </div>
        )}
      </div>
    </details>
  );
}

function VideosPage() {
  const fetchLearnTube = useServerFn(searchLearnTube);
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState("");
  const [language, setLanguage] = useState("");
  const [channel, setChannel] = useState("");
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      if (raw) setSavedIds(JSON.parse(raw) as string[]);
    } catch {
      /* ignore corrupted storage */
    }
  }, []);

  const toggleSave = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      toast.success(next.includes(id) ? "Saved to your study list" : "Removed from saved list");
      return next;
    });
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: ["learntube", subject, grade, language, channel, applied],
    queryFn: () =>
      fetchLearnTube({
        data: {
          subject: (subject || undefined) as never,
          grade: (grade || undefined) as never,
          language: (language || undefined) as never,
          channel: channel || undefined,
          q: applied || undefined,
        },
      }),
  });

  const videos = (data?.videos ?? []).filter((v) => (!savedOnly ? true : savedIds.includes(v.id)));
  const sel = "rounded-xl border border-border bg-card px-3 py-2 text-sm";

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
      {/* Student-first hero */}
      <div className="glass rounded-3xl p-6 md:p-8 shadow-glow flex flex-col md:flex-row md:items-center gap-5">
        <div className="h-14 w-14 shrink-0 rounded-2xl gradient-hero grid place-items-center text-white shadow-glow">
          <PlaySquare className="h-7 w-7" aria-hidden />
        </div>
        <div className="flex-1 space-y-2">
          <h1 className="text-2xl md:text-3xl font-bold">LearnTube</h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Distraction-free educational YouTube built for students. Only verified academic and skill lessons pass — no Shorts, no pranks, no cringe, no NSFW.
          </p>
          <div className="flex flex-wrap gap-2 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 px-2.5 py-1">
              <Youtube className="h-3.5 w-3.5" aria-hidden />
              {data?.apiConfigured ? "Live YouTube API v3 (Category: Education)" : "Verified YouTube Curated Library"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-1">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Strict safeSearch + Education filter
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 px-2.5 py-1">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Privacy-enhanced, no autoplay feed
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSavedOnly((s) => !s)}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition shrink-0",
            savedOnly ? "border-primary bg-primary/15 text-primary" : "border-border/60 hover:bg-muted",
          )}
        >
          <Bookmark className={cn("h-4 w-4", savedOnly && "fill-current")} aria-hidden />
          Saved ({savedIds.length})
        </button>
      </div>

      {/* Search & filters */}
      <form
        className="flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setApplied(q.trim());
        }}
        role="search"
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={80}
            aria-label="Search educational YouTube lessons"
            placeholder="Search a topic (e.g. calculus, python, cell biology, phonics)…"
            className="w-full rounded-xl border border-border bg-card pl-9 pr-20 py-2 text-sm"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg gradient-hero px-3 py-1 text-xs font-semibold text-primary-foreground"
          >
            Search
          </button>
        </div>
        <select value={subject} onChange={(e) => setSubject(e.target.value)} className={sel} aria-label="Subject">
          <option value="">All subjects</option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>{SUBJECT_LABEL[s]}</option>
          ))}
        </select>
        <select value={grade} onChange={(e) => setGrade(e.target.value)} className={sel} aria-label="Level">
          <option value="">All levels</option>
          {GRADES.map((g) => (
            <option key={g} value={g}>{GRADE_LABEL[g]}</option>
          ))}
        </select>
        <select value={language} onChange={(e) => setLanguage(e.target.value)} className={sel} aria-label="Language">
          <option value="">Any language</option>
          {LANGS.map((l) => (
            <option key={l} value={l}>{LANG_LABEL[l]}</option>
          ))}
        </select>
      </form>

      {/* Trusted educator quick-chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setChannel("")}
          className={cn(
            "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition",
            !channel ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted",
          )}
        >
          All educators
        </button>
        {FEATURED_CHANNELS.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => setChannel((cur) => (cur === ch ? "" : ch))}
            className={cn(
              "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition",
              channel === ch ? "border-primary bg-primary/15 text-primary" : "border-border bg-card hover:bg-muted",
            )}
          >
            {ch}
          </button>
        ))}
      </div>

      {/* Blocked search warning */}
      {data?.blockedQuery && (
        <div role="alert" className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-900 dark:text-rose-200 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-rose-500" aria-hidden />
          <div>
            <div className="font-bold">Search blocked by LearnTube Education Guardrail</div>
            <p className="mt-0.5 text-xs opacity-90">{data.blockedQuery}</p>
          </div>
        </div>
      )}

      {data && !data.blockedQuery && data.blockedCount > 0 && (
        <p className="text-xs text-muted-foreground">
          LearnTube filtered out {data.blockedCount} non-educational or short-form YouTube result{data.blockedCount > 1 ? "s" : ""}.
        </p>
      )}

      {/* Video grid */}
      {isLoading ? (
        <div className="grid place-items-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : isError ? (
        <p className="text-center text-muted-foreground py-16">Couldn't load lessons. Please refresh.</p>
      ) : videos.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center space-y-2">
          <PlaySquare className="h-12 w-12 mx-auto text-muted-foreground/60" aria-hidden />
          <h2 className="font-semibold text-lg">No matching educational videos</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            {savedOnly
              ? "You haven't bookmarked any lessons yet. Tap the bookmark icon on any card to save it here."
              : "Try a broader academic topic or clear one of your filters."}
          </p>
          {(subject || grade || language || channel || applied || savedOnly) && (
            <button
              type="button"
              onClick={() => { setSubject(""); setGrade(""); setLanguage(""); setChannel(""); setQ(""); setApplied(""); setSavedOnly(false); }}
              className="mt-3 rounded-full gradient-hero px-4 py-2 text-xs font-semibold text-primary-foreground"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {videos.map((v) => {
            const isSaved = savedIds.includes(v.id);
            return (
              <li key={v.id}>
                <Link
                  to="/app/videos/$videoId"
                  params={{ videoId: v.id }}
                  search={{ title: v.title, channel: v.creator_name, subject: v.subject }}
                  className="group flex flex-col h-full glass rounded-2xl overflow-hidden border border-border/40 hover:border-primary/50 hover:shadow-glow transition"
                >
                  <div className="relative aspect-video bg-muted">
                    {v.thumbnail_url ? (
                      <img src={v.thumbnail_url} alt={v.title} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full grid place-items-center"><PlaySquare className="h-10 w-10 text-muted-foreground" aria-hidden /></div>
                    )}
                    {v.duration_seconds > 0 && (
                      <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        {fmtDuration(v.duration_seconds)}
                      </span>
                    )}
                    <span className="absolute top-2 left-2 rounded-full bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                      Edu {v.education_score}/100
                    </span>
                    <button
                      type="button"
                      onClick={(e) => toggleSave(v.id, e)}
                      aria-label={isSaved ? "Remove bookmark" : "Bookmark lesson"}
                      className="absolute top-2 right-2 h-8 w-8 rounded-full bg-black/60 text-white grid place-items-center hover:bg-black/80 transition"
                    >
                      <Bookmark className={cn("h-4 w-4", isSaved && "fill-amber-400 text-amber-400")} />
                    </button>
                  </div>
                  <div className="p-4 flex flex-col flex-1">
                    <h3 className="font-semibold leading-snug line-clamp-2 group-hover:text-primary transition">{v.title}</h3>
                    <p className="mt-1.5 text-xs text-muted-foreground flex items-center gap-1">
                      <BadgeCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" aria-label="Verified educational channel" />
                      <span className="truncate">{v.creator_name}</span>
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground line-clamp-2 flex-1">{v.description}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5">{SUBJECT_LABEL[v.subject] ?? v.subject}</span>
                      <span className="rounded-full bg-muted px-2 py-0.5">{GRADE_LABEL[v.grade_band]?.split(" (")[0] ?? v.grade_band}</span>
                      <span className="rounded-full bg-muted px-2 py-0.5">{LANG_LABEL[v.language] ?? v.language}</span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {/* Collapsible safety tester for judges & parents */}
      <GuardrailInspector />
    </div>
  );
}
