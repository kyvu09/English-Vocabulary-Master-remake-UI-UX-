import { useEffect, useMemo, useRef } from 'react';
import { CalendarDays, Flame, Trophy } from 'lucide-react';
import { buildActivityHeatmap, type HeatmapLevel } from './heatmapUtils';
import { cn } from '@/lib/utils/cn';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface ActivityHeatmapProps {
  dailyActivity: Record<string, number>;
  weeks?: number;
}

const LEVEL_STYLES: Record<HeatmapLevel, string> = {
  0: 'bg-secondary/80 dark:bg-secondary/60',
  1: 'bg-emerald-200 dark:bg-emerald-950/90 border-emerald-300/60 dark:border-emerald-800/70',
  2: 'bg-emerald-400 dark:bg-emerald-700/90',
  3: 'bg-emerald-500 dark:bg-emerald-500',
  4: 'bg-emerald-600 dark:bg-emerald-400'
};

const ROW_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function ActivityHeatmap({ dailyActivity, weeks = 26 }: ActivityHeatmapProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const summary = useMemo(
    () => buildActivityHeatmap(dailyActivity, weeks),
    [dailyActivity, weeks]
  );

  // Scroll to the rightmost (most recent) weeks on mobile/narrow viewports
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollWidth > el.clientWidth) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [summary.columns.length]);

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-emerald-500" />
              Biểu đồ nhiệt học tập ({weeks} tuần)
            </CardTitle>
            <CardDescription>
              Mỗi ô đại diện cho số từ bạn đã luyện trong ngày — dữ liệu đồng bộ từ lịch sử học tập.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/50 px-3 py-1 font-semibold tabular-nums">
              <Flame className="h-3.5 w-3.5 text-emerald-500" />
              {summary.activeDays} ngày học
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/50 px-3 py-1 font-semibold tabular-nums">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              Kỷ lục: {summary.bestDayCount} từ/ngày
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div ref={scrollRef} className="overflow-x-auto pb-2 -mx-1 px-1">
          <div className="inline-flex flex-col gap-1.5 min-w-max">
            {/* Month labels row */}
            <div className="flex items-center gap-1 pl-8">
              {summary.columns.map((col, idx) => (
                <div
                  key={idx}
                  className="w-3.5 text-[10px] font-semibold text-muted-foreground whitespace-nowrap"
                >
                  {col.monthLabel || ''}
                </div>
              ))}
            </div>

            {/* Grid body */}
            <div className="flex items-start gap-2">
              {/* Weekday labels */}
              <div className="grid grid-rows-7 gap-1 pt-0.5 text-[10px] font-medium text-muted-foreground w-6">
                {ROW_LABELS.map((lbl, idx) => (
                  <span key={lbl} className="h-3.5 leading-[14px]">
                    {idx % 2 === 1 ? lbl : ''}
                  </span>
                ))}
              </div>

              {/* Week columns */}
              <div className="flex gap-1">
                {summary.columns.map((col, colIdx) => (
                  <div key={colIdx} className="grid grid-rows-7 gap-1">
                    {col.cells.map((cell) => {
                      if (cell.isFuture) {
                        return <div key={cell.key} className="h-3.5 w-3.5 rounded-[3px] opacity-0" />;
                      }

                      const dateStr = cell.date.toLocaleDateString('vi-VN', {
                        weekday: 'short',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric'
                      });

                      return (
                        <Tooltip key={cell.key} delayDuration={80}>
                          <TooltipTrigger asChild>
                            <div
                              className={cn(
                                'h-3.5 w-3.5 rounded-[3px] border border-transparent transition-transform hover:scale-125',
                                LEVEL_STYLES[cell.level],
                                cell.isToday && 'ring-1.5 ring-primary ring-offset-1 ring-offset-card'
                              )}
                              aria-label={`${dateStr}: ${cell.count} từ`}
                            />
                          </TooltipTrigger>
                          <TooltipContent>
                            <div className="text-xs font-bold">
                              {cell.count > 0 ? `${cell.count} từ đã luyện` : 'Chưa luyện tập'}
                            </div>
                            <div className="text-[11px] text-muted-foreground">{dateStr}</div>
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-1">
          <span className="tabular-nums">
            Tổng cộng <strong className="text-foreground">{summary.totalWords}</strong> từ trong{' '}
            {weeks} tuần qua
          </span>
          <div className="flex items-center gap-1.5">
            <span>Ít</span>
            {([0, 1, 2, 3, 4] as HeatmapLevel[]).map((lvl) => (
              <span
                key={lvl}
                className={cn('h-3 w-3 rounded-[3px] border border-transparent', LEVEL_STYLES[lvl])}
              />
            ))}
            <span>Nhiều</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
