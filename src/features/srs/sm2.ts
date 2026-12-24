import type { SrsQuality, VocabularyWord, WordSrs } from '@/types/models';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const TEN_MIN_MS = 10 * 60 * 1000;
export const DEFAULT_EASE = 2.5;
export const MIN_EASE = 1.3;

export function createInitialSrs(nowMs: number = Date.now()): WordSrs {
  return {
    state: 'new',
    easeFactor: DEFAULT_EASE,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: nowMs,
    lastReviewedAt: 0,
    lapses: 0
  };
}

/**
 * Pure SM-2 Spaced Repetition scheduler.
 * Quality scale:
 * - 1 (Again): Forgot — reset repetitions, schedule in 10 minutes
 * - 3 (Hard):  Recalled with effort — slight interval growth, ease drops
 * - 4 (Good):  Standard recall — 1d -> 6d -> interval * easeFactor
 * - 5 (Easy):  Instant recall — faster interval growth, ease increases
 */
export function calculateNextSrs(
  current: WordSrs | undefined,
  quality: SrsQuality,
  nowMs: number = Date.now()
): WordSrs {
  const prev = current ?? createInitialSrs(nowMs);
  const oldEase = Number.isFinite(prev.easeFactor) ? prev.easeFactor : DEFAULT_EASE;
  const oldInterval = Math.max(0, Number(prev.intervalDays) || 0);
  const oldReps = Math.max(0, Number(prev.repetitions) || 0);
  const oldLapses = Math.max(0, Number(prev.lapses) || 0);

  // SM-2 ease factor update
  const rawEase = oldEase + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  const easeFactor = Number(Math.max(MIN_EASE, rawEase).toFixed(2));

  if (quality === 1) {
    return {
      state: oldReps > 0 ? 'relearning' : 'learning',
      easeFactor,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: nowMs + TEN_MIN_MS,
      lastReviewedAt: nowMs,
      lapses: oldLapses + 1
    };
  }

  let intervalDays: number;
  let repetitions = oldReps + 1;

  if (quality === 3) {
    // Hard
    if (oldReps === 0) {
      intervalDays = 1;
    } else if (oldReps === 1) {
      intervalDays = 3;
    } else {
      intervalDays = Math.max(1, Math.round(oldInterval * 1.2));
    }
  } else if (quality === 4) {
    // Good
    if (oldReps === 0) {
      intervalDays = 1;
    } else if (oldReps === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(oldInterval * easeFactor));
    }
  } else {
    // Easy (quality === 5)
    if (oldReps === 0) {
      intervalDays = 4;
    } else if (oldReps === 1) {
      intervalDays = 10;
    } else {
      intervalDays = Math.max(2, Math.round(oldInterval * easeFactor * 1.3));
    }
  }

  const nextState = repetitions >= 2 ? 'review' : 'learning';

  return {
    state: nextState,
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt: nowMs + intervalDays * DAY_MS,
    lastReviewedAt: nowMs,
    lapses: oldLapses
  };
}

export function isWordDue(word: Partial<VocabularyWord>, nowMs: number = Date.now()): boolean {
  if (!word.srs) return false;
  if (word.srs.state === 'new') return false;
  return word.srs.nextReviewAt <= nowMs;
}

export function isWordSrsNew(word: Partial<VocabularyWord>): boolean {
  return !word.srs || word.srs.state === 'new';
}

export function getSrsQueue(
  words: VocabularyWord[],
  options: {
    nowMs?: number;
    maxNew?: number;
    limit?: number;
    includeNew?: boolean;
  } = {}
): VocabularyWord[] {
  const { nowMs = Date.now(), maxNew = 20, limit, includeNew = true } = options;

  const due = words
    .filter((w) => isWordDue(w, nowMs))
    .sort((a, b) => (a.srs?.nextReviewAt ?? 0) - (b.srs?.nextReviewAt ?? 0));

  const fresh = includeNew
    ? words.filter((w) => isWordSrsNew(w)).slice(0, Math.max(0, maxNew))
    : [];

  const combined = [...due, ...fresh];
  return typeof limit === 'number' && limit > 0 ? combined.slice(0, limit) : combined;
}

export function previewNextIntervals(
  current: WordSrs | undefined,
  nowMs: number = Date.now()
): Record<SrsQuality, string> {
  const format = (q: SrsQuality) => {
    const next = calculateNextSrs(current, q, nowMs);
    if (next.intervalDays === 0) return '< 10 phút';
    if (next.intervalDays === 1) return '1 ngày';
    if (next.intervalDays < 30) return `${next.intervalDays} ngày`;
    const months = Math.round((next.intervalDays / 30) * 10) / 10;
    return `${months} tháng`;
  };

  return {
    1: format(1),
    3: format(3),
    4: format(4),
    5: format(5)
  };
}

export function formatNextReviewLabel(
  srs: WordSrs | undefined,
  nowMs: number = Date.now()
): { label: string; isDue: boolean; isNew: boolean } {
  if (!srs || srs.state === 'new') {
    return { label: 'Chưa lên lịch', isDue: false, isNew: true };
  }

  const diffMs = srs.nextReviewAt - nowMs;
  if (diffMs <= 0) {
    return { label: 'Cần ôn ngay', isDue: true, isNew: false };
  }

  const diffHours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (diffHours < 24) {
    return { label: `Sau ${diffHours} giờ`, isDue: false, isNew: false };
  }

  const diffDays = Math.ceil(diffMs / DAY_MS);
  if (diffDays === 1) {
    return { label: 'Ngày mai', isDue: false, isNew: false };
  }
  return { label: `Sau ${diffDays} ngày`, isDue: false, isNew: false };
}
