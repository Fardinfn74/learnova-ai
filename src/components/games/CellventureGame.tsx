import { useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { CheckCircle2, ArrowRight } from "lucide-react";

export const cellventureMetadata: GameMetadata = {
  id: "cellventure",
  title: "Cellventure — Microscopy Lab",
  category: "Biology",
  ageRange: "Ages 9–16",
  icon: "🧬",
  gradient: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white",
  bgGlow: "rgba(16, 185, 129, 0.25)",
  description: "Assemble animal and plant cells inside a glowing microscope dish — choose the exact organelles required for each mission!",
  totalLevels: 6,
  tags: ["Biology", "Cells", "Organelles", "Microscopy"],
  isKidsSpecial: false,
};

type OrgId = "nucleus" | "mitochondria" | "ribosome" | "chloroplast" | "cellWall" | "vacuole";

const ORGANELLES: Record<OrgId, { label: string; color: string; role: string }> = {
  nucleus: { label: "Nucleus", color: "#7c3aed", role: "Stores DNA and directs all cell activity." },
  mitochondria: { label: "Mitochondria", color: "#f97316", role: "Powerhouse: turns glucose into ATP energy." },
  ribosome: { label: "Ribosomes", color: "#0ea5e9", role: "Builds proteins from amino acids." },
  chloroplast: { label: "Chloroplast", color: "#16a34a", role: "Captures sunlight for photosynthesis (plants only)." },
  cellWall: { label: "Cell Wall", color: "#65a30d", role: "Rigid outer layer giving plant cells structure." },
  vacuole: { label: "Central Vacuole", color: "#06b6d4", role: "Large water & nutrient storage sac in plants." },
};

type Level = { title: string; cellType: "animal" | "plant"; required: OrgId[]; goal: string; hint: string; explain: string };

const LEVELS: Level[] = [
  { title: "Control Center", cellType: "animal", required: ["nucleus"], goal: "Insert ONLY the organelle that stores DNA.", hint: "Choose the Nucleus and tap Check Cell.", explain: "The nucleus acts like the cell's library and command headquarters." },
  { title: "Energy Factory", cellType: "animal", required: ["nucleus", "mitochondria"], goal: "Build a muscle cell ready to produce ATP energy.", hint: "Include Nucleus + Mitochondria (no plant organelles!).", explain: "Active muscle cells are packed with mitochondria to generate ATP." },
  { title: "Protein Workshop", cellType: "animal", required: ["nucleus", "ribosome", "mitochondria"], goal: "Assemble a complete protein-making animal cell.", hint: "Select Nucleus, Ribosomes, and Mitochondria.", explain: "Ribosomes read instructions from the nucleus to assemble proteins." },
  { title: "Solar Leaf Cell", cellType: "plant", required: ["nucleus", "chloroplast", "cellWall"], goal: "Equip a leaf cell for photosynthesis and strength.", hint: "Pick Nucleus, Chloroplast, and Cell Wall.", explain: "Chloroplasts absorb light while the cell wall protects the plant cell." },
  { title: "Water Storage Cell", cellType: "plant", required: ["vacuole", "cellWall", "nucleus"], goal: "Build a turgid plant cell that stores water.", hint: "Select Central Vacuole, Cell Wall, and Nucleus!", explain: "The central vacuole presses against the cell wall to keep stems crisp and upright." },
  { title: "Full Plant Cell", cellType: "plant", required: ["nucleus", "mitochondria", "ribosome", "chloroplast", "cellWall", "vacuole"], goal: "Complete a fully functioning plant cell!", hint: "Include all 6 organelles.", explain: "Plant cells still need mitochondria AND chloroplasts — chloroplasts make sugar, mitochondria burn it into ATP!" },
];

export function CellventureGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [selected, setSelected] = useState<OrgId[]>([]);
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

  const toggle = (id: OrgId) => {
    if (won) return;
    gameAudio.playPop();
    setFeedback(null);
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const verify = () => {
    const missing = lvl.required.filter((id) => !selected.includes(id));
    const extra = selected.filter((id) => !lvl.required.includes(id));
    if (missing.length === 0 && extra.length === 0) {
      setWon(true);
      setGameXp((x) => x + 35);
      setFeedback("Exact match! Specimen verified under the microscope.");
      gameAudio.playSuccess();
      triggerConfetti();
    } else {
      gameAudio.playError();
      const parts: string[] = [];
      if (missing.length) parts.push(`Missing: ${missing.map((m) => ORGANELLES[m].label).join(", ")}`);
      if (extra.length) parts.push(`Not needed: ${extra.map((e) => ORGANELLES[e].label).join(", ")}`);
      setFeedback(parts.join(" · "));
    }
  };

  const isPlant = lvl.cellType === "plant";
  const has = (id: OrgId) => selected.includes(id);

  return (
    <GameShell
      metadata={cellventureMetadata}
      currentLevel={levelIdx + 1}
      totalLevels={LEVELS.length}
      gameXp={gameXp}
      hintText={lvl.hint}
      explanationText={lvl.explain}
      onLevelChange={(l) => loadLevel(l - 1)}
      onRestartLevel={() => loadLevel(levelIdx)}
      onClose={onClose}
    >
      <div className="w-full max-w-3xl grid md:grid-cols-[1fr_270px] gap-4 items-center">
        {/* Microscope View */}
        <div className="rounded-3xl bg-slate-950 p-4 border-4 border-emerald-500/40 shadow-2xl space-y-2">
          <div className="flex justify-between text-[11px] font-bold text-emerald-300 px-2">
            <span>{lvl.title}</span>
            <span className="uppercase">{lvl.cellType} cell · 400×</span>
          </div>
          <svg viewBox="0 0 320 240" className="w-full h-auto block">
            <defs>
              <radialGradient id="cv-cyto" cx="50%" cy="45%">
                <stop offset="0%" stopColor={isPlant ? "#d9f99d" : "#bae6fd"} stopOpacity="0.9" />
                <stop offset="100%" stopColor={isPlant ? "#4d7c0f" : "#0369a1"} stopOpacity="0.7" />
              </radialGradient>
            </defs>
            <circle cx="160" cy="120" r="112" fill="#0f172a" stroke="#1e293b" strokeWidth="6" />
            {/* Cell Wall / Membrane */}
            {isPlant ? (
              <rect x="64" y="42" width="192" height="156" rx="34" fill="url(#cv-cyto)" stroke={has("cellWall") ? "#84cc16" : "#64748b"} strokeWidth={has("cellWall") ? 12 : 3} />
            ) : (
              <ellipse cx="160" cy="120" rx="100" ry="78" fill="url(#cv-cyto)" stroke="#38bdf8" strokeWidth="4" />
            )}

            {/* Central Vacuole */}
            {has("vacuole") && (
              <g>
                <ellipse cx="202" cy="126" rx="38" ry="44" fill="#22d3ee" opacity="0.72" stroke="#0891b2" strokeWidth="2.5" />
                <text x="202" y="130" textAnchor="middle" fontSize="9" fontWeight="800" fill="#083344">Vacuole</text>
              </g>
            )}
            {/* Nucleus */}
            {has("nucleus") && (
              <g>
                <circle cx="122" cy="108" r="28" fill="#7c3aed" stroke="#c4b5fd" strokeWidth="3" />
                <circle cx="122" cy="108" r="10" fill="#4c1d95" />
                <text x="122" y="148" textAnchor="middle" fontSize="9" fontWeight="800" fill="#1e1b4b">Nucleus</text>
              </g>
            )}
            {/* Mitochondria */}
            {has("mitochondria") && (
              <g transform="translate(158, 72) rotate(-18)">
                <ellipse rx="22" ry="11" fill="#f97316" stroke="#ffedd5" strokeWidth="2" />
                <path d="M-14,0 Q-7,-6 0,0 T14,0" fill="none" stroke="#ffedd5" strokeWidth="2" />
              </g>
            )}
            {/* Chloroplast */}
            {has("chloroplast") && (
              <g>
                <ellipse cx="118" cy="166" rx="20" ry="11" fill="#16a34a" stroke="#bbf7d0" strokeWidth="2" />
                <line x1="106" y1="166" x2="130" y2="166" stroke="#bbf7d0" strokeWidth="2" />
                <ellipse cx="195" cy="70" rx="18" ry="10" fill="#16a34a" stroke="#bbf7d0" strokeWidth="2" />
              </g>
            )}
            {/* Ribosomes */}
            {has("ribosome") && (
              <g fill="#0284c7" stroke="#e0f2fe" strokeWidth="1.2">
                <circle cx="96" cy="76" r="4" />
                <circle cx="145" cy="158" r="4" />
                <circle cx="164" cy="138" r="4" />
                <circle cx="102" cy="142" r="4" />
                <circle cx="176" cy="176" r="4" />
              </g>
            )}
          </svg>
          <p className="text-[11px] text-center text-slate-300">{lvl.goal}</p>
        </div>

        {/* Organelle Tray */}
        <div className="bg-card/90 rounded-3xl p-4 border border-border/60 space-y-2.5 shadow-lg">
          <div className="text-xs font-bold">Select organelles ({selected.length} chosen)</div>
          <div className="space-y-1.5">
            {(Object.keys(ORGANELLES) as OrgId[]).map((id) => {
              const info = ORGANELLES[id];
              const active = has(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggle(id)}
                  className={`w-full text-left p-2 rounded-xl border transition text-xs ${
                    active ? "border-emerald-500 bg-emerald-500/15" : "border-border/60 hover:bg-muted/60"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: info.color }} />
                    <span>{info.label}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground pl-5 leading-tight mt-0.5">{info.role}</p>
                </button>
              );
            })}
          </div>
          {!won ? (
            <button type="button" onClick={verify} className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs shadow-md">
              Verify Cell Structure
            </button>
          ) : (
            <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              {levelIdx + 1 < LEVELS.length ? "Next Specimen" : "Replay"}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          {feedback && (
            <p className={`text-[11px] font-bold text-center ${won ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {feedback}
            </p>
          )}
        </div>
      </div>
    </GameShell>
  );
}
