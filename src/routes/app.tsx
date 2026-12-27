import { createFileRoute, Link, Outlet, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getProfile } from "@/lib/learnova.functions";
import { supabase } from "@/integrations/supabase/client";
import { Nova } from "@/components/Nova";
import { MessageSquare, Target, FileText, Trophy, LogOut, Sparkles, Home, Mic, Code2, GraduationCap, BookOpen, Gamepad2, CreditCard, ShieldCheck, Video, Menu, X, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";
import { isDemoActive, clearDemoTrial, getDemoDaysRemaining, DEMO_USER_PROFILE } from "@/lib/demo-mode";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

function AppLayout() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const fetchProfile = useServerFn(getProfile);

  const [demoActive, setDemoActive] = useState(() => isDemoActive());
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    const active = isDemoActive();
    setDemoActive(active);
    if (!loading && !user && !active) {
      nav({ to: "/auth" });
    }
  }, [user, loading, nav]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchProfile(),
    enabled: !!user,
  });

  if (loading && !demoActive) {
    return <div className="min-h-screen grid place-items-center"><Nova size={120} /></div>;
  }

  if (!user && !demoActive) {
    return <div className="min-h-screen grid place-items-center"><Nova size={120} /></div>;
  }

  const activeProfile = profile || (demoActive ? DEMO_USER_PROFILE : null);
  const xp = activeProfile?.xp ?? 0;
  const level = activeProfile?.level ?? 1;
  const xpForNext = (level * level) * 50;
  const progressPct = Math.min(100, (xp / xpForNext) * 100);
  const remaining = getDemoDaysRemaining();

  const nav_items = [
    { to: "/app/dashboard", icon: Home, label: "Dashboard" },
    { to: "/app/videos", icon: Video, label: "LearnTube" },
    { to: "/app/games", icon: Gamepad2, label: "Games" },
    { to: "/app/chat", icon: MessageSquare, label: "Chat with Nova" },
    { to: "/app/courses", icon: GraduationCap, label: "Courses" },
    { to: "/app/library", icon: BookOpen, label: "Library" },
    { to: "/app/voice", icon: Mic, label: "Voice with Nova" },
    { to: "/app/draw", icon: Sparkles, label: "Draw to Learn" },
    { to: "/app/podcast", icon: Mic, label: "Audio Podcast" },
    { to: "/app/quiz", icon: Target, label: "Quizzes" },
    { to: "/app/battle", icon: Sparkles, label: "Brain Battles" },
    { to: "/app/notes", icon: FileText, label: "Summarizer" },
    { to: "/app/code-lab", icon: Code2, label: "Code Lab" },
    { to: "/app/rooms", icon: MessageSquare, label: "Study Rooms" },
    { to: "/app/badges", icon: Trophy, label: "Badges" },
    { to: "/app/cohorts", icon: Users, label: "Class Cohorts" },
    { to: "/app/privacy", icon: ShieldCheck, label: "Privacy & Safety" },
    { to: "/app/pricing", icon: CreditCard, label: "Pricing & Plans" },
  ];
  const primaryMobileNav = nav_items.slice(0, 4);

  return (
    <div className="min-h-screen flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-glow"
      >
        Skip to main content
      </a>
      <aside className="hidden md:flex w-64 flex-col border-r border-border/40 bg-sidebar/60 backdrop-blur-xl p-4">
        <Link to="/" className="flex items-center gap-2 px-2 py-2 font-bold">
          <div className="h-9 w-9 rounded-xl gradient-hero grid place-items-center text-white shadow-glow">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="gradient-text font-display text-lg">LEARNOVA</span>
        </Link>

        <div className="mt-6 glass rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <Nova size={56} float={false} glow={false}/>
            <div>
              <div className="text-xs text-muted-foreground">{demoActive ? "Judge Demo" : "Level"}</div>
              <div className="font-bold text-xl">{level}</div>
            </div>
          </div>
          <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full gradient-hero transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
            <span>{xp} XP</span><span>{xpForNext}</span>
          </div>
          <div className="mt-2 text-xs">🔥 {activeProfile?.current_streak ?? 0} day streak</div>
        </div>

        <nav aria-label="Workspace navigation" className="mt-6 space-y-1 flex-1 overflow-y-auto no-scrollbar">
          {nav_items.map(i => {
            const active = loc.pathname.startsWith(i.to);
            return (
              <Link key={i.to} to={i.to} aria-current={active ? "page" : undefined} className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition",
                active ? "gradient-hero text-primary-foreground shadow-glow" : "hover:bg-sidebar-accent text-sidebar-foreground"
              )}>
                <i.icon className="h-4 w-4" /> {i.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-between gap-2 mt-2">
          <button onClick={async () => {
            if (demoActive) {
              clearDemoTrial();
              setDemoActive(false);
            }
            await supabase.auth.signOut();
            nav({ to: "/" });
          }}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-muted-foreground hover:bg-sidebar-accent flex-1">
            <LogOut className="h-4 w-4"/> {demoActive ? "Exit Demo" : "Sign out"}
          </button>
          <ThemeToggle />
        </div>
      </aside>

      <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 pb-20 md:pb-0 h-full flex flex-col overflow-hidden focus:outline-none">
        {demoActive && (
          <div className="bg-gradient-to-r from-amber-500/20 via-primary/20 to-amber-500/20 border-b border-amber-500/30 px-4 py-2 text-xs md:text-sm font-medium flex items-center justify-between gap-2 text-foreground shrink-0 backdrop-blur-md">
            <div className="flex items-center gap-2 truncate">
              <ShieldCheck className="h-4 w-4 text-amber-500 shrink-0" />
              <span className="font-semibold text-amber-600 dark:text-amber-400">Judge Review Trial Active:</span>
              <span className="truncate">Full access unlocked without login/subscription ({remaining.days}d {remaining.hours}h remaining)</span>
            </div>
            <button
              onClick={() => {
                clearDemoTrial();
                setDemoActive(false);
                nav({ to: "/" });
              }}
              className="text-xs bg-amber-500/20 hover:bg-amber-500/30 text-amber-600 dark:text-amber-300 font-bold px-2.5 py-1 rounded-full border border-amber-500/40 transition shrink-0"
            >
              Exit Demo
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation (4 core + More drawer) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 glass border-t border-border/40 backdrop-blur-xl" aria-label="Primary navigation">
        <div className="grid grid-cols-5 p-1.5">
          {primaryMobileNav.map(i => {
            const active = loc.pathname.startsWith(i.to);
            return (
              <Link key={i.to} to={i.to} aria-current={active ? "page" : undefined} className={cn(
                "flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-medium transition min-h-[48px] justify-center",
                active ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
              )}>
                <i.icon className="h-5 w-5" aria-hidden />
                <span className="truncate max-w-[64px]">{i.label.replace("with Nova", "").trim()}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="More navigation items"
            className="flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-medium text-muted-foreground hover:text-foreground min-h-[48px] justify-center"
          >
            <Menu className="h-5 w-5" aria-hidden />
            <span>More</span>
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="All learning tools"
          onClick={() => setMoreOpen(false)}
        >
          <div className="w-full max-h-[75vh] overflow-y-auto rounded-t-3xl bg-background border-t border-border p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">All tools</h2>
              <button type="button" onClick={() => setMoreOpen(false)} aria-label="Close menu" className="p-2 rounded-xl hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {nav_items.map((i) => {
                const active = loc.pathname.startsWith(i.to);
                return (
                  <Link
                    key={i.to}
                    to={i.to}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 p-3 rounded-2xl border text-xs font-medium text-center",
                      active ? "border-primary bg-primary/10 text-primary" : "border-border/60 hover:bg-muted",
                    )}
                  >
                    <i.icon className="h-5 w-5" aria-hidden />
                    <span className="leading-tight">{i.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
