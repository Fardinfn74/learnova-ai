import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, BadgeCheck, CheckCircle2, Download, Loader2, ShieldCheck, Target } from "lucide-react";
import { toast } from "sonner";
import { getLearnTubeVideo } from "@/lib/video.functions";
import { GRADE_LABEL, LANG_LABEL, SUBJECT_LABEL, fmtDuration } from "@/lib/video-labels";
import { triggerDownload } from "@/lib/data-export";

export const Route = createFileRoute("/app/videos/$videoId")({
  validateSearch: (search: Record<string, unknown>) => ({
    title: typeof search.title === "string" ? search.title.slice(0, 200) : undefined,
    channel: typeof search.channel === "string" ? search.channel.slice(0, 120) : undefined,
    subject: typeof search.subject === "string" ? search.subject.slice(0, 60) : undefined,
  }),
  component: WatchPage,
});

const COMPLETED_KEY = "learntube_completed_v1";

function WatchPage() {
  const { videoId } = Route.useParams();
  const search = Route.useSearch();
  const fetchVideo = useServerFn(getLearnTubeVideo);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["learntube-video", videoId],
    queryFn: () =>
      fetchVideo({
        data: {
          id: videoId,
          title: search.title,
          channel: search.channel,
          subject: search.subject,
        },
      }),
    retry: false,
  });

  const noteKey = `learntube_note_${videoId}`;
  const [notes, setNotes] = useState("");
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      setNotes(localStorage.getItem(noteKey) ?? "");
      const raw = localStorage.getItem(COMPLETED_KEY);
      if (raw) setCompletedIds(JSON.parse(raw) as string[]);
    } catch {
      /* ignore */
    }
  }, [noteKey]);

  const saveNotes = (val: string) => {
    setNotes(val);
    try { localStorage.setItem(noteKey, val); } catch { /* ignore */ }
  };

  const isCompleted = completedIds.includes(videoId);
  const toggleComplete = () => {
    setCompletedIds((prev) => {
      const next = prev.includes(videoId) ? prev.filter((x) => x !== videoId) : [...prev, videoId];
      try { localStorage.setItem(COMPLETED_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      toast.success(next.includes(videoId) ? "Lesson marked complete!" : "Marked incomplete");
      return next;
    });
  };

  if (isLoading) return <div className="grid place-items-center h-[50vh]"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (isError || !data) {
    return (
      <div className="p-10 max-w-xl mx-auto text-center space-y-3">
        <p className="font-semibold">This lesson isn't available.</p>
        <Link to="/app/videos" className="inline-block text-primary hover:underline">Back to LearnTube</Link>
      </div>
    );
  }

  const { video, url, creator, related } = data;

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/app/videos" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to LearnTube
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-1 text-xs font-semibold">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Focus mode · Edu Score {video.education_score}/100
        </span>
      </div>

      <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-5 min-w-0">
          <div className="rounded-2xl overflow-hidden bg-black shadow-glow">
            <iframe
              src={url}
              title={video.title}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full aspect-video border-0"
            />
          </div>

          <div className="space-y-3">
            <h1 className="text-xl md:text-2xl font-bold leading-snug">{video.title}</h1>
            <p className="text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap">
              <BadgeCheck className="h-4 w-4 text-emerald-500" aria-hidden />
              <span className="font-medium text-foreground">{creator.display_name}</span>
              {video.duration_seconds > 0 && <span>({fmtDuration(video.duration_seconds)})</span>}
            </p>
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-full bg-primary/10 text-primary px-2.5 py-1">{SUBJECT_LABEL[video.subject] ?? video.subject}</span>
              <span className="rounded-full bg-muted px-2.5 py-1">{GRADE_LABEL[video.grade_band] ?? video.grade_band}</span>
              <span className="rounded-full bg-muted px-2.5 py-1">{LANG_LABEL[video.language] ?? video.language}</span>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{video.description}</p>

            {video.concepts.length > 0 && (
              <div className="rounded-2xl p-4 bg-primary/5 border border-primary/20 space-y-2">
                <p className="text-xs font-bold text-primary flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5" aria-hidden /> Key concepts in this lesson
                </p>
                <ul className="text-xs space-y-1 text-foreground/90 list-disc list-inside">
                  {video.concepts.map((c) => <li key={c}>{c}</li>)}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                to="/app/quiz"
                search={{ topic: video.title, video: videoId }}
                className="inline-flex items-center gap-2 rounded-xl gradient-hero px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow"
              >
                <Target className="h-4 w-4" aria-hidden /> Quiz me on this lesson
              </Link>
              <button
                type="button"
                onClick={toggleComplete}
                className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted transition"
              >
                <CheckCircle2 className={isCompleted ? "h-4 w-4 text-emerald-500" : "h-4 w-4 text-muted-foreground"} aria-hidden />
                {isCompleted ? "Completed" : "Mark lesson complete"}
              </button>
            </div>
          </div>
        </div>

        {/* Right rail: personal notes + safe related queue */}
        <aside className="space-y-4">
          <div className="glass rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">Study notes (saved locally)</h2>
              <button
                type="button"
                disabled={!notes.trim()}
                onClick={() => triggerDownload(`notes-${videoId}.md`, `# Notes: ${video.title}\n\n${notes}\n`, "text/markdown;charset=utf-8")}
                className="inline-flex items-center gap-1 text-xs text-primary font-semibold disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" aria-hidden /> Export
              </button>
            </div>
            <textarea
              value={notes}
              onChange={(e) => saveNotes(e.target.value)}
              rows={6}
              placeholder="Write formulas, questions for Nova, or timestamps while watching…"
              className="w-full rounded-xl border border-border bg-card p-3 text-xs leading-relaxed outline-none focus:ring-2 focus:ring-primary/40 resize-y"
            />
          </div>

          <div className="glass rounded-2xl p-4 space-y-3">
            <h2 className="font-bold text-sm">Up next (verified educational only)</h2>
            <ul className="space-y-2.5">
              {related.map((r) => (
                <li key={r.id}>
                  <Link
                    to="/app/videos/$videoId"
                    params={{ videoId: r.id }}
                    search={{ title: r.title, channel: r.creator.display_name, subject: r.subject }}
                    className="flex gap-2.5 rounded-xl p-1.5 hover:bg-muted/70 transition"
                  >
                    <img src={r.thumbnail_url} alt="" loading="lazy" className="h-14 w-24 shrink-0 rounded-lg object-cover bg-muted" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold line-clamp-2 leading-snug">{r.title}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 truncate">{r.creator.display_name}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
