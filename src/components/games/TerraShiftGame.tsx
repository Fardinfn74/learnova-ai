import { useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { CheckCircle2, ArrowRight } from "lucide-react";

export const terrashiftMetadata: GameMetadata = {
  id: "terrashift",
  title: "TerraShift — Earth Plate Lab",
  category: "Physics",
  ageRange: "Ages 9–16",
  icon: "🌋",
  gradient: "bg-gradient-to-br from-orange-500 to-amber-700 text-white",
  bgGlow: "rgba(249, 115, 22, 0.25)",
  description: "Explore all 6 Earth-science wonders — divergent ridges, mountain collisions, volcanoes, transform earthquakes, Pangaea drift, and the rock cycle!",
  totalLevels: 6,
  tags: ["Earth Science", "Geology", "Plates", "Volcano", "Rock Cycle"],
  isKidsSpecial: false,
};

type Mode = "divergent" | "convergent" | "volcano" | "transform" | "pangaea" | "rock_cycle";
type Level = { title: string; mode: Mode; goal: string; targetMin: number; hint: string; explain: string };

const LEVELS: Level[] = [
  { title: "1. Divergent Boundary", mode: "divergent", goal: "Pull the oceanic plates apart to form a glowing mid-ocean ridge.", targetMin: 70, hint: "Slide Force past 70% to let magma rise and cool into new crust.", explain: "At divergent boundaries (like the Mid-Atlantic Ridge), plates pull apart and upwelling magma creates new oceanic crust." },
  { title: "2. Convergent Collision", mode: "convergent", goal: "Push two continental plates together to uplift a mountain range.", targetMin: 75, hint: "Slide Force past 75% to fold the crust upward.", explain: "The Himalayas formed where the Indian and Eurasian plates collided and buckled crust skyward." },
  { title: "3. Volcano Eruption", mode: "volcano", goal: "Build magma chamber pressure until the stratovolcano erupts safely.", targetMin: 80, hint: "Raise magma pressure past 80%, then click Trigger Geological Event.", explain: "Gas-rich magma rises because it is less dense than surrounding rock; releasing pressure triggers an eruption." },
  { title: "4. Transform Fault Quake", mode: "transform", goal: "Slide plates sideways past each other to release seismic waves.", targetMin: 70, hint: "Drag sideways slip past 70% to observe P-waves and S-waves radiating from the epicenter.", explain: "Transform faults (like the San Andreas Fault) store elastic energy until friction snaps and triggers earthquakes." },
  { title: "5. Pangaea Continental Drift", mode: "pangaea", goal: "Drift the supercontinent into today's separate continents.", targetMin: 80, hint: "Increase elapsed millions of years past 80% (~200M yrs ago → today).", explain: "About 200 million years ago, Pangaea began splitting due to mantle convection currents beneath Earth's lithosphere." },
  { title: "6. Complete Rock Cycle", mode: "rock_cycle", goal: "Advance heat, pressure, and weathering to transform Igneous → Sedimentary → Metamorphic rock.", targetMin: 85, hint: "Move the cycle slider past 85% to complete all three rock transformations.", explain: "Earth continuously recycles rock through melting, cooling, weathering, compaction, heat, and pressure." },
];

export function TerraShiftGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const [power, setPower] = useState(20);
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [gameXp, setGameXp] = useState(0);

  const lvl = LEVELS[levelIdx];
  const t = power / 100;

  const selectLevel = (idx: number) => {
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setPower(20);
    setWon(false);
    setFeedback(null);
  };

  const verify = () => {
    if (power >= lvl.targetMin) {
      if (!won) setGameXp((x) => x + 35);
      setWon(true);
      setFeedback("Great! You triggered the geological transformation.");
      gameAudio.playSuccess();
      triggerConfetti();
    } else {
      gameAudio.playError();
      setFeedback(`Not enough energy yet (${power}%). Push past ${lvl.targetMin}% and trigger again!`);
    }
  };

  return (
    <GameShell
      metadata={terrashiftMetadata}
      currentLevel={levelIdx + 1}
      totalLevels={LEVELS.length}
      gameXp={gameXp}
      hintText={lvl.hint}
      explanationText={lvl.explain}
      onLevelChange={(l) => selectLevel(l - 1)}
      onRestartLevel={() => selectLevel(levelIdx)}
      onClose={onClose}
    >
      <div className="w-full max-w-2xl space-y-4">
        <div className="text-center">
          <h3 className="text-lg font-extrabold">{lvl.title}</h3>
          <p className="text-xs text-muted-foreground">{lvl.goal}</p>
        </div>

        <div className="rounded-3xl overflow-hidden border-2 border-white/60 dark:border-white/15 shadow-xl bg-sky-100">
          <svg viewBox="0 0 460 230" className="w-full h-auto block">
            <defs>
              <linearGradient id="ts-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#e0f2fe" />
              </linearGradient>
              <linearGradient id="ts-magma" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#facc15" />
                <stop offset="50%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#b91c1c" />
              </linearGradient>
            </defs>

            <rect width="460" height="230" fill="url(#ts-sky)" />
            {/* Mantle base */}
            <rect y="160" width="460" height="70" fill="url(#ts-magma)" />

            {lvl.mode === "divergent" && (
              <>
                <rect x={0} y="105" width={230 - t * 65} height="60" fill="#0284c7" rx="4" />
                <rect x={0} y="128" width={230 - t * 65} height="38" fill="#57534e" />
                <rect x={230 + t * 65} y="105" width={230 - t * 65} height="60" fill="#0284c7" rx="4" />
                <rect x={230 + t * 65} y="128" width={230 - t * 65} height="38" fill="#57534e" />
                {/* Rising ridge magma */}
                <polygon points={`${230 - t * 48},165 230,${160 - t * 52} ${230 + t * 48},165`} fill="#fb923c" />
                <text x="100" y="152" fontSize="11" fontWeight="700" fill="#fff">← Plate A</text>
                <text x="315" y="152" fontSize="11" fontWeight="700" fill="#fff">Plate B →</text>
                <text x="230" y="88" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0c4a6e">Mid-Ocean Ridge</text>
              </>
            )}

            {lvl.mode === "convergent" && (
              <>
                <rect x={-10 + t * 42} y="126" width="240" height="42" fill="#78716c" />
                <rect x={230 - t * 42} y="126" width="240" height="42" fill="#57534e" />
                <polygon points={`${170},126 ${230},${126 - t * 76} ${290},126`} fill="#9ca3af" stroke="#44403c" strokeWidth="2" />
                <polygon points={`${212},${126 - t * 52} 230,${126 - t * 76} ${248},${126 - t * 52}`} fill="#f8fafc" />
                <text x="80" y="152" fontSize="11" fontWeight="700" fill="#fff">Plate A →</text>
                <text x="330" y="152" fontSize="11" fontWeight="700" fill="#fff">← Plate B</text>
                <text x="230" y="34" textAnchor="middle" fontSize="12" fontWeight="800" fill="#1e293b">Mountain Uplift: {Math.round(t * 8800)}m</text>
              </>
            )}

            {lvl.mode === "volcano" && (
              <>
                <polygon points="105,165 205,78 255,78 355,165" fill="#44403c" />
                <rect x="218" y={165 - t * 88} width="24" height={t * 92} fill="#f97316" />
                <ellipse cx="230" cy="175" rx={32 + t * 35} ry={16 + t * 14} fill="#fde047" opacity="0.85" />
                {t >= 0.72 && (
                  <>
                    <circle cx="230" cy={56 - (t - 0.7) * 80} r="18" fill="#64748b" opacity="0.7" />
                    <circle cx="205" cy={64 - (t - 0.7) * 60} r="12" fill="#f97316" />
                    <circle cx="258" cy={58 - (t - 0.7) * 70} r="11" fill="#facc15" />
                  </>
                )}
                <text x="230" y="210" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">Magma Pressure: {power}%</text>
              </>
            )}

            {lvl.mode === "transform" && (
              <>
                <rect x="18" y={92 - t * 32} width="198" height="72" rx="8" fill="#65a30d" stroke="#365314" strokeWidth="2.5" />
                <rect x="244" y={92 + t * 32} width="198" height="72" rx="8" fill="#84cc16" stroke="#3f6212" strokeWidth="2.5" />
                <line x1="230" y1="20" x2="230" y2="210" stroke="#dc2626" strokeWidth="3" strokeDasharray="6 4" />
                {/* Seismic waves */}
                {t > 0.35 && (
                  <g fill="none" stroke="#ef4444" strokeWidth="2.5" opacity="0.75">
                    <circle cx="230" cy="118" r={18 + t * 30} />
                    <circle cx="230" cy="118" r={36 + t * 48} opacity="0.5" />
                    <circle cx="230" cy="118" r={54 + t * 62} opacity="0.3" />
                  </g>
                )}
                <text x="115" y={132 - t * 32} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">↑ North Slide</text>
                <text x="342" y={132 + t * 32} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">South Slide ↓</text>
                <text x="230" y="24" textAnchor="middle" fontSize="11" fontWeight="800" fill="#991b1b">Transform Fault Line</text>
              </>
            )}

            {lvl.mode === "pangaea" && (
              <>
                <rect width="460" height="170" fill="#0369a1" />
                {/* Americas */}
                <path d="M120,45 Q150,40 160,72 Q145,105 162,140 Q135,148 122,115 Q105,82 120,45 Z" fill="#22c55e" stroke="#14532d" strokeWidth="2" transform={`translate(${55 - t * 80}, ${t * 4})`} />
                {/* Eurasia */}
                <path d="M195,38 Q275,28 310,60 Q290,92 238,88 Q200,82 195,38 Z" fill="#4ade80" stroke="#14532d" strokeWidth="2" transform={`translate(${-25 + t * 58}, ${-t * 6})`} />
                {/* Africa */}
                <path d="M192,86 Q238,84 246,120 Q222,154 202,135 Q182,112 192,86 Z" fill="#eab308" stroke="#713f12" strokeWidth="2" transform={`translate(${-20 + t * 32}, ${t * 10})`} />
                {/* Australia */}
                <ellipse cx={255 + t * 95} cy={132 + t * 8} rx="26" ry="16" fill="#fb923c" stroke="#7c2d12" strokeWidth="2" />
                <text x="230" y="205" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">
                  {Math.round(200 - t * 200)} Million Years Ago
                </text>
              </>
            )}

            {lvl.mode === "rock_cycle" && (
              <>
                <rect width="460" height="175" fill="#1e293b" />
                {/* Connecting arrows */}
                <circle cx="230" cy="96" r="64" fill="none" stroke="#94a3b8" strokeWidth="3" strokeDasharray="8 6" />
                {/* Igneous */}
                <g transform="translate(230, 32)">
                  <circle r={t < 0.35 ? 28 : 22} fill={t >= 0.15 ? "#f97316" : "#64748b"} stroke="#fff" strokeWidth="2.5" />
                  <text y="4" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">Igneous</text>
                </g>
                {/* Sedimentary */}
                <g transform="translate(292, 128)">
                  <circle r={t >= 0.35 && t < 0.72 ? 28 : 22} fill={t >= 0.4 ? "#eab308" : "#64748b"} stroke="#fff" strokeWidth="2.5" />
                  <text y="4" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">Sedimentary</text>
                </g>
                {/* Metamorphic */}
                <g transform="translate(168, 128)">
                  <circle r={t >= 0.72 ? 28 : 22} fill={t >= 0.75 ? "#a855f7" : "#64748b"} stroke="#fff" strokeWidth="2.5" />
                  <text y="4" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">Metamorphic</text>
                </g>
                <text x="230" y="205" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">
                  Stage: {t < 0.4 ? "Cooling Magma → Igneous" : t < 0.75 ? "Weathering & Compaction → Sedimentary" : "Heat & Pressure → Metamorphic"}
                </text>
              </>
            )}
          </svg>
        </div>

        <div className="bg-card/90 rounded-2xl p-4 border border-border/60 space-y-3">
          <div className="flex justify-between text-xs font-bold">
            <span>Tectonic Energy / Progress</span>
            <span className="text-orange-600 dark:text-orange-400">{power}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={power}
            onChange={(e) => { setPower(Number(e.target.value)); setFeedback(null); }}
            className="w-full accent-orange-500"
          />
          <div className="flex justify-center gap-3">
            {!won ? (
              <button type="button" onClick={verify} className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-extrabold text-sm shadow-lg hover:scale-105 transition">
                Trigger Geological Event
              </button>
            ) : (
              <button type="button" onClick={() => selectLevel(levelIdx + 1)} className="px-6 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-lg flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {levelIdx + 1 < LEVELS.length ? "Next Earth Event" : "Complete! Replay"}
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
