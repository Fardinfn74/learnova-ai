import { useEffect, useMemo, useRef, useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { MathFormula } from "./MathFormula";
import { Play, RotateCcw, CheckCircle2, ArrowRight } from "lucide-react";

export const physicaplaygroundMetadata: GameMetadata = {
  id: "physica",
  title: "Physica Playground — Projectile Lab",
  category: "Physics",
  ageRange: "Ages 10–17",
  icon: "🚀",
  gradient: "bg-gradient-to-br from-rose-500 to-amber-500 text-white",
  bgGlow: "rgba(244, 63, 94, 0.25)",
  description: "Fire the meadow cannon with angle, speed, and wind — watch live parabolic arcs and hit the target flag!",
  totalLevels: 6,
  tags: ["Projectile", "Kinematics", "Physics", "Angles"],
  isKidsSpecial: false,
};

type Level = { title: string; targetX: number; wind: number; hint: string; explain: string };
const LEVELS: Level[] = [
  { title: "Calm Meadow Shot", targetX: 280, wind: 0, hint: "For max range on flat ground, try $\\theta = 45^\\circ$ and adjust speed!", explain: "Horizontal range without wind is $R = \\frac{v^2 \\sin(2\\theta)}{g}$." },
  { title: "Long Field Launch", targetX: 390, wind: 0, hint: "Increase launch speed while keeping angle near $45^\\circ$.", explain: "Doubling launch speed quadruples range because range scales with $v^2$." },
  { title: "High Arc Lob", targetX: 220, wind: 0, hint: "Try a steep angle like $65^\\circ$ with moderate speed!", explain: "Complementary angles (e.g. $30^\\circ$ and $60^\\circ$) give identical flat-ground range!" },
  { title: "Headwind Challenge", targetX: 310, wind: -0.05, hint: "Wind pushes left — aim a little harder than usual.", explain: "Opposing air drag reduces horizontal acceleration and shortens range." },
  { title: "Tailwind Boost", targetX: 410, wind: 0.06, hint: "Tailwind helps carry the ball farther — use slightly less speed.", explain: "A tailwind adds positive horizontal acceleration during flight." },
  { title: "Master Rangefinder", targetX: 355, wind: -0.08, hint: "Strong headwind! Lower the angle near $38^\\circ$–$42^\\circ$ and raise speed.", explain: "Lower angles spend less time in headwind, preserving horizontal reach." },
];

const START_X = 48;
const GROUND_Y = 212;
const G = 0.28;

function simulate(angleDeg: number, speed: number, wind: number, steps = 160) {
  const rad = (angleDeg * Math.PI) / 180;
  let vx = Math.cos(rad) * speed;
  let vy = -Math.sin(rad) * speed;
  let x = START_X;
  let y = GROUND_Y - 12;
  const pts: Array<{ x: number; y: number }> = [{ x, y }];
  for (let i = 0; i < steps; i++) {
    vx += wind * 0.1;
    vy += G;
    x += vx;
    y += vy;
    pts.push({ x, y });
    if (y >= GROUND_Y - 6 || x > 500) break;
  }
  return pts;
}

export function PhysicaPlaygroundGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [angle, setAngle] = useState(45);
  const [speed, setSpeed] = useState(8);
  const [ball, setBall] = useState({ x: START_X, y: GROUND_Y - 12 });
  const [trail, setTrail] = useState<Array<{ x: number; y: number }>>([]);
  const [status, setStatus] = useState<"idle" | "flying" | "hit" | "miss">("idle");
  const [gameXp, setGameXp] = useState(0);
  const rafRef = useRef<number | null>(null);

  const preview = useMemo(() => simulate(angle, speed, lvl.wind), [angle, speed, lvl.wind]);

  const stop = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  };
  useEffect(() => () => stop(), []);

  const loadLevel = (idx: number) => {
    stop();
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setBall({ x: START_X, y: GROUND_Y - 12 });
    setTrail([]);
    setStatus("idle");
  };

  const fire = () => {
    stop();
    const pts = simulate(angle, speed, lvl.wind, 200);
    setStatus("flying");
    gameAudio.playJump();
    let i = 0;
    const tick = () => {
      i += 1;
      if (i >= pts.length) {
        const last = pts[pts.length - 1];
        setBall(last);
        setTrail(pts);
        if (Math.abs(last.x - lvl.targetX) <= 22) {
          setStatus("hit");
          setGameXp((x) => x + 35);
          gameAudio.playSuccess();
          triggerConfetti();
        } else {
          setStatus("miss");
          gameAudio.playError();
        }
        return;
      }
      setBall(pts[i]);
      setTrail(pts.slice(0, i + 1));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <GameShell
      metadata={physicaplaygroundMetadata}
      currentLevel={levelIdx + 1}
      totalLevels={LEVELS.length}
      gameXp={gameXp}
      hintText={lvl.hint}
      explanationText={lvl.explain}
      onLevelChange={(l) => loadLevel(l - 1)}
      onRestartLevel={() => loadLevel(levelIdx)}
      onClose={onClose}
    >
      <div className="w-full max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h3 className="text-lg font-extrabold">{lvl.title}</h3>
            <p className="text-xs text-muted-foreground">Target distance: {lvl.targetX - START_X}m · <MathFormula tex="R = \frac{v^2 \sin(2\theta)}{g}" /></p>
          </div>
          <span className="rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 px-3 py-1 text-xs font-bold">
            Wind: {lvl.wind === 0 ? "Calm" : lvl.wind > 0 ? `→ +${Math.round(lvl.wind * 100)}` : `← ${Math.round(lvl.wind * 100)}`}
          </span>
        </div>

        <div className="rounded-3xl overflow-hidden border-2 border-white/70 dark:border-white/15 shadow-xl bg-sky-200">
          <svg viewBox="0 0 480 250" className="w-full h-auto block">
            <defs>
              <linearGradient id="pp-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#fef9c3" />
              </linearGradient>
            </defs>
            <rect width="480" height={GROUND_Y} fill="url(#pp-sky)" />
            <circle cx="420" cy="40" r="22" fill="#fde047" />
            <rect y={GROUND_Y} width="480" height={250 - GROUND_Y} fill="#22c55e" />
            {/* Distance ruler ticks */}
            {[100, 150, 200, 250, 300, 350, 400, 450].map((tx) => (
              <g key={tx}>
                <line x1={tx} y1={GROUND_Y} x2={tx} y2={GROUND_Y + 8} stroke="#14532d" strokeWidth="2" />
                <text x={tx} y={GROUND_Y + 22} textAnchor="middle" fontSize="9" fontWeight="700" fill="#14532d">{tx - START_X}m</text>
              </g>
            ))}

            {/* Dotted live arc preview */}
            {status === "idle" && (
              <polyline fill="none" stroke="#6366f1" strokeWidth="2" strokeDasharray="5 5" opacity="0.7" points={preview.map((p) => `${p.x},${p.y}`).join(" ")} />
            )}
            {/* Active trail */}
            {trail.length > 1 && (
              <polyline fill="none" stroke="#ef4444" strokeWidth="2.5" points={trail.map((p) => `${p.x},${p.y}`).join(" ")} />
            )}

            {/* Target bullseye */}
            <g transform={`translate(${lvl.targetX}, ${GROUND_Y})`}>
              <ellipse rx="22" ry="6" fill="#dc2626" stroke="#fff" strokeWidth="2.5" />
              <ellipse rx="10" ry="3" fill="#fde047" />
              <line x1="0" y1="0" x2="0" y2="-36" stroke="#475569" strokeWidth="2.5" />
              <polygon points="0,-36 20,-28 0,-20" fill="#ef4444" />
            </g>

            {/* Cannon */}
            <g transform={`translate(${START_X}, ${GROUND_Y - 10})`}>
              <g transform={`rotate(${-angle})`}>
                <rect x="-4" y="-8" width="34" height="16" rx="4" fill="#334155" stroke="#0f172a" strokeWidth="2" />
              </g>
              <circle r="11" fill="#f59e0b" stroke="#78350f" strokeWidth="2.5" />
            </g>

            {/* Projectile */}
            <circle cx={ball.x} cy={ball.y} r="7" fill="#ef4444" stroke="#fff" strokeWidth="2" />
          </svg>
        </div>

        <div className="bg-card/90 rounded-2xl p-4 border border-border/60 space-y-3">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="text-xs font-bold block space-y-1">
              <span className="flex justify-between"><span>Launch Angle (<MathFormula tex="\theta" />)</span><span className="text-rose-600">{angle}°</span></span>
              <input type="range" min={10} max={80} value={angle} disabled={status === "flying"} onChange={(e) => { setAngle(Number(e.target.value)); setStatus("idle"); setTrail([]); setBall({ x: START_X, y: GROUND_Y - 12 }); }} className="w-full accent-rose-500" />
            </label>
            <label className="text-xs font-bold block space-y-1">
              <span className="flex justify-between"><span>Launch Speed (<MathFormula tex="v" />)</span><span className="text-amber-600">{speed.toFixed(1)} m/s</span></span>
              <input type="range" min={4} max={13} step={0.2} value={speed} disabled={status === "flying"} onChange={(e) => { setSpeed(Number(e.target.value)); setStatus("idle"); setTrail([]); setBall({ x: START_X, y: GROUND_Y - 12 }); }} className="w-full accent-amber-500" />
            </label>
          </div>
          <div className="flex justify-center gap-3">
            {status !== "hit" ? (
              <>
                <button type="button" onClick={fire} disabled={status === "flying"} className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-extrabold text-sm shadow-lg flex items-center gap-2 disabled:opacity-50">
                  <Play className="h-4 w-4 fill-current" /> Fire Cannon!
                </button>
                <button type="button" onClick={() => loadLevel(levelIdx)} className="px-4 py-2.5 rounded-2xl bg-muted font-bold text-xs flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </>
            ) : (
              <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="px-6 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-lg flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {levelIdx + 1 < LEVELS.length ? "Next Range" : "Replay"}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
          {status === "miss" && <p className="text-center text-xs font-bold text-rose-500">Missed the target — adjust angle or speed using the dotted arc!</p>}
          {status === "hit" && <p className="text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">Direct hit! +35 Game XP</p>}
        </div>
      </div>
    </GameShell>
  );
}
