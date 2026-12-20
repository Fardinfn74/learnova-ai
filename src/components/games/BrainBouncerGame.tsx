import { useEffect, useMemo, useRef, useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { Play, RotateCcw, Sparkles, CheckCircle2, ArrowRight } from "lucide-react";

export const brainbouncerMetadata: GameMetadata = {
  id: "brainbouncer",
  title: "Brain Bouncer — Reflection Lab",
  category: "Kids Specials",
  ageRange: "Ages 6–12",
  icon: "⭐",
  gradient: "bg-gradient-to-br from-sky-400 to-indigo-600 text-white",
  bgGlow: "rgba(56, 189, 248, 0.25)",
  description: "Move and tilt the meadow trampoline to bounce the falling star right into the rainbow basket using real reflection physics!",
  totalLevels: 6,
  tags: ["Angles", "Reflection", "Physics", "Puzzle", "Kids"],
  isKidsSpecial: true,
};

type LevelCfg = {
  title: string;
  starStart: { x: number; y: number };
  basket: { x: number; y: number; r: number };
  defaultPadX: number;
  defaultAngle: number;
  hint: string;
  explain: string;
};

const W = 520;
const H = 300;
const PAD_W = 84;
const PAD_Y = 232;
const GRAVITY = 0.24;

const LEVELS: LevelCfg[] = [
  {
    title: "Straight Drop Hop",
    starStart: { x: 135, y: 40 },
    basket: { x: 350, y: 185, r: 28 },
    defaultPadX: 240,
    defaultAngle: -22,
    hint: "Slide the trampoline under the falling star (around x = 135) and tilt it slightly right!",
    explain: "The bounce angle follows the law of reflection: angle of incidence equals angle of reflection.",
  },
  {
    title: "High Arch Shot",
    starStart: { x: 105, y: 36 },
    basket: { x: 405, y: 120, r: 26 },
    defaultPadX: 220,
    defaultAngle: -28,
    hint: "Put the trampoline directly under the star at x ≈ 105 and angle it steeply toward the upper-right basket.",
    explain: "A steeper surface normal sends more velocity horizontally, creating a wider parabolic arc.",
  },
  {
    title: "Right-to-Left Bank",
    starStart: { x: 410, y: 42 },
    basket: { x: 130, y: 170, r: 26 },
    defaultPadX: 260,
    defaultAngle: 20,
    hint: "Move the trampoline to the right (x ≈ 410) and use a POSITIVE tilt to bounce left!",
    explain: "Tilting the mirror/pad clockwise rotates its normal to the left, reversing the bounce direction.",
  },
  {
    title: "Tiny Basket Challenge",
    starStart: { x: 170, y: 35 },
    basket: { x: 390, y: 165, r: 22 },
    defaultPadX: 260,
    defaultAngle: -10,
    hint: "Center the pad near x = 170 and tweak the tilt while watching the dotted preview arc.",
    explain: "Precision control combines position alignment with accurate angle estimation.",
  },
  {
    title: "Center Sky Bounce",
    starStart: { x: 260, y: 34 },
    basket: { x: 445, y: 145, r: 24 },
    defaultPadX: 160,
    defaultAngle: 15,
    hint: "Catch the star right in the middle (x = 260) and tilt left-down (negative angle) to arc right.",
    explain: "When a ball hits the center cleanly, gravity pulls the reflected arc downward symmetrically.",
  },
  {
    title: "Master Star Trickshot",
    starStart: { x: 85, y: 32 },
    basket: { x: 445, y: 195, r: 22 },
    defaultPadX: 280,
    defaultAngle: 0,
    hint: "Slide all the way left to x ≈ 85, then tilt until the dotted line enters the star basket!",
    explain: "Combining translation and rotation lets you reach any target on a parabolic trajectory.",
  },
];

function simulatePreview(level: LevelCfg, padX: number, padAngleDeg: number) {
  let x = level.starStart.x;
  let y = level.starStart.y;
  let vx = 0;
  let vy = 0;
  let bounced = false;
  const rad = (padAngleDeg * Math.PI) / 180;
  const nx = Math.sin(rad);
  const ny = -Math.cos(rad);
  const pts: Array<{ x: number; y: number }> = [{ x, y }];
  let hit = false;

  for (let i = 0; i < 160; i++) {
    vy += GRAVITY;
    x += vx;
    y += vy;

    if (!bounced && y >= PAD_Y - 10 && y <= PAD_Y + 14 && Math.abs(x - padX) <= PAD_W / 2 + 6 && vy > 0) {
      bounced = true;
      // Reflect with lively trampoline boost (speed = 11)
      const dot = vx * nx + vy * ny;
      let rvx = vx - 2 * dot * nx;
      let rvy = vy - 2 * dot * ny;
      const mag = Math.hypot(rvx, rvy) || 1;
      rvx = (rvx / mag) * 11.2;
      rvy = (rvy / mag) * 11.2;
      vx = rvx;
      vy = rvy;
      y = PAD_Y - 11;
    }

    if (i % 3 === 0) pts.push({ x, y });
    if (Math.hypot(x - level.basket.x, y - level.basket.y) <= level.basket.r + 10) {
      hit = true;
      break;
    }
    if (y > H + 20 || x < -20 || x > W + 20) break;
  }
  return { pts, hit };
}

export function BrainBouncerGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const level = LEVELS[levelIdx];
  const [padX, setPadX] = useState(level.defaultPadX);
  const [padAngle, setPadAngle] = useState(level.defaultAngle);
  const [gameXp, setGameXp] = useState(0);
  const [status, setStatus] = useState<"idle" | "running" | "won" | "missed">("idle");
  const [starPos, setStarPos] = useState(level.starStart);
  const [squash, setSquash] = useState(1);
  const rafRef = useRef<number | null>(null);

  const preview = useMemo(() => simulatePreview(level, padX, padAngle), [level, padX, padAngle]);

  const stopAnim = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => () => stopAnim(), []);

  const loadLevel = (idx: number) => {
    stopAnim();
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setPadX(LEVELS[safe].defaultPadX);
    setPadAngle(LEVELS[safe].defaultAngle);
    setStarPos(LEVELS[safe].starStart);
    setSquash(1);
    setStatus("idle");
  };

  const launch = () => {
    stopAnim();
    gameAudio.playJump();
    setStatus("running");
    let x = level.starStart.x;
    let y = level.starStart.y;
    let vx = 0;
    let vy = 0;
    let bounced = false;
    const rad = (padAngle * Math.PI) / 180;
    const nx = Math.sin(rad);
    const ny = -Math.cos(rad);

    const step = () => {
      vy += GRAVITY;
      x += vx;
      y += vy;

      if (!bounced && y >= PAD_Y - 10 && y <= PAD_Y + 14 && Math.abs(x - padX) <= PAD_W / 2 + 6 && vy > 0) {
        bounced = true;
        gameAudio.playPop();
        setSquash(0.65);
        setTimeout(() => setSquash(1), 160);
        const dot = vx * nx + vy * ny;
        let rvx = vx - 2 * dot * nx;
        let rvy = vy - 2 * dot * ny;
        const mag = Math.hypot(rvx, rvy) || 1;
        vx = (rvx / mag) * 11.2;
        vy = (rvy / mag) * 11.2;
        y = PAD_Y - 11;
      }

      setStarPos({ x, y });

      if (Math.hypot(x - level.basket.x, y - level.basket.y) <= level.basket.r + 10) {
        setStatus("won");
        setGameXp((xp) => xp + 35);
        gameAudio.playSuccess();
        triggerConfetti();
        return;
      }
      if (y > H + 24 || x < -24 || x > W + 24) {
        setStatus("missed");
        gameAudio.playError();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <GameShell
      metadata={brainbouncerMetadata}
      currentLevel={levelIdx + 1}
      totalLevels={LEVELS.length}
      gameXp={gameXp}
      hintText={level.hint}
      explanationText={level.explain}
      onLevelChange={(l) => loadLevel(l - 1)}
      onRestartLevel={() => loadLevel(levelIdx)}
      onClose={onClose}
    >
      <div className="w-full max-w-2xl space-y-4">
        <div className="text-center">
          <h3 className="text-lg font-extrabold text-foreground">{level.title}</h3>
          <p className="text-xs text-muted-foreground">Slide the trampoline horizontally and tilt it so the star lands in the glowing basket.</p>
        </div>

        {/* Illustrated Sky & Meadow SVG Stage */}
        <div className="rounded-3xl overflow-hidden border-2 border-white/70 dark:border-white/15 shadow-xl bg-sky-200">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none">
            <defs>
              <linearGradient id="bb-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7dd3fc" />
                <stop offset="70%" stopColor="#e0f2fe" />
                <stop offset="100%" stopColor="#fef9c3" />
              </linearGradient>
              <linearGradient id="bb-hill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4ade80" />
                <stop offset="100%" stopColor="#16a34a" />
              </linearGradient>
              <radialGradient id="bb-star" cx="35%" cy="35%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="100%" stopColor="#f59e0b" />
              </radialGradient>
            </defs>

            <rect width={W} height={H} fill="url(#bb-sky)" />
            {/* Sun & Fluffy Clouds */}
            <circle cx="460" cy="46" r="24" fill="#fde047" opacity="0.95" />
            <g fill="#ffffff" opacity="0.85">
              <ellipse cx="90" cy="60" rx="34" ry="16" />
              <ellipse cx="116" cy="54" rx="22" ry="14" />
              <ellipse cx="320" cy="70" rx="28" ry="12" />
              <ellipse cx="342" cy="66" rx="18" ry="10" />
            </g>
            {/* Rolling hills */}
            <path d={`M0,${H - 42} Q130,${H - 72} 270,${H - 42} T${W},${H - 46} L${W},${H} L0,${H} Z`} fill="#86efac" />
            <path d={`M0,${H - 26} Q180,${H - 52} 360,${H - 24} T${W},${H - 28} L${W},${H} L0,${H} Z`} fill="url(#bb-hill)" />

            {/* Dotted live reflection preview */}
            {status === "idle" && (
              <polyline
                fill="none"
                stroke={preview.hit ? "#16a34a" : "#6366f1"}
                strokeWidth="2.5"
                strokeDasharray="5 6"
                opacity="0.7"
                points={preview.pts.map((p) => `${p.x},${p.y}`).join(" ")}
              />
            )}

            {/* Target Basket */}
            <g transform={`translate(${level.basket.x}, ${level.basket.y})`}>
              <circle r={level.basket.r + 8} fill="#fde047" opacity={status === "won" ? 0.65 : 0.25} />
              <path
                d={`M-${level.basket.r},-8 L${level.basket.r},-8 L${level.basket.r * 0.72},18 L-${level.basket.r * 0.72},18 Z`}
                fill="#f97316"
                stroke="#fff"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <ellipse cx="0" cy="-8" rx={level.basket.r} ry="6" fill="#fed7aa" stroke="#ea580c" strokeWidth="2.5" />
              <text y="10" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">GOAL</text>
            </g>

            {/* Draggable / Positioned Trampoline Pad */}
            <g transform={`translate(${padX}, ${PAD_Y}) rotate(${padAngle})`}>
              <rect x={-PAD_W / 2} y="-8" width={PAD_W} height="16" rx="8" fill="#4f46e5" stroke="#fff" strokeWidth="3" />
              <rect x={-PAD_W / 2 + 8} y="-4" width={PAD_W - 16} height="5" rx="2.5" fill="#93c5fd" />
            </g>
            {/* Spring stand */}
            <line x1={padX} y1={PAD_Y + 8} x2={padX} y2={H - 22} stroke="#334155" strokeWidth="4" strokeLinecap="round" />

            {/* Star Sprite */}
            <g transform={`translate(${starPos.x}, ${starPos.y}) scale(${1 / squash}, ${squash})`}>
              <polygon
                points="0,-16 4.7,-5.2 16,-4.8 7.2,2.8 10.2,14 0,7.8 -10.2,14 -7.2,2.8 -16,-4.8 -4.7,-5.2"
                fill="url(#bb-star)"
                stroke="#fff"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <circle cx="-4" cy="-2" r="1.5" fill="#78350f" />
              <circle cx="4" cy="-2" r="1.5" fill="#78350f" />
              <path d="M-3,3 Q0,6 3,3" fill="none" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          </svg>
        </div>

        {/* Sliders & Controls */}
        <div className="bg-card/90 backdrop-blur-md rounded-2xl p-4 border border-border/60 grid sm:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-bold block">
            <span className="flex justify-between">
              <span>Trampoline Position (X)</span>
              <span className="text-sky-600 dark:text-sky-400">{padX}</span>
            </span>
            <input
              type="range"
              min={55}
              max={W - 55}
              value={padX}
              disabled={status === "running"}
              onChange={(e) => { setPadX(Number(e.target.value)); setStatus("idle"); setStarPos(level.starStart); }}
              className="w-full accent-sky-500"
            />
          </label>
          <label className="space-y-1 text-xs font-bold block">
            <span className="flex justify-between">
              <span>Bounce Tilt Angle</span>
              <span className="text-indigo-600 dark:text-indigo-400">{padAngle}°</span>
            </span>
            <input
              type="range"
              min={-45}
              max={45}
              value={padAngle}
              disabled={status === "running"}
              onChange={(e) => { setPadAngle(Number(e.target.value)); setStatus("idle"); setStarPos(level.starStart); }}
              className="w-full accent-indigo-500"
            />
          </label>
        </div>

        <div className="flex items-center justify-center gap-3">
          {status !== "won" ? (
            <>
              <button
                type="button"
                onClick={launch}
                disabled={status === "running"}
                className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-extrabold text-sm shadow-lg hover:scale-105 transition flex items-center gap-2 disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" /> Drop the Star!
              </button>
              <button
                type="button"
                onClick={() => loadLevel(levelIdx)}
                className="px-4 py-2.5 rounded-2xl bg-muted hover:bg-muted/80 font-bold text-xs flex items-center gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => loadLevel(levelIdx + 1)}
              className="px-6 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-sm shadow-lg flex items-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              {levelIdx + 1 < LEVELS.length ? "Next Trickshot" : "Replay Level 6"}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {status === "missed" && (
          <p className="text-center text-xs font-bold text-rose-600 dark:text-rose-400">
            Almost! Line the trampoline under the star and follow the dotted arc.
          </p>
        )}
        {status === "won" && (
          <p className="text-center text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1">
            <Sparkles className="h-4 w-4" /> Bullseye bounce! +35 Game XP
          </p>
        )}
      </div>
    </GameShell>
  );
}
