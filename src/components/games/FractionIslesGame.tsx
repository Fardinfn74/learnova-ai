import { useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { MathFormula, RichMathText } from "./MathFormula";
import { CheckCircle2, ArrowRight } from "lucide-react";

export const fractionislesMetadata: GameMetadata = {
  id: "fractionisles",
  title: "Fraction Isles — Pizza & Bar Lab",
  category: "Math",
  ageRange: "Ages 6–12",
  icon: "🍕",
  gradient: "bg-gradient-to-br from-amber-500 to-rose-500 text-white",
  bgGlow: "rgba(245, 158, 11, 0.25)",
  description: "Tap individual illustrated pizza slices and compare the synced fraction bar to master halves, thirds, quarters, and equivalent fractions!",
  totalLevels: 6,
  tags: ["Fractions", "Visual Math", "Pizza", "Equivalence"],
  isKidsSpecial: true,
};

type Level = { title: string; slices: number; targetNum: number; targetTex: string; prompt: string; hint: string; explain: string };

const LEVELS: Level[] = [
  { title: "One Half", slices: 2, targetNum: 1, targetTex: "\\frac{1}{2}", prompt: "Pick exactly half of the pizza.", hint: "Out of 2 equal slices, select 1 slice.", explain: "$\\frac{1}{2}$ means 1 part out of 2 equal parts of a whole." },
  { title: "Three Quarters", slices: 4, targetNum: 3, targetTex: "\\frac{3}{4}", prompt: "Select three-quarters for the island picnic.", hint: "Tap 3 out of the 4 slices.", explain: "$\\frac{3}{4} = 0.75 = 75\\%$ of the whole pizza." },
  { title: "Two Thirds", slices: 3, targetNum: 2, targetTex: "\\frac{2}{3}", prompt: "Shade two-thirds of the pizza and fraction bar.", hint: "With 3 slices total, pick 2.", explain: "Two equal thirds make $\\frac{2}{3}$; one third ($\\frac{1}{3}$) stays left over." },
  { title: "Equivalent to One Half", slices: 8, targetNum: 4, targetTex: "\\frac{1}{2}", prompt: "Make an equivalent fraction to $\\frac{1}{2}$ using 8 slices!", hint: "Multiply top and bottom by 4: $\\frac{1 \\times 4}{2 \\times 4} = \\frac{4}{8}$.", explain: "$\\frac{4}{8}$ covers the exact same area as $\\frac{1}{2}$." },
  { title: "Five Sixths", slices: 6, targetNum: 5, targetTex: "\\frac{5}{6}", prompt: "Select five-sixths of the whole pie.", hint: "Leave just 1 slice unselected!", explain: "$\\frac{5}{6} + \\frac{1}{6} = \\frac{6}{6} = 1$ whole." },
  { title: "Equivalent to Two Thirds", slices: 6, targetNum: 4, targetTex: "\\frac{2}{3}", prompt: "Show $\\frac{2}{3}$ using sixths!", hint: "Since $3 \\times 2 = 6$, select $2 \\times 2 = 4$ slices.", explain: "$\\frac{4}{6} = \\frac{2}{3}$ — doubling both numerator and denominator preserves value." },
];

function slicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startAngle));
  const y1 = cy + r * Math.sin(rad(startAngle));
  const x2 = cx + r * Math.cos(rad(endAngle));
  const y2 = cy + r * Math.sin(rad(endAngle));
  const large = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
}

export function FractionIslesGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [selected, setSelected] = useState<number[]>([]);
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [gameXp, setGameXp] = useState(0);

  const loadLevel = (idx: number) => {
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setSelected([]);
    setWon(false);
    setFeedback(null);
  };

  const toggleSlice = (i: number) => {
    if (won) return;
    gameAudio.playPop();
    setFeedback(null);
    setSelected((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));
  };

  const check = () => {
    if (selected.length === lvl.targetNum) {
      setWon(true);
      setGameXp((x) => x + 30);
      setFeedback("Spot on! Look how the pizza and fraction bar match.");
      gameAudio.playSuccess();
      triggerConfetti();
    } else {
      gameAudio.playError();
      setFeedback(`You picked ${selected.length}/${lvl.slices}. Compare carefully with the target fraction!`);
    }
  };

  const step = 360 / lvl.slices;

  return (
    <GameShell
      metadata={fractionislesMetadata}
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
        <div className="bg-card/90 rounded-3xl p-4 border border-border/60 text-center space-y-1 shadow-md">
          <div className="text-lg font-extrabold flex items-center justify-center gap-2">
            <span>{lvl.title}:</span>
            <span className="inline-block rounded-xl bg-amber-500/15 px-3 py-0.5 text-amber-700 dark:text-amber-300">
              <MathFormula tex={lvl.targetTex} />
            </span>
          </div>
          <p className="text-xs text-muted-foreground"><RichMathText text={lvl.prompt} /></p>
        </div>

        <div className="grid sm:grid-cols-[240px_1fr] gap-5 items-center bg-amber-50/90 dark:bg-slate-900/70 rounded-3xl p-5 border-2 border-white/70 dark:border-white/15 shadow-xl">
          {/* Interactive Illustrated Pizza */}
          <svg viewBox="0 0 220 220" className="w-52 h-52 mx-auto select-none">
            <circle cx="110" cy="110" r="102" fill="#d97706" stroke="#92400e" strokeWidth="4" />
            {Array.from({ length: lvl.slices }).map((_, i) => {
              const isSel = selected.includes(i);
              const mid = ((i * step + step / 2 - 90) * Math.PI) / 180;
              const px = 110 + 52 * Math.cos(mid);
              const py = 110 + 52 * Math.sin(mid);
              return (
                <g key={i} onClick={() => toggleSlice(i)} className="cursor-pointer">
                  <path
                    d={slicePath(110, 110, 90, i * step, (i + 1) * step)}
                    fill={isSel ? "#facc15" : "#fef3c7"}
                    stroke="#b45309"
                    strokeWidth="2.5"
                    className="transition-colors duration-200 hover:brightness-95"
                  />
                  {isSel && (
                    <>
                      <circle cx={px} cy={py} r="9" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" />
                      <circle cx={px - 2} cy={py - 2} r="2" fill="#fca5a5" opacity="0.7" />
                    </>
                  )}
                </g>
              );
            })}
            <circle cx="110" cy="110" r="6" fill="#92400e" />
          </svg>

          {/* Synced Fraction Bar & Readout */}
          <div className="space-y-4">
            <div className="text-center sm:text-left">
              <div className="text-xs font-bold text-muted-foreground">Your selection</div>
              <div className="text-3xl font-extrabold text-amber-600 dark:text-amber-400">
                <MathFormula tex={`\\frac{${selected.length}}{${lvl.slices}}`} />
                <span className="text-sm font-semibold text-muted-foreground ml-2">
                  ({Math.round((selected.length / lvl.slices) * 100)}%)
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-bold text-muted-foreground">Synchronized fraction bar</div>
              <div className="flex h-10 rounded-xl overflow-hidden border-2 border-amber-700/40 bg-white dark:bg-slate-800">
                {Array.from({ length: lvl.slices }).map((_, i) => {
                  const isSel = selected.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => toggleSlice(i)}
                      aria-label={`Slice ${i + 1}`}
                      className={`flex-1 border-r last:border-r-0 border-amber-700/30 transition ${
                        isSel ? "bg-amber-400" : "hover:bg-amber-100 dark:hover:bg-slate-700"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {!won ? (
              <button type="button" onClick={check} className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 text-white font-extrabold text-sm shadow-lg hover:scale-[1.02] transition">
                Check My Slice Fraction
              </button>
            ) : (
              <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="w-full py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-lg flex items-center justify-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {levelIdx + 1 < LEVELS.length ? "Next Pizza Challenge" : "Replay"}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {feedback && (
              <p className={`text-xs font-bold ${won ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                {feedback}
              </p>
            )}
          </div>
        </div>
      </div>
    </GameShell>
  );
}
