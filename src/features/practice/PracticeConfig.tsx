import {
  CheckCircle2,
  Clock,
  Edit3,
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
import type {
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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

interface PracticeConfigProps {
  config: PracticeConfigOptions;
  onChange: (next: PracticeConfigOptions) => void;
  allWords: VocabularyWord[];
  sessions: StudySession[];
  onStart: () => void;
  loading?: boolean;
}

export function PracticeConfig({
  config,
  onChange,
  allWords,
  sessions,
  onStart,
  loading
}: PracticeConfigProps) {
  const srsDueCount = getSrsQueue(allWords, { includeNew: false }).length;
  const weakCount = allWords.filter((w) => getWordStatusCategory(w).key === 'weak').length;

  const eligiblePool = selectPracticeWords(allWords, {
    source: config.source,
    sessionId: config.sessionId,
    sessions
  });

  const activeMeta = PRACTICE_MODES.find((m) => m.value === config.mode) || PRACTICE_MODES[0];
  const notEnoughWords = eligiblePool.length < activeMeta.minWords;

  const showDirection = config.mode === 'quiz' || config.mode === 'multiple_choice';
  const showMcqTime = config.mode === 'multiple_choice';

  const countChoices = config.mode === 'ai_quiz' ? [5, 8, 10] : [5, 10, 15, 20, 30];

  const update = (patch: Partial<PracticeConfigOptions>) => {
    onChange({ ...config, ...patch });
  };

  return (
    <div className="space-y-6">
      {/* 6 Mode Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup">
        {PRACTICE_MODES.map((m) => {
          const Icon = MODE_ICONS[m.value];
          const selected = config.mode === m.value;
          return (
            <button
              key={m.value}
              type="button"
              onClick={() => {
                const nextPatch: Partial<PracticeConfigOptions> = { mode: m.value };
                if (m.value === 'srs_flashcard' && srsDueCount > 0) {
                  nextPatch.source = 'srs_due';
                }
                if (m.value === 'ai_quiz' && config.questionCount > 10) {
                  nextPatch.questionCount = 5;
                }
                update(nextPatch);
              }}
              aria-pressed={selected}
              className={cn(
                'relative flex flex-col items-start rounded-2xl border p-4.5 text-left transition-all duration-150 cursor-pointer',
                selected
                  ? 'border-primary/60 bg-primary/[0.04] shadow-sm ring-1 ring-primary/25'
                  : 'border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-primary/30 hover:shadow-md'
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${m.color}18`, color: m.color }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {m.badge && (
                    <Badge variant={m.value === 'srs_flashcard' ? 'purple' : 'default'}>
                      {m.badge}
                    </Badge>
                  )}
                  {selected && <CheckCircle2 className="h-5 w-5 text-primary" />}
                </div>
              </div>
              <div className="mt-3.5 text-[15px] font-semibold text-foreground">{m.label}</div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{m.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Config Panel */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Thiết lập phiên luyện tập</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Source Selector */}
          <div className="space-y-2">
            <Label>Nguồn từ vựng</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { key: 'all', label: `Tất cả (${allWords.length})`, icon: Layers },
                  { key: 'srs_due', label: `Đến hạn SRS (${srsDueCount})`, icon: Clock },
                  { key: 'weak', label: `Hay làm sai (${weakCount})`, icon: Zap },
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
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <src.icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{src.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {config.source === 'session' && (
            <div className="space-y-1.5">
              <Label>Chọn buổi học</Label>
              <Select
                value={config.sessionId || 'all'}
                onValueChange={(v) => update({ sessionId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="-- Chọn buổi học --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả buổi học</SelectItem>
                  {sessions.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Question count */}
            <div className="space-y-1.5">
              <Label>Số lượng từ / câu</Label>
              <div className="flex flex-wrap gap-1.5">
                {countChoices.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => update({ questionCount: n })}
                    className={cn(
                      'h-9 min-w-[44px] rounded-lg border px-2.5 text-xs font-bold tabular-nums transition-all cursor-pointer',
                      config.questionCount === n
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground hover:bg-secondary'
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* Direction */}
            {showDirection && (
              <div className="space-y-1.5">
                <Label>Chiều dịch</Label>
                <Select
                  value={config.direction}
                  onValueChange={(v) => update({ direction: v as PracticeDirection })}
                >
                  <SelectTrigger>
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
              <div className="space-y-1.5">
                <Label>Thời gian / câu</Label>
                <div className="flex gap-1.5">
                  {[8, 12, 15, 20].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => update({ mcqTimeSec: sec })}
                      className={cn(
                        'h-9 flex-1 rounded-lg border px-2 text-xs font-bold tabular-nums transition-all cursor-pointer',
                        config.mcqTimeSec === sec
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-secondary'
                      )}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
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
            <Button
              size="lg"
              disabled={notEnoughWords || loading}
              onClick={onStart}
              className="sm:min-w-[200px]"
            >
              <Play className="h-4 w-4" /> Bắt đầu luyện tập
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
