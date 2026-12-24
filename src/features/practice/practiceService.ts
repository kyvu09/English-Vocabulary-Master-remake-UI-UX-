import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import confetti from 'canvas-confetti';
import { db } from '@/lib/firebase/config';
import {
  ONE_WEEK_MS,
  recordDailyActivity,
  triggerStreakAction,
  updateUserTotalPoints
} from '@/lib/firebase/userService';
import { calculateNextSrs } from '@/features/srs/sm2';
import { calcWordStats } from '@/lib/utils/text';
import { toMillis } from '@/lib/utils/date';
import { soundEffects } from '@/lib/audio/soundEffects';
import type {
  AttemptAnswer,
  PracticeDirection,
  PracticeMode,
  RankInfo,
  SrsQuality,
  VocabularyWord
} from '@/types/models';

export interface CommitPracticeInput {
  userId: string;
  mode: PracticeMode;
  direction: PracticeDirection;
  answers: AttemptAnswer[];
  allWords: VocabularyWord[];
  totalQuestions: number;
  correctAnswers: number;
  points: number;
  maxCombo: number;
  timePerQuestion?: number;
  avgResponseSec?: number;
}

export interface CommitPracticeResult {
  scorePercent: number;
  totalPoints: number;
  currentRank?: RankInfo;
  rankedUp: boolean;
}

/**
 * Safely prunes old quizAttempts while ALWAYS retaining:
 * - At least the latest 30 attempts
 * - Every attempt within the last 14 days (so weekly Rank points are NEVER lost!)
 */
async function pruneOldAttemptsSafely(userId: string): Promise<void> {
  if (!db) return;
  try {
    const q = query(
      collection(db, 'users', userId, 'quizAttempts'),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    if (snap.size <= 30) return;

    const cutoffMs = Date.now() - ONE_WEEK_MS * 2;
    const toDelete = snap.docs.slice(30).filter((d) => {
      const createdMs = toMillis(d.data().createdAt);
      return createdMs !== null && createdMs < cutoffMs;
    });

    if (toDelete.length === 0) return;
    const batch = writeBatch(db);
    toDelete.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (err) {
    console.error('Prune attempts error:', err);
  }
}

/**
 * Unified result writer for all 6 practice modes.
 * Atomically saves quizAttempt + updates per-word stats & SM-2 SRS + updates points, streak & dailyActivity.
 */
export async function commitPracticeResult(
  input: CommitPracticeInput
): Promise<CommitPracticeResult> {
  const total = Math.max(1, input.totalQuestions);
  const scorePercent = Math.round((input.correctAnswers / total) * 100);

  // Trigger immediate celebration audio/confetti
  if (scorePercent >= 80) {
    soundEffects.playComplete();
    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.65 }
    });
  } else {
    soundEffects.playComplete();
  }

  if (!db || !input.userId) {
    return { scorePercent, totalPoints: 0, rankedUp: false };
  }

  const batch = writeBatch(db);
  const attemptRef = doc(collection(db, 'users', input.userId, 'quizAttempts'));

  const attemptData: Record<string, unknown> = {
    mode: input.mode,
    direction: input.direction,
    totalQuestions: input.totalQuestions,
    correctAnswers: input.correctAnswers,
    scorePercent,
    points: input.points || 0,
    maxCombo: input.maxCombo || 0,
    answers: input.answers.slice(0, 60),
    createdAt: serverTimestamp()
  };

  if (typeof input.timePerQuestion === 'number') {
    attemptData.timePerQuestion = input.timePerQuestion;
  }
  if (typeof input.avgResponseSec === 'number') {
    attemptData.avgResponseSec = input.avgResponseSec;
  }

  batch.set(attemptRef, attemptData);

  // Aggregate per-word deltas + SM-2 quality updates
  const wordMap = new Map(input.allWords.map((w) => [w.id, w]));
  const perWord = new Map<
    string,
    { correct: number; wrong: number; qualities: SrsQuality[] }
  >();

  for (const ans of input.answers) {
    if (!ans.wordId || !wordMap.has(ans.wordId)) continue;
    const entry = perWord.get(ans.wordId) || { correct: 0, wrong: 0, qualities: [] };
    if (ans.correct) {
      entry.correct += 1;
      entry.qualities.push(ans.quality ?? 4);
    } else {
      entry.wrong += 1;
      entry.qualities.push(ans.quality ?? 1);
    }
    perWord.set(ans.wordId, entry);
  }

  const nowMs = Date.now();
  for (const [wordId, delta] of perWord.entries()) {
    const word = wordMap.get(wordId);
    if (!word) continue;

    const newStats = calcWordStats(word.stats, delta.correct, delta.wrong);
    let nextSrs = word.srs;
    for (const q of delta.qualities) {
      nextSrs = calculateNextSrs(nextSrs, q, nowMs);
    }

    batch.update(doc(db, 'users', input.userId, 'vocabulary', wordId), {
      stats: newStats,
      srs: nextSrs,
      updatedAt: serverTimestamp()
    });
  }

  await batch.commit();

  // Side effects: prune old attempts safely, update points, streak, dailyActivity
  const [pointsRes] = await Promise.allSettled([
    updateUserTotalPoints(input.userId),
    triggerStreakAction(input.userId),
    recordDailyActivity(input.userId, input.totalQuestions),
    pruneOldAttemptsSafely(input.userId)
  ]);

  if (pointsRes.status === 'fulfilled') {
    if (pointsRes.value.rankedUp) {
      soundEffects.playRankUp();
      confetti({
        particleCount: 120,
        spread: 90,
        origin: { y: 0.55 }
      });
    }
    return {
      scorePercent,
      totalPoints: pointsRes.value.totalPoints,
      currentRank: pointsRes.value.currentRank,
      rankedUp: pointsRes.value.rankedUp
    };
  }

  return { scorePercent, totalPoints: 0, rankedUp: false };
}
