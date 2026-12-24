import { describe, expect, it } from 'vitest';
import {
  compareCefrAsc,
  compareCefrDesc,
  getCefrCounts,
  normalizeCefrLevel
} from '../cefrUtils';
import { lookupLocalCefr } from '../cefrLexicon';
import type { VocabularyWord } from '@/types/models';

function word(english: string, cefrLevel?: VocabularyWord['cefrLevel']): Partial<VocabularyWord> {
  return { english, cefrLevel };
}

describe('CEFR Utilities & Starter Lookup', () => {
  it('normalizes valid CEFR levels and defaults invalid values to UNKNOWN', () => {
    expect(normalizeCefrLevel('a1')).toBe('A1');
    expect(normalizeCefrLevel(' B2 ')).toBe('B2');
    expect(normalizeCefrLevel('C2')).toBe('C2');
    expect(normalizeCefrLevel('')).toBe('UNKNOWN');
    expect(normalizeCefrLevel(undefined)).toBe('UNKNOWN');
    expect(normalizeCefrLevel('Z9')).toBe('UNKNOWN');
  });

  it('sorts A1 -> C2 and C2 -> A1 while keeping UNKNOWN always at the end', () => {
    const list = [
      word('zebra', undefined),
      word('ubiquitous', 'C2'),
      word('book', 'A1'),
      word('improve', 'B1'),
      word('alpha', 'UNKNOWN'),
      word('appointment', 'A2')
    ];

    const asc = [...list].sort(compareCefrAsc).map((w) => w.english);
    expect(asc).toEqual(['book', 'appointment', 'improve', 'ubiquitous', 'alpha', 'zebra']);

    const desc = [...list].sort(compareCefrDesc).map((w) => w.english);
    expect(desc).toEqual(['ubiquitous', 'improve', 'appointment', 'book', 'alpha', 'zebra']);
  });

  it('aggregates word counts across all 6 CEFR levels plus UNKNOWN', () => {
    const counts = getCefrCounts([
      word('book', 'A1'),
      word('water', 'A1'),
      word('improve', 'B1'),
      word('mystery')
    ]);
    expect(counts.A1).toBe(2);
    expect(counts.B1).toBe(1);
    expect(counts.UNKNOWN).toBe(1);
    expect(counts.C2).toBe(0);
  });

  it('looks up core CEFR words and handles basic inflections offline', () => {
    expect(lookupLocalCefr('book')).toBe('A1');
    expect(lookupLocalCefr('books')).toBe('A1');
    expect(lookupLocalCefr('appointment')).toBe('A2');
    expect(lookupLocalCefr('improving')).toBe('B1');
    expect(lookupLocalCefr('evaluated')).toBe('B2');
    expect(lookupLocalCefr('sophisticated')).toBe('C1');
    expect(lookupLocalCefr('ubiquitous')).toBe('C2');
    expect(lookupLocalCefr('look forward to')).toBeNull();
  });
});
