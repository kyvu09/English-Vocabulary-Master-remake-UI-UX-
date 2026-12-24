import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  where
} from 'firebase/firestore';
import { db, firebaseReady } from './config';
import { getDayKey, toMillis } from '@/lib/utils/date';
import type { RankInfo, UserDoc } from '@/types/models';

export const RANKS: RankInfo[] = [
  { name: 'Iron', slug: 'iron', min: 0, max: 99, icon: 'shield', color: '#8e8e93' },
  { name: 'Titanium', slug: 'titanium', min: 100, max: 199, icon: 'award', color: '#bf5af2' },
  { name: 'Tantalum', slug: 'tantalum', min: 200, max: 299, icon: 'shield-alert', color: '#30d158' },
  { name: 'Osmium', slug: 'osmium', min: 300, max: 499, icon: 'gem', color: '#0a84ff' },
  { name: 'Vanadium', slug: 'vanadium', min: 500, max: 699, icon: 'swords', color: '#ffd60a' },
  { name: 'Tungsten', slug: 'tungsten', min: 700, max: 999, icon: 'flame', color: '#ff9f0a' },
  { name: 'Chromium', slug: 'chromium', min: 1000, max: Infinity, icon: 'crown', color: '#ff453a' }
];

export const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function getRank(points: number): RankInfo {
  return RANKS.find((r) => points >= r.min && points <= r.max) || RANKS[0];
}

export function getNextRank(rank: RankInfo): RankInfo | null {
  const idx = RANKS.findIndex((r) => r.slug === rank.slug);
  return idx >= 0 && idx + 1 < RANKS.length ? RANKS[idx + 1] : null;
}

export function calcComboPoints(combo: number): number {
  if (combo <= 0) return 0;
  return 5 + (combo - 1) * 2;
}

export function calcCarryOverPoints(currentTotal: number): number {
  return Math.round(Math.max(0, currentTotal) / 3);
}

export async function ensureUserProfile(user: User | null): Promise<void> {
  if (!firebaseReady || !db || !user) return;

  const profileRef = doc(db, 'users', user.uid, 'profile', 'main');
  await setDoc(
    profileRef,
    {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || user.email || '',
      photoURL: user.photoURL || '',
      lastLoginAt: serverTimestamp()
    },
    { merge: true }
  );
}

/**
 * Computes weekly points & performs self-healing 7-day reset (1/3 carry-over).
 * Optimized to query only attempts within the active period (single Firestore read).
 */
export async function updateUserTotalPoints(userId: string): Promise<{
  totalPoints: number;
  previousRank: RankInfo;
  currentRank: RankInfo;
  rankedUp: boolean;
}> {
  if (!db || !userId) {
    return {
      totalPoints: 0,
      previousRank: RANKS[0],
      currentRank: RANKS[0],
      rankedUp: false
    };
  }

  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  const data = (userSnap.exists() ? userSnap.data() : {}) as UserDoc;

  const prevTotalPoints = Number(data.totalPoints || 0);
  const previousRank = getRank(prevTotalPoints);

  let carryOverPoints = Number(data.carryOverPoints || 0);
  let periodStartMs = toMillis(data.rankPeriodStartAt);
  const now = Date.now();

  if (periodStartMs === null) {
    periodStartMs = now;
    await setDoc(
      userRef,
      {
        carryOverPoints: 0,
        rankPeriodStartAt: new Date(now),
        totalPoints: 0
      },
      { merge: true }
    );
    return {
      totalPoints: 0,
      previousRank,
      currentRank: RANKS[0],
      rankedUp: false
    };
  }

  // Single filtered query for attempts since periodStartMs
  const attemptsCol = collection(db, 'users', userId, 'quizAttempts');
  const periodQuery = query(attemptsCol, where('createdAt', '>=', new Date(periodStartMs)));
  const snap = await getDocs(periodQuery);

  let sumOfPeriodPoints = 0;
  snap.forEach((docSnap) => {
    const attempt = docSnap.data();
    const pts = Number(attempt.points || 0);
    const createdMs = toMillis(attempt.createdAt) ?? now;
    if (createdMs >= periodStartMs!) {
      sumOfPeriodPoints += pts;
    }
  });

  let totalPoints: number;

  if (now - periodStartMs >= ONE_WEEK_MS) {
    const preResetTotal = carryOverPoints + sumOfPeriodPoints;
    carryOverPoints = calcCarryOverPoints(preResetTotal);
    totalPoints = carryOverPoints;
    await setDoc(
      userRef,
      {
        carryOverPoints,
        rankPeriodStartAt: new Date(now),
        totalPoints
      },
      { merge: true }
    );
  } else {
    totalPoints = carryOverPoints + sumOfPeriodPoints;
    if (totalPoints !== prevTotalPoints) {
      await setDoc(userRef, { totalPoints }, { merge: true });
    }
  }

  const currentRank = getRank(totalPoints);
  const rankedUp =
    RANKS.findIndex((r) => r.slug === currentRank.slug) >
    RANKS.findIndex((r) => r.slug === previousRank.slug);

  return { totalPoints, previousRank, currentRank, rankedUp };
}

export async function triggerStreakAction(userId: string): Promise<number> {
  if (!db || !userId) return 0;

  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  const data = (userSnap.exists() ? userSnap.data() : {}) as UserDoc;

  const streakCount = Number(data.streakCount || 0);
  const lastStreakDate = data.lastStreakDate || '';

  const today = new Date();
  const todayStr = getDayKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = getDayKey(yesterday);

  if (lastStreakDate === todayStr) {
    return streakCount;
  }

  const newStreak = lastStreakDate === yesterdayStr ? streakCount + 1 : 1;

  await setDoc(
    userRef,
    {
      streakCount: newStreak,
      lastStreakDate: todayStr
    },
    { merge: true }
  );

  return newStreak;
}

export async function recordDailyActivity(userId: string, count: number): Promise<void> {
  if (!db || !userId || !count || count < 1) return;
  const key = getDayKey();
  await setDoc(
    doc(db, 'users', userId),
    { dailyActivity: { [key]: increment(count) } },
    { merge: true }
  );
}
