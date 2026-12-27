import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { generateQuiz, submitQuiz } from "@/lib/learn-ai.functions";
import { Nova } from "@/components/Nova";
import { Loader2, Target, Check, X, ShieldCheck, AlertTriangle, PlaySquare, MessageSquare, BarChart3, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/app/quiz")({
  validateSearch: (search: Record<string, unknown>) => ({
    topic: typeof search.topic === "string" ? search.topic.slice(0, 200) : undefined,
    video: typeof search.video === "string" ? search.video.slice(0, 120) : undefined,
  }),
  component: QuizPage,
});

type Q = { question: string; options: string[]; correct_index: number; explanation: string };
type QuizVerification = { verified: boolean; dropped: number };
type Quiz = { id: string; topic: string; difficulty: string; questions: Q[]; verification?: QuizVerification };

function QuizPage() {
  const search = Route.useSearch();
  const qc = useQueryClient();
  const gen = useServerFn(generateQuiz);
  const sub = useServerFn(submitQuiz);

  const [topic, setTopic] = useState(search.topic ?? "");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [language, setLanguage] = useState<"english" | "bangla" | "banglish">("english");
  const [busy, setBusy] = useState(false);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<{ score: number; total: number; awarded: number } | null>(null);

  useEffect(() => {
    if (search.topic && !quiz) setTopic(search.topic);
  }, [search.topic, quiz]);

  const linkedVideoUuid = search.video && UUID_RE.test(search.video) ? search.video : undefined;

  async function start() {
    if (!topic.trim()) return;
    setBusy(true);
    setResult(null);
    try {
      const q = await gen({
        data: {
          topic: topic.trim(),
          difficulty,
          count: 5,
          language,
          ...(linkedVideoUuid ? { videoId: linkedVideoUuid } : {}),
        },
      });
      setQuiz(q as unknown as Quiz);
      setAnswers(new Array((q as unknown as Quiz).questions.length).fill(-1));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't generate quiz. Sign in and check AI keys.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!quiz) return;
    if (answers.some((a) => a < 0)) {
      toast.error("Answer all questions first");
      return;
    }
    setBusy(true);
    try {
      const r = await sub({ data: { quiz_id: quiz.id, answers } });
      setResult({ score: r.score, total: r.total, awarded: r.awarded ?? 0 });
      if (Array.isArray(r.answerKey) && r.answerKey.length) {
        setQuiz((prev) => (prev ? { ...prev, questions: r.answerKey } : prev));
      }
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["xp"] });
      qc.invalidateQueries({ queryKey: ["badges"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't submit quiz.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="h-12 w-12 rounded-xl gradient-hero grid place-items-center text-white shadow-glow"><Target className="h-6 w-6"/></div>
        <div>
          <h1 className="text-2xl font-bold">Quizzes & mock tests</h1>
          <p className="text-sm text-muted-foreground">Nova will generate a quiz on any topic</p>
        </div>
      </div>

      {!quiz && (
        <div className="glass rounded-3xl p-6 space-y-4 shadow-glow">
          {search.topic && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 px-3.5 py-2 text-xs text-muted-foreground">
              Retaking <span className="font-semibold text-foreground">{search.topic}</span> lets your dashboard compute paired pre/post learning gain.
            </div>
          )}
          <input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="e.g. Newton's laws of motion"
            aria-label="Quiz topic"
            className="w-full rounded-xl border border-border bg-card px-4 py-3"/>
          <div className="grid grid-cols-2 gap-3">
            <select value={difficulty} onChange={e=>setDifficulty(e.target.value as "easy"|"medium"|"hard")}
              aria-label="Quiz difficulty"
              className="rounded-xl border border-border bg-card px-4 py-3">
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
            <select value={language} onChange={e=>setLanguage(e.target.value as "english"|"bangla"|"banglish")}
              aria-label="Quiz language"
              className="rounded-xl border border-border bg-card px-4 py-3">
              <option value="english">English</option><option value="bangla" lang="bn">বাংলা</option><option value="banglish">Banglish</option>
            </select>
          </div>
          <button onClick={start} disabled={busy || !topic.trim()}
            className="w-full rounded-xl gradient-hero py-3 font-semibold text-primary-foreground shadow-glow flex items-center justify-center gap-2 disabled:opacity-50">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin"/> Nova is creating your quiz...</> : "Generate quiz ✨"}
          </button>
        </div>
      )}

      {quiz && (
        <div className="space-y-5">
          <div className="glass rounded-2xl p-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs uppercase text-muted-foreground">{quiz.difficulty}</div>
              <h2 className="text-xl font-bold mt-1">{quiz.topic}</h2>
            </div>
            {quiz.verification && (
              quiz.verification.verified ? (
                <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  2nd-pass verified{quiz.verification.dropped > 0 ? ` · ${quiz.verification.dropped} dropped` : ""}
                </span>
              ) : (
                <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Unverified fallback
                </span>
              )
            )}
          </div>
          {quiz.questions.map((q, i) => (
            <div key={i} className="glass rounded-2xl p-5">
              <div className="font-semibold mb-3">{i+1}. {q.question}</div>
              <div className="grid gap-2">
                {q.options.map((opt, oi) => {
                  const picked = answers[i] === oi;
                  const correct = result && oi === q.correct_index;
                  const wrong = result && picked && oi !== q.correct_index;
                  return (
                    <button key={oi} disabled={!!result}
                      onClick={() => setAnswers(a => { const c=[...a]; c[i]=oi; return c; })}
                      className={cn("text-left px-4 py-2.5 rounded-xl border transition flex items-center justify-between",
                        correct ? "border-emerald-500 bg-emerald-500/10" :
                        wrong ? "border-destructive bg-destructive/10" :
                        picked ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                      )}>
                      <span>{opt}</span>
                      {correct && <Check className="h-4 w-4 text-emerald-500"/>}
                      {wrong && <X className="h-4 w-4 text-destructive"/>}
                    </button>
                  );
                })}
              </div>
              {result && <p className="text-sm text-muted-foreground mt-3"><span className="font-semibold">💡 </span>{q.explanation}</p>}
            </div>
          ))}
          {!result ? (
            <button onClick={submit} disabled={busy}
              className="w-full rounded-xl gradient-hero py-3 font-semibold text-primary-foreground shadow-glow">
              {busy ? "Checking..." : "Submit quiz"}
            </button>
          ) : (
            <div role="status" aria-live="polite" className="glass rounded-3xl p-8 text-center shadow-glow space-y-4">
              <Nova size={120}/>
              <h2 className="text-3xl font-bold mt-3">Score: <span className="gradient-text">{result.score}/{result.total}</span></h2>
              <p className="text-muted-foreground">{result.awarded > 0 ? `+${result.awarded} XP earned 🎉` : "Quiz completed!"}</p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Close the learning loop: review a curated lesson, ask Nova about missed items, or retake this topic later to measure pre/post gain.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <Link to="/app/videos" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted transition">
                  <PlaySquare className="h-3.5 w-3.5 text-primary" aria-hidden /> Watch Lesson
                </Link>
                <Link to="/app/chat" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted transition">
                  <MessageSquare className="h-3.5 w-3.5 text-primary" aria-hidden /> Ask Nova About Mistakes
                </Link>
                <Link to="/app/dashboard" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted transition">
                  <BarChart3 className="h-3.5 w-3.5 text-primary" aria-hidden /> View Mastery Progress
                </Link>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  onClick={() => { setQuiz(null); setResult(null); }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-5 py-2.5 text-sm font-semibold text-primary hover:bg-primary/15 transition"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Retake Same Topic
                </button>
                <button
                  onClick={() => { setQuiz(null); setResult(null); setTopic(""); }}
                  className="rounded-full gradient-hero px-6 py-2.5 text-sm font-semibold text-primary-foreground"
                >
                  New quiz
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
