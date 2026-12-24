import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Edit3,
  GraduationCap,
  Headphones,
  Layers,
  ListChecks,
  Play,
  Shuffle,
  Sparkles,
  Zap
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { getWordStatusCategory } from '@/lib/utils/text';
import { getSrsQueue } from '@/features/srs/sm2';
import { CEFR_META, CEFR_ORDERED_LEVELS, getCefrCounts } from '@/features/cefr/cefrUtils';
import type {
  CefrLevel,
  PracticeDirection,
  PracticeMode,
  StudySession,
  VocabularyWord
} from '@/types/models';
import {
  PRACTICE_MODES,
  selectPracticeWords,
  type PracticeConfigOptions,
  type PracticeSource
} from './practiceUtils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';

const MODE_ICONS: Record<PracticeMode, typeof Sparkles> = {
  srs_flashcard: Layers,
  multiple_choice: ListChecks,
  quiz: Edit3,
  listening: Headphones,
  matchpairs: Shuffle,
  ai_quiz: Sparkles
};

interface PracticeModeSelectorProps {
  allWords: VocabularyWord[];
  activeSourceLabel?: string;
  onSelectMode: (mode: PracticeMode) => void;
}

export function PracticeModeSelector({
  allWords,
  activeSourceLabel,
  onSelectMode
}: PracticeModeSelectorProps) {
  return (
    <div className="space-y-4">
      {activeSourceLabel && (
        <div className="inline-flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3.5 py-2 text-xs font-semibold text-primary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Nguồn đã chọn sẵn: {activeSourceLabel}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PRACTICE_MODES.map((m, idx) => {
          const Icon = MODE_ICONS[m.value];
          const disabled = allWords.length < m.minWords;
          return (
            <motion.button
              key={m.value}
              type="button"
              disabled={disabled}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03, duration: 0.2 }}
              onClick={() => onSelectMode(m.value)}
              className={cn(
                'group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 cursor-pointer',
                disabled
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:border-primary/45 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              )}
            >
              <div>
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105"
                    style={{ backgroundColor: `${m.color}18`, color: m.color }}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {m.badge && (
                      <Badge variant={m.value === 'srs_flashcard' ? 'purple' : 'default'}>
                        {m.badge}
                      </Badge>
                    )}
                  </div>
                </div>

                <h2 className="mt-4 text-base font-semibold text-foreground">{m.label}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{m.desc}</p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border/60 pt-3 text-xs font-semibold">
                <span className="text-muted-foreground">
                  {disabled ? `Cần tối thiểu ${m.minWords} từ` : 'Thiết lập & bắt đầu'}
                </span>
                {!disabled && (
                  <ArrowRight
                    className="h-4 w-4 text-primary transition-transform duration-150 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

interface PracticeConfigProps {
  config: PracticeConfigOptions;
  onChange: (next: PracticeConfigOptions) => void;
  allWords: VocabularyWord[];
  sessions: StudySession[];
  onStart: () => void;
  onBack: () => void;
  loading?: boolean;
}

export function PracticeConfig({
  config,
  onChange,
  allWords,
  sessions,
  onStart,
  onBack,
  loading
}: PracticeConfigProps) {
  const srsDueCount = getSrsQueue(allWords, { includeNew: false }).length;
  const weakCount = allWords.filter((w) => getWordStatusCategory(w).key === 'weak').length;
  const cefrCounts = getCefrCounts(allWords);

  const eligiblePool = selectPracticeWords(allWords, {
    source: config.source,
    sessionId: config.sessionId,
    cefrLevel: config.cefrLevel,
    sessions
  });

  const activeMeta = PRACTICE_MODES.find((m) => m.value === config.mode) || PRACTICE_MODES[0];
  const ModeIcon = MODE_ICONS[activeMeta.value];
  const maxAvailable = eligiblePool.length;
  const notEnoughWords = maxAvailable < activeMeta.minWords;

  const showDirection = config.mode === 'quiz' || config.mode === 'multiple_choice';
  const showMcqTime = config.mode === 'multiple_choice';

  const countChoices = config.mode === 'ai_quiz' ? [5, 8, 10] : [5, 10, 15, 20, 30];

  const [countInput, setCountInput] = useState(String(config.questionCount));
  const [clampedHint, setClampedHint] = useState<string | null>(null);

  const update = (patch: Partial<PracticeConfigOptions>) => {
    onChange({ ...config, ...patch });
  };

  // Auto-clamp questionCount when switching source/session to a smaller pool
  useEffect(() => {
    if (maxAvailable > 0 && config.questionCount > maxAvailable) {
      onChange({ ...config, questionCount: maxAvailable });
      setCountInput(String(maxAvailable));
      setClampedHint(`Đã tự động điều chỉnh về tối đa ${maxAvailable} từ hiện có.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxAvailable]);

  // Keep input synced when preset buttons or external config changes
  useEffect(() => {
    setCountInput(String(config.questionCount));
  }, [config.questionCount]);

  const handleCountInputChange = (raw: string) => {
    // Allow clearing field temporarily while typing
    if (raw === '') {
      setCountInput('');
      setClampedHint(null);
      return;
    }

    const digitsOnly = raw.replace(/\D/g, '');
    if (!digitsOnly) return;

    const parsed = Number(digitsOnly);
    if (maxAvailable > 0 && parsed > maxAvailable) {
      setCountInput(String(maxAvailable));
      update({ questionCount: maxAvailable });
      setClampedHint(`Vượt quá số từ hiện có — đã tự động đặt tối đa ${maxAvailable} từ.`);
      return;
    }

    setClampedHint(null);
    setCountInput(String(parsed));
    if (parsed >= 1) {
      update({ questionCount: parsed });
    }
  };

  const handleCountInputBlur = () => {
    const parsed = Number(countInput);
    const minVal = Math.min(1, maxAvailable || 1);
    if (!Number.isFinite(parsed) || parsed < 1) {
      const safe = Math.min(minVal, maxAvailable || 1);
      setCountInput(String(safe));
      update({ questionCount: safe });
      return;
    }
    if (maxAvailable > 0 && parsed > maxAvailable) {
      setCountInput(String(maxAvailable));
      update({ questionCount: maxAvailable });
      setClampedHint(`Vượt quá số từ hiện có — đã tự động đặt tối đa ${maxAvailable} từ.`);
    }
  };

  const handleSelectPresetCount = (n: number) => {
    if (maxAvailable > 0 && n > maxAvailable) {
      update({ questionCount: maxAvailable });
      setCountInput(String(maxAvailable));
      setClampedHint(`Đã tự động đặt tối đa ${maxAvailable} từ hiện có.`);
      return;
    }
    setClampedHint(null);
    update({ questionCount: n });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="mx-auto max-w-3xl space-y-5"
    >
      {/* Back Button */}
      <div>
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Quay lại chọn chế độ khác
        </Button>
      </div>

      {/* Dedicated Mode Settings Card */}
      <Card>
        <CardHeader className="border-b border-border/70 pb-5">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
              style={{ backgroundColor: `${activeMeta.color}18`, color: activeMeta.color }}
            >
              <ModeIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg">{activeMeta.label}</CardTitle>
                {activeMeta.badge && (
                  <Badge variant={activeMeta.value === 'srs_flashcard' ? 'purple' : 'default'}>
                    {activeMeta.badge}
                  </Badge>
                )}
              </div>
              <CardDescription className="mt-1">{activeMeta.desc}</CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 sm:p-6 space-y-6">
          {/* Source Selector */}
          <div className="space-y-2.5">
            <Label>Nguồn từ vựng</Label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {(
                [
                  { key: 'all', label: `Tất cả (${allWords.length})`, icon: Layers },
                  { key: 'srs_due', label: `Đến hạn SRS (${srsDueCount})`, icon: Clock },
                  { key: 'weak', label: `Hay làm sai (${weakCount})`, icon: Zap },
                  { key: 'cefr', label: 'Theo CEFR', icon: GraduationCap },
                  { key: 'session', label: 'Theo buổi học', icon: CheckCircle2 }
                ] as Array<{ key: PracticeSource; label: string; icon: typeof Layers }>
              ).map((src) => {
                const active = config.source === src.key;
                return (
                  <button
                    key={src.key}
                    type="button"
                    onClick={() => update({ source: src.key })}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer',
                      active
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary/50'
                    )}
                  >
                    <src.icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{src.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {config.source === 'cefr' && (
            <div className="space-y-2">
              <Label>Chọn trình độ CEFR</Label>
              <div className="flex flex-wrap gap-2">
                {CEFR_ORDERED_LEVELS.map((lvl) => {
                  const meta = CEFR_META[lvl];
                  const active = config.cefrLevel === lvl;
                  const count = cefrCounts[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => update({ cefrLevel: lvl as CefrLevel })}
                      className={cn(
                        'inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer',
                        active
                          ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/25'
                          : 'border-border bg-background text-foreground hover:bg-secondary/70'
                      )}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden="true"
                      />
                      <span className="font-mono">{lvl}</span>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {config.source === 'session' && (
            <div className="space-y-2">
              <Label>Chọn buổi học</Label>
              <Select
                value={config.sessionId || 'all'}
                onValueChange={(v) => update({ sessionId: v })}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="-- Chọn buổi học --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả buổi học ({allWords.length} từ)</SelectItem>
                  {sessions.map((s) => {
                    const count = allWords.filter(
                      (w) => w.sessionId === s.id || (!w.sessionId && w.sessionName === s.name)
                    ).length;
                    return (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({count} từ)
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Question count: Presets + Custom input with auto-clamp */}
            <div className="space-y-2.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="practice-custom-count">Số lượng từ / câu cần ôn</Label>
                <span className="text-xs text-muted-foreground tabular-nums">
                  Tối đa hiện có: <strong className="text-foreground">{maxAvailable}</strong> từ
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {countChoices.map((n) => {
                  const isOver = maxAvailable > 0 && n > maxAvailable;
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={isOver}
                      onClick={() => handleSelectPresetCount(n)}
                      className={cn(
                        'h-9 min-w-[46px] rounded-xl border px-3 text-xs font-bold tabular-nums transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                        config.questionCount === n
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-secondary'
                      )}
                    >
                      {n}
                    </button>
                  );
                })}

                {maxAvailable > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSelectPresetCount(maxAvailable)}
                    className={cn(
                      'h-9 rounded-xl border px-3 text-xs font-bold tabular-nums transition-all cursor-pointer',
                      config.questionCount === maxAvailable
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground hover:bg-secondary'
                    )}
                  >
                    Tất cả ({maxAvailable})
                  </button>
                )}

                <div className="flex items-center gap-2 ml-auto sm:ml-1">
                  <Input
                    id="practice-custom-count"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={maxAvailable || undefined}
                    value={countInput}
                    onChange={(e) => handleCountInputChange(e.target.value)}
                    onBlur={handleCountInputBlur}
                    placeholder="Tự nhập..."
                    disabled={maxAvailable === 0}
                    className="h-9 w-28 rounded-xl text-center font-mono text-sm font-semibold tabular-nums"
                  />
                  <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                    / {maxAvailable} từ
                  </span>
                </div>
              </div>

              {clampedHint && (
                <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  {clampedHint}
                </p>
              )}
            </div>

            {/* Direction */}
            {showDirection && (
              <div className="space-y-2">
                <Label>Chiều dịch</Label>
                <Select
                  value={config.direction}
                  onValueChange={(v) => update({ direction: v as PracticeDirection })}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en-vi">Anh → Việt (EN → VI)</SelectItem>
                    <SelectItem value="vi-en">Việt → Anh (VI → EN)</SelectItem>
                    <SelectItem value="random">Ngẫu nhiên hai chiều</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* MCQ time per question */}
            {showMcqTime && (
              <div className="space-y-2 sm:col-span-2">
                <Label>Thời gian cho mỗi câu hỏi</Label>
                <div className="grid grid-cols-4 gap-2 max-w-md">
                  {[8, 12, 15, 20].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => update({ mcqTimeSec: sec })}
                      className={cn(
                        'h-9 rounded-xl border px-2 text-xs font-bold tabular-nums transition-all cursor-pointer',
                        config.mcqTimeSec === sec
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-secondary'
                      )}
                    >
                      {sec} giây
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="flex flex-col gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-muted-foreground">
              {notEnoughWords ? (
                <span className="font-semibold text-destructive">
                  Chế độ này cần ít nhất {activeMeta.minWords} từ (hiện có {eligiblePool.length} từ
                  khớp nguồn đã chọn).
                </span>
              ) : (
                <span>
                  Sẵn sàng luyện{' '}
                  <strong className="text-foreground">
                    {Math.min(config.questionCount, eligiblePool.length)}
                  </strong>{' '}
                  / {eligiblePool.length} từ trong nguồn đã chọn.
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={onBack}>
                Quay lại
              </Button>
              <Button
                size="lg"
                disabled={notEnoughWords || loading}
                onClick={onStart}
                className="sm:min-w-[190px]"
              >
                <Play className="h-4 w-4" aria-hidden="true" /> Bắt đầu luyện tập
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
