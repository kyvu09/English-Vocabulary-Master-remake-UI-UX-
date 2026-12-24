import { describe, expect, it } from 'vitest';
import type { CefrLevel, VocabularyWord } from '@/types/models';
import { buildWordBatch, selectPracticeWords } from '../practiceUtils';

function makeWord(
  id: string,
  english: string,
  meaning: string,
  cefrLevel?: CefrLevel
): VocabularyWord {
  return {
    id,
    english,
    englishNormalized: english.toLowerCase(),
    meaning,
    sessionId: 's1',
    sessionName: 'Test Session',
    ...(cefrLevel ? { cefrLevel } : {})
  };
}

const SAMPLE_WORDS: VocabularyWord[] = [
  makeWord('1', 'water', 'nước', 'A1'),
  makeWord('2', 'journey', 'chuyến đi', 'A2'),
  makeWord('3', 'improve', 'cải thiện', 'B1'),
  makeWord('4', 'evaluate', 'đánh giá', 'B2'),
  makeWord('5', 'sophisticated', 'tinh vi', 'C1'),
  makeWord('6', 'ubiquitous', 'phổ biến khắp nơi', 'C2'),
  makeWord('7', 'customterm', 'thuật ngữ riêng')
];

describe('selectPracticeWords — CEFR filtering & ordering', () => {
  it('filters by multiple CEFR levels', () => {
    const res = selectPracticeWords(SAMPLE_WORDS, {
      source: 'cefr',
      cefrLevels: ['A1', 'B2', 'C1']
    });
    expect(res.map((w) => w.cefrLevel).sort()).toEqual(['A1', 'B2', 'C1']);
  });

  it('supports UNKNOWN level filtering for unclassified words', () => {
    const res = selectPracticeWords(SAMPLE_WORDS, {
      source: 'cefr',
      cefrLevels: ['UNKNOWN']
    });
    expect(res.map((w) => w.id)).toEqual(['7']);
  });

  it('orders words from A1 to C2 with UNKNOWN last when cefrOrder is asc', () => {
    const res = selectPracticeWords(SAMPLE_WORDS, {
      source: 'cefr',
      cefrLevels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'UNKNOWN'],
      cefrOrder: 'asc'
    });
    expect(res.map((w) => w.cefrLevel ?? 'UNKNOWN')).toEqual([
      'A1',
      'A2',
      'B1',
      'B2',
      'C1',
      'C2',
      'UNKNOWN'
    ]);
  });

  it('orders words from C2 to A1 with UNKNOWN last when cefrOrder is desc', () => {
    const res = selectPracticeWords(SAMPLE_WORDS, {
      source: 'cefr',
      cefrLevels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'UNKNOWN'],
      cefrOrder: 'desc'
    });
    expect(res.map((w) => w.cefrLevel ?? 'UNKNOWN')).toEqual([
      'C2',
      'C1',
      'B2',
      'B1',
      'A2',
      'A1',
      'UNKNOWN'
    ]);
  });

  it('preserves CEFR order when buildWordBatch is called with preserveOrder = true', () => {
    const pool = selectPracticeWords(SAMPLE_WORDS, {
      source: 'cefr',
      cefrLevels: ['A1', 'B1', 'C2'],
      cefrOrder: 'asc'
    });
    const batch = buildWordBatch(pool, 3, true);
    expect(batch.map((w) => w.cefrLevel)).toEqual(['A1', 'B1', 'C2']);
  });
});
