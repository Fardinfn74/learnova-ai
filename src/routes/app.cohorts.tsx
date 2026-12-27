import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users, Plus, KeyRound, Download, ShieldCheck, BarChart3, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createCohort, getCohortSummary, joinCohort, listMyCohorts, type CohortProgressSummary } from "@/lib/cohorts.functions";
import { cohortProgressToCsv, triggerDownload } from "@/lib/data-export";
import { computeNormalizedGain } from "@/lib/mastery";
import { useAuth } from "@/hooks/use-auth";
import { isDemoActive } from "@/lib/demo-mode";

export const Route = createFileRoute("/app/cohorts")({
  component: CohortsPage,
});

function CohortsPage() {
  const { user } = useAuth();
  const demoActive = isDemoActive();
  const qc = useQueryClient();
  const listFn = useServerFn(listMyCohorts);
  const createFn = useServerFn(createCohort);
  const joinFn = useServerFn(joinCohort);
  const summaryFn = useServerFn(getCohortSummary);

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("physics");
  const [gradeBand, setGradeBand] = useState("9-10");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<CohortProgressSummary | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["myCohorts"],
    queryFn: () => listFn(),
    enabled: Boolean(user),
    retry: false,
  });

  async function handleCreate() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const cohort = await createFn({ data: { name: name.trim(), subject, gradeBand } });
      setName("");
      setStatusMsg(`Created cohort "${cohort.name}" with join code ${cohort.join_code}.`);
      toast.success(`Cohort created — join code: ${cohort.join_code}`);
      qc.invalidateQueries({ queryKey: ["myCohorts"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create cohort.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    const code = joinCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(code)) {
      toast.error("Enter an 8-character alphanumeric join code.");
      return;
    }
    setBusy(true);
    try {
      const res = await joinFn({ data: { joinCode: code } });
      setJoinCode("");
      setStatusMsg(`Joined cohort "${res.name}".`);
      toast.success(`Joined ${res.name}`);
      qc.invalidateQueries({ queryKey: ["myCohorts"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invalid or unknown join code.");
    } finally {
      setBusy(false);
    }
  }

  async function loadSummary(cohortId: string) {
    setBusy(true);
    try {
      const s = await summaryFn({ data: { cohortId } });
      setSummary(s);
      setStatusMsg(`Loaded pseudonymized summary for "${s.cohortName}" (${s.rows.length} learners).`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load cohort progress.");
    } finally {
      setBusy(false);
    }
  }

  function exportSummaryCsv() {
    if (!summary) return;
    const csv = cohortProgressToCsv(summary.rows, summary.cohortName);
    triggerDownload(
      `learnova-cohort-${summary.cohortName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`,
      csv,
      "text/csv;charset=utf-8",
    );
    toast.success("Exported pseudonymized cohort CSV.");
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div className="glass rounded-3xl p-6 md:p-8 shadow-glow flex items-start gap-4">
        <div className="h-12 w-12 rounded-2xl gradient-hero grid place-items-center text-white shrink-0">
          <Users className="h-6 w-6" aria-hidden />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Classroom Cohorts & Teacher Controls</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Privacy-preserving pilot rooms for teachers and schools: view pseudonymized pre/post quiz progress and export CSV reports without exposing learner chats, emails, or personal identifiers.
          </p>
        </div>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {statusMsg ?? ""}
      </div>

      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
        <span>
          <strong>Minors' privacy rule:</strong> Teachers only see pseudonymized labels (<code>Learner 1</code>, <code>Learner 2</code>, …), quiz counts, baseline/latest scores, and streak. Obtain guardian consent before enrolling students under 13 (<Link to="/app/privacy" className="underline font-semibold">Privacy & Safety</Link>).
        </span>
      </div>

      {!user && (
        <div className="glass rounded-2xl p-6 text-sm text-muted-foreground">
          {demoActive
            ? "Judge Demo mode uses local sample data only. Sign in with a teacher or learner account to create or join live classroom cohorts."
            : "Sign in to manage or join classroom cohorts."}
        </div>
      )}

      {user && data && !data.ready && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
          {data.error ?? "Database migration pending."}
        </div>
      )}

      {user && (
        <div className="grid md:grid-cols-2 gap-4">
          <section className="glass rounded-2xl p-5 space-y-3" aria-labelledby="create-cohort-h">
            <h2 id="create-cohort-h" className="font-bold flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-primary" aria-hidden /> Create Teacher Cohort
            </h2>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Class 9 Science — Section A"
              aria-label="Cohort name"
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                aria-label="Cohort subject"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm"
              />
              <input
                value={gradeBand}
                onChange={(e) => setGradeBand(e.target.value)}
                placeholder="Grade band (e.g. 9-10)"
                aria-label="Cohort grade band"
                className="rounded-xl border border-border bg-card px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={busy || !name.trim()}
              onClick={handleCreate}
              className="inline-flex items-center gap-2 rounded-xl gradient-hero px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden /> Create Cohort
            </button>
          </section>

          <section className="glass rounded-2xl p-5 space-y-3" aria-labelledby="join-cohort-h">
            <h2 id="join-cohort-h" className="font-bold flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden /> Join With Class Code
            </h2>
            <p className="text-xs text-muted-foreground">
              Students enter the 8-character code shared by their teacher to contribute pseudonymized quiz progress to the pilot cohort.
            </p>
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 8))}
              placeholder="e.g. A1B2C3D4"
              aria-label="8-character cohort join code"
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm font-mono tracking-widest uppercase"
            />
            <button
              type="button"
              disabled={busy || joinCode.trim().length !== 8}
              onClick={handleJoin}
              className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/15 disabled:opacity-50"
            >
              Join Cohort
            </button>
          </section>
        </div>
      )}

      {user && isLoading && (
        <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading cohorts" /></div>
      )}

      {user && data && data.ready && (
        <div className="space-y-4">
          <section className="glass rounded-2xl p-5 space-y-3" aria-labelledby="teaching-h">
            <h2 id="teaching-h" className="font-bold text-base">Cohorts I Manage ({data.teaching.length})</h2>
            {data.teaching.length === 0 ? (
              <p className="text-xs text-muted-foreground">No cohorts created yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.teaching.map((c) => (
                  <li key={c.id} className="rounded-xl border border-border/60 bg-card/50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm">{c.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {c.subject} · Grade {c.grade_band} · {c.member_count ?? 0} learners · Join code:{" "}
                        <code className="font-mono font-bold text-foreground">{c.join_code}</code>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadSummary(c.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                    >
                      <BarChart3 className="h-3.5 w-3.5 text-primary" aria-hidden /> View Progress
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {summary && (() => {
            const paired = summary.rows.filter(
              (r) => r.attempts >= 2 && r.baselinePct != null && r.latestPct != null,
            );
            const avg = (nums: number[]) =>
              nums.length ? Math.round((nums.reduce((s, n) => s + n, 0) / nums.length) * 10) / 10 : null;
            const meanBase = avg(paired.map((r) => r.baselinePct as number));
            const meanLatest = avg(paired.map((r) => r.latestPct as number));
            const meanDelta = avg(paired.map((r) => (r.latestPct as number) - (r.baselinePct as number)));
            const gains = paired
              .map((r) => computeNormalizedGain(r.baselinePct as number, r.latestPct as number))
              .filter((g): g is number => g != null);
            const meanGain = gains.length
              ? Math.round((gains.reduce((s, n) => s + n, 0) / gains.length) * 1000) / 1000
              : null;

            return (
              <section className="glass rounded-2xl p-5 space-y-4" aria-labelledby="summary-h">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 id="summary-h" className="font-bold text-base">Pseudonymized Progress: {summary.cohortName}</h2>
                    <p className="text-xs text-muted-foreground">
                      {summary.subject} · Grade {summary.gradeBand} · {summary.rows.length} learners ·{" "}
                      {paired.length > 0 ? "MEASURED_PRE_POST" : "INSUFFICIENT_PAIRED_DATA"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={exportSummaryCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl gradient-hero px-3.5 py-2 text-xs font-semibold text-primary-foreground"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden /> Export CSV
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {[
                    ["Paired pre/post", `${paired.length}/${summary.rows.length}`],
                    ["Mean Baseline", meanBase == null ? "—" : `${meanBase}%`],
                    ["Mean Latest", meanLatest == null ? "—" : `${meanLatest}%`],
                    ["Mean Hake g", meanGain == null ? "—" : `${meanGain} (${meanDelta == null ? "—" : `${meanDelta >= 0 ? "+" : ""}${meanDelta}pp`})`],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl border border-border/60 bg-card/50 p-3">
                      <div className="text-[11px] text-muted-foreground">{label}</div>
                      <div className="font-bold mt-0.5">{val}</div>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground">
                        <th className="py-2 pr-3">Learner</th>
                        <th className="py-2 pr-3">Attempts</th>
                        <th className="py-2 pr-3">Baseline %</th>
                        <th className="py-2 pr-3">Latest %</th>
                        <th className="py-2 pr-3">Delta (pp)</th>
                        <th className="py-2 pr-3">Hake g</th>
                        <th className="py-2">Streak</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.rows.length === 0 ? (
                        <tr><td colSpan={7} className="py-4 text-muted-foreground">No learners enrolled yet.</td></tr>
                      ) : summary.rows.map((r) => {
                        const hakeG =
                          r.attempts >= 2 && r.baselinePct != null && r.latestPct != null
                            ? computeNormalizedGain(r.baselinePct, r.latestPct)
                            : null;
                        return (
                          <tr key={r.learnerLabel} className="border-b border-border/40">
                            <td className="py-2 pr-3 font-medium">{r.learnerLabel}</td>
                            <td className="py-2 pr-3">{r.attempts}</td>
                            <td className="py-2 pr-3">{r.baselinePct ?? "—"}</td>
                            <td className="py-2 pr-3">{r.latestPct ?? "—"}</td>
                            <td className="py-2 pr-3">{r.deltaPct == null ? "—" : `${r.deltaPct >= 0 ? "+" : ""}${r.deltaPct}`}</td>
                            <td className="py-2 pr-3">{hakeG ?? "—"}</td>
                            <td className="py-2">{r.streak}d</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })()}

          {data.enrolled.length > 0 && (
            <section className="glass rounded-2xl p-5 space-y-2">
              <h2 className="font-bold text-base">Cohorts I Joined ({data.enrolled.length})</h2>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {data.enrolled.map((c) => (
                  <li key={c.id} className="flex items-center justify-between rounded-lg border border-border/50 px-3 py-2">
                    <span className="font-medium text-foreground">{c.name}</span>
                    <span>{c.subject} · Grade {c.grade_band}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
