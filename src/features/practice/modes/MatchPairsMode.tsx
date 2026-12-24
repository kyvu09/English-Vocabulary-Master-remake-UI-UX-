import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Award, Clock, Shuffle, Zap } from 'lucide-react';
import { shuffleArray } from '../practiceUtils';
import { calcComboPoints } from '@/lib/firebase/userService';
import { soundEffects } from '@/lib/audio/soundEffects';
import { speakWord } from '@/lib/audio/speech';
import { getWordEnglish } from '@/lib/utils/text';
import { cn } from '@/lib/utils/cn';
import { useSettingsStore } from '@/features/settings/settingsStore';
import type { AttemptAnswer, VocabularyWord } from '@/types/models';
import type { ModeFinishPayload } from './SrsFlashcardMode';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface MatchPairsModeProps {
  words: VocabularyWord[];
  onFinish: (result: ModeFinishPayload) => void;
  onExit: () => void;
}

const BOARD_BATCH_SIZE = 6;

export function MatchPairsMode({ words, onFinish, onExit }: MatchPairsModeProps) {
  const autoSpeak = useSettingsStore((s) => s.autoSpeak);
  const initialTime = useMemo(() => Number((5 + words.length * 2.5).toFixed(1)), [words.length]);

  const [timeLeft, setTimeLeft] = useState(initialTime);
  const [boardIndex, setBoardIndex] = useState(0);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [wrongPair, setWrongPair] = useState<{ left: string; right: string } | null>(null);

  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [points, setPoints] = useState(0);

  const answersRef = useRef<AttemptAnswer[]>([]);
  const finishedRef = useRef(false);

  const boards = useMemo(() => {
    const chunks: VocabularyWord[][] = [];
    for (let i = 0; i < words.length; i += BOARD_BATCH_SIZE) {
      chunks.push(words.slice(i, i + BOARD_BATCH_SIZE));
    }
    return chunks;
  }, [words]);

  const currentBoard = boards[boardIndex] || [];

  const leftItems = useMemo(
    () => shuffleArray(currentBoard.map((w) => ({ id: w.id, label: getWordEnglish(w), word: w }))),
    [currentBoard]
  );

  const rightItems = useMemo(
    () => shuffleArray(currentBoard.map((w) => ({ id: w.id, label: w.meaning, word: w }))),
    [currentBoard]
  );

  const finishGame = (finalMatchedCount: number, finalPoints: number, finalMaxCombo: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish({
      answers: answersRef.current,
      correctAnswers: finalMatchedCount,
      totalQuestions: words.length,
      points: finalPoints,
      maxCombo: finalMaxCombo
    });
  };

  // Global countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      if (finishedRef.current) {
        clearInterval(timer);
        return;
      }
      setTimeLeft((prev) => {
        const next = Number(Math.max(0, prev - 0.1).toFixed(1));
        if (next > 0 && next <= 3 && Math.abs(next - Math.round(next)) < 0.05) {
          soundEffects.playTick();
        }
        if (next <= 0) {
          clearInterval(timer);
          // Mark remaining unmatched words as wrong
          for (const w of words) {
            if (!answersRef.current.some((a) => a.wordId === w.id && a.correct)) {
              answersRef.current.push({
                wordId: w.id,
                english: getWordEnglish(w),
                meaning: w.meaning,
                userAnswer: '(Hết giờ)',
                correct: false
              });
            }
          }
          finishGame(matchedIds.size, points, maxCombo);
        }
        return next;
      });
    }, 100);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedIds.size, points, maxCombo, words]);

  const evaluatePair = (leftId: string, rightId: string) => {
    const leftWord = currentBoard.find((w) => w.id === leftId);
    if (!leftWord) return;

    if (leftId === rightId) {
      const nextCombo = combo + 1;
      const gained = calcComboPoints(nextCombo);
      const nextPoints = points + gained;
      const nextMaxCombo = Math.max(maxCombo, nextCombo);

      soundEffects.playCorrect(nextCombo);
      if (autoSpeak) {
        speakWord(getWordEnglish(leftWord), { audioUrl: leftWord.audioUrl });
      }

      setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);
      setPoints(nextPoints);
      setTimeLeft((t) => Number((t + 0.3).toFixed(1)));

      answersRef.current.push({
        wordId: leftWord.id,
        english: getWordEnglish(leftWord),
        meaning: leftWord.meaning,
        correct: true
      });

      const nextMatched = new Set(matchedIds);
      nextMatched.add(leftId);
      setMatchedIds(nextMatched);
      setSelectedLeft(null);
      setSelectedRight(null);

      // Check board / game completion
      const boardComplete = currentBoard.every((w) => nextMatched.has(w.id));
      if (boardComplete) {
        if (boardIndex + 1 >= boards.length) {
          setTimeout(() => finishGame(nextMatched.size, nextPoints, nextMaxCombo), 260);
        } else {
          setTimeout(() => setBoardIndex((b) => b + 1), 260);
        }
      }
    } else {
      soundEffects.playWrong();
      setCombo(0);
      setTimeLeft((t) => Number(Math.max(0, t - 0.7).toFixed(1)));
      setWrongPair({ left: leftId, right: rightId });

      answersRef.current.push({
        wordId: leftWord.id,
        english: getWordEnglish(leftWord),
        meaning: leftWord.meaning,
        correct: false
      });

      setTimeout(() => {
        setWrongPair(null);
        setSelectedLeft(null);
        setSelectedRight(null);
      }, 360);
    }
  };

  const handleSelectLeft = (id: string) => {
    if (matchedIds.has(id) || wrongPair) return;
    if (selectedRight) {
      evaluatePair(id, selectedRight);
    } else {
      setSelectedLeft((cur) => (cur === id ? null : id));
    }
  };

  const handleSelectRight = (id: string) => {
    if (matchedIds.has(id) || wrongPair) return;
    if (selectedLeft) {
      evaluatePair(selectedLeft, id);
    } else {
      setSelectedRight((cur) => (cur === id ? null : id));
    }
  };

  const timerPct = Math.min(100, Math.round((timeLeft / initialTime) * 100));
  const isDangerTime = timeLeft <= 4;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onExit}>
          <ArrowLeft className="h-4 w-4" /> Thoát
        </Button>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Badge variant="secondary">
            <Shuffle className="h-3 w-3" /> Bảng {boardIndex + 1}/{boards.length}
          </Badge>
          <Badge variant="warning" className="tabular-nums">
            <Zap className="h-3 w-3" /> x{combo}
          </Badge>
          <Badge variant="default" className="tabular-nums">
            <Award className="h-3 w-3" /> {points}đ
          </Badge>
          <Badge
            variant={isDangerTime ? 'destructive' : 'outline'}
            className="font-mono tabular-nums"
          >
            <Clock className="h-3 w-3" /> {timeLeft.toFixed(1)}s
          </Badge>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            Đã ghép: <strong className="text-foreground">{matchedIds.size}/{words.length}</strong> cặp
          </span>
          <span>Đúng +0.3s · Sai -0.7s</span>
        </div>
        <Progress
          value={timerPct}
          className="h-2.5"
          indicatorClassName={cn(isDangerTime && 'bg-destructive')}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-5">
        {/* Left column: English */}
        <div className="space-y-2 sm:space-y-2.5">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
            Tiếng Anh
          </div>
          {leftItems.map((item) => {
            const isMatched = matchedIds.has(item.id);
            const isSelected = selectedLeft === item.id;
            const isWrong = wrongPair?.left === item.id;

            return (
              <motion.button
                key={item.id}
                layout
                type="button"
                disabled={isMatched}
                onClick={() => handleSelectLeft(item.id)}
                animate={
                  isWrong
                    ? { x: [0, -6, 6, -4, 4, 0] }
                    : { opacity: isMatched ? 0.25 : 1, scale: isMatched ? 0.96 : 1 }
                }
                transition={{ duration: 0.22 }}
                className={cn(
                  'w-full min-h-[52px] sm:min-h-[58px] rounded-xl sm:rounded-2xl border p-2.5 sm:p-3.5 text-left text-[13px] sm:text-base leading-snug break-words font-bold transition-all cursor-pointer disabled:cursor-default',
                  isMatched && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 line-through',
                  !isMatched && !isSelected && !isWrong && 'border-border bg-card hover:border-primary/60 hover:bg-primary/5',
                  isSelected && 'border-primary bg-primary/12 text-primary ring-2 ring-primary/30',
                  isWrong && 'border-destructive bg-destructive/15 text-destructive'
                )}
              >
                {item.label}
              </motion.button>
            );
          })}
        </div>

        {/* Right column: Vietnamese */}
        <div className="space-y-2 sm:space-y-2.5">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
            Nghĩa Tiếng Việt
          </div>
          {rightItems.map((item) => {
            const isMatched = matchedIds.has(item.id);
            const isSelected = selectedRight === item.id;
            const isWrong = wrongPair?.right === item.id;

            return (
              <motion.button
                key={item.id}
                layout
                type="button"
                disabled={isMatched}
                onClick={() => handleSelectRight(item.id)}
                animate={
                  isWrong
                    ? { x: [0, -6, 6, -4, 4, 0] }
                    : { opacity: isMatched ? 0.25 : 1, scale: isMatched ? 0.96 : 1 }
                }
                transition={{ duration: 0.22 }}
                className={cn(
                  'w-full min-h-[52px] sm:min-h-[58px] rounded-xl sm:rounded-2xl border p-2.5 sm:p-3.5 text-left text-[13px] sm:text-base leading-snug break-words font-semibold transition-all cursor-pointer disabled:cursor-default',
                  isMatched && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 line-through',
                  !isMatched && !isSelected && !isWrong && 'border-border bg-card hover:border-primary/60 hover:bg-primary/5',
                  isSelected && 'border-primary bg-primary/12 text-primary ring-2 ring-primary/30',
                  isWrong && 'border-destructive bg-destructive/15 text-destructive'
                )}
              >
                {item.label}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
