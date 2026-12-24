import type { TimestampLike } from '@/types/models';

export function getDayKey(date: Date = new Date()): string {
  return date.toLocaleDateString('sv-SE'); // "YYYY-MM-DD" in local timezone
}

export function toMillis(value: TimestampLike): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    const d = value.toDate();
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

export function toDate(value: TimestampLike): Date | null {
  const ms = toMillis(value);
  return ms === null ? null : new Date(ms);
}

export function formatDateTimeVN(value: TimestampLike): string {
  const d = toDate(value);
  if (!d) return '--';
  return d.toLocaleString('vi-VN');
}

export function formatDateVN(value: TimestampLike): string {
  const d = toDate(value);
  if (!d) return '--';
  return d.toLocaleDateString('vi-VN');
}

export function getStreakColor(streakCount: number): string {
  if (streakCount >= 30) return '#007aff';
  if (streakCount >= 15) return '#af52de';
  if (streakCount >= 7) return '#ff3b30';
  if (streakCount >= 3) return '#ff9500';
  return '#ffcc00';
}

export function resolveStreakDisplay(
  streakCount = 0,
  lastStreakDate = '',
  now: Date = new Date()
): { count: number; active: boolean } {
  const todayStr = getDayKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = getDayKey(yesterday);

  if (lastStreakDate === todayStr) {
    return { count: streakCount, active: streakCount > 0 };
  }
  if (lastStreakDate === yesterdayStr) {
    return { count: streakCount, active: false };
  }
  return { count: 0, active: false };
}
