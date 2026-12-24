import { getDayKey } from '@/lib/utils/date';

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  key: string; // "YYYY-MM-DD"
  date: Date;
  count: number;
  level: HeatmapLevel;
  isFuture: boolean;
  isToday: boolean;
}

export interface HeatmapWeekColumn {
  cells: HeatmapCell[];
  monthLabel?: string;
}

export interface HeatmapSummary {
  columns: HeatmapWeekColumn[];
  totalWords: number;
  activeDays: number;
  bestDayCount: number;
  bestDayKey: string | null;
}

export function getHeatmapLevel(count: number): HeatmapLevel {
  if (count <= 0) return 0;
  if (count <= 5) return 1;
  if (count <= 15) return 2;
  if (count <= 29) return 3;
  return 4;
}

const MONTH_SHORT = [
  'Th1',
  'Th2',
  'Th3',
  'Th4',
  'Th5',
  'Th6',
  'Th7',
  'Th8',
  'Th9',
  'Th10',
  'Th11',
  'Th12'
];

/**
 * Builds a GitHub-style calendar heatmap grid of `weeks` columns (Sun -> Sat).
 * End date defaults to today.
 */
export function buildActivityHeatmap(
  dailyActivity: Record<string, number> = {},
  weeks = 26,
  today: Date = new Date()
): HeatmapSummary {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayKey = getDayKey(end);

  // Move to Saturday of the current week so the last column finishes cleanly
  const endOfWeek = new Date(end);
  endOfWeek.setDate(end.getDate() + (6 - end.getDay()));

  // Start on Sunday `weeks - 1` weeks before endOfWeek
  const start = new Date(endOfWeek);
  start.setDate(endOfWeek.getDate() - (weeks * 7 - 1));

  const columns: HeatmapWeekColumn[] = [];
  let totalWords = 0;
  let activeDays = 0;
  let bestDayCount = 0;
  let bestDayKey: string | null = null;
  let prevMonth = -1;

  const cursor = new Date(start);
  for (let w = 0; w < weeks; w++) {
    const cells: HeatmapCell[] = [];
    let monthLabel: string | undefined;

    for (let d = 0; d < 7; d++) {
      const cellDate = new Date(cursor);
      const key = getDayKey(cellDate);
      const isFuture = cellDate.getTime() > end.getTime();
      const count = isFuture ? 0 : Math.max(0, Number(dailyActivity[key] || 0));

      if (!isFuture) {
        totalWords += count;
        if (count > 0) activeDays += 1;
        if (count > bestDayCount) {
          bestDayCount = count;
          bestDayKey = key;
        }
      }

      if (d === 0) {
        const m = cellDate.getMonth();
        if (m !== prevMonth) {
          monthLabel = MONTH_SHORT[m];
          prevMonth = m;
        }
      }

      cells.push({
        key,
        date: cellDate,
        count,
        level: getHeatmapLevel(count),
        isFuture,
        isToday: key === todayKey
      });

      cursor.setDate(cursor.getDate() + 1);
    }

    columns.push({ cells, monthLabel });
  }

  return {
    columns,
    totalWords,
    activeDays,
    bestDayCount,
    bestDayKey
  };
}
