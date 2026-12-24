import { useSettingsStore } from '@/features/settings/settingsStore';
import { getWordEnglish } from '@/lib/utils/text';
import type { VocabularyWord } from '@/types/models';

export interface AiQuizQuestion {
  wordId: string;
  word: string;
  meaning: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

export function getEffectiveGeminiApiKey(): string {
  const custom = useSettingsStore.getState().customGeminiKey?.trim();
  if (custom) return custom;
  return (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
}

export async function generateAiQuestions(
  words: VocabularyWord[],
  count: number
): Promise<AiQuizQuestion[]> {
  const apiKey = getEffectiveGeminiApiKey();

  if (!apiKey) {
    throw new Error(
      'Chưa cấu hình Gemini API Key. Hãy nhập khóa miễn phí từ Google AI Studio trong trang Cài đặt hoặc biến VITE_GEMINI_API_KEY.'
    );
  }

  if (apiKey.startsWith('AQ.') || (!apiKey.startsWith('AIzaSy') && apiKey.length < 30)) {
    throw new Error(
      "Khóa Gemini API không đúng định dạng Google AI Studio (khóa hợp lệ bắt đầu bằng 'AIzaSy...'). Hãy cập nhật lại trong trang Cài đặt."
    );
  }

  const vocabList = words
    .map(
      (w, idx) =>
        `${idx + 1}. English: "${getWordEnglish(w)}", Meaning: "${w.meaning}", POS: "${w.partOfSpeech || 'other'}"`
    )
    .join('\n');

  const promptText = `Bạn là trợ lý AI dạy Tiếng Anh xuất sắc. Hãy tạo ra đúng ${count} câu hỏi trắc nghiệm tiếng Anh (Multiple Choice Questions) dạng trắc nghiệm 4 lựa chọn (A, B, C, D) cho người Việt học tiếng Anh.
Các từ vựng mục tiêu cần kiểm tra PHẢI được chọn từ danh sách sau:
${vocabList}

YÊU CẦU:
1. Mỗi câu hỏi chỉ được kiểm tra đúng một từ vựng mục tiêu trong danh sách trên.
2. Cấu trúc câu hỏi:
- Chỉ sử dụng dạng hoàn thành câu với chỗ trống (____).
- Độ khó của câu tương ứng độ khó CEFR của từ vựng.
3. Cung cấp chính xác 4 phương án lựa chọn trong mảng "options" (ví dụ: ["A. ...", "B. ...", "C. ...", "D. ..."]).
4. Cung cấp "correctOptionIndex" là chỉ số (0, 1, 2, hoặc 3) của phương án đúng.
5. Cung cấp "explanation" là lời giải thích ngắn gọn bằng Tiếng Việt tại sao phương án đó đúng và dịch nghĩa câu.

Bắt buộc trả về kết quả khớp đúng Schema JSON.`;

  const candidateModels = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  const maxRetries = 2;
  let lastError: Error | null = null;

  for (const model of candidateModels) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: promptText }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                responseSchema: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      word: { type: 'STRING' },
                      question: { type: 'STRING' },
                      options: { type: 'ARRAY', items: { type: 'STRING' } },
                      correctOptionIndex: { type: 'INTEGER' },
                      explanation: { type: 'STRING' }
                    },
                    required: ['word', 'question', 'options', 'correctOptionIndex', 'explanation']
                  }
                }
              }
            })
          }
        );

        if (!res.ok) {
          const errText = await res.text();
          if (res.status === 401 || res.status === 403) {
            throw new Error(
              `Lỗi xác thực Gemini API (${res.status}). Hãy kiểm tra lại API Key trong trang Cài đặt.`
            );
          }
          if (res.status === 404) {
            lastError = new Error(`Model ${model} không khả dụng.`);
            break;
          }
          if (res.status === 503 && attempt < maxRetries - 1) {
            await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
            continue;
          }
          throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 160)}`);
        }

        const data = await res.json();
        const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!candidateText) {
          throw new Error('Không nhận được dữ liệu hợp lệ từ Gemini AI.');
        }

        const parsed = JSON.parse(candidateText) as Array<{
          word: string;
          question: string;
          options: string[];
          correctOptionIndex: number;
          explanation: string;
        }>;

        return parsed.map((q) => {
          const matched = words.find(
            (w) => getWordEnglish(w).toLowerCase() === String(q.word || '').toLowerCase()
          );
          const fallbackWord = matched || words[0];
          return {
            wordId: fallbackWord.id,
            word: q.word || getWordEnglish(fallbackWord),
            meaning: fallbackWord.meaning,
            question: q.question,
            options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
            correctOptionIndex: Math.min(3, Math.max(0, Number(q.correctOptionIndex) || 0)),
            explanation: q.explanation || ''
          };
        });
      } catch (err) {
        lastError = err as Error;
        if (
          lastError.message.includes('401') ||
          lastError.message.includes('403') ||
          lastError.message.includes('API Key')
        ) {
          throw lastError;
        }
      }
    }
  }

  throw lastError || new Error('Không thể khởi tạo câu hỏi từ Gemini AI.');
}
