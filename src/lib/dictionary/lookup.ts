import { normalizePos, normalizeText } from '@/lib/utils/text';

export interface WordLookupResult {
  word: string;
  meaning: string;
  phonetic: string;
  partOfSpeech: string;
  audioUrl: string;
  source: string;
}

const lookupCache = new Map<string, WordLookupResult>();
const translationCache = new Map<string, string>();

async function fetchWithTimeout(url: string, timeoutMs = 3500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function translateToVietnamese(text: string): Promise<string> {
  const key = normalizeText(text);
  if (!key) return '';
  if (translationCache.has(key)) return translationCache.get(key)!;

  try {
    const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetchWithTimeout(gUrl, 3500);
    if (res.ok) {
      const data = await res.json();
      const translated =
        (data?.[0] as Array<[string]> | undefined)
          ?.map((p) => p?.[0])
          .filter(Boolean)
          .join('')
          .trim() || '';
      if (translated) {
        translationCache.set(key, translated);
        return translated;
      }
    }
  } catch {
    // ignore and fallback
  }

  try {
    const base =
      import.meta.env.VITE_API_TRANSLATE || 'https://api.mymemory.translated.net/get';
    const res = await fetchWithTimeout(`${base}?q=${encodeURIComponent(text)}&langpair=en|vi`, 3500);
    if (res.ok) {
      const data = await res.json();
      const translated = String(data?.responseData?.translatedText || '').trim();
      if (translated && !translated.toUpperCase().includes('MYMEMORY WARNING')) {
        translationCache.set(key, translated);
        return translated;
      }
    }
  } catch {
    // ignore
  }

  return '';
}

export async function lookupWordDetails(rawWord: string): Promise<WordLookupResult | null> {
  const word = String(rawWord || '').trim();
  if (!word) return null;

  const cacheKey = normalizeText(word);
  if (lookupCache.has(cacheKey)) {
    return lookupCache.get(cacheKey)!;
  }

  const result: WordLookupResult = {
    word,
    meaning: '',
    phonetic: '',
    partOfSpeech: '',
    audioUrl: '',
    source: ''
  };

  const configuredDict = import.meta.env.VITE_API_DICTIONARY || '';
  const dictUrl =
    configuredDict && !configuredDict.includes('api.dictionaryapi.dev')
      ? configuredDict
      : 'https://freedictionaryapi.com/api/v1/entries/en';

  const [gtResult, dictResult] = await Promise.allSettled([
    (async () => {
      const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&dt=bd&dt=rm&q=${encodeURIComponent(word)}`;
      const res = await fetchWithTimeout(gUrl, 3200);
      if (!res.ok) return null;
      return res.json();
    })(),
    (async () => {
      const dUrl = `${dictUrl}/${encodeURIComponent(word)}`;
      const res = await fetchWithTimeout(dUrl, 3200);
      if (!res.ok) return null;
      return res.json();
    })()
  ]);

  if (gtResult.status === 'fulfilled' && gtResult.value) {
    const data = gtResult.value;
    const primary = (data[0] as Array<[string]> | undefined)
      ?.map((p) => p?.[0])
      .filter(Boolean)
      .join('')
      .trim();
    const gPhonetic = data[0]?.[1]?.[3] || data[0]?.[1]?.[2] || '';
    const gPos = data[1]?.[0]?.[0] || '';

    if (primary && primary.toLowerCase() !== word.toLowerCase()) {
      result.meaning = primary;
      result.source = 'google';
    }
    if (gPhonetic) {
      result.phonetic = String(gPhonetic).startsWith('/') ? String(gPhonetic) : `/${gPhonetic}/`;
    }
    if (gPos) {
      result.partOfSpeech = normalizePos(String(gPos), word);
    }
  }

  if (dictResult.status === 'fulfilled' && dictResult.value) {
    const data = dictResult.value;
    if (Array.isArray(data.entries) && data.entries.length > 0) {
      const first = data.entries[0];
      const ipa = first.pronunciations?.find((p: { type?: string; text?: string }) => p.type === 'ipa')?.text;
      if (ipa) result.phonetic = ipa;
      if (first.partOfSpeech && (!result.partOfSpeech || result.partOfSpeech === 'other')) {
        result.partOfSpeech = normalizePos(first.partOfSpeech, word);
      }
      const pronAudio = first.pronunciations?.find(
        (p: { audioUrl?: string; audio?: string }) => p.audioUrl || p.audio
      );
      const audio = pronAudio?.audioUrl || pronAudio?.audio;
      if (audio) result.audioUrl = audio;
    } else if (Array.isArray(data) && data.length > 0) {
      const firstEntry = data[0];
      const phonetic =
        firstEntry?.phonetic ||
        firstEntry?.phonetics?.find((p: { text?: string }) => p?.text)?.text;
      if (phonetic) result.phonetic = phonetic;
      const pos = firstEntry?.meanings?.[0]?.partOfSpeech;
      if (pos && (!result.partOfSpeech || result.partOfSpeech === 'other')) {
        result.partOfSpeech = normalizePos(pos, word);
      }
      const audio = firstEntry?.phonetics?.find((p: { audio?: string }) => p?.audio)?.audio;
      if (audio) result.audioUrl = audio;
    }
  }

  if (!result.meaning) {
    const fallback = await translateToVietnamese(word);
    if (fallback && fallback.toLowerCase() !== word.toLowerCase()) {
      result.meaning = fallback;
    }
  }

  if (word.includes(' ') && (!result.partOfSpeech || result.partOfSpeech === 'other')) {
    result.partOfSpeech = 'phrasal verb';
  }

  if (result.meaning || result.phonetic || result.partOfSpeech) {
    lookupCache.set(cacheKey, result);
  }

  return result;
}
