import type { VocabularyWord, WordStats } from '@/types/models';

export const PART_OF_SPEECH_LABELS: Record<string, string> = {
  noun: 'Danh từ',
  verb: 'Động từ',
  adjective: 'Tính từ',
  adverb: 'Trạng từ',
  pronoun: 'Đại từ',
  preposition: 'Giới từ',
  conjunction: 'Liên từ',
  interjection: 'Thán từ',
  'phrasal verb': 'Cụm động từ',
  exclamation: 'Thán từ',
  article: 'Mạo từ',
  determiner: 'Từ hạn định',
  abbreviation: 'Viết tắt',
  idiom: 'Thành ngữ',
  other: 'Khác'
};

export const PRIMARY_POS_OPTIONS = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'interjection',
  'phrasal verb',
  'idiom',
  'other'
] as const;

export function normalizeText(value = ''): string {
  return String(value).trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeSearch(value = ''): string {
  return normalizeText(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function slugify(value = ''): string {
  return normalizeSearch(value)
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getWordEnglish(word?: Partial<VocabularyWord> | null): string {
  return word?.english || word?.englishWord || '';
}

export function getPosLabel(pos = ''): string {
  if (!pos) return '';
  return PART_OF_SPEECH_LABELS[pos] || pos;
}

export function normalizePos(pos?: string, word = ''): string {
  if (!pos) return '';
  const p = String(pos).toLowerCase().trim();
  if (p in PART_OF_SPEECH_LABELS) return p;
  if (p === 'adj') return 'adjective';
  if (p === 'adv') return 'adverb';
  if (p === 'v') return 'verb';
  if (p === 'n') return 'noun';
  if (p === 'prep') return 'preposition';
  if (p === 'conj') return 'conjunction';
  if (p === 'interj' || p === 'exclamation') return 'interjection';
  if (p === 'phrase' || p === 'phrasal' || p === 'expression') {
    return String(word).includes(' ') ? 'phrasal verb' : 'other';
  }
  return 'other';
}

export function splitMeaningAnswers(text = ''): string[] {
  return String(text)
    .split(/[;,/|]+/)
    .map((item) => normalizeText(item))
    .filter(Boolean);
}

export function isMeaningMatch(userAnswer: string, expectedMeaning: string): boolean {
  const cleanUser = normalizeSearch(userAnswer);
  if (!cleanUser) return false;
  const candidates = splitMeaningAnswers(expectedMeaning).map(normalizeSearch);
  return candidates.some((c) => c === cleanUser) || normalizeSearch(expectedMeaning) === cleanUser;
}

export function calcWordStats(
  stats: Partial<WordStats> = {},
  deltaCorrect = 0,
  deltaWrong = 0
): WordStats {
  const correctCount = (stats.correctCount ?? stats.correct ?? 0) + deltaCorrect;
  const wrongCount =
    (stats.wrongCount ?? Math.max((stats.attempts ?? 0) - (stats.correct ?? 0), 0)) + deltaWrong;
  const totalAnswered = correctCount + wrongCount;
  const accuracy = totalAnswered ? Math.round((correctCount / totalAnswered) * 100) : 0;
  const mastery = correctCount >= 30 ? 100 : Math.min(100, Math.round((correctCount / 30) * 100));

  return {
    correctCount,
    wrongCount,
    totalAnswered,
    accuracy,
    mastery,
    mastered: correctCount >= 30,
    attempts: totalAnswered,
    correct: correctCount
  };
}

export function getWordStatusCategory(word: Partial<VocabularyWord>): {
  key: 'new' | 'mastered' | 'weak' | 'learning';
  total: number;
  acc: number;
  wrongRate: number;
} {
  const s: Partial<WordStats> = word.stats || {};
  const wrong = s.wrongCount || 0;
  const correct = s.correctCount || 0;
  const total = s.totalAnswered || wrong + correct;
  const acc = total > 0 ? (s.accuracy ?? Math.round((correct / total) * 100)) : 0;
  if (total === 0) return { key: 'new', total, acc, wrongRate: 0 };
  const wrongRate = wrong / total;
  if (s.mastered || (total >= 2 && acc >= 80)) return { key: 'mastered', total, acc, wrongRate };
  if (total >= 2 && wrongRate >= 0.3) return { key: 'weak', total, acc, wrongRate };
  return { key: 'learning', total, acc, wrongRate };
}
