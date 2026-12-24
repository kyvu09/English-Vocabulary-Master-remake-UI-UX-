import { useNavigate } from '@/lib/navigation';
import {
  BarChart3,
  Check,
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
        ? `Đã bật điểm nhấn theo Rank (${rank.name})`
        : 'Đã tắt điểm nhấn theo Rank'
    );
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-3 border-b border-border/80 bg-card/90 px-3 sm:px-6 lg:px-8 backdrop-blur-md">
      {/* Left: Mobile Brand + Cmd+K Search */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold text-xs shadow-xs cursor-pointer"
          aria-label="EV Master"
        >
          EV
        </button>

        <button
          type="button"
          onClick={onOpenCommand}
          aria-label="Tìm nhanh từ vựng hoặc trang"
          className="flex h-9 w-9 sm:h-10 sm:w-full sm:max-w-sm shrink-0 sm:shrink items-center justify-center sm:justify-between gap-2 rounded-xl border border-border bg-background/80 px-0 sm:px-3.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-background hover:text-foreground cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline truncate">Tìm nhanh từ vựng, trang...</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Streak, Rank, Sound, Theme, Mobile shortcuts */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* Streak Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'inline-flex h-9 items-center gap-1 sm:gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                streak.active
                  ? 'bg-card'
                  : 'border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
              )}
              style={
                streak.active
                  ? {
                      borderColor: `${streakColor}45`,
                      backgroundColor: `${streakColor}10`,
                      color: streakColor
                    }
                  : undefined
              }
              aria-label={`Chuỗi học ${streak.count} ngày`}
            >
              <Flame
                className={cn('h-4 w-4', streak.active && 'fill-current')}
                aria-hidden="true"
              />
              <span>{streak.count}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[min(18rem,calc(100vw-1.5rem))] space-y-3.5">
            <div className="flex items-start gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${streakColor}15`, color: streakColor }}
              >
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold">
                  {streak.count > 0 ? `Chuỗi ${streak.count} ngày liên tiếp` : 'Chưa có chuỗi học'}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  {streak.active
                    ? 'Hôm nay bạn đã hoàn thành mục tiêu giữ chuỗi.'
                    : streak.count > 0
                      ? 'Luyện một bài ngắn hôm nay để không mất chuỗi.'
                      : 'Luyện tập mỗi ngày để bắt đầu chuỗi mới.'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {last7Days.map((d) => (
                <div key={d.key} className="flex flex-col items-center gap-1">
                  <span
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold',
                      d.done
                        ? 'bg-emerald-500 text-white'
                        : d.isToday
                          ? 'border-2 border-dashed border-primary text-primary'
                          : 'bg-secondary text-muted-foreground'
                    )}
                  >
                    {d.done ? <Check className="h-3.5 w-3.5" /> : null}
                  </span>
                  <span className="text-[10px] font-medium text-muted-foreground">{d.label}</span>
                </div>
              ))}
            </div>
            <Button size="sm" className="w-full" onClick={() => navigate('/practice')}>
              Luyện tập ngay
            </Button>
          </PopoverContent>
        </Popover>

        {/* Rank Popover */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 sm:px-3 text-xs font-semibold transition-colors hover:bg-secondary/70 cursor-pointer"
              style={
                rankThemeEnabled
                  ? {
                      borderColor: `${rank.color}40`,
                      backgroundColor: `${rank.color}0d`
                    }
                  : undefined
              }
              aria-label={`Cấp bậc ${rank.name}`}
            >
              <RankIcon
                icon={rank.icon}
                className="h-4 w-4"
                style={{ color: rank.color }}
                aria-hidden="true"
              />
              <span className="hidden sm:inline text-foreground">{rank.name}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[min(18rem,calc(100vw-1.5rem))] space-y-3.5">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${rank.color}16`, color: rank.color }}
              >
                <RankIcon icon={rank.icon} className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold" style={{ color: rank.color }}>
                  Rank {rank.name}
                </div>
                <div className="text-xs font-mono text-muted-foreground tabular-nums">
                  {totalPoints} điểm tuần này
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 py-1">
              {RANKS.map((r) => {
                const isCurrent = r.slug === rank.slug;
                return (
                  <span
                    key={r.slug}
                    title={`${r.name} (${r.min}đ+)`}
                    className={cn(
                      'h-2 flex-1 rounded-full transition-all',
                      isCurrent ? 'h-3 ring-2 ring-offset-1 ring-offset-popover' : 'opacity-45'
                    )}
                    style={{ backgroundColor: r.color }}
                  />
                );
              })}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2.5">
              <span className="text-xs font-medium text-foreground">Điểm nhấn màu theo Rank</span>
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

        {/* Sound FX Toggle (desktop/tablet — available in Settings on mobile) */}
        <Button
          variant="ghost"
          size="icon"
          className="hidden sm:inline-flex"
          onClick={() => {
            setSfxEnabled(!sfxEnabled);
            toast.info(!sfxEnabled ? 'Đã bật hiệu ứng âm thanh' : 'Đã tắt hiệu ứng âm thanh');
          }}
          aria-label={sfxEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
          title={sfxEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
        >
          {sfxEnabled ? <Volume2 className="h-[18px] w-[18px]" /> : <VolumeX className="h-[18px] w-[18px]" />}
        </Button>

        {/* Theme Cycle */}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          onClick={handleCycleTheme}
          aria-label="Đổi giao diện sáng/tối"
          title="Đổi giao diện sáng / tối / hệ thống"
        >
          {theme === 'system' ? (
            <Monitor className="h-[18px] w-[18px]" />
          ) : theme === 'dark' ? (
            <Moon className="h-[18px] w-[18px]" />
          ) : (
            <Sun className="h-[18px] w-[18px]" />
          )}
        </Button>

        {/* Mobile Results shortcut (not in 5-tab MobileNav) */}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 lg:hidden"
          onClick={() => navigate('/results')}
          aria-label="Kết quả học tập"
          title="Kết quả học tập"
        >
          <BarChart3 className="h-[18px] w-[18px]" />
        </Button>

        {/* Mobile Settings shortcut */}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 lg:hidden"
          onClick={() => navigate('/settings')}
          aria-label="Cài đặt"
          title="Cài đặt"
        >
          <Settings className="h-[18px] w-[18px]" />
        </Button>
      </div>
    </header>
  );
}
