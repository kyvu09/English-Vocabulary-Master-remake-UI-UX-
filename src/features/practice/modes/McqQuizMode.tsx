import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Volume2,
  VolumeX,
  XCircle,
  Zap
} from 'lucide-react';
import { buildMcqOptions } from '../practiceUtils';
import { calcComboPoints } from '@/lib/firebase/userService';
import { soundEffects } from '@/lib/audio/soundEffects';
import { speakWord, stopSpeaking } from '@/lib/audio/speech';
import { getPosLabel, getWordEnglish } from '@/lib/utils/text';
import { cn } from '@/lib/utils/cn';
import { useSettingsStore } from '@/features/settings/settingsStore';
import type { AttemptAnswer, PracticeDirection, VocabularyWord } from '@/types/models';
import type { ModeFinishPayload } from './SrsFlashcardMode';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface McqQuizModeProps {
  words: VocabularyWord[];
  allWords: VocabularyWord[];
  direction: PracticeDirection;
  timePerQuestion: number;
  onFinish: (result: ModeFinishPayload) => void;
  onExit: () => void;
}

export function McqQuizMode({
  words,
  allWords,
  direction,
  timePerQuestion,
  onFinish,
  onExit
}: McqQuizModeProps) {
  const autoSpeak = useSettingsStore((s) => s.autoSpeak);
  const setAutoSpeak = useSettingsStore((s) => s.setAutoSpeak);

  const questions = useMemo(
    () =>
      words.map((word) => {
        const dir: 'en-vi' | 'vi-en' =
          direction === 'en-vi' || direction === 'vi-en'
            ? direction
            : Math.random() < 0.5
              ? 'en-vi'
              : 'vi-en';
        return {
          word,
          dir,
          options: buildMcqOptions(word, allWords, dir)
        };
      }),
    [words, allWords, direction]
  );

  const [index, setIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(timePerQuestion);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [lastGained, setLastGained] = useState(0);

  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [answers, setAnswers] = useState<AttemptAnswer[]>([]);

  const questionStartRef = useRef<number>(Date.now());
  const locked = selectedIdx !== null || timedOut;

  const q = questions[index];
  const english = getWordEnglish(q?.word);

  // Reset per-question timer & auto speak
  useEffect(() => {
    if (!q) return;
    setTimeLeft(timePerQuestion);
    setSelectedIdx(null);
    setTimedOut(false);
    setLastGained(0);
    questionStartRef.current = Date.now();

    if (q.dir === 'en-vi' && autoSpeak) {
      speakWord(english, { audioUrl: q.word.audioUrl });
    }
    return () => stopSpeaking();
  }, [index, q, timePerQuestion, autoSpeak, english]);

  const recordOutcome = useCallback(
    (optionIndex: number | null, isTimeout = false) => {
      if (!q || locked) return;
      const elapsedSec = Number(((Date.now() - questionStartRef.current) / 1000).toFixed(2));
      const chosen = optionIndex !== null ? q.options[optionIndex] : null;
      const isCorrect = Boolean(chosen?.isCorrect);

      let nextCombo = 0;
      let gained = 0;
      if (isCorrect) {
        nextCombo = combo + 1;
        gained = calcComboPoints(nextCombo);
        soundEffects.playCorrect(nextCombo);
      } else {
        soundEffects.playWrong();
      }

      if (q.dir === 'vi-en' && autoSpeak) {
        speakWord(english, { audioUrl: q.word.audioUrl });
      }

      setSelectedIdx(optionIndex);
      setTimedOut(isTimeout);
      setLastGained(gained);
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
      setPoints((p) => p + gained);
      setAnswers((prev) => [
        ...prev,
        {
          wordId: q.word.id,
          english,
          meaning: q.word.meaning,
          userAnswer: isTimeout ? '(Hết giờ)' : chosen?.label || '',
          correct: isCorrect,
          responseSec: elapsedSec
        }
      ]);
    },
    [q, locked, combo, autoSpeak, english]
  );

  // Countdown tick
  useEffect(() => {
    if (locked || !q) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        const next = Number(Math.max(0, prev - 0.1).toFixed(1));
        if (next > 0 && next <= 3 && Math.abs(next - Math.round(next)) < 0.05) {
          soundEffects.playTick();
        }
        if (next <= 0) {
          clearInterval(interval);
          recordOutcome(null, true);
        }
        return next;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [locked, q, recordOutcome]);

  const handleNext = useCallback(() => {
    if (index + 1 >= questions.length) {
      const avgResponseSec = answers.length
        ? Number(
            (
              answers.reduce((acc, a) => acc + (a.responseSec || 0), 0) / answers.length
            ).toFixed(2)
          )
        : 0;
      onFinish({
        answers,
        correctAnswers: answers.filter((a) => a.correct).length,
        totalQuestions: questions.length,
        points,
        maxCombo,
        avgResponseSec
      });
      return;
    }
    setIndex((i) => i + 1);
  }, [index, questions.length, answers, points, maxCombo, onFinish]);

  // Keyboard shortcuts: 1-4 choose, Enter next, Space speak
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!q) return;
      if (e.code === 'Space') {
        e.preventDefault();
        speakWord(english, { audioUrl: q.word.audioUrl });
        return;
      }
      if (!locked && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < q.options.length) {
          recordOutcome(idx, false);
        }
        return;
      }
      if (locked && e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [q, locked, english, recordOutcome, handleNext]);

  if (!q) return null;

  const timerPct = Math.round((timeLeft / timePerQuestion) * 100);
  const isDangerTime = timeLeft <= 3;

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
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setAutoSpeak(!autoSpeak)}
            title={autoSpeak ? 'Tắt tự động phát âm' : 'Bật tự động phát âm'}
          >
            {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-muted-foreground" />}
          </Button>
          <span className="text-xs font-bold tabular-nums text-muted-foreground">
            {index + 1} / {questions.length}
          </span>
        </div>
      </div>

      {/* Countdown bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
          <span className={cn('flex items-center gap-1', isDangerTime ? 'text-destructive' : 'text-muted-foreground')}>
            <Clock className="h-3.5 w-3.5" /> {timeLeft.toFixed(1)}s
          </span>
          <span className="hidden sm:inline text-muted-foreground">Phím tắt: 1–4 chọn · Space nghe · Enter tiếp</span>
        </div>
        <Progress
          value={timerPct}
          className="h-2"
          indicatorClassName={cn(isDangerTime && 'bg-destructive')}
        />
      </div>

      <motion.div
        key={q.word.id + index}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
      >
        <Card>
          <CardContent className="p-4 sm:p-8 space-y-5 sm:space-y-6">
            <div className="flex items-center justify-between">
              <Badge variant="secondary">
                {q.dir === 'en-vi' ? 'Chọn nghĩa tiếng Việt' : 'Chọn từ tiếng Anh'}
              </Badge>
              {(q.dir === 'en-vi' || locked) && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => speakWord(english, { audioUrl: q.word.audioUrl })}
                  aria-label="Nghe phát âm"
                >
                  <Volume2 className="h-5 w-5 text-primary" />
                </Button>
              )}
            </div>

            <div className="py-2 sm:py-3 text-center space-y-1.5">
              <div className="text-2xl sm:text-4xl font-extrabold text-foreground break-words">
                {q.dir === 'en-vi' ? english : q.word.meaning}
              </div>
              {q.dir === 'en-vi' && q.word.phonetic && (
                <div className="font-mono text-sm text-muted-foreground">{q.word.phonetic}</div>
              )}
              {q.word.partOfSpeech && (
                <Badge variant="outline">{getPosLabel(q.word.partOfSpeech)}</Badge>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {q.options.map((opt, i) => {
                const isSelected = selectedIdx === i;
                const showCorrect = locked && opt.isCorrect;
                const showWrong = locked && isSelected && !opt.isCorrect;

                return (
                  <button
                    key={i}
                    type="button"
                    disabled={locked}
                    onClick={() => recordOutcome(i, false)}
                    className={cn(
                      'flex items-center gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition-all cursor-pointer disabled:cursor-default',
                      !locked && 'border-border bg-background hover:border-primary hover:bg-primary/5 active:scale-[0.99]',
                      showCorrect && 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
                      showWrong && 'border-destructive bg-destructive/12 text-destructive',
                      locked && !showCorrect && !showWrong && 'border-border bg-secondary/40 opacity-60'
                    )}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/25 font-mono text-xs font-bold">
                      {i + 1}
                    </span>
                    <span className="flex-1 leading-snug">{opt.label}</span>
                    {showCorrect && <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />}
                    {showWrong && <XCircle className="h-4.5 w-4.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {locked && (
              <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm font-bold">
                  {selectedIdx !== null && q.options[selectedIdx]?.isCorrect ? (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Chính xác! +{lastGained}đ (Combo x{combo})
                    </span>
                  ) : timedOut ? (
                    <span className="text-destructive">Hết thời gian! Mất combo.</span>
                  ) : (
                    <span className="text-destructive">Chưa đúng! Mất combo.</span>
                  )}
                </div>
                <Button onClick={handleNext} className="w-full sm:w-auto">
                  {index + 1 >= questions.length ? 'Xem tổng kết' : 'Câu tiếp theo'}{' '}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
