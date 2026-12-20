import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getProfile, listBadges, xpHistory } from "@/lib/learnova.functions";
import { Nova } from "@/components/Nova";
import {
  MessageSquare,
  Target,
  FileText,
  Trophy,
  Flame,
  Zap,
  GraduationCap,
  BookOpen,
  Gamepad2,
  CreditCard,
  Sparkles,
  Video,
  Download,
  ArrowRight,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area, CartesianGrid } from "recharts";
import { isDemoActive, DEMO_USER_PROFILE } from "@/lib/demo-mode";
import { buildCategoryBreakdown, buildDailyActivity, recommendNextAction, type XpEventLite } from "@/lib/analytics";
import { triggerDownload, xpEventsToCsv } from "@/lib/data-export";

export const Route = createFileRoute("/app/dashboard")({ component: Dashboard });

const DEMO_SAMPLE_EVENTS: XpEventLite[] = [
  { id: "d1", amount: 25, reason: "Completed Abacus module", created_at: new Date(Date.now() - 86400000 * 5).toISOString() },
  { id: "d2", amount: 20, reason: "Adaptive quiz: Physics motion", created_at: new Date(Date.now() - 86400000 * 4).toISOString() },
  { id: "d3", amount: 12, reason: "Summarized PDF notes", created_at: new Date(Date.now() - 86400000 * 3).toISOString() },
  { id: "d4", amount: 10, reason: "Watched LearnTube lesson", created_at: new Date(Date.now() - 86400000 * 2).toISOString() },
  { id: "d5", amount: 15, reason: "Chat with Nova (Bangla)", created_at: new Date(Date.now() - 86400000 * 1).toISOString() },
  { id: "d6", amount: 30, reason: "Code Lab C run passed", created_at: new Date().toISOString() },
];

function Dashboard() {
  const p = useServerFn(getProfile);
  const b = useServerFn(listBadges);
  const x = useServerFn(xpHistory);
  const isDemo = isDemoActive();

  const { data: profileData } = useQuery({ queryKey: ["profile"], queryFn: () => p(), enabled: !isDemo });
  const { data: badges } = useQuery({ queryKey: ["badges"], queryFn: () => b(), enabled: !isDemo });
  const { data: events } = useQuery({ queryKey: ["xp"], queryFn: () => x(), enabled: !isDemo });

  const activeProfile = profileData || (isDemo ? DEMO_USER_PROFILE : null);
  const activeEvents: XpEventLite[] = (events && events.length > 0 ? events : isDemo ? DEMO_SAMPLE_EVENTS : []) as XpEventLite[];
  const daily = buildDailyActivity(activeEvents, 7);
  const breakdown = buildCategoryBreakdown(activeEvents);
  const nextStep = recommendNextAction(breakdown);

  const tiles = [
    { to: "/app/videos", icon: Video, title: "LearnTube", desc: "Educational YouTube, zero distractions", color: "from-red-500 to-rose-500" },
    { to: "/app/games", icon: Gamepad2, title: "Learning Games", desc: "15 illustrated STEM, math & phonics games", color: "from-indigo-500 to-purple-500" },
    { to: "/app/chat", icon: MessageSquare, title: "Chat with Nova", desc: "Socratic AI tutor in Bangla & English", color: "from-purple-500 to-pink-500" },
    { to: "/app/quiz", icon: Target, title: "Adaptive Quizzes", desc: "Verified AI mock tests & feedback", color: "from-blue-500 to-cyan-500" },
    { to: "/app/courses", icon: GraduationCap, title: "Interactive Courses", desc: "Abacus, Phonics, Coding & Language", color: "from-amber-500 to-orange-500" },
    { to: "/app/library", icon: BookOpen, title: "Animated Library", desc: "Stories, workbooks & study notes", color: "from-emerald-500 to-teal-500" },
    { to: "/app/notes", icon: FileText, title: "Summarizer & PDF", desc: "Notes to summaries + Anki CSV export", color: "from-amber-500 to-rose-500" },
    { to: "/app/pricing", icon: CreditCard, title: "Plans & Pricing", desc: "Transparent BDT / USD tiers", color: "from-rose-500 to-pink-600" },
  ];

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
      <div className="glass rounded-3xl p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 shadow-glow">
        <Nova size={128} />
        <div className="flex-1 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-2">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> {isDemo ? "Judge Demo Workspace" : "Learnova Learning Hub"}
          </div>
          <h1 className="text-2xl md:text-4xl font-bold">
            Welcome back, <span className="gradient-text">{activeProfile?.display_name ?? "Learner"}</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Learn through verified YouTube lessons, interactive games, adaptive quizzes, and Socratic AI tutoring.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 justify-center md:justify-start">
            <Stat icon={Zap} label="XP" value={activeProfile?.xp ?? 0} />
            <Stat icon={Trophy} label="Level" value={activeProfile?.level ?? 1} />
            <Stat icon={Flame} label="Streak" value={`${activeProfile?.current_streak ?? 0}d`} />
          </div>
        </div>
        <button
          type="button"
          disabled={!activeEvents.length}
          onClick={() => triggerDownload("learnova-activity.csv", xpEventsToCsv(activeEvents), "text/csv;charset=utf-8")}
          className="inline-flex items-center gap-2 rounded-full border border-border/60 px-4 py-2 text-xs font-semibold hover:bg-muted transition disabled:opacity-40 shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden /> Export CSV
        </button>
      </div>

      {/* Rule-based next step insight */}
      <Link to={nextStep.to} className="glass rounded-2xl p-4 md:p-5 flex items-center justify-between gap-4 border border-primary/25 hover:border-primary/60 transition">
        <div>
          <div className="text-[11px] font-bold text-primary">Recommended next step</div>
          <div className="font-semibold text-sm md:text-base">{nextStep.title}</div>
          <p className="text-xs text-muted-foreground">{nextStep.reason}</p>
        </div>
        <ArrowRight className="h-5 w-5 text-primary shrink-0" aria-hidden />
      </Link>

      {/* Recharts analytics row */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">7-day XP activity</h2>
            {isDemo && <span className="text-[10px] rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 font-semibold">Sample demo data</span>}
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={32} />
                <Tooltip />
                <Area type="monotone" dataKey="xp" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.25} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">XP by learning mode</h2>
            <span className="text-[11px] text-muted-foreground">{activeEvents.length} events</span>
          </div>
          <div className="h-48 w-full">
            {breakdown.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdown} layout="vertical" margin={{ left: 16 }}>
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="category" tick={{ fontSize: 11 }} width={92} />
                  <Tooltip />
                  <Bar dataKey="xp" fill="#06b6d4" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full grid place-items-center text-xs text-muted-foreground">Complete a lesson, quiz, or game to see your breakdown.</div>
            )}
          </div>
        </div>
      </div>

      {/* Feature tiles */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map((t) => (
          <Link key={t.to} to={t.to} className="group glass rounded-2xl p-5 hover:scale-[1.02] hover:shadow-glow transition">
            <div className={`h-11 w-11 rounded-xl bg-gradient-to-br ${t.color} grid place-items-center text-white shadow-glow mb-3 group-hover:scale-110 transition`}>
              <t.icon className="h-5 w-5" aria-hidden />
            </div>
            <div className="font-semibold">{t.title}</div>
            <div className="text-xs text-muted-foreground mt-1">{t.desc}</div>
          </Link>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-6">
          <h2 className="font-semibold text-base mb-3">Recent activity</h2>
          {!activeEvents.length && <p className="text-sm text-muted-foreground">No activity yet — start a lesson or chat to earn your first XP.</p>}
          <ul className="space-y-2">
            {activeEvents.slice(0, 8).map((e, i) => (
              <li key={e.id ?? i} className="flex justify-between gap-2 text-sm">
                <span className="text-muted-foreground truncate">{e.reason}</span>
                <span className="font-semibold text-primary shrink-0">+{e.amount} XP</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-base">Latest badges</h2>
            <Link to="/app/badges" className="text-xs text-primary font-semibold hover:underline">View all</Link>
          </div>
          {!badges?.length && <p className="text-sm text-muted-foreground">Earn XP to unlock achievement badges.</p>}
          <div className="grid grid-cols-3 gap-3">
            {badges?.slice(0, 6).map((b) => (
              <div key={b.id} className="text-center glass rounded-xl p-3">
                <div className="text-3xl">{b.icon}</div>
                <div className="text-xs font-semibold mt-1">{b.name}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }) {
  return (
    <div className="glass rounded-xl px-4 py-2 flex items-center gap-2">
      <Icon className="h-4 w-4 text-primary" aria-hidden />
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}
