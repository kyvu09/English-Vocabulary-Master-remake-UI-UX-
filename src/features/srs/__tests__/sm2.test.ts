import { describe, expect, it } from 'vitest';
import {
  calculateNextSrs,
  DAY_MS,
  formatNextReviewLabel,
  getSrsQueue,
  isWordDue,
  MIN_EASE,
  previewNextIntervals
} from '../sm2';
import type { VocabularyWord } from '@/types/models';

const NOW = 1_700_000_000_000;

function makeWord(id: string, srs?: VocabularyWord['srs']): VocabularyWord {
  return {
    id,
    english: `word-${id}`,
    englishNormalized: `word-${id}`,
    meaning: `nghia-${id}`,
    sessionId: 's1',
    sessionName: 'Session 1',
    srs
  };
}

describe('SRS SM-2 Scheduler', () => {
  it('schedules 1d -> 6d -> ease-scaled on repeated Good (4) answers', () => {
    const r1 = calculateNextSrs(undefined, 4, NOW);
    expect(r1.intervalDays).toBe(1);
    expect(r1.repetitions).toBe(1);
    expect(r1.state).toBe('learning');
    expect(r1.nextReviewAt).toBe(NOW + 1 * DAY_MS);

    const r2 = calculateNextSrs(r1, 4, NOW + DAY_MS);
    expect(r2.intervalDays).toBe(6);
    expect(r2.repetitions).toBe(2);
    expect(r2.state).toBe('review');

    const r3 = calculateNextSrs(r2, 4, NOW + 7 * DAY_MS);
    expect(r3.intervalDays).toBe(Math.round(6 * r3.easeFactor));
    expect(r3.repetitions).toBe(3);
  });

  it('resets repetitions and increments lapses on Again (1)', () => {
    const r1 = calculateNextSrs(undefined, 4, NOW);
    const r2 = calculateNextSrs(r1, 4, NOW + DAY_MS);
    const lapsed = calculateNextSrs(r2, 1, NOW + 7 * DAY_MS);

    expect(lapsed.repetitions).toBe(0);
    expect(lapsed.intervalDays).toBe(0);
    expect(lapsed.lapses).toBe(1);
    expect(lapsed.state).toBe('relearning');
    expect(lapsed.nextReviewAt).toBeGreaterThan(NOW + 7 * DAY_MS);
  });

  it('never drops easeFactor below MIN_EASE (1.3)', () => {
    let state = calculateNextSrs(undefined, 1, NOW);
    for (let i = 0; i < 15; i++) {
      state = calculateNextSrs(state, 1, NOW + i * 1000);
    }
    expect(state.easeFactor).toBe(MIN_EASE);
  });

  it('gives longer interval for Easy (5) than Hard (3)', () => {
    const hard = calculateNextSrs(undefined, 3, NOW);
    const easy = calculateNextSrs(undefined, 5, NOW);
    expect(easy.intervalDays).toBeGreaterThan(hard.intervalDays);
    expect(easy.easeFactor).toBeGreaterThan(hard.easeFactor);
  });

  it('orders due words earliest-first before new words in getSrsQueue', () => {
    const dueLate = makeWord('late', {
      state: 'review',
      easeFactor: 2.5,
      intervalDays: 6,
      repetitions: 2,
      nextReviewAt: NOW - 1000,
      lastReviewedAt: NOW - 6 * DAY_MS,
      lapses: 0
    });
    const dueEarly = makeWord('early', {
      state: 'review',
      easeFactor: 2.5,
      intervalDays: 6,
      repetitions: 2,
      nextReviewAt: NOW - DAY_MS,
      lastReviewedAt: NOW - 7 * DAY_MS,
      lapses: 0
    });
    const future = makeWord('future', {
      state: 'review',
      easeFactor: 2.5,
      intervalDays: 6,
      repetitions: 2,
      nextReviewAt: NOW + 2 * DAY_MS,
      lastReviewedAt: NOW,
      lapses: 0
    });
    const fresh = makeWord('fresh');

    expect(isWordDue(dueEarly, NOW)).toBe(true);
    expect(isWordDue(future, NOW)).toBe(false);
    expect(isWordDue(fresh, NOW)).toBe(false);

    const queue = getSrsQueue([fresh, future, dueLate, dueEarly], { nowMs: NOW, maxNew: 5 });
    expect(queue.map((w) => w.id)).toEqual(['early', 'late', 'fresh']);
  });

  it('formats preview intervals and review labels cleanly', () => {
    const previews = previewNextIntervals(undefined, NOW);
    expect(previews[1]).toBe('< 10 phút');
    expect(previews[4]).toBe('1 ngày');
    expect(previews[5]).toBe('4 ngày');

    expect(formatNextReviewLabel(undefined, NOW).isNew).toBe(true);
    const due = calculateNextSrs(undefined, 4, NOW - 2 * DAY_MS);
    expect(formatNextReviewLabel(due, NOW).isDue).toBe(true);
  });
});
