import { useEffect, useState } from "react";
import { GameMetadata } from "./types";
import { X, RefreshCw, Trophy, ChevronLeft, ChevronRight, Volume2, VolumeX, Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { NovaGameHelper } from "./NovaGameHelper";
import { gameAudio } from "./game-audio";

interface GameShellProps {
  metadata: GameMetadata;
  currentLevel: number;
  totalLevels: number;
  gameXp: number;
  hintText: string;
  explanationText?: string;
  onLevelChange: (level: number) => void;
  onRestartLevel: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

const STAGE_THEME: Record<string, string> = {
  Chemistry: "from-sky-100 via-indigo-50 to-emerald-50 dark:from-slate-900 dark:via-indigo-950/60 dark:to-emerald-950/40",
  Physics: "from-sky-100 via-cyan-50 to-amber-50 dark:from-slate-900 dark:via-sky-950/60 dark:to-amber-950/30",
  Geometry: "from-violet-100 via-fuchsia-50 to-sky-50 dark:from-slate-900 dark:via-violet-950/50 dark:to-slate-950",
  Biology: "from-emerald-100 via-lime-50 to-teal-50 dark:from-slate-900 dark:via-emerald-950/50 dark:to-teal-950/40",
  "Coding & Logic": "from-amber-50 via-orange-50 to-sky-100 dark:from-slate-900 dark:via-amber-950/30 dark:to-sky-950/50",
  Math: "from-amber-100 via-yellow-50 to-orange-50 dark:from-slate-900 dark:via-amber-950/40 dark:to-orange-950/30",
  "Kids Specials": "from-pink-100 via-sky-50 to-amber-100 dark:from-slate-900 dark:via-purple-950/40 dark:to-sky-950/40",
};

export function GameShell({
  metadata,
  currentLevel,
  totalLevels,
  gameXp,
  hintText,
  explanationText,
  onLevelChange,
  onRestartLevel,
  onClose,
  children,
}: GameShellProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(() => !gameAudio.isSoundEnabled());

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const handleToggleSound = () => {
    const next = !isMuted;
    setIsMuted(next);
    gameAudio.setSoundEnabled(!next);
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const stageBg = STAGE_THEME[metadata.category] ?? STAGE_THEME.Math;
  const pct = Math.min(100, Math.round((currentLevel / Math.max(1, totalLevels)) * 100));

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-2xl flex flex-col justify-between overflow-hidden p-2 md:p-5 animate-in fade-in duration-200">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 bg-card/90 border border-border/60 rounded-2xl px-3.5 py-2.5 shadow-lg z-30">
        <div className="flex items-center gap-3 min-w-0">
          <div className={cn("h-10 w-10 shrink-0 rounded-xl grid place-items-center text-xl shadow-md", metadata.gradient)}>
            {metadata.icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-extrabold text-sm md:text-base tracking-tight leading-none text-foreground truncate">
                {metadata.title}
              </h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25 shrink-0">
                Lv {currentLevel}/{totalLevels}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground font-medium hidden sm:block mt-0.5">
              {metadata.category} · {metadata.ageRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          <NovaGameHelper
            gameTitle={metadata.title}
            levelTitle={`Level ${currentLevel}`}
            hintText={hintText}
            explanationText={explanationText}
          />
          <div className="hidden sm:flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 px-3 py-1.5 rounded-xl font-extrabold text-xs">
            <Trophy className="h-3.5 w-3.5 fill-current" aria-hidden />
            <span>{gameXp} XP</span>
          </div>
          <button
            type="button"
            onClick={handleToggleSound}
            className="p-2 rounded-xl bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground transition"
            title={isMuted ? "Unmute Sound" : "Mute Sound"}
            aria-label={isMuted ? "Unmute sound" : "Mute sound"}
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-emerald-500" />}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="hidden sm:inline-flex p-2 rounded-xl bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground transition"
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onRestartLevel}
            className="p-2 rounded-xl bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground transition"
            title="Restart Level"
            aria-label="Restart level"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500 hover:text-white transition"
            title="Exit Game"
            aria-label="Exit game"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Illustrated sunlit / storybook playing stage (never covers gameplay with Nova!) */}
      <div className={cn("relative flex-1 my-2.5 rounded-3xl border border-border/60 bg-gradient-to-br overflow-hidden shadow-2xl", stageBg)}>
        <div
          className="pointer-events-none absolute inset-0 opacity-20 dark:opacity-10"
          style={{ backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)", backgroundSize: "24px 24px" }}
        />
        <div className="relative w-full h-full flex flex-col justify-center items-center p-3 sm:p-5 overflow-auto">
          {children}
        </div>
      </div>

      {/* Bottom progress bar */}
      <div className="flex items-center justify-between gap-3 bg-card/90 border border-border/60 rounded-2xl px-3 py-2 shadow-lg z-30">
        <button
          type="button"
          disabled={currentLevel <= 1}
          onClick={() => { gameAudio.playPop(); onLevelChange(currentLevel - 1); }}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-muted/80 text-foreground hover:bg-muted disabled:opacity-40 transition"
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </button>

        {totalLevels <= 12 ? (
          <div className="flex items-center gap-1.5 px-2 py-1">
            {Array.from({ length: totalLevels }, (_, i) => i + 1).map((lvl) => (
              <button
                type="button"
                key={lvl}
                onClick={() => { gameAudio.playPop(); onLevelChange(lvl); }}
                aria-label={`Jump to level ${lvl}`}
                className={cn(
                  "h-2.5 rounded-full transition-all",
                  lvl === currentLevel
                    ? "w-8 bg-amber-500 shadow-sm"
                    : lvl < currentLevel
                      ? "w-2.5 bg-emerald-500"
                      : "w-2.5 bg-muted-foreground/30 hover:bg-muted-foreground/60",
                )}
              />
            ))}
          </div>
        ) : (
          <div className="flex-1 max-w-xs flex items-center gap-2">
            <div className="h-2.5 flex-1 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[11px] font-bold text-muted-foreground shrink-0">{pct}%</span>
          </div>
        )}

        <button
          type="button"
          disabled={currentLevel >= totalLevels}
          onClick={() => { gameAudio.playPop(); onLevelChange(currentLevel + 1); }}
          className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-40 transition shadow-sm"
        >
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
