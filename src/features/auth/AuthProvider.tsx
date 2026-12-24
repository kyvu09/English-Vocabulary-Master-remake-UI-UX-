import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, firebaseReady } from '@/lib/firebase/config';
import {
  ensureUserProfile,
  getRank,
  updateUserTotalPoints
} from '@/lib/firebase/userService';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { resolveStreakDisplay } from '@/lib/utils/date';
import type { RankInfo, UserDoc } from '@/types/models';

interface AuthContextValue {
  user: User | null;
  userDoc: UserDoc;
  loading: boolean;
  firebaseReady: boolean;
  rank: RankInfo;
  totalPoints: number;
  streak: { count: number; active: boolean };
  logout: () => Promise<void>;
  refreshPoints: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userDoc, setUserDoc] = useState<UserDoc>({});
  const [loading, setLoading] = useState(true);
  const setCurrentRankSlug = useSettingsStore((s) => s.setCurrentRankSlug);

  useEffect(() => {
    if (!firebaseReady || !auth) {
      setLoading(false);
      return;
    }

    let unsubUserDoc: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = null;
      }

      setUser(nextUser);

      if (!nextUser || !db) {
        setUserDoc({});
        setLoading(false);
        return;
      }

      // Subscribe realtime to /users/{uid}
      unsubUserDoc = onSnapshot(
        doc(db, 'users', nextUser.uid),
        (snap) => {
          const data = (snap.exists() ? snap.data() : {}) as UserDoc;
          setUserDoc(data);
          const pts = Number(data.totalPoints || 0);
          setCurrentRankSlug(getRank(pts).slug);
        },
        (err) => {
          console.error('User doc snapshot error:', err);
        }
      );

      setLoading(false);

      // Background profile sync & weekly points check
      try {
        await ensureUserProfile(nextUser);
        const res = await updateUserTotalPoints(nextUser.uid);
        setCurrentRankSlug(res.currentRank.slug);
      } catch (err) {
        console.error('Background user sync error:', err);
      }
    });

    return () => {
      unsubAuth();
      if (unsubUserDoc) unsubUserDoc();
    };
  }, [setCurrentRankSlug]);

  const logout = useCallback(async () => {
    if (!auth) return;
    await signOut(auth);
  }, []);

  const refreshPoints = useCallback(async () => {
    if (!user) return;
    const res = await updateUserTotalPoints(user.uid);
    setCurrentRankSlug(res.currentRank.slug);
  }, [user, setCurrentRankSlug]);

  const totalPoints = Number(userDoc.totalPoints || 0);
  const rank = useMemo(() => getRank(totalPoints), [totalPoints]);
  const streak = useMemo(
    () => resolveStreakDisplay(userDoc.streakCount || 0, userDoc.lastStreakDate || ''),
    [userDoc.streakCount, userDoc.lastStreakDate]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      userDoc,
      loading,
      firebaseReady,
      rank,
      totalPoints,
      streak,
      logout,
      refreshPoints
    }),
    [user, userDoc, loading, rank, totalPoints, streak, logout, refreshPoints]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
