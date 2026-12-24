import { describe, expect, it } from 'vitest';
import {
  calcWordStats,
  isMeaningMatch,
  normalizePos,
  normalizeSearch,
  slugify,
  splitMeaningAnswers
} from '../text';

describe('Text & Stats Utilities', () => {
  it('strips Vietnamese diacritics and đ for accent-insensitive search', () => {
    expect(normalizeSearch('Động vật hoang dã')).toBe('dong vat hoang da');
    expect(normalizeSearch('  Từ   Vựng  ')).toBe('tu vung');
  });

  it('creates clean URL slugs', () => {
    expect(slugify('Buổi 1 - Giao tiếp cơ bản!')).toBe('buoi-1-giao-tiep-co-ban');
  });

  it('splits and matches multi-meaning Vietnamese answers', () => {
    expect(splitMeaningAnswers('quả táo; trái táo / cây táo')).toEqual([
      'quả táo',
      'trái táo',
      'cây táo'
    ]);
    expect(isMeaningMatch('qua tao', 'quả táo; trái táo')).toBe(true);
    expect(isMeaningMatch('quả cam', 'quả táo; trái táo')).toBe(false);
  });

  it('normalizes part-of-speech abbreviations', () => {
    expect(normalizePos('n')).toBe('noun');
    expect(normalizePos('adj')).toBe('adjective');
    expect(normalizePos('phrase', 'give up')).toBe('phrasal verb');
  });

  it('computes word mastery and accuracy consistently with legacy formula', () => {
    const stats = calcWordStats({ correctCount: 29, wrongCount: 1 }, 1, 0);
    expect(stats.correctCount).toBe(30);
    expect(stats.totalAnswered).toBe(31);
    expect(stats.mastered).toBe(true);
    expect(stats.mastery).toBe(100);
    expect(stats.accuracy).toBe(97);
  });
});
