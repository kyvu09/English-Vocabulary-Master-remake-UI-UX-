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
  type CefrPracticeOrder,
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

const CEFR_PRESET_GROUPS: Array<{
  label: string;
  levels: CefrLevel[];
  order?: CefrPracticeOrder;
}> = [
  { label: 'Cơ bản (A1–A2)', levels: ['A1', 'A2'] },
  { label: 'Trung cấp (B1–B2)', levels: ['B1', 'B2'] },
  { label: 'Nâng cao (C1–C2)', levels: ['C1', 'C2'] },
  { label: 'Tất cả (A1 → C2)', levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], order: 'asc' }
];

function isSameLevelSet(a: CefrLevel[], b: CefrLevel[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((item) => setA.has(item));
}

interface PracticeModeSelectorProps {
  allWords: VocabularyWord[];
  config: PracticeConfigOptions;
  activeSourceLabel?: string;
  onChangeConfig: (next: PracticeConfigOptions) => void;
  onSelectMode: (mode: PracticeMode) => void;
}

export function PracticeModeSelector({
  allWords,
  config,
  activeSourceLabel,
  onChangeConfig,
  onSelectMode
}: PracticeModeSelectorProps) {
  const cefrCounts = getCefrCounts(allWords);
  const classifiedCount = CEFR_ORDERED_LEVELS.reduce((sum, lvl) => sum + cefrCounts[lvl], 0);
  const isCefrSource = config.source === 'cefr';

  const handleToggleQuickCefr = (level: CefrLevel) => {
    if (!isCefrSource) {
      onChangeConfig({ ...config, source: 'cefr', cefrLevels: [level] });
      return;
    }
    const exists = config.cefrLevels.includes(level);
    const nextLevels = exists
      ? config.cefrLevels.filter((l) => l !== level)
      : [...config.cefrLevels, level];
    if (nextLevels.length === 0) {
      onChangeConfig({ ...config, source: 'all', cefrLevels: [] });
    } else {
      onChangeConfig({ ...config, source: 'cefr', cefrLevels: nextLevels });
    }
  };

  const handleApplyGroup = (levels: CefrLevel[], order?: CefrPracticeOrder) => {
    onChangeConfig({
      ...config,
      source: 'cefr',
      cefrLevels: levels,
      cefrOrder: order ?? config.cefrOrder
    });
  };

  return (
    <div className="space-y-5">
      {/* Quick CEFR Level Picker right on Step 1 */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <GraduationCap className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
            <span>Luyện tập theo cấp bậc CEFR</span>
          </div>
          {isCefrSource && (
            <button
              type="button"
              onClick={() => onChangeConfig({ ...config, source: 'all', cefrLevels: [] })}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Đặt lại: Tất cả từ ({allWords.length})
            </button>
          )}
        </div>

        <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-2 pb-0.5 -mx-1 px-1 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => onChangeConfig({ ...config, source: 'all', cefrLevels: [] })}
            aria-pressed={!isCefrSource}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer',
              !isCefrSource
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-foreground hover:bg-secondary/70'
            )}
          >
            <span>Tất cả</span>
            <span className="font-mono text-[11px] opacity-80 tabular-nums">{allWords.length}</span>
          </button>

          {CEFR_ORDERED_LEVELS.map((lvl) => {
            const meta = CEFR_META[lvl];
            const active = isCefrSource && config.cefrLevels.includes(lvl);
            return (
              <button
                key={lvl}
                type="button"
                title={`${lvl} · ${meta.title} — ${meta.desc}`}
                onClick={() => handleToggleQuickCefr(lvl)}
                aria-pressed={active}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer',
                  active
                    ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/25'
                    : 'border-border bg-background text-foreground hover:bg-secondary/70'
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <span className="font-mono">{lvl}</span>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {cefrCounts[lvl]}
                </span>
              </button>
            );
          })}

          <div className="hidden sm:block h-5 w-px bg-border mx-1" aria-hidden="true" />

          {CEFR_PRESET_GROUPS.map((grp) => {
            const grpActive =
              isCefrSource &&
              isSameLevelSet(config.cefrLevels, grp.levels) &&
              (!grp.order || config.cefrOrder === grp.order);
            return (
              <button
                key={grp.label}
                type="button"
                aria-pressed={grpActive}
                onClick={() => handleApplyGroup(grp.levels, grp.order)}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer',
                  grpActive
                    ? 'border-primary bg-primary/10 text-primary font-semibold'
                    : 'border-border bg-secondary/40 text-muted-foreground hover:border-primary/35 hover:text-foreground'
                )}
              >
                {grp.label}
              </button>
            );
          })}
        </div>

        {classifiedCount === 0 && (
          <p className="text-xs text-muted-foreground">
            Chưa có từ nào được gắn cấp bậc CEFR.{' '}
            <a href="/vocabulary" className="font-semibold text-primary hover:underline">
              Mở Thư viện từ vựng để phân loại A1–C2 tự động →
            </a>
          </p>
        )}

        {activeSourceLabel && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Đang chọn nguồn: <strong>{activeSourceLabel}</strong> — nhấn vào 1 trong 6 chế độ bên
              dưới để bắt đầu.
            </span>
          </div>
        )}
      </Card>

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
                'group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-4 sm:p-5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 cursor-pointer',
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
  const firstAvailableCefr: CefrLevel =
    CEFR_ORDERED_LEVELS.find((lvl) => cefrCounts[lvl] > 0) ??
    (cefrCounts.UNKNOWN > 0 ? 'UNKNOWN' : 'B1');

  const eligiblePool = selectPracticeWords(allWords, {
    source: config.source,
    sessionId: config.sessionId,
    cefrLevels: config.cefrLevels,
    cefrOrder: config.cefrOrder,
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
              ).map((src, idx, arr) => {
                const active = config.source === src.key;
                const isLastOdd = idx === arr.length - 1 && arr.length % 2 === 1;
                return (
                  <button
                    key={src.key}
                    type="button"
                    onClick={() => {
                      if (src.key === 'cefr' && config.cefrLevels.length === 0) {
                        update({ source: 'cefr', cefrLevels: [firstAvailableCefr] });
                      } else {
                        update({ source: src.key });
                      }
                    }}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer',
                      isLastOdd && 'col-span-2 sm:col-span-1',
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
            <div className="space-y-3 rounded-2xl border border-border bg-secondary/25 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Chọn một hoặc nhiều cấp bậc CEFR</Label>
                <div className="flex flex-wrap gap-1.5">
                  {CEFR_PRESET_GROUPS.map((grp) => {
                    const grpActive =
                      isSameLevelSet(config.cefrLevels, grp.levels) &&
                      (!grp.order || config.cefrOrder === grp.order);
                    return (
                      <button
                        key={grp.label}
                        type="button"
                        aria-pressed={grpActive}
                        onClick={() =>
                          update({
                            cefrLevels: grp.levels,
                            cefrOrder: grp.order ?? config.cefrOrder
                          })
                        }
                        className={cn(
                          'rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                          grpActive
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                        )}
                      >
                        {grp.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {CEFR_ORDERED_LEVELS.map((lvl) => {
                  const meta = CEFR_META[lvl];
                  const active = config.cefrLevels.includes(lvl);
                  const count = cefrCounts[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const exists = config.cefrLevels.includes(lvl);
                        const next = exists
                          ? config.cefrLevels.filter((x) => x !== lvl)
                          : [...config.cefrLevels, lvl];
                        if (next.length > 0) update({ cefrLevels: next });
                      }}
                      className={cn(
                        'inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer',
                        active
                          ? 'border-primary bg-primary/12 text-primary ring-1 ring-primary/25'
                          : 'border-border bg-card text-foreground hover:bg-secondary/70'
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

                {cefrCounts.UNKNOWN > 0 && (
                  <button
                    type="button"
                    aria-pressed={config.cefrLevels.includes('UNKNOWN')}
                    onClick={() => {
                      const exists = config.cefrLevels.includes('UNKNOWN');
                      const next = exists
                        ? config.cefrLevels.filter((x) => x !== 'UNKNOWN')
                        : [...config.cefrLevels, 'UNKNOWN' as CefrLevel];
                      if (next.length > 0) update({ cefrLevels: next });
                    }}
                    className={cn(
                      'inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-all cursor-pointer',
                      config.cefrLevels.includes('UNKNOWN')
                        ? 'border-primary bg-primary/12 text-primary ring-1 ring-primary/25'
                        : 'border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
                    )}
                  >
                    <span>Chưa phân loại</span>
                    <span className="font-mono text-[11px] tabular-nums">
                      ({cefrCounts.UNKNOWN})
                    </span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                <span className="text-xs font-medium text-muted-foreground">
                  Thứ tự xuất hiện câu hỏi
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: 'random', label: 'Ngẫu nhiên' },
                      { key: 'asc', label: 'Dễ → Khó (A1 → C2)' },
                      { key: 'desc', label: 'Khó → Dễ (C2 → A1)' }
                    ] as Array<{ key: CefrPracticeOrder; label: string }>
                  ).map((ord) => (
                    <button
                      key={ord.key}
                      type="button"
                      onClick={() => update({ cefrOrder: ord.key })}
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                        config.cefrOrder === ord.key
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {ord.label}
                    </button>
                  ))}
                </div>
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

                <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-1 pt-1 sm:pt-0">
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
                    className="h-9 flex-1 sm:flex-none sm:w-28 rounded-xl text-center font-mono text-base sm:text-sm font-semibold tabular-nums"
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
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
              <Button variant="ghost" onClick={onBack} className="w-full sm:w-auto">
                Quay lại
              </Button>
              <Button
                size="lg"
                disabled={notEnoughWords || loading}
                onClick={onStart}
                className="w-full sm:w-auto sm:min-w-[190px]"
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
