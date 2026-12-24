import { getWordEnglish, getWordStatusCategory } from '@/lib/utils/text';
import { getSrsQueue } from '@/features/srs/sm2';
import { compareCefrAsc, compareCefrDesc, getWordCefrLevel } from '@/features/cefr/cefrUtils';
import type {
  CefrLevel,
  PracticeDirection,
  PracticeMode,
  StudySession,
  VocabularyWord
} from '@/types/models';

export type PracticeSource = 'all' | 'session' | 'weak' | 'srs_due' | 'cefr';
export type CefrPracticeOrder = 'random' | 'asc' | 'desc';

export interface PracticeConfigOptions {
  mode: PracticeMode;
  source: PracticeSource;
  sessionId: string;
  cefrLevels: CefrLevel[];
  cefrOrder: CefrPracticeOrder;
  direction: PracticeDirection;
  questionCount: number;
  mcqTimeSec: number;
}

export interface PracticeModeMeta {
  value: PracticeMode;
  label: string;
  shortLabel: string;
  desc: string;
  color: string;
  minWords: number;
  badge?: string;
}

export const PRACTICE_MODES: PracticeModeMeta[] = [
  {
    value: 'srs_flashcard',
    label: 'Ôn tập SRS (Flashcard)',
    shortLabel: 'SRS Flashcard',
    desc: 'Lật thẻ 3D & chấm điểm theo thuật toán lặp lại ngắt quãng SM-2',
    color: '#8b5cf6',
    minWords: 1,
    badge: 'Mới'
  },
  {
    value: 'multiple_choice',
    label: 'Trắc nghiệm 4 đáp án',
    shortLabel: 'Trắc nghiệm',
    desc: 'Chọn 1 trong 4 đáp án với đồng hồ đếm ngược & phím tắt 1–4',
    color: '#059669',
    minWords: 4
  },
  {
    value: 'quiz',
    label: 'Quiz Văn bản',
    shortLabel: 'Quiz Văn bản',
    desc: 'Luyện phản xạ dịch thuật hai chiều Anh ↔ Việt',
    color: '#2563eb',
    minWords: 1
  },
  {
    value: 'listening',
    label: 'Listening (Nghe viết)',
    shortLabel: 'Listening',
    desc: 'Nghe phát âm chuẩn và gõ lại chính tả tiếng Anh',
    color: '#7c3aed',
    minWords: 1
  },
  {
    value: 'matchpairs',
    label: 'Match Pairs (Ghép cặp)',
    shortLabel: 'Match Pairs',
    desc: 'Ghép nhanh cặp từ Anh – Việt với cơ chế cộng/trừ thời gian',
    color: '#e11d48',
    minWords: 2
  },
  {
    value: 'ai_quiz',
    label: 'AI Quiz (Gemini)',
    shortLabel: 'AI Quiz',
    desc: 'Câu hỏi điền chỗ trống theo ngữ cảnh CEFR kèm giải thích chi tiết',
    color: '#0ea5e9',
    minWords: 1,
    badge: 'AI'
  }
];

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function selectPracticeWords(
  allWords: VocabularyWord[],
  options: {
    source: PracticeSource;
    sessionId?: string;
    cefrLevels?: CefrLevel[];
    cefrOrder?: CefrPracticeOrder;
    sessions?: StudySession[];
    maxNewSrs?: number;
  }
): VocabularyWord[] {
  const {
    source,
    sessionId,
    cefrLevels = [],
    cefrOrder = 'random',
    sessions = [],
    maxNewSrs = 20
  } = options;

  if (source === 'srs_due') {
    const queue = getSrsQueue(allWords, { maxNew: maxNewSrs, includeNew: true });
    return queue.length > 0 ? queue : shuffleArray(allWords);
  }

  if (source === 'weak') {
    return allWords.filter((w) => getWordStatusCategory(w).key === 'weak');
  }

  if (source === 'cefr') {
    const allowed = new Set<CefrLevel>(cefrLevels);
    const matched =
      allowed.size > 0
        ? allWords.filter((w) => allowed.has(getWordCefrLevel(w)))
        : allWords;

    if (cefrOrder === 'asc') {
      // Shuffle first so words within the same CEFR tier vary each session, then sort A1 -> C2
      return shuffleArray(matched).sort((a, b) => {
        const diff = compareCefrAsc(a, b);
        return getWordCefrLevel(a) === getWordCefrLevel(b) ? 0 : diff;
      });
    }
    if (cefrOrder === 'desc') {
      return shuffleArray(matched).sort((a, b) => {
        const diff = compareCefrDesc(a, b);
        return getWordCefrLevel(a) === getWordCefrLevel(b) ? 0 : diff;
      });
    }
    return matched;
  }

  if (source === 'session' && sessionId && sessionId !== 'all') {
    const sessionName = sessions.find((s) => s.id === sessionId)?.name || '';
    return allWords.filter(
      (w) => w.sessionId === sessionId || (!w.sessionId && sessionName && w.sessionName === sessionName)
    );
  }

  return allWords;
}

export function buildWordBatch(
  pool: VocabularyWord[],
  count: number,
  preserveOrder = false
): VocabularyWord[] {
  const list = preserveOrder ? [...pool] : shuffleArray(pool);
  return list.slice(0, Math.min(count, list.length));
}

export function buildMcqOptions(
  target: VocabularyWord,
  allWords: VocabularyWord[],
  direction: 'en-vi' | 'vi-en'
): Array<{ label: string; isCorrect: boolean }> {
  const correctLabel = direction === 'en-vi' ? target.meaning : getWordEnglish(target);
  const distractors = shuffleArray(
    allWords.filter((w) => {
      if (w.id === target.id) return false;
      const val = direction === 'en-vi' ? w.meaning : getWordEnglish(w);
      return val.trim().toLowerCase() !== correctLabel.trim().toLowerCase();
    })
  )
    .slice(0, 3)
    .map((w) => ({
      label: direction === 'en-vi' ? w.meaning : getWordEnglish(w),
      isCorrect: false
    }));

  return shuffleArray([{ label: correctLabel, isCorrect: true }, ...distractors]);
}

export function getModeMeta(mode: PracticeMode): PracticeModeMeta {
  return PRACTICE_MODES.find((m) => m.value === mode) || PRACTICE_MODES[0];
}
