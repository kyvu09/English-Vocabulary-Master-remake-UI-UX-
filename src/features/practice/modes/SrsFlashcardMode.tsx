import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Award, RotateCw, Volume2, Zap } from 'lucide-react';
import { previewNextIntervals } from '@/features/srs/sm2';
import { calcComboPoints } from '@/lib/firebase/userService';
import { soundEffects } from '@/lib/audio/soundEffects';
import { speakWord, stopSpeaking } from '@/lib/audio/speech';
import { getPosLabel, getWordEnglish } from '@/lib/utils/text';
import { useSettingsStore } from '@/features/settings/settingsStore';
import type { AttemptAnswer, SrsQuality, VocabularyWord } from '@/types/models';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

export interface ModeFinishPayload {
  answers: AttemptAnswer[];
  correctAnswers: number;
  totalQuestions: number;
  points: number;
  maxCombo: number;
  avgResponseSec?: number;
}

interface SrsFlashcardModeProps {
  words: VocabularyWord[];
  onFinish: (result: ModeFinishPayload) => void;
  onExit: () => void;
}

export function SrsFlashcardMode({ words, onFinish, onExit }: SrsFlashcardModeProps) {
  const autoSpeak = useSettingsStore((s) => s.autoSpeak);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [answers, setAnswers] = useState<AttemptAnswer[]>([]);

  const current = words[index];
  const english = getWordEnglish(current);
  const posLabel = getPosLabel(current?.partOfSpeech);
  const previews = useMemo(() => previewNextIntervals(current?.srs), [current]);

  useEffect(() => {
    if (!current || !autoSpeak) return;
    const t = setTimeout(() => {
      speakWord(english, { audioUrl: current.audioUrl });
    }, 180);
    return () => {
      clearTimeout(t);
      stopSpeaking();
    };
  }, [current, english, autoSpeak]);

  const handleFlip = useCallback(() => {
    soundEffects.playFlip();
    setFlipped((f) => !f);
  }, []);

  const handleGrade = useCallback(
    (quality: SrsQuality) => {
      if (!current) return;
      const isCorrect = quality >= 3;

      let nextCombo = 0;
      let gained = 0;
      if (isCorrect) {
        nextCombo = combo + 1;
        gained = calcComboPoints(nextCombo);
        soundEffects.playCorrect(nextCombo);
      } else {
        soundEffects.playWrong();
      }

      const nextMaxCombo = Math.max(maxCombo, nextCombo);
      const nextPoints = points + gained;
      const nextAnswers: AttemptAnswer[] = [
        ...answers,
        {
          wordId: current.id,
          english,
          meaning: current.meaning,
          correct: isCorrect,
          quality
        }
      ];

      if (index + 1 >= words.length) {
        onFinish({
          answers: nextAnswers,
          correctAnswers: nextAnswers.filter((a) => a.correct).length,
          totalQuestions: words.length,
          points: nextPoints,
          maxCombo: nextMaxCombo
        });
        return;
      }

      setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);
      setPoints(nextPoints);
      setAnswers(nextAnswers);
      setFlipped(false);
      setIndex((i) => i + 1);
    },
    [current, combo, maxCombo, points, answers, english, index, words.length, onFinish]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (flipped && e.key === '1') {
        handleGrade(1);
      } else if (flipped && e.key === '2') {
        handleGrade(3);
      } else if (flipped && e.key === '3') {
        handleGrade(4);
      } else if (flipped && e.key === '4') {
        handleGrade(5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flipped, handleFlip, handleGrade]);

  if (!current) return null;

  const progressPct = Math.round(((index + (flipped ? 0.5 : 0)) / words.length) * 100);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Top Bar */}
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

      {/* 3D Flip Card */}
      <div className="perspective-1000">
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.42, type: 'spring', stiffness: 220, damping: 24 }}
          onClick={handleFlip}
          className="preserve-3d relative min-h-[250px] sm:min-h-[290px] w-full cursor-pointer select-none"
        >
          {/* Front: English */}
          <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-between rounded-3xl border border-border bg-card p-5 sm:p-8 text-center shadow-md">
            <div className="flex w-full items-center justify-between">
              <Badge variant="purple">Mặt trước · Tiếng Anh</Badge>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  speakWord(english, { audioUrl: current.audioUrl });
                }}
                aria-label="Nghe phát âm"
              >
                <Volume2 className="h-5 w-5 text-primary" />
              </Button>
            </div>

            <div className="my-auto space-y-2 max-w-full">
              <div className="text-2xl sm:text-4xl font-extrabold tracking-tight text-foreground break-words">
                {english}
              </div>
              {current.phonetic && (
                <div className="font-mono text-sm text-muted-foreground">{current.phonetic}</div>
              )}
              {posLabel && (
                <div className="pt-1">
                  <Badge variant="secondary">{posLabel}</Badge>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <RotateCw className="h-3.5 w-3.5 shrink-0" />
              <span>
                Chạm vào thẻ
                <span className="hidden sm:inline">
                  {' '}hoặc nhấn <kbd className="rounded border px-1 font-mono">Space</kbd>
                </span>{' '}
                để xem nghĩa
              </span>
            </div>
          </div>

          {/* Back: Vietnamese Meaning */}
          <div
            className="backface-hidden absolute inset-0 flex flex-col items-center justify-between rounded-3xl border-2 border-primary/35 bg-card p-5 sm:p-8 text-center shadow-md"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <div className="flex w-full items-center justify-between">
              <Badge variant="success">Mặt sau · Nghĩa & Chi tiết</Badge>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  speakWord(english, { audioUrl: current.audioUrl });
                }}
                aria-label="Nghe phát âm"
              >
                <Volume2 className="h-5 w-5 text-primary" />
              </Button>
            </div>

            <div className="my-auto space-y-2.5 max-w-full">
              <div className="text-sm font-semibold text-muted-foreground break-words">{english}</div>
              <div className="text-xl sm:text-3xl font-extrabold text-primary break-words">
                {current.meaning}
              </div>
              {current.sessionName && (
                <Badge variant="outline">{current.sessionName}</Badge>
              )}
            </div>

            <div className="text-xs text-muted-foreground">
              Đánh giá mức độ ghi nhớ của bạn bên dưới
              <span className="hidden sm:inline"> (phím 1–4)</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* SM-2 Grading Buttons */}
      {!flipped ? (
        <Button size="lg" className="w-full h-12" onClick={handleFlip}>
          Hiện đáp án <span className="hidden sm:inline">(Space)</span>
        </Button>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(
            [
              {
                q: 1 as SrsQuality,
                keyHint: '1',
                label: 'Quên',
                cls: 'border-red-500/40 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400'
              },
              {
                q: 3 as SrsQuality,
                keyHint: '2',
                label: 'Khó',
                cls: 'border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400'
              },
              {
                q: 4 as SrsQuality,
                keyHint: '3',
                label: 'Tốt',
                cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400'
              },
              {
                q: 5 as SrsQuality,
                keyHint: '4',
                label: 'Dễ',
                cls: 'border-blue-500/40 bg-blue-500/10 text-blue-700 hover:bg-blue-500/20 dark:text-blue-400'
              }
            ] as const
          ).map((btn) => (
            <button
              key={btn.q}
              type="button"
              onClick={() => handleGrade(btn.q)}
              className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl border p-3 transition-all active:scale-95 cursor-pointer ${btn.cls}`}
            >
              <span className="text-sm font-extrabold">
                {btn.label}{' '}
                <span className="hidden sm:inline font-mono text-[11px] opacity-70">
                  [{btn.keyHint}]
                </span>
              </span>
              <span className="mt-0.5 text-[11px] font-semibold opacity-85">{previews[btn.q]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
