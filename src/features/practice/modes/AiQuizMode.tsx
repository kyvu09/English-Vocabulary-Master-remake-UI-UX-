import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from '@/lib/navigation';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Loader2,
  Settings,
  Sparkles,
  Volume2,
  XCircle,
  Zap
} from 'lucide-react';
import { generateAiQuestions, type AiQuizQuestion } from '@/lib/ai/gemini';
import { calcComboPoints } from '@/lib/firebase/userService';
import { soundEffects } from '@/lib/audio/soundEffects';
import { speakWord } from '@/lib/audio/speech';
import { cn } from '@/lib/utils/cn';
import type { AttemptAnswer, VocabularyWord } from '@/types/models';
import type { ModeFinishPayload } from './SrsFlashcardMode';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface AiQuizModeProps {
  words: VocabularyWord[];
  onFinish: (result: ModeFinishPayload) => void;
  onExit: () => void;
}

export function AiQuizMode({ words, onFinish, onExit }: AiQuizModeProps) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<AiQuizQuestion[]>([]);

  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [lastGained, setLastGained] = useState(0);

  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [answers, setAnswers] = useState<AttemptAnswer[]>([]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = await generateAiQuestions(words, words.length);
      setQuestions(qs);
    } catch (err) {
      setError((err as Error).message || 'Không thể khởi tạo AI Quiz.');
    } finally {
      setLoading(false);
    }
  }, [words]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const q = questions[index];
  const locked = selectedIdx !== null;

  const handleChoose = useCallback(
    (optIdx: number) => {
      if (!q || locked) return;
      const isCorrect = optIdx === q.correctOptionIndex;

      let nextCombo = 0;
      let gained = 0;
      if (isCorrect) {
        nextCombo = combo + 1;
        gained = calcComboPoints(nextCombo);
        soundEffects.playCorrect(nextCombo);
      } else {
        soundEffects.playWrong();
      }

      setSelectedIdx(optIdx);
      setLastGained(gained);
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
      setPoints((p) => p + gained);
      setAnswers((prev) => [
        ...prev,
        {
          wordId: q.wordId,
          english: q.word,
          meaning: q.meaning,
          userAnswer: q.options[optIdx] || '',
          correct: isCorrect
        }
      ]);
    },
    [q, locked, combo]
  );

  const handleNext = useCallback(() => {
    if (index + 1 >= questions.length) {
      onFinish({
        answers,
        correctAnswers: answers.filter((a) => a.correct).length,
        totalQuestions: questions.length,
        points,
        maxCombo
      });
      return;
    }
    setSelectedIdx(null);
    setLastGained(0);
    setIndex((i) => i + 1);
  }, [index, questions.length, answers, points, maxCombo, onFinish]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!q) return;
      if (!locked && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < q.options.length) handleChoose(idx);
      } else if (locked && e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [q, locked, handleChoose, handleNext]);

  if (loading) {
    return (
      <Card className="mx-auto max-w-xl p-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-500">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
        <h3 className="text-lg font-bold">Gemini AI đang soạn bộ câu hỏi...</h3>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Đang thiết kế {words.length} câu hỏi hoàn thành ngữ cảnh theo độ khó CEFR từ kho từ của bạn.
        </p>
      </Card>
    );
  }

  if (error || !q) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-bold">Không thể tạo câu hỏi AI</h3>
        <p className="text-sm text-muted-foreground">{error}</p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Button variant="outline" onClick={onExit}>
            <ArrowLeft className="h-4 w-4" /> Quay lại
          </Button>
          <Button variant="outline" onClick={() => navigate('/settings')}>
            <Settings className="h-4 w-4" /> Cấu hình Gemini Key
          </Button>
          <Button onClick={loadQuestions}>Thử lại</Button>
        </div>
      </Card>
    );
  }

  const progressPct = Math.round(((index + (locked ? 1 : 0)) / questions.length) * 100);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onExit}>
          <ArrowLeft className="h-4 w-4" /> Thoát
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant="warning" className="tabular-nums">
            <Zap className="h-3 w-3" /> x{combo}
          </Badge>
          <Badge variant="default" className="tabular-nums">
            <Award className="h-3 w-3" /> {points}đ
          </Badge>
          <span className="text-xs font-bold tabular-nums text-muted-foreground">
            {index + 1} / {questions.length}
          </span>
        </div>
      </div>

      <Progress value={progressPct} className="h-2" />

      <motion.div
        key={index}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Card>
          <CardContent className="p-4 sm:p-8 space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="default">
                <Sparkles className="h-3.5 w-3.5" /> AI Context Quiz (CEFR)
              </Badge>
              {locked && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => speakWord(q.word)}
                >
                  <Volume2 className="h-4 w-4 text-primary" /> Nghe "{q.word}"
                </Button>
              )}
            </div>

            <div className="rounded-2xl bg-secondary/50 p-4 sm:p-5 text-base sm:text-xl font-bold leading-relaxed text-foreground">
              {q.question}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {q.options.map((opt, i) => {
                const isSelected = selectedIdx === i;
                const isCorrectOpt = i === q.correctOptionIndex;
                const showCorrect = locked && isCorrectOpt;
                const showWrong = locked && isSelected && !isCorrectOpt;

                return (
                  <button
                    key={i}
                    type="button"
                    disabled={locked}
                    onClick={() => handleChoose(i)}
                    className={cn(
                      'flex items-center gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition-all cursor-pointer disabled:cursor-default',
                      !locked && 'border-border bg-background hover:border-primary hover:bg-primary/5',
                      showCorrect && 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
                      showWrong && 'border-destructive bg-destructive/12 text-destructive',
                      locked && !showCorrect && !showWrong && 'border-border bg-secondary/40 opacity-60'
                    )}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/25 font-mono text-xs font-bold">
                      {i + 1}
                    </span>
                    <span className="flex-1">{opt}</span>
                    {showCorrect && <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />}
                    {showWrong && <XCircle className="h-4.5 w-4.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {locked && (
              <div className="space-y-4 border-t border-border pt-4">
                <div className="rounded-2xl border border-border bg-secondary/40 p-4 text-sm space-y-1.5">
                  <div className="font-bold">
                    {selectedIdx === q.correctOptionIndex ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Chính xác! +{lastGained}đ (Combo x{combo})
                      </span>
                    ) : (
                      <span className="text-destructive">
                        Chưa chính xác · Từ mục tiêu: {q.word} ({q.meaning})
                      </span>
                    )}
                  </div>
                  <p className="text-muted-foreground leading-relaxed">{q.explanation}</p>
                </div>

                <div className="flex justify-end">
                  <Button onClick={handleNext} className="w-full sm:w-auto">
                    {index + 1 >= questions.length ? 'Xem tổng kết' : 'Câu tiếp theo'}{' '}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
