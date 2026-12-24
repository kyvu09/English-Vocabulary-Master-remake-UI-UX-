import { useSettingsStore } from '@/features/settings/settingsStore';

let activeAudio: HTMLAudioElement | null = null;
let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
let requestCounter = 0;

function getPreferredEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const enUSVoices = voices.filter((v) => /^en[-_]US$/i.test(v.lang));
  const enVoices = voices.filter((v) => /^en\b/i.test(v.lang));
  const pool = enUSVoices.length ? enUSVoices : enVoices;
  if (!pool.length) return null;

  return (
    pool.find((v) => /google us english|natural|aria|jenny|samantha/i.test(v.name)) ||
    pool.find((v) => /en[-_]US/i.test(v.lang)) ||
    pool[0]
  );
}

export function stopSpeaking(): void {
  requestCounter += 1;
  if (fallbackTimer) {
    clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }
}

export function speakWord(
  rawText: string,
  options?: {
    audioUrl?: string;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  const text = String(rawText || '').trim();
  if (!text || typeof window === 'undefined') return false;

  stopSpeaking();
  const reqId = requestCounter;
  const rate = options?.rate ?? useSettingsStore.getState().ttsRate ?? 0.9;

  const finish = () => {
    if (reqId !== requestCounter) return;
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    options?.onEnd?.();
  };

  // Prefer native dictionary audio URL if available and valid
  if (options?.audioUrl && /^https?:\/\//i.test(options.audioUrl)) {
    try {
      const audio = new Audio(options.audioUrl);
      audio.playbackRate = rate;
      activeAudio = audio;
      options?.onStart?.();
      audio.onended = finish;
      audio.onerror = () => {
        if (reqId !== requestCounter) return;
        activeAudio = null;
        speakWithTts(text, rate, reqId, options?.onStart, finish);
      };
      audio.play().catch(() => {
        if (reqId !== requestCounter) return;
        activeAudio = null;
        speakWithTts(text, rate, reqId, options?.onStart, finish);
      });
      return true;
    } catch {
      // fall through to TTS
    }
  }

  return speakWithTts(text, rate, reqId, options?.onStart, finish);
}

function speakWithTts(
  text: string,
  rate: number,
  reqId: number,
  onStart?: () => void,
  onEnd?: () => void
): boolean {
  if (!('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = getPreferredEnglishVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = 'en-US';
  }
  utterance.rate = rate;

  utterance.onstart = () => {
    if (reqId === requestCounter) onStart?.();
  };
  utterance.onend = () => {
    if (reqId === requestCounter) onEnd?.();
  };
  utterance.onerror = () => {
    if (reqId === requestCounter) onEnd?.();
  };

  const fallbackMs = Math.min(12000, Math.max(3500, text.length * 240));
  fallbackTimer = setTimeout(() => {
    if (reqId === requestCounter) onEnd?.();
  }, fallbackMs);

  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    onStart?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
