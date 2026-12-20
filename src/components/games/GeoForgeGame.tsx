import { useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { MathFormula } from "./MathFormula";
import { CheckCircle2, ArrowRight } from "lucide-react";

export const geoforgeMetadata: GameMetadata = {
  id: "geoforge",
  title: "GeoForge — Shape & Area Studio",
  category: "Geometry",
  ageRange: "Ages 8–15",
  icon: "📐",
  gradient: "bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white",
  bgGlow: "rgba(139, 92, 246, 0.25)",
  description: "Construct accurate polygons on graph paper with live dimension guides, Area, and Perimeter formulas!",
  totalLevels: 6,
  tags: ["Geometry", "Area", "Perimeter", "Polygons"],
  isKidsSpecial: false,
};

type Shape = "rectangle" | "square" | "triangle" | "parallelogram" | "trapezoid" | "circle";
type Level = { title: string; shape: Shape; targetArea: number; formulaTex: string; p1Label: string; p2Label?: string; p1Min: number; p1Max: number; p2Min?: number; p2Max?: number; hint: string; explain: string };

const LEVELS: Level[] = [
  { title: "Rectangle Blueprint", shape: "rectangle", targetArea: 24, formulaTex: "A = w \\times h", p1Label: "Width (w)", p2Label: "Height (h)", p1Min: 2, p1Max: 10, p2Min: 2, p2Max: 10, hint: "Pick width and height whose product is 24 (e.g. $6 \\times 4$ or $8 \\times 3$).", explain: "Area counts how many unit squares fit inside the rectangle." },
  { title: "Perfect Square", shape: "square", targetArea: 36, formulaTex: "A = s^2", p1Label: "Side (s)", p1Min: 2, p1Max: 10, hint: "Which number multiplied by itself equals 36?", explain: "All four sides are equal: $s \\times s = 36 \\implies s = 6$." },
  { title: "Right Triangle", shape: "triangle", targetArea: 20, formulaTex: "A = \\frac{1}{2} b h", p1Label: "Base (b)", p2Label: "Height (h)", p1Min: 2, p1Max: 12, p2Min: 2, p2Max: 10, hint: "Try $b \\times h = 40$ so half of it equals 20!", explain: "Every triangle fills exactly half of the rectangle sharing its base and height." },
  { title: "Parallelogram Deck", shape: "parallelogram", targetArea: 30, formulaTex: "A = b \\times h", p1Label: "Base (b)", p2Label: "Height (h)", p1Min: 2, p1Max: 10, p2Min: 2, p2Max: 8, hint: "Use perpendicular height (not slant!): $6 \\times 5 = 30$.", explain: "Slicing a parallelogram vertically and sliding the triangle turns it into a rectangle!" },
  { title: "Trapezoid Bridge", shape: "trapezoid", targetArea: 28, formulaTex: "A = \\frac{a + b}{2} \\times 4", p1Label: "Top base (a)", p2Label: "Bottom base (b)", p1Min: 2, p1Max: 10, p2Min: 4, p2Max: 12, hint: "Height is fixed at 4, so you need $(a + b) = 14$!", explain: "A trapezoid's area averages its two parallel bases and multiplies by height." },
  { title: "Circle Plaza", shape: "circle", targetArea: 50, formulaTex: "A = \\pi r^2", p1Label: "Radius (r)", p1Min: 1, p1Max: 7, hint: "With $\\pi \\approx 3.14$, try $r = 4 \\implies 3.14 \\times 16 \\approx 50.2$!", explain: "Doubling a circle's radius multiplies its area by FOUR because $r$ is squared." },
];

export function GeoForgeGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [p1, setP1] = useState(4);
  const [p2, setP2] = useState(4);
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [gameXp, setGameXp] = useState(0);

  const area =
    lvl.shape === "rectangle"
      ? p1 * p2
      : lvl.shape === "square"
        ? p1 * p1
        : lvl.shape === "triangle"
          ? 0.5 * p1 * p2
          : lvl.shape === "parallelogram"
            ? p1 * p2
            : lvl.shape === "trapezoid"
              ? ((p1 + p2) / 2) * 4
              : Math.PI * p1 * p1;

  const perimeter =
    lvl.shape === "rectangle"
      ? 2 * (p1 + p2)
      : lvl.shape === "square"
        ? 4 * p1
        : lvl.shape === "triangle"
          ? p1 + p2 + Math.hypot(p1, p2)
          : lvl.shape === "parallelogram"
            ? 2 * (p1 + Math.hypot(1.5, p2))
            : lvl.shape === "trapezoid"
              ? p1 + p2 + 2 * Math.hypot((p2 - p1) / 2, 4)
              : 2 * Math.PI * p1;

  const loadLevel = (idx: number) => {
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setP1(LEVELS[safe].p1Min + 1);
    setP2((LEVELS[safe].p2Min ?? 2) + 1);
    setWon(false);
    setFeedback(null);
  };

  const check = () => {
    const tol = lvl.shape === "circle" ? 1.5 : 0.25;
    if (Math.abs(area - lvl.targetArea) <= tol) {
      setWon(true);
      setGameXp((x) => x + 35);
      setFeedback(`Exact match! Area = ${area.toFixed(1)} sq units.`);
      gameAudio.playSuccess();
      triggerConfetti();
    } else {
      gameAudio.playError();
      setFeedback(`Current area is ${area.toFixed(1)} sq units — target is ${lvl.targetArea}. Adjust dimensions!`);
    }
  };

  const u = 18; // unified unit scale fits cleanly inside 280×220 viewBox
  const cx = 140;
  const cy = 112;

  return (
    <GameShell
      metadata={geoforgeMetadata}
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
          <h3 className="text-lg font-extrabold">{lvl.title} — Target Area: {lvl.targetArea}</h3>
          <div className="text-sm text-violet-700 dark:text-violet-300 font-semibold">
            <MathFormula tex={lvl.formulaTex} />
          </div>
        </div>

        {/* Graph-Paper Drafting Stage */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border-2 border-violet-300/60 dark:border-violet-500/30 p-3 shadow-xl">
          <svg viewBox="0 0 280 220" className="w-full max-h-[260px] block mx-auto">
            <defs>
              <pattern id="gf-grid" width="18" height="18" patternUnits="userSpaceOnUse">
                <path d="M 18 0 L 0 0 0 18" fill="none" stroke="#c4b5fd" strokeWidth="0.6" opacity="0.55" />
              </pattern>
            </defs>
            <rect width="280" height="220" fill="url(#gf-grid)" />

            {lvl.shape === "rectangle" && (
              <g>
                <rect x={cx - (p1 * u) / 2} y={cy - (p2 * u) / 2} width={p1 * u} height={p2 * u} fill="#8b5cf6" fillOpacity="0.28" stroke="#7c3aed" strokeWidth="3" rx="3" />
                <text x={cx} y={cy + (p2 * u) / 2 + 16} textAnchor="middle" fontSize="11" fontWeight="800" fill="#6d28d9">w = {p1}</text>
                <text x={cx - (p1 * u) / 2 - 12} y={cy + 4} textAnchor="end" fontSize="11" fontWeight="800" fill="#6d28d9">h = {p2}</text>
              </g>
            )}
            {lvl.shape === "square" && (
              <g>
                <rect x={cx - (p1 * u) / 2} y={cy - (p1 * u) / 2} width={p1 * u} height={p1 * u} fill="#d946ef" fillOpacity="0.28" stroke="#a21caf" strokeWidth="3" rx="3" />
                <text x={cx} y={cy + (p1 * u) / 2 + 16} textAnchor="middle" fontSize="11" fontWeight="800" fill="#86198f">s = {p1}</text>
              </g>
            )}
            {lvl.shape === "triangle" && (
              <g>
                <polygon
                  points={`${cx - (p1 * u) / 2},${cy + (p2 * u) / 2} ${cx + (p1 * u) / 2},${cy + (p2 * u) / 2} ${cx - (p1 * u) / 2},${cy - (p2 * u) / 2}`}
                  fill="#0ea5e9"
                  fillOpacity="0.3"
                  stroke="#0284c7"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <rect x={cx - (p1 * u) / 2} y={cy + (p2 * u) / 2 - 10} width="10" height="10" fill="none" stroke="#0284c7" strokeWidth="1.8" />
                <text x={cx} y={cy + (p2 * u) / 2 + 16} textAnchor="middle" fontSize="11" fontWeight="800" fill="#0369a1">b = {p1}</text>
                <text x={cx - (p1 * u) / 2 - 8} y={cy + 4} textAnchor="end" fontSize="11" fontWeight="800" fill="#0369a1">h = {p2}</text>
              </g>
            )}
            {lvl.shape === "parallelogram" && (
              <g>
                <polygon
                  points={`${cx - (p1 * u) / 2 - 14},${cy + (p2 * u) / 2} ${cx + (p1 * u) / 2 - 14},${cy + (p2 * u) / 2} ${cx + (p1 * u) / 2 + 14},${cy - (p2 * u) / 2} ${cx - (p1 * u) / 2 + 14},${cy - (p2 * u) / 2}`}
                  fill="#10b981"
                  fillOpacity="0.3"
                  stroke="#047857"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <text x={cx - 10} y={cy + (p2 * u) / 2 + 16} textAnchor="middle" fontSize="11" fontWeight="800" fill="#065f46">b = {p1}</text>
                <line x1={cx - (p1 * u) / 2 + 14} y1={cy - (p2 * u) / 2} x2={cx - (p1 * u) / 2 + 14} y2={cy + (p2 * u) / 2} stroke="#059669" strokeDasharray="4 3" strokeWidth="2" />
                <text x={cx - (p1 * u) / 2 + 20} y={cy} fontSize="11" fontWeight="800" fill="#065f46">h = {p2}</text>
              </g>
            )}
            {lvl.shape === "trapezoid" && (
              <g>
                <polygon
                  points={`${cx - (p2 * u) / 2},${cy + 36} ${cx + (p2 * u) / 2},${cy + 36} ${cx + (p1 * u) / 2},${cy - 36} ${cx - (p1 * u) / 2},${cy - 36}`}
                  fill="#f59e0b"
                  fillOpacity="0.3"
                  stroke="#b45309"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <text x={cx} y={cy - 44} textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400e">a = {p1}</text>
                <text x={cx} y={cy + 54} textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400e">b = {p2}</text>
                <text x={cx + Math.max(p1, p2) * 9 + 12} y={cy + 4} fontSize="11" fontWeight="800" fill="#92400e">h = 4</text>
              </g>
            )}
            {lvl.shape === "circle" && (
              <g>
                <circle cx={cx} cy={cy} r={p1 * 13} fill="#ec4899" fillOpacity="0.28" stroke="#be185d" strokeWidth="3" />
                <line x1={cx} y1={cy} x2={cx + p1 * 13} y2={cy} stroke="#9d174d" strokeWidth="2.5" />
                <circle cx={cx} cy={cy} r="3.5" fill="#9d174d" />
                <text x={cx + (p1 * 13) / 2} y={cy - 8} textAnchor="middle" fontSize="11" fontWeight="800" fill="#9d174d">r = {p1}</text>
              </g>
            )}
          </svg>

          <div className="flex justify-center gap-6 pt-2 text-xs font-extrabold">
            <span className="text-violet-700 dark:text-violet-300">Area: {area.toFixed(1)} u²</span>
            <span className="text-muted-foreground">Perimeter: {perimeter.toFixed(1)} u</span>
          </div>
        </div>

        <div className="bg-card/90 rounded-2xl p-4 border border-border/60 space-y-3">
          <div className={`grid gap-4 ${lvl.p2Label ? "sm:grid-cols-2" : ""}`}>
            <label className="text-xs font-bold space-y-1 block">
              <span className="flex justify-between"><span>{lvl.p1Label}</span><span className="text-violet-600">{p1}</span></span>
              <input type="range" min={lvl.p1Min} max={lvl.p1Max} value={p1} onChange={(e) => { setP1(Number(e.target.value)); setFeedback(null); }} className="w-full accent-violet-500" />
            </label>
            {lvl.p2Label && (
              <label className="text-xs font-bold space-y-1 block">
                <span className="flex justify-between"><span>{lvl.p2Label}</span><span className="text-fuchsia-600">{p2}</span></span>
                <input type="range" min={lvl.p2Min} max={lvl.p2Max} value={p2} onChange={(e) => { setP2(Number(e.target.value)); setFeedback(null); }} className="w-full accent-fuchsia-500" />
              </label>
            )}
          </div>
          <div className="flex justify-center">
            {!won ? (
              <button type="button" onClick={check} className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white font-extrabold text-sm shadow-lg hover:scale-105 transition">
                Verify Shape Area
              </button>
            ) : (
              <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="px-6 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-lg flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {levelIdx + 1 < LEVELS.length ? "Next Shape" : "Replay"}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
          {feedback && (
            <p className={`text-center text-xs font-bold ${won ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {feedback}
            </p>
          )}
        </div>
      </div>
    </GameShell>
  );
}
