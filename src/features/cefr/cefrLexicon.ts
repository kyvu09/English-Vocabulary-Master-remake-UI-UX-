import type { CefrLevel } from '@/types/models';

type KnownCefr = Exclude<CefrLevel, 'UNKNOWN'>;

/**
 * Lightweight offline starter lookup for unambiguous core vocabulary
 * + morphological lemmatization. All remaining words, multi-word phrases,
 * and polysemous words are classified by Gemini AI using their exact
 * Vietnamese meaning & part of speech for word-sense accuracy.
 */
const STARTER_TIERS: Record<KnownCefr, readonly string[]> = {
  A1: [
    'book', 'water', 'family', 'eat', 'drink', 'house', 'school', 'friend',
    'time', 'day', 'night', 'work', 'study', 'read', 'write', 'speak',
    'listen', 'walk', 'run', 'sleep', 'happy', 'good', 'bad', 'big',
    'small', 'new', 'old', 'food', 'mother', 'father', 'child', 'teacher',
    'student', 'city', 'car', 'bus', 'train', 'morning', 'evening', 'today'
  ],
  A2: [
    'appointment', 'journey', 'healthy', 'weather', 'holiday', 'hobby',
    'neighbor', 'neighbour', 'advice', 'borrow', 'cancel', 'celebrate',
    'comfortable', 'concert', 'customer', 'describe', 'explain', 'foreign',
    'furniture', 'guest', 'include', 'invite', 'luggage', 'medicine',
    'message', 'opinion', 'passenger', 'popular', 'prepare', 'repair'
  ],
  B1: [
    'experience', 'environment', 'improve', 'achieve', 'advantage', 'affect',
    'ambition', 'announce', 'apologize', 'application', 'arrange', 'attitude',
    'available', 'behavior', 'behaviour', 'benefit', 'challenge', 'communicate',
    'community', 'compare', 'compete', 'concentrate', 'confident', 'confirm',
    'connect', 'consider', 'creative', 'decision', 'deliver', 'develop'
  ],
  B2: [
    'significant', 'approach', 'evaluate', 'accurate', 'acknowledge', 'acquire',
    'adequate', 'advocate', 'allocate', 'alternative', 'ambiguous', 'analyze',
    'analyse', 'anticipate', 'apparent', 'appreciate', 'appropriate', 'assess',
    'assumption', 'authority', 'circumstance', 'coherent', 'collaborate',
    'commit', 'comprehensive', 'consequence', 'consistent', 'constitute',
    'controversial', 'crucial'
  ],
  C1: [
    'substantial', 'sophisticated', 'compelling', 'abstract', 'accumulate',
    'adhere', 'alleviate', 'allocate', 'ambivalent', 'analogous', 'arbitrary',
    'articulate', 'ascertain', 'attribute', 'autonomous', 'catalyst',
    'complement', 'conceive', 'conducive', 'consolidate', 'contemplate',
    'corroborate', 'detrimental', 'diminish', 'discrepancy', 'eloquent',
    'empirical', 'encompass', 'fluctuate', 'pragmatic'
  ],
  C2: [
    'ubiquitous', 'notwithstanding', 'exacerbate', 'aberration', 'alacrity',
    'ameliorate', 'anachronism', 'antithesis', 'apocryphal', 'assiduous',
    'cacophony', 'capricious', 'circumlocution', 'cogent', 'commensurate',
    'conundrum', 'dearth', 'dichotomy', 'disparate', 'ebullient', 'ephemeral',
    'equivocal', 'esoteric', 'fastidious', 'idiosyncratic', 'ineffable',
    'magnanimous', 'obfuscate', 'perspicacious', 'sycophant'
  ]
};

let cachedMap: Map<string, KnownCefr> | null = null;

function getLexiconMap(): Map<string, KnownCefr> {
  if (cachedMap) return cachedMap;
  const map = new Map<string, KnownCefr>();
  const order: KnownCefr[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  for (const level of order) {
    for (const token of STARTER_TIERS[level]) {
      if (!map.has(token)) {
        map.set(token, level);
      }
    }
  }
  cachedMap = map;
  return map;
}

const IRREGULAR_LEMMAS: Record<string, string> = {
  children: 'child',
  went: 'go',
  wrote: 'write',
  written: 'write',
  spoke: 'speak',
  spoken: 'speak',
  ate: 'eat',
  eaten: 'eat',
  drank: 'drink',
  drunk: 'drink',
  ran: 'run',
  slept: 'sleep'
};

function candidateLemmas(word: string): string[] {
  const candidates = [word];
  if (IRREGULAR_LEMMAS[word]) candidates.push(IRREGULAR_LEMMAS[word]);

  if (word.endsWith('ies') && word.length > 4) {
    candidates.push(word.slice(0, -3) + 'y');
  }
  if (word.endsWith('ied') && word.length > 4) {
    candidates.push(word.slice(0, -3) + 'y');
  }
  if (word.endsWith('es') && word.length > 3) {
    candidates.push(word.slice(0, -2));
  }
  if (word.endsWith('s') && word.length > 3 && !word.endsWith('ss')) {
    candidates.push(word.slice(0, -1));
  }
  if (word.endsWith('ed') && word.length > 4) {
    candidates.push(word.slice(0, -2));
    candidates.push(word.slice(0, -1));
  }
  if (word.endsWith('ing') && word.length > 5) {
    candidates.push(word.slice(0, -3));
    candidates.push(word.slice(0, -3) + 'e');
  }
  return candidates;
}

/**
 * Fast offline starter lookup for core single words.
 * Returns null for phrases or words outside the starter set so Gemini AI
 * can classify them using full meaning + part-of-speech context.
 */
export function lookupLocalCefr(rawEnglish: string): KnownCefr | null {
  const clean = String(rawEnglish || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, '')
    .trim();

  if (!clean || clean.includes(' ')) return null;

  const map = getLexiconMap();
  for (const cand of candidateLemmas(clean)) {
    const found = map.get(cand);
    if (found) return found;
  }
  return null;
}
