import { useMemo, useState } from "react";
import { GameShell } from "./GameShell";
import { GameMetadata } from "./types";
import { gameAudio } from "./game-audio";
import { triggerConfetti } from "./confetti";
import { Volume2, CheckCircle2, ArrowRight, Lightbulb } from "lucide-react";

export const balloonpopMetadata: GameMetadata = {
  id: "balloonpop",
  title: "Word Balloon Pop — Spelling Sky",
  category: "Kids Specials",
  ageRange: "Ages 5–10",
  icon: "🎈",
  gradient: "bg-gradient-to-br from-pink-500 to-rose-600 text-white",
  bgGlow: "rgba(236, 72, 153, 0.25)",
  description: "Listen to the clue, hear the word spoken aloud, and pop glossy floating balloons in exact spelling order!",
  totalLevels: 6,
  tags: ["Spelling", "Vocabulary", "Phonics", "Kids"],
  isKidsSpecial: true,
};

type Level = { word: string; clue: string; distractors: string[]; hint: string };

const LEVELS: Level[] = [
  { word: "STAR", clue: "Shines brightly in the night sky", distractors: ["P", "M"], hint: "It starts with S and ends with R (4 letters)." },
  { word: "NOVA", clue: "Name of your friendly AI tutor!", distractors: ["B", "E"], hint: "4 letters: N - _ - _ - A." },
  { word: "ATOM", clue: "The tiny building block of all matter", distractors: ["K", "P"], hint: "Starts with A and rhymes with... okay, A-T-O-M." },
  { word: "ORBIT", clue: "The curved path a planet takes around the Sun", distractors: ["X", "L"], hint: "5 letters starting with O." },
  { word: "PLANT", clue: "Makes food using sunlight and chlorophyll", distractors: ["Z", "G"], hint: "5 letters starting with P and ending with T." },
  { word: "SCIENCE", clue: "Exploring nature through experiments and curiosity", distractors: ["K", "B"], hint: "7 letters starting with S-C-I." },
];

const COLORS = ["#ec4899", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4", "#84cc16"];

type Balloon = { id: string; letter: string; color: string; popped: boolean; swayDelay: string };

function buildBalloons(lvl: Level): Balloon[] {
  const letters = [...lvl.word.split(""), ...lvl.distractors];
  // Deterministic friendly shuffle per word length
  const sorted = letters
    .map((letter, idx) => ({ letter, key: (idx * 7 + letter.charCodeAt(0) * 13) % 97 }))
    .sort((a, b) => a.key - b.key);
  return sorted.map((item, idx) => ({
    id: `${lvl.word}-${idx}`,
    letter: item.letter,
    color: COLORS[idx % COLORS.length],
    popped: false,
    swayDelay: `${(idx % 4) * -0.6}s`,
  }));
}

export function WordBalloonPopGame({ onClose }: { onClose: () => void }) {
  const [levelIdx, setLevelIdx] = useState(0);
  const lvl = LEVELS[levelIdx];
  const [balloons, setBalloons] = useState<Balloon[]>(() => buildBalloons(LEVELS[0]));
  const [progress, setProgress] = useState(0);
  const [showHintLetter, setShowHintLetter] = useState(false);
  const [won, setWon] = useState(false);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [gameXp, setGameXp] = useState(0);

  const slots = useMemo(() => lvl.word.split(""), [lvl.word]);

  const loadLevel = (idx: number) => {
    const safe = Math.max(0, Math.min(LEVELS.length - 1, idx));
    setLevelIdx(safe);
    setBalloons(buildBalloons(LEVELS[safe]));
    setProgress(0);
    setShowHintLetter(false);
    setWon(false);
    setShakeId(null);
  };

  const pop = (b: Balloon) => {
    if (won || b.popped) return;
    const expected = lvl.word[progress];
    if (b.letter === expected) {
      gameAudio.playPop();
      setBalloons((prev) => prev.map((x) => (x.id === b.id ? { ...x, popped: true } : x)));
      const next = progress + 1;
      setProgress(next);
      setShowHintLetter(false);
      if (next === lvl.word.length) {
        setWon(true);
        setGameXp((xp) => xp + 30);
        gameAudio.playSuccess();
        gameAudio.speakWord(lvl.word);
        triggerConfetti();
      }
    } else {
      gameAudio.playError();
      setShakeId(b.id);
      setTimeout(() => setShakeId(null), 400);
    }
  };

  return (
    <GameShell
      metadata={balloonpopMetadata}
      currentLevel={levelIdx + 1}
      totalLevels={LEVELS.length}
      gameXp={gameXp}
      hintText={lvl.hint}
      explanationText="Sounding out each letter in order builds phonemic awareness and spelling memory."
      onLevelChange={(l) => loadLevel(l - 1)}
      onRestartLevel={() => loadLevel(levelIdx)}
      onClose={onClose}
    >
      <div className="w-full max-w-2xl space-y-4">
        {/* Clue Card (NO spoiled target word!) */}
        <div className="bg-card/90 rounded-3xl p-4 border border-border/60 shadow-lg text-center space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-bold text-pink-600 dark:text-pink-400">Clue: {lvl.clue}</span>
            <button
              type="button"
              onClick={() => gameAudio.speakWord(lvl.word)}
              className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 px-3 py-1 text-xs font-bold hover:bg-sky-500/25 transition"
            >
              <Volume2 className="h-3.5 w-3.5" /> Hear Word
            </button>
            <button
              type="button"
              onClick={() => setShowHintLetter(true)}
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-3 py-1 text-xs font-bold hover:bg-amber-500/25 transition"
            >
              <Lightbulb className="h-3.5 w-3.5" /> Next Letter
            </button>
          </div>

          <div className="flex justify-center gap-2 flex-wrap">
            {slots.map((ch, i) => {
              const revealed = i < progress;
              const isHint = !revealed && i === progress && showHintLetter;
              return (
                <div
                  key={i}
                  className={`h-11 w-10 rounded-xl border-2 grid place-items-center text-lg font-extrabold transition ${
                    revealed
                      ? "bg-emerald-500 border-emerald-600 text-white scale-105"
                      : isHint
                        ? "bg-amber-100 border-amber-400 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                        : "bg-muted/60 border-border text-muted-foreground"
                  }`}
                >
                  {revealed ? ch : isHint ? ch : "_"}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bounded Sky Grid of Glossy Floating Balloons (ZERO overflow!) */}
        <div className="relative rounded-3xl bg-gradient-to-b from-sky-300 via-sky-200 to-amber-100 border-2 border-white/80 shadow-xl p-5 min-h-[260px] flex flex-wrap items-center justify-center gap-4">
          {balloons.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => pop(b)}
              disabled={b.popped || won}
              aria-label={`Pop balloon ${b.letter}`}
              className={`relative transition-all duration-300 focus:outline-none ${
                b.popped ? "scale-0 opacity-0 pointer-events-none" : "hover:scale-110 active:scale-90 animate-float"
              } ${shakeId === b.id ? "ring-4 ring-rose-500 rounded-full" : ""}`}
              style={{ animationDelay: b.swayDelay, animationDuration: "3.8s" }}
            >
              <svg viewBox="0 0 64 84" className="w-16 h-20 drop-shadow-md">
                <path d="M32,58 Q28,70 34,82" fill="none" stroke="#64748b" strokeWidth="1.8" />
                <polygon points="28,56 36,56 32,62" fill={b.color} />
                <ellipse cx="32" cy="30" rx="24" ry="27" fill={b.color} stroke="#fff" strokeWidth="2.5" />
                <ellipse cx="23" cy="20" rx="6" ry="10" fill="#fff" opacity="0.35" transform="rotate(-18 23 20)" />
                <text x="32" y="37" textAnchor="middle" fontSize="22" fontWeight="900" fill="#fff">{b.letter}</text>
              </svg>
            </button>
          ))}
        </div>

        {won && (
          <div className="text-center space-y-2">
            <p className="font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
              You spelled {lvl.word}! +30 Game XP
            </p>
            <button
              type="button"
              onClick={() => loadLevel(levelIdx + 1)}
              className="px-6 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-lg"
            >
              <CheckCircle2 className="h-4 w-4" />
              {levelIdx + 1 < LEVELS.length ? "Next Word" : "Replay"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </GameShell>
  );
}
