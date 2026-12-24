import { describe, expect, it } from 'vitest';
import { buildActivityHeatmap, getHeatmapLevel } from '../heatmapUtils';

describe('Activity Heatmap Utilities', () => {
  it('maps word counts into 5 intensity levels (0..4)', () => {
    expect(getHeatmapLevel(0)).toBe(0);
    expect(getHeatmapLevel(1)).toBe(1);
    expect(getHeatmapLevel(5)).toBe(1);
    expect(getHeatmapLevel(6)).toBe(2);
    expect(getHeatmapLevel(15)).toBe(2);
    expect(getHeatmapLevel(16)).toBe(3);
    expect(getHeatmapLevel(29)).toBe(3);
    expect(getHeatmapLevel(30)).toBe(4);
    expect(getHeatmapLevel(80)).toBe(4);
  });

  it('builds exact number of week columns with 7 cells each and aggregates stats', () => {
    const fixedToday = new Date(2026, 11, 24); // Dec 24, 2026 (Thu)
    const activity = {
      '2026-12-24': 25,
      '2026-12-23': 10,
      '2026-12-20': 42,
      '2026-12-26': 99 // future day in same week -> must be ignored
    };

    const result = buildActivityHeatmap(activity, 12, fixedToday);
    expect(result.columns).toHaveLength(12);
    expect(result.columns.every((c) => c.cells.length === 7)).toBe(true);
    expect(result.totalWords).toBe(25 + 10 + 42);
    expect(result.activeDays).toBe(3);
    expect(result.bestDayCount).toBe(42);
    expect(result.bestDayKey).toBe('2026-12-20');

    const lastCol = result.columns[result.columns.length - 1];
    const todayCell = lastCol.cells.find((c) => c.isToday);
    expect(todayCell?.key).toBe('2026-12-24');
    expect(todayCell?.level).toBe(3);

    const futureCells = lastCol.cells.filter((c) => c.isFuture);
    expect(futureCells.length).toBe(2); // Fri Dec 25 & Sat Dec 26
    expect(futureCells.every((c) => c.count === 0)).toBe(true);
  });
});
