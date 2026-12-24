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
  where,
  writeBatch
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/features/auth/AuthProvider';
import { getWordEnglish, normalizeSearch } from '@/lib/utils/text';
import type { CefrLevel, CefrSource, VocabularyWord } from '@/types/models';

export interface SaveWordInput {
  id?: string;
  english: string;
  phonetic?: string;
  meaning: string;
  partOfSpeech?: string;
  audioUrl?: string;
  sessionId: string;
  sessionName: string;
  cefrLevel?: CefrLevel;
  cefrSource?: CefrSource;
  cefrConfidence?: number;
}

export interface CefrBatchUpdateItem {
  wordId: string;
  cefrLevel: CefrLevel;
  cefrSource: CefrSource;
  cefrConfidence?: number;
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
      ...(input.audioUrl ? { audioUrl: input.audioUrl } : {}),
      ...(input.cefrLevel ? { cefrLevel: input.cefrLevel } : {}),
      ...(input.cefrSource ? { cefrSource: input.cefrSource } : {}),
      ...(typeof input.cefrConfidence === 'number'
        ? { cefrConfidence: input.cefrConfidence }
        : {})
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

  /**
   * Batch-updates only CEFR metadata fields without touching meaning, stats or SRS.
   * Automatically chunks into batches of 400 writes (Firestore limit is 500).
   */
  const batchUpdateCefr = async (items: CefrBatchUpdateItem[]): Promise<number> => {
    if (!user || !db) throw new Error('Bạn chưa đăng nhập.');
    if (!items.length) return 0;

    const CHUNK = 400;
    for (let i = 0; i < items.length; i += CHUNK) {
      const slice = items.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const item of slice) {
        batch.update(doc(db, 'users', user.uid, 'vocabulary', item.wordId), {
          cefrLevel: item.cefrLevel,
          cefrSource: item.cefrSource,
          ...(typeof item.cefrConfidence === 'number'
            ? { cefrConfidence: item.cefrConfidence }
            : {}),
          updatedAt: serverTimestamp()
        });
      }
      await batch.commit();
    }
    return items.length;
  };

  return { words, loading, error, saveWord, deleteWord, batchUpdateCefr };
}
