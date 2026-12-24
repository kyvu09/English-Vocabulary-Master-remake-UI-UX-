import { getEffectiveGeminiApiKey } from '@/lib/ai/gemini';
import { getWordEnglish } from '@/lib/utils/text';
import { lookupLocalCefr } from './cefrLexicon';
import { normalizeCefrLevel } from './cefrUtils';
import type { CefrLevel, CefrSource, VocabularyWord } from '@/types/models';

export interface CefrClassificationProposal {
  wordId: string;
  english: string;
  meaning: string;
  partOfSpeech: string;
  cefrLevel: CefrLevel;
  cefrSource: CefrSource;
  cefrConfidence: number;
}

export interface ClassifyProgress {
  processed: number;
  total: number;
  stage: 'lexicon' | 'ai' | 'done';
  message: string;
}

const CONFIDENCE_THRESHOLD = 0.65;
const AI_BATCH_SIZE = 35;

async function classifyBatchWithGemini(
  batch: VocabularyWord[],
  apiKey: string
): Promise<Map<string, { level: CefrLevel; confidence: number }>> {
  const payloadList = batch.map((w) => ({
    id: w.id,
    word: getWordEnglish(w),
    pos: w.partOfSpeech || 'other',
    meaning: w.meaning
  }));

  const prompt = `Bạn là chuyên gia ngôn ngữ học Tiếng Anh theo chuẩn khung tham chiếu Châu Âu CEFR (English Vocabulary Profile / Oxford 3000 & 5000).
Hãy phân loại trình độ CEFR (A1, A2, B1, B2, C1, C2, hoặc UNKNOWN nếu không chắc chắn) cho danh sách từ vựng sau.

QUY TẮC QUAN TRỌNG:
1. BẮT BUỘC xét cả từ tiếng Anh ("word"), loại từ ("pos") VÀ nghĩa tiếng Việt ("meaning") để phân loại đúng theo NGHĨA CỤ THỂ (word sense), không đánh giá cảm tính hay chỉ nhìn từ đơn lẻ.
   Ví dụ: "run" nghĩa "chạy" -> A1, nhưng "run" nghĩa "điều hành công ty" -> B2.
2. Các cấp độ:
   - A1: Cơ bản hằng ngày (book, water, family, eat)
   - A2: Giao tiếp quen thuộc (appointment, journey, healthy)
   - B1: Giao tiếp độc lập học tập/công việc (experience, environment, improve)
   - B2: Ý tưởng phức tạp, trừu tượng (significant, approach, evaluate)
   - C1: Học thuật, linh hoạt (substantial, sophisticated, compelling)
   - C2: Thành thạo, tinh tế (ubiquitous, notwithstanding, exacerbate)
   - UNKNOWN: Tên riêng, từ viết tắt nội bộ, hoặc không đủ ngữ cảnh.
3. Trả về "confidence" từ 0.0 đến 1.0 thể hiện độ chắc chắn.
4. Giữ nguyên chính xác "id" của từng từ.

Danh sách cần phân loại:
${JSON.stringify(payloadList)}`;

  const candidateModels = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  let lastError: Error | null = null;

  for (const model of candidateModels) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    id: { type: 'STRING' },
                    level: {
                      type: 'STRING',
                      enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'UNKNOWN']
                    },
                    confidence: { type: 'NUMBER' }
                  },
                  required: ['id', 'level', 'confidence']
                }
              }
            }
          })
        }
      );

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error(
            `Lỗi xác thực Gemini API (${res.status}). Hãy kiểm tra lại API Key trong trang Cài đặt.`
          );
        }
        if (res.status === 404) {
          lastError = new Error(`Model ${model} không khả dụng.`);
          continue;
        }
        throw new Error(`Gemini API lỗi (${res.status})`);
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Gemini không trả về kết quả hợp lệ.');

      const parsed = JSON.parse(text) as Array<{
        id: string;
        level: string;
        confidence: number;
      }>;

      const map = new Map<string, { level: CefrLevel; confidence: number }>();
      for (const row of parsed) {
        const conf = Math.min(1, Math.max(0, Number(row.confidence) || 0));
        const rawLevel = normalizeCefrLevel(row.level);
        const level: CefrLevel = conf < CONFIDENCE_THRESHOLD ? 'UNKNOWN' : rawLevel;
        map.set(row.id, { level, confidence: Number(conf.toFixed(2)) });
      }
      return map;
    } catch (err) {
      lastError = err as Error;
      if (lastError.message.includes('401') || lastError.message.includes('403')) {
        throw lastError;
      }
    }
  }

  throw lastError || new Error('Không thể kết nối Gemini AI để phân loại CEFR.');
}

/**
 * Runs 2-layer hybrid CEFR classification:
 * Layer 1: Offline core starter lookup (instant, 0ms)
 * Layer 2: Gemini AI word-sense batch classification (35 words/request)
 * Respects manually curated words (`cefrSource === 'manual'`).
 */
export async function runHybridCefrClassification(
  targetWords: VocabularyWord[],
  options: {
    useAi: boolean;
    onProgress?: (progress: ClassifyProgress) => void;
  }
): Promise<{
  proposals: CefrClassificationProposal[];
  aiWarning?: string;
}> {
  const total = targetWords.length;
  const proposals: CefrClassificationProposal[] = [];
  const needAi: VocabularyWord[] = [];

  options.onProgress?.({
    processed: 0,
    total,
    stage: 'lexicon',
    message: 'Đang đối chiếu bộ từ vựng CEFR chuẩn...'
  });

  // Layer 1: Offline starter lookup
  for (const w of targetWords) {
    const english = getWordEnglish(w);
    const localHit = lookupLocalCefr(english);
    if (localHit) {
      proposals.push({
        wordId: w.id,
        english,
        meaning: w.meaning,
        partOfSpeech: w.partOfSpeech || '',
        cefrLevel: localHit,
        cefrSource: 'lexicon',
        cefrConfidence: 0.95
      });
    } else {
      needAi.push(w);
    }
  }

  let processed = proposals.length;
  let aiWarning: string | undefined;

  // Layer 2: Gemini AI word-sense classification
  if (needAi.length > 0 && options.useAi) {
    const apiKey = getEffectiveGeminiApiKey();
    if (!apiKey) {
      aiWarning =
        'Chưa có Gemini API Key nên các từ ngoài bộ cơ bản tạm để "Chưa phân loại". Bạn có thể thêm key miễn phí trong Cài đặt.';
      for (const w of needAi) {
        proposals.push({
          wordId: w.id,
          english: getWordEnglish(w),
          meaning: w.meaning,
          partOfSpeech: w.partOfSpeech || '',
          cefrLevel: 'UNKNOWN',
          cefrSource: 'lexicon',
          cefrConfidence: 0
        });
      }
    } else {
      for (let i = 0; i < needAi.length; i += AI_BATCH_SIZE) {
        const chunk = needAi.slice(i, i + AI_BATCH_SIZE);
        options.onProgress?.({
          processed,
          total,
          stage: 'ai',
          message: `Gemini AI đang phân tích ngữ cảnh & nghĩa (${Math.min(processed + chunk.length, total)}/${total} từ)...`
        });

        try {
          const batchResult = await classifyBatchWithGemini(chunk, apiKey);
          for (const w of chunk) {
            const match = batchResult.get(w.id);
            proposals.push({
              wordId: w.id,
              english: getWordEnglish(w),
              meaning: w.meaning,
              partOfSpeech: w.partOfSpeech || '',
              cefrLevel: match?.level ?? 'UNKNOWN',
              cefrSource: 'ai',
              cefrConfidence: match?.confidence ?? 0
            });
          }
        } catch (err) {
          aiWarning = (err as Error).message;
          for (const w of chunk) {
            proposals.push({
              wordId: w.id,
              english: getWordEnglish(w),
              meaning: w.meaning,
              partOfSpeech: w.partOfSpeech || '',
              cefrLevel: 'UNKNOWN',
              cefrSource: 'ai',
              cefrConfidence: 0
            });
          }
          // Stop further AI batches if auth failed
          if (aiWarning.includes('401') || aiWarning.includes('403')) {
            const rest = needAi.slice(i + AI_BATCH_SIZE);
            for (const w of rest) {
              proposals.push({
                wordId: w.id,
                english: getWordEnglish(w),
                meaning: w.meaning,
                partOfSpeech: w.partOfSpeech || '',
                cefrLevel: 'UNKNOWN',
                cefrSource: 'ai',
                cefrConfidence: 0
              });
            }
            break;
          }
        }

        processed += chunk.length;
      }
    }
  } else {
    for (const w of needAi) {
      proposals.push({
        wordId: w.id,
        english: getWordEnglish(w),
        meaning: w.meaning,
        partOfSpeech: w.partOfSpeech || '',
        cefrLevel: 'UNKNOWN',
        cefrSource: 'lexicon',
        cefrConfidence: 0
      });
    }
  }

  options.onProgress?.({
    processed: total,
    total,
    stage: 'done',
    message: 'Hoàn tất phân loại! Hãy kiểm tra trước khi lưu.'
  });

  return { proposals, aiWarning };
}
