import { useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { MathFormula, RichMathText } from "./MathFormula";
import { CheckCircle2, ArrowRight } from "lucide-react";

export const algebalanceMetadata: GameMetadata = {
  id: "algebalance",
  title: "AlgeBalance — Equation Scales",
  category: "Math",
  ageRange: "Ages 9–15",
  icon: "⚖️",
  gradient: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white",
  bgGlow: "rgba(16, 185, 129, 0.25)",
  description: "Balance golden x-crates and brass unit weights on a real tilting scale to solve linear equations visually!",
  totalLevels: 6,
  tags: ["Algebra", "Equations", "Visual Math", "Scales"],
  isKidsSpecial: false,
};

type Level = { a: number; b: number; c: number; answer: number; eqTex: string; hint: string; explain: string };

const LEVELS: Level[] = [
  { a: 1, b: 2, c: 7, answer: 5, eqTex: "x + 2 = 7", hint: "Remove 2 unit weights from both sides mentally: $x = 7 - 2$.", explain: "Subtracting the same value from both sides keeps the balance perfectly level." },
  { a: 2, b: 0, c: 8, answer: 4, eqTex: "2x = 8", hint: "Two identical $x$-crates balance 8 weights. Divide 8 equally into 2!", explain: "If $2x = 8$, dividing both sides by 2 gives $x = 4$." },
  { a: 2, b: 1, c: 9, answer: 4, eqTex: "2x + 1 = 9", hint: "Take away 1 from both sides ($2x = 8$), then divide by 2.", explain: "First undo addition ($-1$), then undo multiplication ($\\div 2$)." },
  { a: 3, b: 2, c: 11, answer: 3, eqTex: "3x + 2 = 11", hint: "$11 - 2 = 9$, and $9 \\div 3 = ?$", explain: "Three crates of 3 equal 9, plus 2 brass weights equals 11!" },
  { a: 2, b: 3, c: 15, answer: 6, eqTex: "2x + 3 = 15", hint: "Subtract 3 from 15 to leave $2x = 12$.", explain: "Keeping the scale level proves equality holds at every algebra step." },
  { a: 3, b: 1, c: 19, answer: 6, eqTex: "3x + 1 = 19", hint: "Remove 1 to get 18, then split 18 across 3 $x$-crates.", explain: "$3(6) + 1 = 18 + 1 = 19$!" },
];

export function AlgeBalanceGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [xVal, setXVal] = useState(1);
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [gameXp, setGameXp] = useState(0);

  const leftWeight = lvl.a * xVal + lvl.b;
  const rightWeight = lvl.c;
  const diff = rightWeight - leftWeight; // positive => right is heavier
  const tilt = Math.max(-14, Math.min(14, diff * 1.9));

  const loadLevel = (idx: number) => {
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setXVal(1);
    setWon(false);
    setFeedback(null);
  };

  const check = () => {
    if (leftWeight === rightWeight) {
      setWon(true);
      setGameXp((g) => g + 35);
      setFeedback(`Balanced! x = ${xVal} satisfies the equation.`);
      gameAudio.playSuccess();
      triggerConfetti();
    } else {
      gameAudio.playError();
      setFeedback(leftWeight < rightWeight ? "Left side is too light — try a larger x!" : "Left side is too heavy — try a smaller x!");
    }
  };

  // Pan anchor positions relative to pivot (210, 88)
  const rad = (tilt * Math.PI) / 180;
  const arm = 128;
  const lx = 210 - arm * Math.cos(rad);
  const ly = 88 - arm * Math.sin(rad);
  const rx = 210 + arm * Math.cos(rad);
  const ry = 88 + arm * Math.sin(rad);

  return (
    <GameShell
      metadata={algebalanceMetadata}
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
        <div className="bg-card/90 rounded-3xl p-4 border border-border/60 text-center shadow-md">
          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Solve to balance the scale</div>
          <div className="text-3xl font-extrabold mt-1">
            <MathFormula tex={lvl.eqTex} />
          </div>
        </div>

        {/* Real Counter-Rotated Balance Scale SVG */}
        <div className="rounded-3xl overflow-hidden border-2 border-white/70 dark:border-white/15 bg-gradient-to-b from-teal-100 to-amber-50 dark:from-slate-900 dark:to-slate-800 shadow-xl p-2">
          <svg viewBox="0 0 420 220" className="w-full h-auto block">
            {/* Fulcrum Stand */}
            <polygon points="182,202 238,202 210,88" fill="#0f766e" stroke="#115e59" strokeWidth="2.5" />
            <rect x="148" y="198" width="124" height="14" rx="7" fill="#134e4a" />
            {/* Tilting Beam */}
            <line x1={lx} y1={ly} x2={rx} y2={ry} stroke="#475569" strokeWidth="9" strokeLinecap="round" />
            <circle cx="210" cy="88" r="9" fill="#facc15" stroke="#b45309" strokeWidth="2.5" />

            {/* LEFT PAN (stays horizontal!) */}
            <g transform={`translate(${lx}, ${ly})`}>
              <line x1="0" y1="0" x2="-36" y2="54" stroke="#64748b" strokeWidth="2" />
              <line x1="0" y1="0" x2="36" y2="54" stroke="#64748b" strokeWidth="2" />
              <rect x="-54" y="54" width="108" height="10" rx="5" fill="#0f766e" />
              {/* x-crates */}
              {Array.from({ length: lvl.a }).map((_, i) => (
                <g key={`x-${i}`} transform={`translate(${-42 + i * 26}, 26)`}>
                  <rect width="24" height="28" rx="5" fill="#8b5cf6" stroke="#fff" strokeWidth="1.8" />
                  <text x="12" y="18" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">x</text>
                </g>
              ))}
              {/* +b brass dots */}
              {lvl.b > 0 && (
                <g transform="translate(36, 40)">
                  <rect x="-12" y="-12" width="24" height="24" rx="12" fill="#f59e0b" stroke="#fff" strokeWidth="1.8" />
                  <text y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">+{lvl.b}</text>
                </g>
              )}
              <text y="82" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">
                {leftWeight === rightWeight ? "Level!" : `${leftWeight} kg`}
              </text>
            </g>

            {/* RIGHT PAN (stays horizontal!) */}
            <g transform={`translate(${rx}, ${ry})`}>
              <line x1="0" y1="0" x2="-36" y2="54" stroke="#64748b" strokeWidth="2" />
              <line x1="0" y1="0" x2="36" y2="54" stroke="#64748b" strokeWidth="2" />
              <rect x="-54" y="54" width="108" height="10" rx="5" fill="#0f766e" />
              <rect x="-26" y="16" width="52" height="38" rx="8" fill="#ea580c" stroke="#fff" strokeWidth="2" />
              <text y="40" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff">{lvl.c}</text>
              <text y="82" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0f172a">{rightWeight} kg</text>
            </g>
          </svg>
        </div>

        <div className="bg-card/90 rounded-2xl p-4 border border-border/60 space-y-3">
          <div className="flex justify-between items-center text-sm font-bold">
            <span>Test value of <MathFormula tex="x" /></span>
            <span className="rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 px-3 py-0.5 text-lg">
              x = {xVal}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            value={xVal}
            onChange={(e) => { setXVal(Number(e.target.value)); setFeedback(null); }}
            className="w-full accent-violet-500"
          />
          <div className="flex justify-center">
            {!won ? (
              <button type="button" onClick={check} className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-sm shadow-lg hover:scale-105 transition">
                Check Balance
              </button>
            ) : (
              <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="px-6 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-lg flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {levelIdx + 1 < LEVELS.length ? "Next Equation" : "Replay"}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
          {feedback && (
            <p className={`text-center text-xs font-bold ${won ? "text-emerald-600 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}>
              <RichMathText text={feedback} />
            </p>
          )}
        </div>
      </div>
    </GameShell>
  );
}
