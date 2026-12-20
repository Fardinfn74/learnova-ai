import { useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { MathFormula } from "./MathFormula";
import { CheckCircle2, ArrowRight, Moon, Sun } from "lucide-react";

export const circuitcraftMetadata: GameMetadata = {
  id: "circuitcraft",
  title: "CircuitCraft — Logic & Ohm Lab",
  category: "Physics",
  ageRange: "Ages 10–17",
  icon: "⚡",
  gradient: "bg-gradient-to-br from-yellow-400 to-orange-600 text-white",
  bgGlow: "rgba(250, 204, 21, 0.25)",
  description: "Light LEDs with accurate series, parallel, AND, OR, NOT logic schematics, and real-time Ohm's Law current control!",
  totalLevels: 6,
  tags: ["Electronics", "Ohm's Law", "Logic Gates", "STEM"],
  isKidsSpecial: false,
};

type Mode = "series" | "and" | "or" | "ohm" | "not" | "streetlamp";
type Level = { title: string; mode: Mode; desc: string; hint: string; explain: string };

const LEVELS: Level[] = [
  { title: "1. Simple Closed Loop", mode: "series", desc: "Close switch S1 to complete the path from the 9V battery through the LED.", hint: "Toggle S1 ON so current flows from (+) to (−).", explain: "Current flows only in a closed loop; an open switch acts like infinite resistance." },
  { title: "2. AND Gate (Series Switches)", mode: "and", desc: "Both switches S1 AND S2 must be closed to power the LED.", hint: "Turn ON both S1 and S2.", explain: "Series switches model logical AND: $A \\land B$." },
  { title: "3. OR Gate (Parallel Branches)", mode: "or", desc: "Power the LED using at least ONE parallel branch (S1 OR S2).", hint: "Close either S1, S2, or both!", explain: "Parallel branches model logical OR: $A \\lor B$." },
  { title: "4. Ohm's Law LED Limiter", mode: "ohm", desc: "Supply is 9V (LED drop ~2V). Tune resistance to keep current safe between 15mA and 35mA!", hint: "From $I = (9 - 2)/R$, try around $220\\Omega$ to $400\\Omega$!", explain: "Ohm's Law: $I = V/R$. Too little resistance burns the LED!" },
  { title: "5. NOT Gate (Inverter)", mode: "not", desc: "The NOT gate outputs the opposite of input S1. Make the output LED turn ON.", hint: "Keep input S1 OFF (0) so $\\neg 0 = 1$!", explain: "In digital logic, an inverter outputs HIGH (1) only when its input is LOW (0)." },
  { title: "6. Smart Night Streetlamp", mode: "streetlamp", desc: "Lamp turns ON when Power (S1) is ON AND it is Dark outside (LDR = Night).", hint: "Switch Power ON and switch ambient light to Night!", explain: "Real streetlamps combine an AND gate with an inverted daylight sensor: $P \\land \\neg L$." },
];

export function CircuitCraftGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [s1, setS1] = useState(false);
  const [s2, setS2] = useState(false); // in streetlamp: true = DAY (sun), false = NIGHT
  const [resistance, setResistance] = useState(100);
  const [won, setWon] = useState(false);
  const [gameXp, setGameXp] = useState(0);

  const currentMa = Math.round(((9 - 2) / Math.max(10, resistance)) * 1000);
  const ledBurned = lvl.mode === "ohm" && currentMa > 45;
  const ledOn =
    lvl.mode === "series"
      ? s1
      : lvl.mode === "and"
        ? s1 && s2
        : lvl.mode === "or"
          ? s1 || s2
          : lvl.mode === "ohm"
            ? currentMa >= 15 && currentMa <= 35
            : lvl.mode === "not"
              ? !s1
              : s1 && !s2;

  const loadLevel = (idx: number) => {
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    // For NOT gate start ON so user must actively invert it; for streetlamp start Day
    setS1(LEVELS[safe].mode === "not");
    setS2(LEVELS[safe].mode === "streetlamp");
    setResistance(100);
    setWon(false);
  };

  const check = () => {
    if (ledOn) {
      if (!won) setGameXp((x) => x + 35);
      setWon(true);
      gameAudio.playSuccess();
      triggerConfetti();
    } else {
      gameAudio.playError();
    }
  };

  return (
    <GameShell
      metadata={circuitcraftMetadata}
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
        <div className="text-center">
          <h3 className="text-lg font-extrabold">{lvl.title}</h3>
          <p className="text-xs text-muted-foreground">{lvl.desc}</p>
        </div>

        {/* Distinct Animated Schematic SVG */}
        <div className="rounded-3xl bg-slate-950 border-2 border-yellow-500/30 p-4 shadow-xl">
          <svg viewBox="0 0 420 200" className="w-full h-auto block">
            {/* Common rail frame */}
            {lvl.mode !== "or" ? (
              <rect x="46" y="42" width="328" height="116" rx="14" fill="none" stroke={ledOn ? "#facc15" : "#475569"} strokeWidth="4" />
            ) : (
              <>
                <path d="M46,158 V42 H374 V158 Z" fill="none" stroke="#475569" strokeWidth="4" />
                <path d="M120,42 V92 H240 V42" fill="none" stroke={s2 ? "#facc15" : "#475569"} strokeWidth="4" />
                <line x1="120" y1="42" x2="240" y2="42" stroke={s1 ? "#facc15" : "#475569"} strokeWidth="4" />
              </>
            )}

            {/* Battery (Left) */}
            <g transform="translate(46, 100)">
              <rect x="-18" y="-26" width="36" height="52" rx="6" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
              <text y="-6" textAnchor="middle" fontSize="11" fontWeight="900" fill="#22c55e">+ 9V</text>
              <text y="14" textAnchor="middle" fontSize="11" fontWeight="900" fill="#ef4444">−</text>
            </g>

            {/* Gate or Component on Top Rail */}
            {lvl.mode === "not" && (
              <g transform="translate(210, 42)">
                <polygon points="-24,-18 -24,18 14,0" fill="#312e81" stroke="#a5b4fc" strokeWidth="2.5" />
                <circle cx="20" cy="0" r="6" fill="#312e81" stroke="#a5b4fc" strokeWidth="2.5" />
                <text y="-24" textAnchor="middle" fontSize="10" fontWeight="800" fill="#c7d2fe">NOT</text>
              </g>
            )}
            {(lvl.mode === "and" || lvl.mode === "streetlamp") && (
              <g transform="translate(210, 42)">
                <path d="M-24,-18 H0 A18,18 0 0,1 0,18 H-24 Z" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="2.5" />
                <text x="-4" y="4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">AND</text>
              </g>
            )}
            {lvl.mode === "ohm" && (
              <g transform="translate(210, 42)">
                <rect x="-36" y="-14" width="72" height="28" rx="6" fill="#b45309" stroke="#fde68a" strokeWidth="2" />
                <rect x="-22" y="-14" width="6" height="28" fill="#ef4444" />
                <rect x="-6" y="-14" width="6" height="28" fill="#111827" />
                <rect x="10" y="-14" width="6" height="28" fill="#facc15" />
                <text y="30" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fde68a">R = {resistance}Ω · I = {currentMa}mA</text>
              </g>
            )}

            {/* Switch indicators */}
            {lvl.mode !== "ohm" && (
              <g transform="translate(126, 42)">
                <circle cx="0" cy="0" r="14" fill={s1 ? "#10b981" : "#334155"} stroke="#fff" strokeWidth="2" />
                <text y="4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">{s1 ? "1" : "0"}</text>
                <text y="-20" textAnchor="middle" fontSize="9" fontWeight="700" fill="#cbd5e1">S1</text>
              </g>
            )}
            {(lvl.mode === "and" || lvl.mode === "streetlamp") && (
              <g transform="translate(290, 42)">
                <circle cx="0" cy="0" r="14" fill={lvl.mode === "streetlamp" ? (!s2 ? "#38bdf8" : "#f59e0b") : s2 ? "#10b981" : "#334155"} stroke="#fff" strokeWidth="2" />
                <text y="4" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff">{lvl.mode === "streetlamp" ? (s2 ? "☀" : "☾") : s2 ? "1" : "0"}</text>
                <text y="-20" textAnchor="middle" fontSize="9" fontWeight="700" fill="#cbd5e1">{lvl.mode === "streetlamp" ? "LDR" : "S2"}</text>
              </g>
            )}

            {/* LED Bulb (Right) */}
            <g transform="translate(374, 100)">
              {ledOn && <circle r="34" fill="#fde047" opacity="0.35" className="animate-pulse" />}
              <circle r="20" fill={ledBurned ? "#ef4444" : ledOn ? "#fde047" : "#334155"} stroke="#fff" strokeWidth="3" />
              <text y="5" textAnchor="middle" fontSize="10" fontWeight="900" fill={ledOn ? "#713f12" : "#e2e8f0"}>
                {ledBurned ? "🔥" : ledOn ? "ON" : "OFF"}
              </text>
            </g>

            {/* Electron Flow Dots */}
            {ledOn && (
              <circle r="5" fill="#38bdf8">
                <animateMotion dur="1.8s" repeatCount="indefinite" path="M46,158 V42 H374 V158 Z" />
              </circle>
            )}
          </svg>
        </div>

        {/* Interactive Controls */}
        <div className="bg-card/90 rounded-2xl p-4 border border-border/60 space-y-3">
          {lvl.mode === "ohm" ? (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span>Resistor (<MathFormula tex="R" />) — Safe range: 15–35 mA</span>
                <span className={ledBurned ? "text-rose-500" : ledOn ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"}>
                  {resistance}Ω → {currentMa} mA {ledBurned ? "(Burned!)" : ""}
                </span>
              </div>
              <input type="range" min={50} max={800} step={10} value={resistance} onChange={(e) => setResistance(Number(e.target.value))} className="w-full accent-amber-500" />
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => { gameAudio.playPop(); setS1((v) => !v); }} className={`px-5 py-2.5 rounded-xl font-bold text-xs transition ${s1 ? "bg-emerald-500 text-white" : "bg-muted text-foreground"}`}>
                {lvl.mode === "streetlamp" ? "Power Switch (S1)" : "Switch S1"}: {s1 ? "ON (1)" : "OFF (0)"}
              </button>
              {(lvl.mode === "and" || lvl.mode === "or" || lvl.mode === "streetlamp") && (
                <button type="button" onClick={() => { gameAudio.playPop(); setS2((v) => !v); }} className={`px-5 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition ${s2 ? "bg-amber-500 text-white" : "bg-indigo-600 text-white"}`}>
                  {lvl.mode === "streetlamp" ? (
                    <>{s2 ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />} Sky: {s2 ? "Daylight" : "Night"}</>
                  ) : (
                    <>Switch S2: {s2 ? "ON (1)" : "OFF (0)"}</>
                  )}
                </button>
              )}
            </div>
          )}

          <div className="flex justify-center">
            {!won ? (
              <button type="button" onClick={check} className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-yellow-500 to-orange-600 text-white font-extrabold text-sm shadow-lg hover:scale-105 transition">
                Test & Verify Circuit
              </button>
            ) : (
              <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="px-6 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-lg flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {levelIdx + 1 < LEVELS.length ? "Next Circuit" : "Replay"}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </GameShell>
  );
}
