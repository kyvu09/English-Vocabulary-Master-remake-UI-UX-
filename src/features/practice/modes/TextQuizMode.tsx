import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Volume2,
  XCircle,
  Zap
} from 'lucide-react';
import { calcComboPoints } from '@/lib/firebase/userService';
import { soundEffects } from '@/lib/audio/soundEffects';
import { speakWord, stopSpeaking } from '@/lib/audio/speech';
import { getPosLabel, getWordEnglish, isMeaningMatch, normalizeText } from '@/lib/utils/text';
import { useSettingsStore } from '@/features/settings/settingsStore';
import type { AttemptAnswer, PracticeDirection, VocabularyWord } from '@/types/models';
import type { ModeFinishPayload } from './SrsFlashcardMode';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface TextQuizModeProps {
  words: VocabularyWord[];
  direction: PracticeDirection;
  onFinish: (result: ModeFinishPayload) => void;
  onExit: () => void;
}

export function TextQuizMode({ words, direction, onFinish, onExit }: TextQuizModeProps) {
  const autoSpeak = useSettingsStore((s) => s.autoSpeak);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const directions = useMemo(
    () =>
      words.map<'en-vi' | 'vi-en'>(() =>
        direction === 'en-vi' || direction === 'vi-en'
          ? direction
          : Math.random() < 0.5
            ? 'en-vi'
            : 'vi-en'
      ),
    [words, direction]
  );

  const [index, setIndex] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [checked, setChecked] = useState<{
    isCorrect: boolean;
    gained: number;
    expected: string;
  } | null>(null);

  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [answers, setAnswers] = useState<AttemptAnswer[]>([]);

  const current = words[index];
  const dir = directions[index] || 'en-vi';
  const english = getWordEnglish(current);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 80);
    if (current && dir === 'en-vi' && autoSpeak) {
      speakWord(english, { audioUrl: current.audioUrl });
    }
    return () => stopSpeaking();
  }, [current, dir, english, autoSpeak]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return;

    if (checked) {
      handleNext();
      return;
    }

    const userVal = answerText.trim();
    if (!userVal) return;

    const isCorrect =
      dir === 'en-vi'
        ? isMeaningMatch(userVal, current.meaning)
        : normalizeText(userVal) === normalizeText(english);

    const expected = dir === 'en-vi' ? current.meaning : english;

    let nextCombo = 0;
    let gained = 0;
    if (isCorrect) {
      nextCombo = combo + 1;
      gained = calcComboPoints(nextCombo);
      soundEffects.playCorrect(nextCombo);
    } else {
      soundEffects.playWrong();
    }

    if (dir === 'vi-en' && autoSpeak) {
      speakWord(english, { audioUrl: current.audioUrl });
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
    setChecked({ isCorrect, gained, expected });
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
    setChecked(null);
    setAnswerText('');
    setIndex((i) => i + 1);
  };

  if (!current) return null;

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
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary">
                {dir === 'en-vi' ? 'Dịch sang Tiếng Việt (EN → VI)' : 'Dịch sang Tiếng Anh (VI → EN)'}
              </Badge>
              {(dir === 'en-vi' || checked) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => speakWord(english, { audioUrl: current.audioUrl })}
                  aria-label="Nghe phát âm"
                >
                  <Volume2 className="h-5 w-5 text-primary" />
                </Button>
              )}
            </div>

            <div className="py-2 sm:py-4 text-center space-y-2">
              <div className="text-2xl sm:text-4xl font-extrabold text-foreground break-words">
                {dir === 'en-vi' ? english : current.meaning}
              </div>
              {dir === 'en-vi' && current.phonetic && (
                <div className="font-mono text-sm text-muted-foreground">{current.phonetic}</div>
              )}
              {current.partOfSpeech && (
                <Badge variant="outline">{getPosLabel(current.partOfSpeech)}</Badge>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                ref={inputRef}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                disabled={Boolean(checked)}
                placeholder={
                  dir === 'en-vi' ? 'Nhập nghĩa tiếng Việt...' : 'Nhập từ tiếng Anh...'
                }
                className="h-12 text-base"
                autoComplete="off"
              />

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
                  <div className="space-y-0.5">
                    <div className="font-bold">
                      {checked.isCorrect
                        ? `Chính xác! +${checked.gained}đ (Combo x${combo})`
                        : 'Chưa chính xác · Mất combo'}
                    </div>
                    {!checked.isCorrect && (
                      <div>
                        Đáp án đúng: <strong className="text-foreground">{checked.expected}</strong>
                      </div>
                    )}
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
