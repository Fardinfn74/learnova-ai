import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Swords, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createBattle } from "@/lib/learn-ai.functions";
import { rpc } from "@/lib/rpc";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/battle")({ component: BattlePage });

type OpenBattle = { id: string; topic: string; host_name: string; is_mine: boolean };
type BattleState = {
  id: string; topic: string; status: "waiting" | "playing" | "finished" | "abandoned"; question_count: number;
  my_score: number; opp_score: number; my_answered: number; opp_answered: number; opponent_name: string | null;
  question: { idx: number; question: string; options: string[] } | null;
};
type AnswerResult = { correct: boolean; correct_index: number; explanation: string };

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const primary = cn("min-h-11 rounded-xl bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-50", ring);

function BattlePage() {
  const qc = useQueryClient();
  const create = useServerFn(createBattle);
  const [battleId, setBattleId] = useState<string | null>(null);
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<(AnswerResult & { chosen: number }) | null>(null);

  const lobby = useQuery({ queryKey: ["battles", "open"], queryFn: () => rpc<OpenBattle[]>("list_open_battles"), enabled: !battleId, refetchInterval: 4000 });
  const state = useQuery({
    queryKey: ["battles", "state", battleId],
    queryFn: () => rpc<BattleState>("get_battle_state", { p_battle_id: battleId }),
    enabled: !!battleId,
    refetchInterval: (q) => (q.state.data && ["finished", "abandoned"].includes(q.state.data.status) ? false : 3000),
  });
  const s = state.data;

  // Realtime nudges an immediate refresh; the 3 s poll above covers a dropped socket.
  useEffect(() => {
    if (!battleId) return;
    const ch = supabase.channel(`battle:${battleId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "battles", filter: `id=eq.${battleId}` }, () => void qc.invalidateQueries({ queryKey: ["battles", "state", battleId] }))
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [battleId, qc]);

  useEffect(() => {
    if (s?.status === "finished") void qc.invalidateQueries({ queryKey: ["profile"] });
  }, [s?.status, qc]);

  const leave = () => { setBattleId(null); setFeedback(null); void qc.invalidateQueries({ queryKey: ["battles", "open"] }); };

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try { await action(); } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  }
  const start = () => run(async () => { const { id } = await create({ data: { topic: topic.trim() } }); setBattleId(id); });
  const join = (id: string) => run(async () => { await rpc("join_battle", { p_battle_id: id }); setBattleId(id); });
  const cancel = () => run(async () => { await rpc("cancel_battle", { p_battle_id: battleId }); leave(); });

  async function answer(choice: number) {
    if (!s?.question || feedback) return;
    try {
      // The server holds the correct answer and computes both scores.
      const r = await rpc<AnswerResult>("answer_battle", { p_battle_id: s.id, p_idx: s.question.idx, p_choice: choice });
      setFeedback({ ...r, chosen: choice });
      window.setTimeout(() => { setFeedback(null); void qc.invalidateQueries({ queryKey: ["battles", "state", s.id] }); }, 2200);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Answer could not be saved.");
    }
  }

  const center = (children: React.ReactNode) => (
    <div className="grid min-h-[calc(100vh-80px)] place-items-center p-6"><div className="w-full max-w-md rounded-3xl border border-border/60 bg-card/80 p-10 text-center">{children}</div></div>
  );

  if (battleId && !s) return center(state.isError ? <button onClick={leave} className={primary}>Back to lobby</button> : <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" aria-label="Loading battle" />);

  if (battleId && s?.status === "waiting") return center(<>
    <Swords className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
    <h1 className="mt-4 text-2xl font-bold">Waiting for an opponent</h1>
    <p className="mt-1 text-muted-foreground">Topic: {s.topic}</p>
    <p className="mt-4 text-sm text-muted-foreground">Testing alone? Open Learnova in a private window and join this battle from the lobby.</p>
    <button onClick={cancel} disabled={busy} className={cn("mt-6 text-sm underline underline-offset-4", ring)}>Cancel battle</button>
  </>);

  if (battleId && s && (s.status === "finished" || s.status === "abandoned")) return center(<>
    <Trophy className={cn("mx-auto h-16 w-16", s.my_score > s.opp_score ? "text-amber-500" : "text-muted-foreground")} aria-hidden="true" />
    <h1 className="mt-4 text-3xl font-bold">{s.status === "abandoned" ? "Battle ended early" : s.my_score > s.opp_score ? "You won" : s.my_score === s.opp_score ? "It is a tie" : "Good try"}</h1>
    <p className="mt-2 text-lg text-muted-foreground">You {s.my_score}, {s.opponent_name ?? "opponent"} {s.opp_score}</p>
    <button onClick={leave} className={cn(primary, "mt-6 w-full")}>Back to the lobby</button>
  </>);

  if (battleId && s) return (
    <div className="mx-auto max-w-2xl p-6 md:p-10">
      <div className="mb-8 flex items-center justify-between rounded-2xl border border-border/60 bg-card/70 p-4">
        <div className="text-center"><div className="text-xs text-muted-foreground">You</div><div className="text-3xl font-bold text-primary">{s.my_score}</div></div>
        <div className="text-center text-sm text-muted-foreground">{s.topic}<br />{s.my_answered} of {s.question_count} answered</div>
        <div className="text-center"><div className="text-xs text-muted-foreground">{s.opponent_name ?? "Opponent"}</div><div className="text-3xl font-bold">{s.opp_score}</div></div>
      </div>
      {!s.question ? (
        <p role="status" className="text-center text-muted-foreground">You are done. Waiting for your opponent ({s.opp_answered} of {s.question_count}).</p>
      ) : (
        <>
          <h1 className="mb-6 text-center text-xl font-bold">{s.question.question}</h1>
          <div className="grid gap-3">
            {s.question.options.map((opt, i) => {
              const right = feedback?.correct_index === i;
              const wrong = feedback?.chosen === i && !feedback.correct;
              return (
                <button key={i} disabled={!!feedback} onClick={() => answer(i)}
                  className={cn("flex min-h-14 items-center gap-3 rounded-xl border p-4 text-left", ring, !feedback && "bg-card hover:bg-muted", right && "border-emerald-600 bg-emerald-600/15", wrong && "border-red-600 bg-red-600/15")}>
                  <span className="font-bold">{"ABCD"[i]}</span><span className="flex-1">{opt}</span>
                  {right && <Check className="h-5 w-5 text-emerald-600" aria-label="Correct answer" />}
                  {wrong && <X className="h-5 w-5 text-red-600" aria-label="Wrong" />}
                </button>
              );
            })}
          </div>
          {feedback && <p role="status" className="mt-4 rounded-xl bg-primary/10 p-4 text-sm"><strong>{feedback.correct ? "Correct. " : "Not quite. "}</strong>{feedback.explanation}</p>}
        </>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl p-6 md:p-10">
      <h1 className="text-2xl font-bold">Brain battles</h1>
      <p className="mb-6 text-sm text-muted-foreground">A live 1 v 1 quiz. Questions are written by AI and scored on the server.</p>
      <div className="grid gap-6 md:grid-cols-3">
        <form onSubmit={(e) => { e.preventDefault(); void start(); }} className="rounded-2xl border border-border/60 bg-card/70 p-5">
          <label htmlFor="topic" className="mb-2 block font-semibold">Start a battle</label>
          <input id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={100} placeholder="For example: photosynthesis" className={cn("mb-3 w-full rounded-xl border bg-background px-4 py-2.5 text-sm", ring)} />
          <button disabled={busy || topic.trim().length < 2} className={cn(primary, "w-full")}>{busy ? "Working..." : "Create match"}</button>
        </form>
        <section className="rounded-2xl border border-border/60 bg-card/70 p-5 md:col-span-2">
          <h2 className="mb-4 font-semibold">Waiting for opponents</h2>
          {!lobby.data?.length && <p className="py-8 text-center text-sm text-muted-foreground">{lobby.isError ? "The lobby could not load." : "No one is waiting right now. Start a battle and invite a friend."}</p>}
          <ul className="grid gap-3">
            {lobby.data?.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/50 p-4">
                <div><div className="font-bold">{b.topic}</div><div className="text-sm text-muted-foreground">Hosted by {b.host_name}</div></div>
                <button onClick={() => join(b.id)} disabled={busy || b.is_mine} className={primary}>{b.is_mine ? "Your match" : "Join"}</button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
