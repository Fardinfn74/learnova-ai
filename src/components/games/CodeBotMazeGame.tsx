import { useEffect, useRef, useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { Play, RotateCcw, Trash2, CheckCircle2, ArrowRight } from "lucide-react";

export const codebotMetadata: GameMetadata = {
  id: "codebot",
  title: "CodeBot Maze — Logic & Loops",
  category: "Coding & Logic",
  ageRange: "Ages 6–14",
  icon: "🤖",
  gradient: "bg-gradient-to-br from-amber-500 to-orange-600 text-white",
  bgGlow: "rgba(245, 158, 11, 0.25)",
  description: "Program CodeBot with Move, Turn, and real Repeat ×2 loop blocks to collect the golden battery while avoiding brick walls!",
  totalLevels: 6,
  tags: ["Coding", "Algorithms", "Loops", "Logic", "Kids"],
  isKidsSpecial: true,
};

type Cmd = "FWD" | "LEFT" | "RIGHT" | "REPEAT2";
type Dir = 0 | 1 | 2 | 3; // 0=East, 1=South, 2=West, 3=North
type Pt = { x: number; y: number };
type Level = { title: string; start: Pt; dir: Dir; goal: Pt; walls: Pt[]; hint: string; explain: string };

const SIZE = 5;
const DIRS: Pt[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

const LEVELS: Level[] = [
  { title: "First Steps", start: { x: 0, y: 2 }, dir: 0, goal: { x: 3, y: 2 }, walls: [], hint: "Stack FWD three times — or use REPEAT ×2 then FWD!", explain: "Sequential execution runs each command in exact top-to-bottom order." },
  { title: "Corner Turn", start: { x: 0, y: 0 }, dir: 0, goal: { x: 2, y: 2 }, walls: [{ x: 1, y: 1 }], hint: "Move FWD twice, turn RIGHT to face South, then move FWD twice.", explain: "Robots turn relative to the direction they currently face." },
  { title: "Avoid the Wall", start: { x: 0, y: 3 }, dir: 0, goal: { x: 4, y: 3 }, walls: [{ x: 2, y: 3 }, { x: 2, y: 2 }], hint: "Go UP around (2,2), cross right, then head back down to the battery.", explain: "Collision checks prevent invalid moves — real programs check boundaries too." },
  { title: "Loop Power", start: { x: 0, y: 0 }, dir: 0, goal: { x: 4, y: 0 }, walls: [], hint: "Try REPEAT ×2 followed by FWD twice — each REPEAT doubles the next block!", explain: "Loops remove duplicate instructions so code stays short and readable." },
  { title: "Zig-Zag Alley", start: { x: 0, y: 4 }, dir: 3, goal: { x: 3, y: 1 }, walls: [{ x: 0, y: 2 }, { x: 2, y: 3 }, { x: 2, y: 1 }], hint: "Watch CodeBot's glowing visor arrow! Step East from (0,3) before turning North.", explain: "Breaking a maze into small safe checkpoints is called decomposition." },
  { title: "Battery Vault", start: { x: 0, y: 0 }, dir: 1, goal: { x: 4, y: 4 }, walls: [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 3, y: 4 }, { x: 3, y: 3 }, { x: 3, y: 2 }], hint: "Go South past the first wall, cross East along row 3/4, go North, then East to (4,4).", explain: "Combining loops and turns lets you solve multi-corridor pathfinding puzzles." },
];

function expandCommands(cmds: Cmd[]): Cmd[] {
  const out: Cmd[] = [];
  for (let i = 0; i < cmds.length; i++) {
    if (cmds[i] === "REPEAT2" && i + 1 < cmds.length && cmds[i + 1] !== "REPEAT2") {
      out.push(cmds[i + 1], cmds[i + 1]);
      i += 1;
    } else if (cmds[i] !== "REPEAT2") {
      out.push(cmds[i]);
    }
  }
  return out;
}

const CMD_META: Record<Cmd, { label: string; color: string }> = {
  FWD: { label: "Move ↑", color: "bg-sky-500 hover:bg-sky-600" },
  LEFT: { label: "Turn ↺", color: "bg-indigo-500 hover:bg-indigo-600" },
  RIGHT: { label: "Turn ↻", color: "bg-purple-500 hover:bg-purple-600" },
  REPEAT2: { label: "Repeat ×2 (next)", color: "bg-amber-500 hover:bg-amber-600" },
};

export function CodeBotMazeGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [queue, setQueue] = useState<Cmd[]>([]);
  const [botPos, setBotPos] = useState<Pt>(lvl.start);
  const [botDir, setBotDir] = useState<Dir>(lvl.dir);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [won, setWon] = useState(false);
  const [gameXp, setGameXp] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => stopTimer(), []);

  const loadLevel = (idx: number) => {
    stopTimer();
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setQueue([]);
    setBotPos(LEVELS[safe].start);
    setBotDir(LEVELS[safe].dir);
    setRunning(false);
    setMessage(null);
    setWon(false);
  };

  const resetRunOnly = () => {
    stopTimer();
    setBotPos(lvl.start);
    setBotDir(lvl.dir);
    setRunning(false);
    setMessage(null);
    setWon(false);
  };

  const runProgram = () => {
    if (!queue.length || running) return;
    resetRunOnly();
    const steps = expandCommands(queue);
    if (!steps.length) {
      setMessage("Put a Move or Turn block after Repeat ×2!");
      return;
    }
    setRunning(true);
    let pos = { ...lvl.start };
    let dir: Dir = lvl.dir;
    let i = 0;

    timerRef.current = setInterval(() => {
      if (i >= steps.length) {
        stopTimer();
        setRunning(false);
        if (pos.x === lvl.goal.x && pos.y === lvl.goal.y) {
          setWon(true);
          setGameXp((x) => x + 35);
          setMessage("Goal reached! +35 Game XP");
          gameAudio.playSuccess();
          triggerConfetti();
        } else {
          setMessage("Stopped short of the battery. Add more commands and try again!");
          gameAudio.playError();
        }
        return;
      }

      const cmd = steps[i++];
      if (cmd === "LEFT") {
        dir = ((dir + 3) % 4) as Dir;
        setBotDir(dir);
        gameAudio.playPop();
      } else if (cmd === "RIGHT") {
        dir = ((dir + 1) % 4) as Dir;
        setBotDir(dir);
        gameAudio.playPop();
      } else if (cmd === "FWD") {
        const nx = pos.x + DIRS[dir].x;
        const ny = pos.y + DIRS[dir].y;
        const hitBorder = nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE;
        const hitWall = lvl.walls.some((w) => w.x === nx && w.y === ny);
        if (hitBorder || hitWall) {
          stopTimer();
          setRunning(false);
          setMessage(hitWall ? "Bonk! CodeBot bumped into a brick wall." : "Oops! CodeBot tried to leave the grid.");
          gameAudio.playError();
          return;
        }
        pos = { x: nx, y: ny };
        setBotPos(pos);
        gameAudio.playSparkle();
        if (pos.x === lvl.goal.x && pos.y === lvl.goal.y) {
          stopTimer();
          setRunning(false);
          setWon(true);
          setGameXp((x) => x + 35);
          setMessage("Goal reached! +35 Game XP");
          gameAudio.playSuccess();
          triggerConfetti();
        }
      }
    }, 340);
  };

  return (
    <GameShell
      metadata={codebotMetadata}
      currentLevel={levelIdx + 1}
      totalLevels={LEVELS.length}
      gameXp={gameXp}
      hintText={lvl.hint}
      explanationText={lvl.explain}
      onLevelChange={(l) => loadLevel(l - 1)}
      onRestartLevel={() => loadLevel(levelIdx)}
      onClose={onClose}
    >
      <div className="w-full max-w-3xl grid md:grid-cols-[1fr_280px] gap-4 items-start">
        {/* Maze Board */}
        <div className="bg-emerald-100/90 dark:bg-slate-900 rounded-3xl p-4 border-2 border-white/70 dark:border-white/15 shadow-xl space-y-2">
          <div className="text-center font-extrabold text-sm">{lvl.title}</div>
          <div className="grid grid-cols-5 gap-1.5 max-w-[320px] mx-auto aspect-square">
            {Array.from({ length: SIZE * SIZE }).map((_, idx) => {
              const x = idx % SIZE;
              const y = Math.floor(idx / SIZE);
              const isWall = lvl.walls.some((w) => w.x === x && w.y === y);
              const isGoal = lvl.goal.x === x && lvl.goal.y === y;
              const isBot = botPos.x === x && botPos.y === y;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border grid place-items-center relative transition ${
                    isWall
                      ? "bg-amber-800 border-amber-950 shadow-inner"
                      : (x + y) % 2 === 0
                        ? "bg-emerald-50 border-emerald-200 dark:bg-slate-800 dark:border-slate-700"
                        : "bg-lime-50 border-lime-200 dark:bg-slate-800/70 dark:border-slate-700"
                  }`}
                >
                  {isWall && (
                    <svg viewBox="0 0 36 36" className="w-full h-full p-1">
                      <rect x="2" y="4" width="32" height="12" rx="2" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
                      <rect x="2" y="20" width="14" height="12" rx="2" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.5" />
                      <rect x="19" y="20" width="15" height="12" rx="2" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
                    </svg>
                  )}
                  {isGoal && !isBot && (
                    <svg viewBox="0 0 40 40" className="w-9 h-9 animate-pulse">
                      <rect x="12" y="10" width="16" height="22" rx="4" fill="#facc15" stroke="#ca8a04" strokeWidth="2.5" />
                      <rect x="16" y="6" width="8" height="4" rx="1.5" fill="#ca8a04" />
                      <path d="M21 15 L17 22 H21 L19 28 L24 20 H20 Z" fill="#854d0e" />
                    </svg>
                  )}
                  {isBot && (
                    <svg viewBox="0 0 44 44" className="w-10 h-10 transition-transform duration-200" style={{ transform: `rotate(${botDir * 90}deg)` }}>
                      <rect x="9" y="9" width="26" height="26" rx="8" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" />
                      <rect x="20" y="13" width="11" height="18" rx="4" fill="#0f172a" />
                      <circle cx="25.5" cy="18" r="2.2" fill="#22d3ee" />
                      <circle cx="25.5" cy="26" r="2.2" fill="#22d3ee" />
                      {/* Facing direction arrow */}
                      <polygon points="36,22 43,22 38,16 38,28" fill="#f59e0b" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
          {message && (
            <p className={`text-center text-xs font-bold pt-1 ${won ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {message}
            </p>
          )}
        </div>

        {/* Block Palette & Queue */}
        <div className="bg-card/90 rounded-3xl p-4 border border-border/60 space-y-3 shadow-lg">
          <div className="text-xs font-bold">1. Add command blocks</div>
          <div className="grid grid-cols-2 gap-2">
            {(["FWD", "LEFT", "RIGHT", "REPEAT2"] as Cmd[]).map((cmd) => (
              <button
                key={cmd}
                type="button"
                disabled={running || queue.length >= 16}
                onClick={() => { gameAudio.playPop(); setQueue((q) => [...q, cmd]); }}
                className={`${CMD_META[cmd].color} text-white rounded-xl py-2 px-2 text-xs font-bold transition disabled:opacity-40`}
              >
                {CMD_META[cmd].label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs font-bold pt-1">
            <span>2. Program ({queue.length}/16)</span>
            <button type="button" disabled={running || !queue.length} onClick={() => setQueue([])} className="text-rose-500 flex items-center gap-1 disabled:opacity-40">
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
          <div className="min-h-[84px] max-h-[140px] overflow-y-auto rounded-xl bg-muted/50 border border-border/50 p-2 flex flex-wrap gap-1.5 content-start">
            {queue.length === 0 ? (
              <span className="text-[11px] text-muted-foreground p-1">Tap blocks above to build your code…</span>
            ) : (
              queue.map((cmd, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={running}
                  onClick={() => setQueue((q) => q.filter((_, i) => i !== idx))}
                  className={`${CMD_META[cmd].color} text-white text-[10px] font-bold px-2 py-1 rounded-lg`}
                  title="Tap to remove"
                >
                  {cmd === "REPEAT2" ? "×2" : cmd}
                </button>
              ))
            )}
          </div>

          <div className="flex gap-2">
            {!won ? (
              <>
                <button type="button" onClick={runProgram} disabled={running || !queue.length} className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50">
                  <Play className="h-3.5 w-3.5 fill-current" /> Run Code
                </button>
                <button type="button" onClick={resetRunOnly} className="px-3 rounded-xl bg-muted hover:bg-muted/80 font-bold text-xs" aria-label="Reset bot">
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button type="button" onClick={() => loadLevel(levelIdx + 1)} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                {levelIdx + 1 < LEVELS.length ? "Next Maze" : "Replay"}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </GameShell>
  );
}
