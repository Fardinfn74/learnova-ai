import { useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { CheckCircle2, ArrowRight, RotateCcw } from "lucide-react";

export const molecraftMetadata: GameMetadata = {
  id: "molecraft",
  title: "MoleCraft — Chemistry Bonding Lab",
  category: "Chemistry",
  ageRange: "Ages 10–17",
  icon: "🧪",
  gradient: "bg-gradient-to-br from-sky-500 to-indigo-600 text-white",
  bgGlow: "rgba(56, 189, 248, 0.25)",
  description: "Build real covalent molecules with accurate valency checks, single, double, and triple bonds — no fake H–H bonding allowed!",
  totalLevels: 6,
  tags: ["Chemistry", "Bonds", "Molecules", "Valency"],
  isKidsSpecial: false,
};

type AtomNode = { id: string; el: string; maxVal: number; x: number; y: number };
type Bond = { a: string; b: string; order: number };
type Level = {
  formula: string;
  name: string;
  atoms: AtomNode[];
  targetBonds: Record<string, number>; // key sorted "a-b" -> order
  hint: string;
  explain: string;
};

const CPK: Record<string, { fill: string; text: string }> = {
  H: { fill: "#f8fafc", text: "#0f172a" },
  O: { fill: "#ef4444", text: "#ffffff" },
  C: { fill: "#334155", text: "#ffffff" },
  N: { fill: "#3b82f6", text: "#ffffff" },
};

const bondKey = (a: string, b: string) => (a < b ? `${a}-${b}` : `${b}-${a}`);

const LEVELS: Level[] = [
  { formula: "H₂", name: "Hydrogen Gas", atoms: [{ id: "h1", el: "H", maxVal: 1, x: 130, y: 120 }, { id: "h2", el: "H", maxVal: 1, x: 270, y: 120 }], targetBonds: { "h1-h2": 1 }, hint: "Tap H then the other H to form 1 single covalent bond.", explain: "Each hydrogen atom shares 1 electron to fill its 1s shell (duet rule)." },
  { formula: "H₂O", name: "Water", atoms: [{ id: "h1", el: "H", maxVal: 1, x: 105, y: 160 }, { id: "o1", el: "O", maxVal: 2, x: 200, y: 92 }, { id: "h2", el: "H", maxVal: 1, x: 295, y: 160 }], targetBonds: { "h1-o1": 1, "h2-o1": 1 }, hint: "Oxygen (valency 2) bonds to EACH Hydrogen — never bond H to H!", explain: "Water has two polar O–H single bonds in a bent 104.5° shape." },
  { formula: "O₂", name: "Oxygen Gas", atoms: [{ id: "o1", el: "O", maxVal: 2, x: 130, y: 120 }, { id: "o2", el: "O", maxVal: 2, x: 270, y: 120 }], targetBonds: { "o1-o2": 2 }, hint: "Tap O ↔ O TWICE to create a double bond (O=O)!", explain: "Each oxygen shares 2 pairs of electrons (4 shared electrons) for an octet." },
  { formula: "CO₂", name: "Carbon Dioxide", atoms: [{ id: "o1", el: "O", maxVal: 2, x: 85, y: 120 }, { id: "c1", el: "C", maxVal: 4, x: 200, y: 120 }, { id: "o2", el: "O", maxVal: 2, x: 315, y: 120 }], targetBonds: { "c1-o1": 2, "c1-o2": 2 }, hint: "Carbon (valency 4) needs a DOUBLE bond to each Oxygen: O=C=O.", explain: "Linear CO₂ uses two double bonds, satisfying every atom's octet." },
  { formula: "NH₃", name: "Ammonia", atoms: [{ id: "n1", el: "N", maxVal: 3, x: 200, y: 80 }, { id: "h1", el: "H", maxVal: 1, x: 105, y: 170 }, { id: "h2", el: "H", maxVal: 1, x: 200, y: 185 }, { id: "h3", el: "H", maxVal: 1, x: 295, y: 170 }], targetBonds: { "h1-n1": 1, "h2-n1": 1, "h3-n1": 1 }, hint: "Connect each Hydrogen to the central Nitrogen (valency 3).", explain: "Nitrogen shares 3 electrons with hydrogens and keeps 1 lone pair." },
  { formula: "CH₄", name: "Methane", atoms: [{ id: "c1", el: "C", maxVal: 4, x: 200, y: 120 }, { id: "h1", el: "H", maxVal: 1, x: 200, y: 42 }, { id: "h2", el: "H", maxVal: 1, x: 200, y: 198 }, { id: "h3", el: "H", maxVal: 1, x: 100, y: 120 }, { id: "h4", el: "H", maxVal: 1, x: 300, y: 120 }], targetBonds: { "c1-h1": 1, "c1-h2": 1, "c1-h3": 1, "c1-h4": 1 }, hint: "Bond all 4 Hydrogen atoms to Carbon in the center!", explain: "Methane forms 4 equivalent C–H single bonds (tetrahedral in 3D)." },
];

export function MoleCraftGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bonds, setBonds] = useState<Bond[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [won, setWon] = useState(false);
  const [gameXp, setGameXp] = useState(0);

  const usedVal = (id: string, list = bonds) =>
    list.reduce((s, b) => (b.a === id || b.b === id ? s + b.order : s), 0);

  const loadLevel = (idx: number) => {
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setSelectedId(null);
    setBonds([]);
    setFeedback(null);
    setWon(false);
  };

  const clickAtom = (atom: AtomNode) => {
    if (won) return;
    if (!selectedId) {
      gameAudio.playPop();
      setSelectedId(atom.id);
      return;
    }
    if (selectedId === atom.id) {
      setSelectedId(null);
      return;
    }
    const other = lvl.atoms.find((a) => a.id === selectedId)!;
    const key = bondKey(atom.id, other.id);
    const existing = bonds.find((b) => bondKey(b.a, b.b) === key);

    if (usedVal(atom.id) >= atom.maxVal || usedVal(other.id) >= other.maxVal) {
      gameAudio.playError();
      setFeedback(`Valency full! ${usedVal(atom.id) >= atom.maxVal ? atom.el : other.el} cannot take another bond.`);
      setSelectedId(null);
      return;
    }

    const next = existing
      ? bonds.map((b) => (bondKey(b.a, b.b) === key ? { ...b, order: b.order + 1 } : b))
      : [...bonds, { a: other.id, b: atom.id, order: 1 }];
    setBonds(next);
    setSelectedId(null);
    setFeedback(null);
    gameAudio.playSparkle();
  };

  const verify = () => {
    const actual: Record<string, number> = {};
    for (const b of bonds) actual[bondKey(b.a, b.b)] = b.order;
    const targetKeys = Object.keys(lvl.targetBonds);
    const actualKeys = Object.keys(actual);
    const exact =
      targetKeys.length === actualKeys.length &&
      targetKeys.every((k) => actual[k] === lvl.targetBonds[k]);
    if (exact) {
      setWon(true);
      setGameXp((x) => x + 35);
      setFeedback(`Perfect ${lvl.name} (${lvl.formula})!`);
      gameAudio.playSuccess();
      triggerConfetti();
    } else {
      gameAudio.playError();
      setFeedback("Not the right bond structure yet. Check valency numbers and double bonds!");
    }
  };

  return (
    <GameShell
      metadata={molecraftMetadata}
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
          <h3 className="text-lg font-extrabold">Build {lvl.name} ({lvl.formula})</h3>
          <p className="text-xs text-muted-foreground">Tap two atoms to bond them (tap the same pair again for double/triple bonds).</p>
        </div>

        <div className="rounded-3xl bg-slate-950 border-2 border-sky-500/30 p-3 shadow-xl">
          <svg viewBox="0 0 400 240" className="w-full h-auto block select-none">
            {/* Bonds (supports single / double / triple!) */}
            {bonds.map((b) => {
              const a1 = lvl.atoms.find((x) => x.id === b.a)!;
              const a2 = lvl.atoms.find((x) => x.id === b.b)!;
              const dx = a2.x - a1.x;
              const dy = a2.y - a1.y;
              const len = Math.hypot(dx, dy) || 1;
              const ox = (-dy / len) * 6;
              const oy = (dx / len) * 6;
              const offsets = b.order === 1 ? [0] : b.order === 2 ? [-1, 1] : [-1.4, 0, 1.4];
              return (
                <g key={bondKey(b.a, b.b)}>
                  {offsets.map((k, idx) => (
                    <line
                      key={idx}
                      x1={a1.x + ox * k}
                      y1={a1.y + oy * k}
                      x2={a2.x + ox * k}
                      y2={a2.y + oy * k}
                      stroke="#38bdf8"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  ))}
                </g>
              );
            })}

            {/* Glossy CPK Atoms */}
            {lvl.atoms.map((a) => {
              const cpk = CPK[a.el] ?? { fill: "#94a3b8", text: "#0f172a" };
              const used = usedVal(a.id);
              const sel = selectedId === a.id;
              return (
                <g key={a.id} transform={`translate(${a.x}, ${a.y})`} onClick={() => clickAtom(a)} className="cursor-pointer">
                  {sel && <circle r="33" fill="none" stroke="#facc15" strokeWidth="3.5" className="animate-pulse" />}
                  <circle r="26" fill={cpk.fill} stroke={used === a.maxVal ? "#10b981" : "#64748b"} strokeWidth="3" />
                  <ellipse cx="-8" cy="-10" rx="7" ry="4" fill="#fff" opacity="0.35" transform="rotate(-25 -8 -10)" />
                  <text y="6" textAnchor="middle" fontSize="18" fontWeight="900" fill={cpk.text}>{a.el}</text>
                  <text y="42" textAnchor="middle" fontSize="10" fontWeight="700" fill={used === a.maxVal ? "#4ade80" : "#94a3b8"}>
                    {used}/{a.maxVal} bonds
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex items-center justify-center gap-3">
          {!won ? (
            <>
              <button type="button" onClick={verify} className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-extrabold text-sm shadow-lg hover:scale-105 transition">
                Check Molecule
              </button>
              <button type="button" onClick={() => { setBonds([]); setSelectedId(null); setFeedback(null); }} className="px-4 py-2.5 rounded-2xl bg-muted font-bold text-xs flex items-center gap-1.5">
                <RotateCcw className="h-3.5 w-3.5" /> Clear Bonds
              </button>
            </>
          ) : (
            <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="px-6 py-2.5 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm shadow-lg flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {levelIdx + 1 < LEVELS.length ? "Next Molecule" : "Replay"}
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
    </GameShell>
  );
}
