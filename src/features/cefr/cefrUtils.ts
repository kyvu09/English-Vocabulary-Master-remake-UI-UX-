import { getWordEnglish } from '@/lib/utils/text';
import type { CefrLevel, VocabularyWord } from '@/types/models';

export const CEFR_ORDERED_LEVELS: readonly Exclude<CefrLevel, 'UNKNOWN'>[] = [
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2'
] as const;

export const ALL_CEFR_LEVELS: readonly CefrLevel[] = [
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
  'UNKNOWN'
] as const;

export interface CefrMeta {
  level: CefrLevel;
  rank: number;
  title: string;
  shortLabel: string;
  desc: string;
  color: string;
  badgeClass: string;
  barClass: string;
}

export const CEFR_META: Record<CefrLevel, CefrMeta> = {
  A1: {
    level: 'A1',
    rank: 1,
    title: 'Beginner',
    shortLabel: 'A1',
    desc: 'Từ cơ bản trong đời sống hằng ngày',
    color: '#10b981',
    badgeClass:
      'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    barClass: 'bg-emerald-500'
  },
  A2: {
    level: 'A2',
    rank: 2,
    title: 'Elementary',
    shortLabel: 'A2',
    desc: 'Giao tiếp trong tình huống quen thuộc',
    color: '#14b8a6',
    badgeClass: 'border-teal-500/25 bg-teal-500/10 text-teal-700 dark:text-teal-300',
    barClass: 'bg-teal-500'
  },
  B1: {
    level: 'B1',
    rank: 3,
    title: 'Intermediate',
    shortLabel: 'B1',
    desc: 'Giao tiếp độc lập trong học tập & công việc',
    color: '#3b82f6',
    badgeClass: 'border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    barClass: 'bg-blue-500'
  },
  B2: {
    level: 'B2',
    rank: 4,
    title: 'Upper Intermediate',
    shortLabel: 'B2',
    desc: 'Diễn đạt ý tưởng phức tạp, trừu tượng',
    color: '#6366f1',
    badgeClass: 'border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    barClass: 'bg-indigo-500'
  },
  C1: {
    level: 'C1',
    rank: 5,
    title: 'Advanced',
    shortLabel: 'C1',
    desc: 'Sử dụng tiếng Anh linh hoạt, học thuật',
    color: '#8b5cf6',
    badgeClass: 'border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300',
    barClass: 'bg-violet-500'
  },
  C2: {
    level: 'C2',
    rank: 6,
    title: 'Proficiency',
    shortLabel: 'C2',
    desc: 'Ngôn ngữ thành thạo, sắc thái tinh tế',
    color: '#e11d48',
    badgeClass: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    barClass: 'bg-rose-500'
  },
  UNKNOWN: {
    level: 'UNKNOWN',
    rank: 99,
    title: 'Chưa phân loại',
    shortLabel: 'Chưa rõ',
    desc: 'Chưa có cấp độ hoặc cần xác nhận theo ngữ cảnh',
    color: '#64748b',
    badgeClass: 'border-border bg-secondary text-muted-foreground',
    barClass: 'bg-slate-400'
  }
};

export function normalizeCefrLevel(value?: string | null): CefrLevel {
  const upper = String(value || '')
    .trim()
    .toUpperCase();
  if (upper === 'A1' || upper === 'A2' || upper === 'B1' || upper === 'B2' || upper === 'C1' || upper === 'C2') {
    return upper;
  }
  return 'UNKNOWN';
}

export function getWordCefrLevel(word?: Partial<VocabularyWord> | null): CefrLevel {
  return normalizeCefrLevel(word?.cefrLevel);
}

/**
 * Sorts A1 -> C2, always keeping UNKNOWN words at the end.
 */
export function compareCefrAsc(a: Partial<VocabularyWord>, b: Partial<VocabularyWord>): number {
  const rankA = CEFR_META[getWordCefrLevel(a)].rank;
  const rankB = CEFR_META[getWordCefrLevel(b)].rank;
  if (rankA !== rankB) return rankA - rankB;
  return getWordEnglish(a).localeCompare(getWordEnglish(b));
}

/**
 * Sorts C2 -> A1, always keeping UNKNOWN words at the end.
 */
export function compareCefrDesc(a: Partial<VocabularyWord>, b: Partial<VocabularyWord>): number {
  const lvlA = getWordCefrLevel(a);
  const lvlB = getWordCefrLevel(b);
  const isUnkA = lvlA === 'UNKNOWN';
  const isUnkB = lvlB === 'UNKNOWN';
  if (isUnkA && !isUnkB) return 1;
  if (!isUnkA && isUnkB) return -1;
  const rankA = CEFR_META[lvlA].rank;
  const rankB = CEFR_META[lvlB].rank;
  if (rankA !== rankB) return rankB - rankA;
  return getWordEnglish(a).localeCompare(getWordEnglish(b));
}

export function getCefrCounts(words: Partial<VocabularyWord>[]): Record<CefrLevel, number> {
  const counts: Record<CefrLevel, number> = {
    A1: 0,
    A2: 0,
    B1: 0,
    B2: 0,
    C1: 0,
    C2: 0,
    UNKNOWN: 0
  };
  for (const w of words) {
    counts[getWordCefrLevel(w)] += 1;
  }
  return counts;
}
