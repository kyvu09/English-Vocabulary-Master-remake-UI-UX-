import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Headphones,
  Lightbulb,
  Volume2,
  XCircle,
  Zap
} from 'lucide-react';
import { calcComboPoints } from '@/lib/firebase/userService';
import { soundEffects } from '@/lib/audio/soundEffects';
import { speakWord, stopSpeaking } from '@/lib/audio/speech';
import { getWordEnglish, normalizeText } from '@/lib/utils/text';
import type { AttemptAnswer, VocabularyWord } from '@/types/models';
import type { ModeFinishPayload } from './SrsFlashcardMode';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface ListeningModeProps {
  words: VocabularyWord[];
  onFinish: (result: ModeFinishPayload) => void;
  onExit: () => void;
}

export function ListeningMode({ words, onFinish, onExit }: ListeningModeProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [speed, setSpeed] = useState<number>(0.9);
  const [hintLevel, setHintLevel] = useState(0);
  const [checked, setChecked] = useState<{ isCorrect: boolean; gained: number } | null>(null);

  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [answers, setAnswers] = useState<AttemptAnswer[]>([]);

  const current = words[index];
  const english = getWordEnglish(current);

  useEffect(() => {
    if (!current) return;
    setTyped('');
    setHintLevel(0);
    setChecked(null);
    setTimeout(() => inputRef.current?.focus(), 100);
    const t = setTimeout(() => {
      speakWord(english, { audioUrl: current.audioUrl, rate: speed });
    }, 280);
    return () => {
      clearTimeout(t);
      stopSpeaking();
    };
  }, [index, current, english, speed]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return;

    if (checked) {
      handleNext();
      return;
    }

    const userVal = typed.trim();
    if (!userVal) return;

    const isCorrect = normalizeText(userVal) === normalizeText(english);
    let nextCombo = 0;
    let gained = 0;
    if (isCorrect) {
      nextCombo = combo + 1;
      gained = calcComboPoints(nextCombo);
      soundEffects.playCorrect(nextCombo);
    } else {
      soundEffects.playWrong();
    }

    setCombo(nextCombo);
    setMaxCombo((m) => Math.max(m, nextCombo));
    setPoints((p) => p + gained);
    setAnswers((prev) => [
      ...prev,
      {
        wordId: current.id,
        english,
        meaning: current.meaning,
        userAnswer: userVal,
        correct: isCorrect
      }
    ]);
    setChecked({ isCorrect, gained });
  };

  const handleNext = () => {
    if (index + 1 >= words.length) {
      onFinish({
        answers,
        correctAnswers: answers.filter((a) => a.correct).length,
        totalQuestions: words.length,
        points,
        maxCombo
      });
      return;
    }
    setIndex((i) => i + 1);
  };

  if (!current) return null;

  const maskedHint =
    hintLevel > 0
      ? english
          .split('')
          .map((ch, i) => (ch === ' ' || i < hintLevel ? ch : '_'))
          .join(' ')
      : '';

  const progressPct = Math.round(((index + (checked ? 1 : 0)) / words.length) * 100);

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
            {index + 1} / {words.length}
          </span>
        </div>
      </div>

      <Progress value={progressPct} className="h-2" />

      <motion.div
        key={current.id + index}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Card>
          <CardContent className="p-4 sm:p-8 space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="purple">
                <Headphones className="h-3.5 w-3.5" /> Nghe & Gõ chính tả
              </Badge>
              <div className="flex items-center gap-1">
                {[0.7, 0.9, 1.0].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setSpeed(r);
                      speakWord(english, { audioUrl: current.audioUrl, rate: r });
                    }}
                    className={`rounded-md border px-2 py-1 font-mono text-xs font-semibold cursor-pointer ${
                      speed === r
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <Button
                type="button"
                size="lg"
                className="h-14 rounded-2xl px-8 text-base shadow-md"
                onClick={() => speakWord(english, { audioUrl: current.audioUrl, rate: speed })}
              >
                <Volume2 className="h-5 w-5" /> Nghe lại phát âm
              </Button>
              <p className="text-xs text-muted-foreground">
                Nghĩa gợi ý: <strong className="text-foreground">{current.meaning}</strong>
              </p>
              {maskedHint && !checked && (
                <div className="rounded-xl bg-secondary px-4 py-1.5 font-mono text-sm font-bold tracking-widest text-primary">
                  {maskedHint}
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex gap-2">
                <Input
                  ref={inputRef}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  disabled={Boolean(checked)}
                  placeholder="Gõ từ tiếng Anh bạn nghe được..."
                  className="h-12 text-base"
                  autoComplete="off"
                  spellCheck={false}
                />
                {!checked && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-12 shrink-0 px-3 sm:px-4"
                    onClick={() => setHintLevel((h) => Math.min(english.length - 1, h + 1))}
                    title="Gợi ý thêm 1 chữ cái"
                  >
                    <Lightbulb className="h-4 w-4 text-amber-500" /> Gợi ý
                  </Button>
                )}
              </div>

              {checked && (
                <div
                  className={
                    checked.isCorrect
                      ? 'flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300'
                      : 'flex items-start gap-2.5 rounded-2xl border border-destructive/35 bg-destructive/10 p-4 text-sm text-destructive'
                  }
                >
                  {checked.isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">
                      {checked.isCorrect
                        ? `Chính xác! +${checked.gained}đ (Combo x${combo})`
                        : 'Chưa đúng chính tả · Mất combo'}
                    </div>
                    <div className="mt-0.5 text-foreground">
                      <strong>{english}</strong>{' '}
                      {current.phonetic && (
                        <span className="font-mono text-xs text-muted-foreground">
                          {current.phonetic}
                        </span>
                      )}{' '}
                      — {current.meaning}
                    </div>
                  </div>
                </div>
              )}

              <Button type="submit" size="lg" className="w-full">
                {checked ? (
                  <>
                    {index + 1 >= words.length ? 'Xem tổng kết' : 'Câu tiếp theo'}{' '}
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Kiểm tra <span className="hidden sm:inline">(Enter)</span>
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
