import { useEffect, useMemo, useRef, useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { MathFormula } from "./MathFormula";
import { Play, RotateCcw, CheckCircle2, ArrowRight } from "lucide-react";

export const orbitasMetadata: GameMetadata = {
  id: "orbitas",
  title: "Orbitas — Gravity Launch Lab",
  category: "Physics",
  ageRange: "Ages 11–18",
  icon: "🛰️",
  gradient: "bg-gradient-to-br from-indigo-600 to-cyan-600 text-white",
  bgGlow: "rgba(99, 102, 241, 0.25)",
  description: "Set tangential launch speed to sustain a real 270° stable orbit inside each planet's gravity well — crashes and escapes fail!",
  totalLevels: 6,
  tags: ["Astronomy", "Gravity", "Orbits", "Physics"],
  isKidsSpecial: false,
};

type Level = { name: string; color: string; ring?: boolean; planetR: number; orbitR: number; mu: number; hint: string; explain: string };

const LEVELS: Level[] = [
  { name: "Earth LEO", color: "#3b82f6", planetR: 34, orbitR: 76, mu: 1500, hint: "Circular speed is $v = \\sqrt{\\mu / r} \\approx 4.4$. Watch the dotted path close into a ring!", explain: "An object orbits continuously when forward speed matches gravity's inward pull: $v = \\sqrt{GM/r}$." },
  { name: "Moon Orbit", color: "#94a3b8", planetR: 28, orbitR: 74, mu: 750, hint: "Lower gravity needs slower speed — try around $v \\approx 3.2$.", explain: "The Moon has about 1/6 of Earth's surface gravity, so orbital speed is much lower." },
  { name: "Mars Recon", color: "#ea580c", planetR: 31, orbitR: 80, mu: 1100, hint: "Aim near $v \\approx 3.7$ so the path stays inside the green ring.", explain: "Too slow and the satellite spirals into Mars; too fast and it escapes into deep space!" },
  { name: "High Earth GEO", color: "#2563eb", planetR: 26, orbitR: 96, mu: 1500, hint: "Higher altitude = weaker gravity! Try around $v \\approx 3.95$.", explain: "Higher orbits travel slower and take longer per revolution (Kepler's Third Law)." },
  { name: "Saturn Rings", color: "#eab308", ring: true, planetR: 32, orbitR: 92, mu: 2050, hint: "Heavy Saturn pulls harder — try around $v \\approx 4.7$.", explain: "Greater central mass increases the speed needed to remain in circular orbit." },
  { name: "Jupiter Giant", color: "#d97706", planetR: 40, orbitR: 96, mu: 3000, hint: "Huge gravity well! Launch fast near $v \\approx 5.6$.", explain: "Jupiter's immense mass demands high orbital speed to avoid plunging inward." },
];

const CX = 200;
const CY = 135;

function simOrbit(lvl: Level, speed: number, steps = 220) {
  let x = 0;
  let y = -lvl.orbitR;
  let vx = speed;
  let vy = 0;
  const dt = 0.25;
  const pts: Array<{ x: number; y: number }> = [{ x: CX + x, y: CY + y }];
  let totalAngle = 0;
  let prevAngle = Math.atan2(y, x);
  let status: "flying" | "orbit" | "crash" | "escape" = "flying";

  for (let i = 0; i < steps; i++) {
    const r = Math.hypot(x, y);
    if (r <= lvl.planetR + 4) { status = "crash"; break; }
    if (r > 132) { status = "escape"; break; }
    const a = -lvl.mu / (r * r);
    vx += (a * (x / r)) * dt;
    vy += (a * (y / r)) * dt;
    x += vx * dt;
    y += vy * dt;
    pts.push({ x: CX + x, y: CY + y });
    const ang = Math.atan2(y, x);
    let dAng = ang - prevAngle;
    if (dAng < -Math.PI) dAng += Math.PI * 2;
    if (dAng > Math.PI) dAng -= Math.PI * 2;
    totalAngle += Math.abs(dAng);
    prevAngle = ang;
    if (totalAngle >= Math.PI * 1.5 && r >= lvl.orbitR - 18 && r <= lvl.orbitR + 18) {
      status = "orbit";
      break;
    }
  }
  return { pts, status };
}

export function OrbitasGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [speed, setSpeed] = useState(3.2);
  const [satPos, setSatPos] = useState({ x: CX, y: CY - lvl.orbitR });
  const [trail, setTrail] = useState<Array<{ x: number; y: number }>>([]);
  const [status, setStatus] = useState<"idle" | "flying" | "orbit" | "crash" | "escape">("idle");
  const [gameXp, setGameXp] = useState(0);
  const rafRef = useRef<number | null>(null);

  const preview = useMemo(() => simOrbit(lvl, speed, 120), [lvl, speed]);

  const stop = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  };
  useEffect(() => () => stop(), []);

  const loadLevel = (idx: number) => {
    stop();
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setSpeed(3.0);
    setSatPos({ x: CX, y: CY - LEVELS[safe].orbitR });
    setTrail([]);
    setStatus("idle");
  };

  const launch = () => {
    stop();
    const run = simOrbit(lvl, speed, 260);
    setStatus("flying");
    gameAudio.playJump();
    let idx = 0;
    const tick = () => {
      idx += 2;
      if (idx >= run.pts.length) {
        setSatPos(run.pts[run.pts.length - 1]);
        setTrail(run.pts);
        const end = run.status === "orbit" ? "orbit" : run.status === "crash" ? "crash" : "escape";
        setStatus(end);
        if (end === "orbit") {
          setGameXp((x) => x + 40);
          gameAudio.playSuccess();
          triggerConfetti();
        } else {
          gameAudio.playError();
        }
        return;
      }
      setSatPos(run.pts[idx]);
      setTrail(run.pts.slice(0, idx + 1));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <GameShell
      metadata={orbitasMetadata}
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
        <div className="text-center space-y-1">
          <h3 className="text-lg font-extrabold">{lvl.name}</h3>
          <p className="text-xs text-muted-foreground">
            Ideal circular speed: <MathFormula tex="v = \sqrt{\mu / r}" /> — keep the satellite inside the green band for 270°!
          </p>
        </div>

        <div className="rounded-3xl overflow-hidden bg-slate-950 border-2 border-indigo-500/40 shadow-2xl">
          <svg viewBox="0 0 400 270" className="w-full h-auto block">
            {/* Stars */}
            {[20, 62, 118, 175, 250, 310, 360, 48, 340, 290, 90, 220].map((sx, i) => (
              <circle key={i} cx={sx} cy={(i * 37 + 19) % 250} r={i % 3 === 0 ? 1.8 : 1.1} fill="#fff" opacity="0.65" />
            ))}
            {/* Target orbital corridor */}
            <circle cx={CX} cy={CY} r={lvl.orbitR} fill="none" stroke="#10b981" strokeWidth="18" opacity="0.18" />
            <circle cx={CX} cy={CY} r={lvl.orbitR} fill="none" stroke="#34d399" strokeDasharray="5 5" strokeWidth="1.5" opacity="0.6" />
            {/* Preview arc */}
            {status === "idle" && (
              <polyline fill="none" stroke={preview.status === "orbit" ? "#4ade80" : "#818cf8"} strokeWidth="2" strokeDasharray="4 4" points={preview.pts.map((p) => `${p.x},${p.y}`).join(" ")} />
            )}
            {/* Active trail */}
            {trail.length > 1 && (
              <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" points={trail.map((p) => `${p.x},${p.y}`).join(" ")} />
            )}
            {/* Planet */}
            {lvl.ring && <ellipse cx={CX} cy={CY} rx={lvl.planetR + 22} ry="10" fill="none" stroke="#fde047" strokeWidth="5" opacity="0.6" transform={`rotate(-12 ${CX} ${CY})`} />}
            <circle cx={CX} cy={CY} r={lvl.planetR} fill={lvl.color} stroke="#fff" strokeOpacity="0.25" strokeWidth="2" />
            <circle cx={CX - lvl.planetR * 0.25} cy={CY - lvl.planetR * 0.25} r={lvl.planetR * 0.28} fill="#fff" opacity="0.18" />
            {/* Satellite */}
            <g transform={`translate(${satPos.x}, ${satPos.y})`}>
              <rect x="-10" y="-3" width="20" height="6" rx="2" fill="#38bdf8" />
              <circle r="5" fill="#facc15" stroke="#fff" strokeWidth="1.5" />
            </g>
          </svg>
        </div>

        <div className="bg-card/90 rounded-2xl p-4 border border-border/60 space-y-3">
          <label className="text-xs font-bold block space-y-1">
            <span className="flex justify-between">
              <span>Launch Speed (<MathFormula tex="v" />)</span>
              <span className="text-cyan-600 dark:text-cyan-400">{speed.toFixed(2)} km/s (scaled)</span>
            </span>
            <input type="range" min={1.5} max={7.5} step={0.05} value={speed} disabled={status === "flying"} onChange={(e) => { setSpeed(Number(e.target.value)); setStatus("idle"); setTrail([]); setSatPos({ x: CX, y: CY - lvl.orbitR }); }} className="w-full accent-cyan-500" />
          </label>
          <div className="flex justify-center gap-3">
            {status !== "orbit" ? (
              <>
                <button type="button" onClick={launch} disabled={status === "flying"} className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-600 text-white font-extrabold text-sm shadow-lg flex items-center gap-2 disabled:opacity-50">
                  <Play className="h-4 w-4 fill-current" /> Launch Satellite
                </button>
                <button type="button" onClick={() => loadLevel(levelIdx)} className="px-4 py-2.5 rounded-2xl bg-muted text-xs font-bold flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </>
            ) : (
              <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="px-6 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-lg flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {levelIdx + 1 < LEVELS.length ? "Next Planet" : "Replay"}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
          {status === "crash" && <p className="text-center text-xs font-bold text-rose-500">Too slow — gravity pulled the satellite into {lvl.name}!</p>}
          {status === "escape" && <p className="text-center text-xs font-bold text-amber-600 dark:text-amber-400">Too fast — it escaped into deep space!</p>}
          {status === "orbit" && <p className="text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">Stable 270° orbit achieved! +40 Game XP</p>}
        </div>
      </div>
    </GameShell>
  );
}
