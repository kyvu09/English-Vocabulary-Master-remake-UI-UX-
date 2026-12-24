import { useSettingsStore } from '@/features/settings/settingsStore';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getGainLevel(): number {
  const { sfxEnabled, sfxVolume } = useSettingsStore.getState();
  if (!sfxEnabled || sfxVolume <= 0) return 0;
  return Math.min(1, Math.max(0, sfxVolume)) * 0.25;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  delaySec = 0,
  volumeMultiplier = 1
) {
  const gainLevel = getGainLevel() * volumeMultiplier;
  if (gainLevel <= 0) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const startTime = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainLevel, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  } catch {
    // Ignore audio context errors on restricted devices
  }
}

export const soundEffects = {
  /** Subtle click / flip sound */
  playFlip() {
    playTone(520, 0.06, 'triangle', 0, 0.5);
  },

  /** Bright chime that subtly rises in pitch with combo */
  playCorrect(combo = 1) {
    const semitoneBoost = Math.min(Math.max(combo - 1, 0), 8);
    const ratio = Math.pow(2, semitoneBoost / 12);
    playTone(523.25 * ratio, 0.14, 'triangle', 0, 0.9);
    playTone(659.25 * ratio, 0.2, 'sine', 0.075, 1);
  },

  /** Soft low double-buzz on wrong answer */
  playWrong() {
    playTone(210, 0.14, 'sawtooth', 0, 0.55);
    playTone(170, 0.18, 'sawtooth', 0.1, 0.55);
  },

  /** Crisp tick for final countdown seconds */
  playTick() {
    playTone(880, 0.045, 'sine', 0, 0.45);
  },

  /** Celebratory arpeggio on session completion */
  playComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.22, 'triangle', idx * 0.085, 1);
    });
  },

  /** Fanfare on Rank promotion */
  playRankUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.45 : 0.16, 'triangle', idx * 0.09, 1.15);
    });
  }
};
