// Warm, musical Web Audio API Sound Engine + optional Web Speech phonics helper for Learnova Games.
const MUTE_KEY = "learnova_games_muted";

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled: boolean = true;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.soundEnabled = localStorage.getItem(MUTE_KEY) !== "1";
      } catch {
        this.soundEnabled = true;
      }
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const AudioCtx = w.AudioContext || w.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
    if (typeof window !== "undefined") {
      try { localStorage.setItem(MUTE_KEY, enabled ? "0" : "1"); } catch { /* ignore */ }
      if (!enabled) window.speechSynthesis?.cancel();
    }
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  private tone(freq: number, startOffset: number, duration: number, type: OscillatorType, vol = 0.16) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playSuccess() {
    if (!this.soundEnabled) return;
    // Warm marimba-like major arpeggio (C5 - E5 - G5 - C6)
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, i * 0.085, 0.34, "triangle", 0.16);
      this.tone(f * 2, i * 0.085, 0.18, "sine", 0.05);
    });
  }

  public playError() {
    if (!this.soundEnabled) return;
    // Gentle soft woodblock nudge instead of harsh sawtooth buzz
    this.tone(240, 0, 0.13, "triangle", 0.14);
    this.tone(185, 0.1, 0.2, "sine", 0.12);
  }

  public playPop() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.075);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playSparkle() {
    if (!this.soundEnabled) return;
    [880, 1174.66, 1567.98].forEach((f, i) => this.tone(f, i * 0.045, 0.22, "sine", 0.09));
  }

  public playJump() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playFanfare() {
    if (!this.soundEnabled) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this.tone(f, i * 0.1, 0.45, "triangle", 0.17);
    });
  }

  public speakWord(word: string) {
    if (!this.soundEnabled || typeof window === "undefined" || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = "en-US";
      u.rate = 0.9;
      u.pitch = 1.08;
      window.speechSynthesis.speak(u);
    } catch {
      /* speech optional */
    }
  }
}

export const gameAudio = new GameAudioEngine();
