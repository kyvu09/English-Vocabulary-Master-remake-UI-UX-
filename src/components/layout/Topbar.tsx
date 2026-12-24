import { useNavigate } from 'react-router-dom';
import {
  Flame,
  Monitor,
  Moon,
  Search,
  Settings,
  Sun,
  Volume2,
  VolumeX
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { RANKS } from '@/lib/firebase/userService';
import { getDayKey, getStreakColor } from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { RankIcon } from '@/components/shared/RankIcon';

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

interface TopbarProps {
  onOpenCommand: () => void;
}

export function Topbar({ onOpenCommand }: TopbarProps) {
  const navigate = useNavigate();
  const { userDoc, rank, totalPoints, streak } = useAuth();
  const theme = useSettingsStore((s) => s.theme);
  const cycleTheme = useSettingsStore((s) => s.cycleTheme);
  const rankThemeEnabled = useSettingsStore((s) => s.rankThemeEnabled);
  const setRankThemeEnabled = useSettingsStore((s) => s.setRankThemeEnabled);
  const sfxEnabled = useSettingsStore((s) => s.sfxEnabled);
  const setSfxEnabled = useSettingsStore((s) => s.setSfxEnabled);

  const streakColor = getStreakColor(streak.count);
  const dailyActivity = userDoc.dailyActivity || {};

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = getDayKey(d);
    return {
      key,
      label: WEEKDAY_LABELS[d.getDay()],
      done: (dailyActivity[key] || 0) > 0,
      isToday: i === 6
    };
  });

  const handleCycleTheme = () => {
    const next = cycleTheme();
    const labels = { light: 'Giao diện sáng', dark: 'Giao diện tối', system: 'Theo hệ thống' };
    toast.info(labels[next]);
  };

  const handleToggleRankTheme = (checked: boolean) => {
    setRankThemeEnabled(checked);
    toast.info(
      checked
        ? `Đã bật màu giao diện theo Rank (${rank.name})`
        : 'Đã tắt màu theo Rank — quay về mặc định'
    );
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/85 px-4 sm:px-6 backdrop-blur-md">
      {/* Left: Mobile Brand + Cmd+K Search Trigger */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="flex lg:hidden h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground font-extrabold text-xs cursor-pointer"
          aria-label="EV Master"
        >
          EV
        </button>

        <button
          type="button"
          onClick={onOpenCommand}
          className="flex h-9.5 w-full max-w-xs items-center justify-between gap-2 rounded-xl border border-border bg-background/80 px-3 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-4 w-4 shrink-0" />
            <span className="truncate">Tìm nhanh từ vựng, trang...</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Streak, Rank, Audio, Theme, Settings (mobile) */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Streak Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-bold tabular-nums transition-all cursor-pointer',
                streak.active
                  ? 'shadow-2xs'
                  : 'border-border bg-secondary/70 text-muted-foreground hover:text-foreground'
              )}
              style={
                streak.active
                  ? {
                      borderColor: `${streakColor}50`,
                      backgroundColor: `${streakColor}14`,
                      color: streakColor
                    }
                  : undefined
              }
              aria-label={`Chuỗi học ${streak.count} ngày`}
            >
              <Flame
                className={cn('h-4 w-4', streak.active && 'fill-current')}
                style={
                  streak.active
                    ? { filter: `drop-shadow(0 0 4px ${streakColor}80)` }
                    : undefined
                }
              />
              <span>{streak.count}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 space-y-3">
            <div>
              <div className="text-sm font-bold">
                {streak.count > 0 ? `Chuỗi ${streak.count} ngày 🔥` : 'Chưa có chuỗi học'}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {streak.active
                  ? 'Tuyệt vời! Hôm nay bạn đã giữ được chuỗi học tập.'
                  : streak.count > 0
                    ? 'Hôm nay bạn chưa học. Luyện ngay để không mất chuỗi!'
                    : 'Học một chút mỗi ngày để bắt đầu chuỗi mới.'}
              </p>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {last7Days.map((d) => (
                <div key={d.key} className="flex flex-col items-center gap-1">
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold',
                      d.done
                        ? 'bg-emerald-500 text-white'
                        : d.isToday
                          ? 'border-2 border-dashed border-primary text-primary'
                          : 'bg-secondary text-muted-foreground'
                    )}
                  >
                    {d.done ? '✓' : ''}
                  </span>
                  <span className="text-[10px] font-semibold text-muted-foreground">{d.label}</span>
                </div>
              ))}
            </div>
            <Button
              size="sm"
              className="w-full"
              onClick={() => navigate('/practice')}
            >
              Luyện tập ngay
            </Button>
          </PopoverContent>
        </Popover>

        {/* Rank Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-bold transition-all cursor-pointer"
              style={{
                borderColor: rankThemeEnabled ? `${rank.color}55` : undefined,
                backgroundColor: rankThemeEnabled ? `${rank.color}14` : undefined
              }}
              aria-label={`Rank ${rank.name}`}
            >
              <RankIcon icon={rank.icon} className="h-4 w-4" style={{ color: rank.color }} />
              <span
                className="hidden sm:inline"
                style={{ color: rankThemeEnabled ? rank.color : undefined }}
              >
                {rank.name}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${rank.color}1a`, color: rank.color }}
                >
                  <RankIcon icon={rank.icon} className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold" style={{ color: rank.color }}>
                    Rank {rank.name}
                  </div>
                  <div className="text-xs font-mono text-muted-foreground tabular-nums">
                    {totalPoints} điểm tuần này
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1.5 py-1">
              {RANKS.map((r) => {
                const isCurrent = r.slug === rank.slug;
                return (
                  <span
                    key={r.slug}
                    title={`${r.name} (${r.min}đ+)`}
                    className={cn(
                      'h-2.5 flex-1 rounded-full transition-transform',
                      isCurrent && 'scale-y-150 ring-2 ring-offset-1 ring-offset-popover'
                    )}
                    style={{ backgroundColor: r.color }}
                  />
                );
              })}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2">
              <span className="text-xs font-semibold">Màu giao diện theo Rank</span>
              <Switch checked={rankThemeEnabled} onCheckedChange={handleToggleRankTheme} />
            </div>

            <Button
              size="sm"
              variant="outline"
              className="w-full"
              onClick={() => navigate('/leaderboard')}
            >
              Xem lộ trình 7 cấp bậc
            </Button>
          </PopoverContent>
        </Popover>

        {/* Sound FX Quick Toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setSfxEnabled(!sfxEnabled);
            toast.info(!sfxEnabled ? 'Đã bật hiệu ứng âm thanh' : 'Đã tắt hiệu ứng âm thanh');
          }}
          aria-label={sfxEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
          title={sfxEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
        >
          {sfxEnabled ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5 text-muted-foreground" />}
        </Button>

        {/* Theme Cycle Button */}
        <Button
          variant="ghost"
          size="icon"
          onClick={handleCycleTheme}
          aria-label="Đổi giao diện sáng/tối"
          title="Đổi giao diện sáng / tối / hệ thống"
        >
          {theme === 'system' ? (
            <Monitor className="h-4.5 w-4.5" />
          ) : theme === 'dark' ? (
            <Moon className="h-4.5 w-4.5" />
          ) : (
            <Sun className="h-4.5 w-4.5" />
          )}
        </Button>

        {/* Mobile Settings shortcut */}
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => navigate('/settings')}
          aria-label="Cài đặt"
        >
          <Settings className="h-4.5 w-4.5" />
        </Button>
      </div>
    </header>
  );
}
