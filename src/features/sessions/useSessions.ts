import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { triggerStreakAction } from '@/lib/firebase/userService';
import { useAuth } from '@/features/auth/AuthProvider';
import { normalizeText, slugify } from '@/lib/utils/text';
import type { StudySession } from '@/types/models';

export function useSessions() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !db) {
      setSessions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'users', user.uid, 'sessions'),
      orderBy('createdAt', 'desc')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setSessions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudySession, 'id'>) }))
        );
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('Sessions snapshot error:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    return unsub;
  }, [user]);

  const createSession = async (rawName: string): Promise<string> => {
    if (!user || !db) throw new Error('Bạn chưa đăng nhập.');
    const name = rawName.trim();
    if (!name) throw new Error('Vui lòng nhập tên buổi học.');

    const docRef = await addDoc(collection(db, 'users', user.uid, 'sessions'), {
      name,
      nameLower: normalizeText(name),
      slug: slugify(name),
      createdAt: serverTimestamp()
    });

    triggerStreakAction(user.uid).catch((err) => console.error('Streak trigger error:', err));
    return docRef.id;
  };

  const deleteSession = async (sessionId: string): Promise<void> => {
    if (!user || !db) throw new Error('Bạn chưa đăng nhập.');
    await deleteDoc(doc(db, 'users', user.uid, 'sessions', sessionId));
  };

  return { sessions, loading, error, createSession, deleteSession };
}
