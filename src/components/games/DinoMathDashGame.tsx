import { useCallback, useEffect, useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { Heart, Play, RotateCcw, Trophy } from "lucide-react";

export const dinodashMetadata: GameMetadata = {
  id: "dinodash",
  title: "Dino Math Dash — Sky Runner",
  category: "Kids Specials",
  ageRange: "Ages 5–12",
  icon: "🦖",
  gradient: "bg-gradient-to-br from-emerald-400 to-teal-600 text-white",
  bgGlow: "rgba(52, 211, 153, 0.25)",
  description: "Help Dash the Dino leap over cacti and pterodactyls by solving quick math challenges across 100 progressively faster stages!",
  totalLevels: 100,
  tags: ["Math", "Mental Math", "Arcade", "Kids", "Runner"],
  isKidsSpecial: true,
};

type Question = { prompt: string; answer: number; options: number[]; obstacle: "cactus" | "bird" };

function makeQuestion(level: number): Question {
  const max = Math.min(40, 5 + level);
  const ops = level < 5 ? ["+"] : level < 12 ? ["+", "-"] : ["+", "-", "×"];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = Math.floor(Math.random() * max) + 1;
  let b = Math.floor(Math.random() * (op === "×" ? Math.min(12, Math.ceil(level / 2)) : max)) + 1;
  if (op === "-" && b > a) [a, b] = [b, a];
  const answer = op === "+" ? a + b : op === "-" ? a - b : a * b;
  const set = new Set<number>([answer]);
  while (set.size < 3) {
    const delta = (Math.floor(Math.random() * 5) + 1) * (Math.random() > 0.5 ? 1 : -1);
    const cand = answer + delta;
    if (cand >= 0) set.add(cand);
  }
  return {
    prompt: `${a} ${op} ${b} = ?`,
    answer,
    options: Array.from(set).sort((x, y) => x - y),
    obstacle: level % 3 === 0 ? "bird" : "cactus",
  };
}

export function DinoMathDashGame({ onClose }: { onClose: () => void }) {
  const [level, setLevel] = useState(1);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [gameXp, setGameXp] = useState(0);
  const [phase, setPhase] = useState<"ready" | "playing" | "jump" | "hurt" | "over">("ready");
  const [q, setQ] = useState<Question>(() => makeQuestion(1));
  const [timeLeft, setTimeLeft] = useState(12);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [worldTick, setWorldTick] = useState(0);

  // Smooth parallax scroll animation tick
  useEffect(() => {
    if (phase !== "playing" && phase !== "jump") return;
    const id = setInterval(() => setWorldTick((t) => (t + 4) % 480), 40);
    return () => clearInterval(id);
  }, [phase]);

  const loseHeart = useCallback((correctAns: number) => {
    gameAudio.playError();
    setFeedback(`Oops! The answer was ${correctAns}.`);
    setHearts((h) => {
      const next = h - 1;
      if (next <= 0) {
        setPhase("over");
      } else {
        setPhase("hurt");
        setTimeout(() => {
          setQ(makeQuestion(level));
          setTimeLeft(Math.max(5, 12 - Math.floor(level / 8)));
          setFeedback(null);
          setPhase("playing");
        }, 900);
      }
      return next;
    });
  }, [level]);

  // Fixed single interval per active question (no per-second recreate!)
  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          loseHeart(q.answer);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, q, loseHeart]);

  const startGame = (lvl = 1) => {
    setLevel(lvl);
    setHearts(3);
    setScore(0);
    setFeedback(null);
    setQ(makeQuestion(lvl));
    setTimeLeft(Math.max(5, 12 - Math.floor(lvl / 8)));
    setPhase("playing");
    gameAudio.playPop();
  };

  const pick = (val: number) => {
    if (phase !== "playing") return;
    if (val === q.answer) {
      gameAudio.playJump();
      gameAudio.playSparkle();
      setPhase("jump");
      setScore((s) => s + 10 + level);
      setGameXp((x) => x + 10);
      setFeedback("Nice leap!");
      if (level % 5 === 0) triggerConfetti();
      setTimeout(() => {
        const nextLvl = Math.min(100, level + 1);
        setLevel(nextLvl);
        setQ(makeQuestion(nextLvl));
        setTimeLeft(Math.max(5, 12 - Math.floor(nextLvl / 8)));
        setFeedback(null);
        setPhase("playing");
      }, 650);
    } else {
      loseHeart(q.answer);
    }
  };

  // Keyboard 1 / 2 / 3 shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== "playing") return;
      if (e.key === "1" && q.options[0] != null) pick(q.options[0]);
      if (e.key === "2" && q.options[1] != null) pick(q.options[1]);
      if (e.key === "3" && q.options[2] != null) pick(q.options[2]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const dinoY = phase === "jump" ? 96 : 158;
  const obX = phase === "jump" ? 60 : 285;

  return (
    <GameShell
      metadata={dinodashMetadata}
      currentLevel={level}
      totalLevels={100}
      gameXp={gameXp}
      hintText="Pick the correct answer (or press keys 1, 2, or 3) before the timer runs out to help Dash jump!"
      explanationText="Fast mental arithmetic builds number sense and confidence for exams."
      onLevelChange={(l) => startGame(l)}
      onRestartLevel={() => startGame(level)}
      onClose={onClose}
    >
      <div className="w-full max-w-2xl space-y-4">
        {/* HUD */}
        <div className="flex items-center justify-between bg-card/90 rounded-2xl px-4 py-2 border border-border/60 text-xs font-extrabold">
          <div className="flex items-center gap-1">
            {[0, 1, 2].map((i) => (
              <Heart key={i} className={`h-4 w-4 ${i < hearts ? "fill-rose-500 text-rose-500" : "text-muted-foreground/30"}`} />
            ))}
          </div>
          <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <Trophy className="h-3.5 w-3.5" /> Score: {score}
          </span>
          <span className={timeLeft <= 3 ? "text-rose-500 animate-pulse" : "text-emerald-600 dark:text-emerald-400"}>
            {timeLeft}s left
          </span>
        </div>

        {/* Illustrated Parallax SVG Stage (ZERO raw emojis!) */}
        <div className="rounded-3xl overflow-hidden border-2 border-white/80 dark:border-white/15 shadow-xl bg-sky-200">
          <svg viewBox="0 0 480 220" className="w-full h-auto block">
            <defs>
              <linearGradient id="dm-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#fef08a" />
              </linearGradient>
            </defs>
            <rect width="480" height="182" fill="url(#dm-sky)" />
            <circle cx="420" cy="42" r="22" fill="#fde047" />
            {/* Drifting clouds */}
            <g fill="#fff" opacity="0.85" transform={`translate(${-(worldTick * 0.25) % 480}, 0)`}>
              <ellipse cx="120" cy="48" rx="30" ry="12" />
              <ellipse cx="140" cy="42" rx="18" ry="10" />
              <ellipse cx="340" cy="64" rx="26" ry="10" />
              <ellipse cx="600" cy="48" rx="30" ry="12" />
            </g>
            {/* Parallax hills */}
            <path d="M0,182 Q120,120 240,182 T480,182 L480,200 L0,200 Z" fill="#4ade80" />
            {/* Moving Ground */}
            <rect y="182" width="480" height="38" fill="#15803d" />
            {Array.from({ length: 12 }).map((_, i) => (
              <rect key={i} x={((i * 48 - worldTick) % 528 + 528) % 528 - 24} y="192" width="22" height="5" rx="2.5" fill="#4ade80" opacity="0.6" />
            ))}

            {/* Animated SVG Dino Character */}
            <g transform={`translate(95, ${dinoY})`} className="transition-all duration-300">
              <ellipse cx="0" cy="24" rx="22" ry="16" fill={phase === "hurt" ? "#fb7185" : "#10b981"} stroke="#065f46" strokeWidth="2.5" />
              <polygon points="-18,22 -36,12 -22,30" fill={phase === "hurt" ? "#fb7185" : "#10b981"} stroke="#065f46" strokeWidth="2" />
              <circle cx="14" cy="4" r="14" fill={phase === "hurt" ? "#fb7185" : "#34d399"} stroke="#065f46" strokeWidth="2.5" />
              <circle cx="19" cy="1" r="2.5" fill="#0f172a" />
              <circle cx="20" cy="0" r="0.8" fill="#fff" />
              <rect x="-8" y="34" width="7" height="10" rx="3" fill="#047857" />
              <rect x="6" y="34" width="7" height="10" rx="3" fill="#047857" />
            </g>

            {/* Obstacle SVG */}
            {q.obstacle === "cactus" ? (
              <g transform={`translate(${obX}, 150)`} className="transition-all duration-500">
                <rect x="-7" y="-12" width="14" height="44" rx="7" fill="#166534" stroke="#14532d" strokeWidth="2" />
                <rect x="-18" y="2" width="12" height="7" rx="3.5" fill="#166534" />
                <rect x="-18" y="-8" width="7" height="14" rx="3.5" fill="#166534" />
                <rect x="6" y="8" width="12" height="7" rx="3.5" fill="#166534" />
                <rect x="11" y="-2" width="7" height="14" rx="3.5" fill="#166534" />
              </g>
            ) : (
              <g transform={`translate(${obX}, 122)`} className="transition-all duration-500">
                <ellipse rx="18" ry="8" fill="#6366f1" />
                <polygon points="-28,-8 -6,-2 -10,6" fill="#818cf8" />
                <polygon points="16,-2 30,2 16,6" fill="#f59e0b" />
                <circle cx="10" cy="-2" r="2" fill="#fff" />
              </g>
            )}
          </svg>
        </div>

        {/* Action / Quiz Bar */}
        <div className="bg-card/90 rounded-3xl p-5 border border-border/60 text-center space-y-4 shadow-lg">
          {phase === "ready" && (
            <button type="button" onClick={() => startGame(level)} className="px-8 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-base shadow-lg hover:scale-105 transition inline-flex items-center gap-2">
              <Play className="h-5 w-5 fill-current" /> Start Dash!
            </button>
          )}

          {phase === "over" && (
            <div className="space-y-3">
              <div className="font-extrabold text-lg">Great run! Final score: {score} (Level {level})</div>
              <button type="button" onClick={() => startGame(1)} className="px-6 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm inline-flex items-center gap-2">
                <RotateCcw className="h-4 w-4" /> Play Again
              </button>
            </div>
          )}

          {(phase === "playing" || phase === "jump" || phase === "hurt") && (
            <>
              <div className="text-3xl font-extrabold tracking-tight">{q.prompt}</div>
              <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                {q.options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={phase !== "playing"}
                    onClick={() => pick(opt)}
                    className="py-3.5 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-xl shadow-md border-b-4 border-amber-700 active:translate-y-0.5 transition disabled:opacity-60"
                  >
                    {opt}
                    <span className="block text-[10px] font-bold opacity-70">[{idx + 1}]</span>
                  </button>
                ))}
              </div>
              {feedback && (
                <p className={`text-xs font-extrabold ${phase === "jump" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"}`}>
                  {feedback}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </GameShell>
  );
}
