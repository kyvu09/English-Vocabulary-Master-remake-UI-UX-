import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/features/auth/AuthProvider';
import { getWordEnglish, normalizeSearch } from '@/lib/utils/text';
import type { VocabularyWord } from '@/types/models';

export interface SaveWordInput {
  id?: string;
  english: string;
  phonetic?: string;
  meaning: string;
  partOfSpeech?: string;
  audioUrl?: string;
  sessionId: string;
  sessionName: string;
}

export function useVocabulary() {
  const { user } = useAuth();
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !db) {
      setWords([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'users', user.uid, 'vocabulary'),
      orderBy('englishNormalized', 'asc')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setWords(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VocabularyWord, 'id'>) }))
        );
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('Vocabulary snapshot error:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    return unsub;
  }, [user]);

  const saveWord = async (input: SaveWordInput): Promise<void> => {
    if (!user || !db) throw new Error('Bạn chưa đăng nhập.');

    const english = input.english.trim();
    const meaning = input.meaning.trim();
    const phonetic = (input.phonetic || '').trim();
    const partOfSpeech = input.partOfSpeech || '';
    const sessionId = input.sessionId;
    const sessionName = input.sessionName || 'Chưa xác định';

    if (!sessionId) throw new Error('Vui lòng chọn buổi học trước khi lưu.');
    if (!english || !meaning) throw new Error('Vui lòng nhập đầy đủ Từ tiếng Anh và Nghĩa.');

    // Client-side duplicate check
    const englishKey = normalizeSearch(english);
    const localDup = words.find(
      (w) => w.id !== input.id && normalizeSearch(getWordEnglish(w)) === englishKey
    );
    if (localDup) {
      throw new Error(`Từ "${english}" đã tồn tại trong kho từ vựng.`);
    }

    // Remote duplicate check
    const dupQuery = query(
      collection(db, 'users', user.uid, 'vocabulary'),
      where('englishNormalized', '==', english.toLowerCase()),
      limit(5)
    );
    const dupSnap = await getDocs(dupQuery);
    const remoteDup = dupSnap.docs.find((d) => d.id !== input.id);
    if (remoteDup) {
      throw new Error(`Từ "${english}" đã tồn tại trong kho từ vựng.`);
    }

    const payload = {
      english,
      englishWord: english,
      englishNormalized: english.toLowerCase(),
      phonetic,
      meaning,
      partOfSpeech,
      sessionId,
      sessionName,
      updatedAt: serverTimestamp(),
      ...(input.audioUrl ? { audioUrl: input.audioUrl } : {})
    };

    if (input.id) {
      await updateDoc(doc(db, 'users', user.uid, 'vocabulary', input.id), payload);
    } else {
      await addDoc(collection(db, 'users', user.uid, 'vocabulary'), {
        ...payload,
        createdAt: serverTimestamp(),
        stats: {
          correctCount: 0,
          wrongCount: 0,
          totalAnswered: 0,
          accuracy: 0,
          mastery: 0,
          mastered: false
        }
      });
    }
  };

  const deleteWord = async (wordId: string): Promise<void> => {
    if (!user || !db) throw new Error('Bạn chưa đăng nhập.');
    await deleteDoc(doc(db, 'users', user.uid, 'vocabulary', wordId));
  };

  return { words, loading, error, saveWord, deleteWord };
}
