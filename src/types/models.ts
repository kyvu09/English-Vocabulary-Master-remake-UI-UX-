import type { Timestamp } from 'firebase/firestore';

export type TimestampLike = Timestamp | Date | string | number | null | undefined;

export type PracticeMode =
  | 'srs_flashcard'
  | 'quiz'
  | 'multiple_choice'
  | 'listening'
  | 'matchpairs'
  | 'ai_quiz';

export type PracticeDirection = 'en-vi' | 'vi-en' | 'random' | 'both' | 'ai';

export type SrsState = 'new' | 'learning' | 'review' | 'relearning';
export type SrsQuality = 1 | 3 | 4 | 5;

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'UNKNOWN';
export type CefrSource = 'lexicon' | 'ai' | 'manual';

export interface WordStats {
  correctCount: number;
  wrongCount: number;
  totalAnswered: number;
  accuracy: number;
  mastery: number;
  mastered: boolean;
  attempts?: number;
  correct?: number;
}

export interface WordSrs {
  state: SrsState;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
  lastReviewedAt: number;
  lapses: number;
}

export interface VocabularyWord {
  id: string;
  english: string;
  englishWord?: string;
  englishNormalized: string;
  phonetic?: string;
  meaning: string;
  partOfSpeech?: string;
  audioUrl?: string;
  sessionId: string | null;
  sessionName: string;
  stats?: WordStats;
  srs?: WordSrs;
  cefrLevel?: CefrLevel;
  cefrSource?: CefrSource;
  cefrConfidence?: number;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface StudySession {
  id: string;
  name: string;
  nameLower?: string;
  slug?: string;
  createdAt?: TimestampLike;
}

export interface AttemptAnswer {
  wordId: string;
  english?: string;
  meaning?: string;
  userAnswer?: string;
  correct: boolean;
  quality?: SrsQuality;
  responseSec?: number;
}

export interface QuizAttempt {
  id: string;
  mode: PracticeMode;
  direction: PracticeDirection;
  totalQuestions: number;
  correctAnswers: number;
  scorePercent: number;
  points?: number;
  maxCombo?: number;
  timePerQuestion?: number;
  avgResponseSec?: number;
  answers?: AttemptAnswer[];
  createdAt?: TimestampLike;
  // Legacy aliases for backward compatibility
  total?: number;
  correct?: number;
  percent?: number;
  directionMode?: PracticeDirection;
}

export interface UserDoc {
  totalPoints?: number;
  carryOverPoints?: number;
  rankPeriodStartAt?: TimestampLike;
  streakCount?: number;
  lastStreakDate?: string;
  dailyActivity?: Record<string, number>;
}

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  lastLoginAt?: TimestampLike;
}

export type RankSlug =
  | 'iron'
  | 'titanium'
  | 'tantalum'
  | 'osmium'
  | 'vanadium'
  | 'tungsten'
  | 'chromium';

export interface RankInfo {
  name: string;
  slug: RankSlug;
  min: number;
  max: number;
  icon: 'shield' | 'award' | 'shield-alert' | 'gem' | 'swords' | 'flame' | 'crown';
  color: string;
}

export type ThemePreference = 'light' | 'dark' | 'system';
