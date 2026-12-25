import { useNavigate } from '@/lib/navigation';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DailyGoalHeroProps {
  firstName: string;
  doneToday: number;
  dailyGoal: number;
  hasWords: boolean;
  srsDueCount: number;
  weakCount: number;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 11) return 'Chào buổi sáng';
  if (h < 14) return 'Chào buổi trưa';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function DailyGoalHero({
  firstName,
  doneToday,
  dailyGoal,
  hasWords,
  srsDueCount,
  weakCount
}: DailyGoalHeroProps) {
  const navigate = useNavigate();
  const safeGoal = Math.max(dailyGoal, 1);
  const percent = Math.min(100, Math.round((doneToday / safeGoal) * 100));
  const reached = doneToday >= safeGoal;
  const extraDone = Math.max(0, doneToday - safeGoal);
  const remaining = Math.max(0, safeGoal - doneToday);

  let message = '';
  if (!hasWords) {
    message = 'Thêm những từ vựng đầu tiên để bắt đầu xây dựng vốn tiếng Anh mỗi ngày.';
  } else if (reached) {
    message = 'Bạn đã hoàn thành mục tiêu hôm nay — duy trì nhịp học đều đặn nhé!';
  } else if (srsDueCount > 0) {
    message = `Có ${srsDueCount} từ đến hạn ôn SRS. Ôn ngay trong thời điểm vàng để ghi nhớ sâu.`;
  } else if (doneToday === 0) {
    message = `Mục tiêu hôm nay là ${safeGoal} từ. Bắt đầu một phiên luyện tập ngắn ngay nhé.`;
  } else {
    message = `Chỉ còn ${remaining} từ nữa để hoàn thành mục tiêu hôm nay.`;
  }

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <section
      aria-label="Tổng quan mục tiêu học tập hôm nay"
      className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-indigo-200/80 dark:border-indigo-500/20 bg-gradient-to-br from-white via-[#F6F8FF] to-[#ECEFFF] dark:from-[#13192C] dark:via-[#111827] dark:to-[#171C36] p-5 sm:p-7 shadow-[0_2px_16px_-6px_rgba(79,70,229,0.12)] dark:shadow-none"
    >
      {/* Subtle airy ambient accents (theme-adaptive) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-indigo-400/15 dark:bg-indigo-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-emerald-400/12 dark:bg-emerald-500/10 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        {/* Left: Status badge, Greeting & Primary Actions */}
        <div className="min-w-0 flex-1 space-y-3.5">
          {reached ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đã hoàn thành mục tiêu hôm nay</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mục tiêu học tập hôm nay</span>
            </div>
          )}

          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground leading-tight">
              {getGreeting()}, {firstName}
            </h1>
            <p className="max-w-xl text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
              {message}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 pt-1">
            {!hasWords ? (
              <Button
                size="lg"
                className="w-full sm:w-auto shadow-sm shadow-primary/20"
                onClick={() => navigate('/vocabulary?action=add')}
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Thêm từ đầu tiên
              </Button>
            ) : srsDueCount > 0 ? (
              <Button
                size="lg"
                className="w-full sm:w-auto shadow-sm shadow-primary/20"
                onClick={() => navigate('/practice?mode=srs_flashcard&source=srs_due')}
              >
                <Clock className="h-4 w-4" aria-hidden="true" /> Ôn {srsDueCount} từ SRS đến hạn
              </Button>
            ) : weakCount > 0 && doneToday === 0 ? (
              <Button
                size="lg"
                className="w-full sm:w-auto shadow-sm shadow-primary/20"
                onClick={() => navigate('/practice?source=weak')}
              >
                <Zap className="h-4 w-4" aria-hidden="true" /> Ôn {weakCount} từ hay sai
              </Button>
            ) : (
              <Button
                size="lg"
                className="w-full sm:w-auto shadow-sm shadow-primary/20"
                onClick={() => navigate('/practice')}
              >
                <Play className="h-4 w-4" aria-hidden="true" />{' '}
                {doneToday > 0 ? 'Luyện tập tiếp' : 'Bắt đầu luyện tập'}
              </Button>
            )}

            <Button
              size="lg"
              variant="outline"
              className="w-full sm:w-auto bg-card/85 hover:bg-card border-indigo-200/90 dark:border-border"
              onClick={() => navigate('/vocabulary?action=add')}
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Thêm từ mới
            </Button>
          </div>
        </div>

        {/* Right: Elevated Daily Progress Mini-Card */}
        <div className="flex items-center gap-4 rounded-2xl border border-indigo-200/70 dark:border-white/10 bg-white/85 dark:bg-card/75 backdrop-blur-sm p-4 sm:p-5 shadow-[0_2px_12px_-4px_rgba(79,70,229,0.08)] dark:shadow-none lg:min-w-[300px] shrink-0">
          {/* Animated SVG Progress Ring */}
          <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center">
            <svg className="h-[92px] w-[92px] -rotate-90" viewBox="0 0 92 92" aria-hidden="true">
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                className="stroke-indigo-100 dark:stroke-white/10"
                strokeWidth="7.5"
              />
              <motion.circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                stroke={reached ? '#10b981' : '#4f46e5'}
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={`font-mono text-lg font-bold tabular-nums leading-none ${
                  reached
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {percent}%
              </span>
              <span className="mt-1 text-[10px] font-medium text-muted-foreground">
                {reached ? 'Hoàn tất' : 'Mục tiêu'}
              </span>
            </div>
          </div>

          {/* Progress details + Adjust goal CTA */}
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Tiến độ hôm nay
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tabular-nums text-foreground leading-none">
                  {doneToday}
                </span>
                <span className="text-sm font-medium tabular-nums text-muted-foreground">
                  / {safeGoal} từ
                </span>
              </div>
            </div>

            {extraDone > 0 ? (
              <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />+{extraDone} từ vượt mục tiêu
              </div>
            ) : (
              <div className="text-xs text-muted-foreground tabular-nums">
                {remaining > 0 ? `Còn ${remaining} từ nữa` : 'Đạt đúng chỉ tiêu!'}
              </div>
            )}

            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-border bg-secondary/60 px-2.5 py-1 text-xs font-semibold text-foreground hover:border-primary/40 hover:bg-primary/8 hover:text-primary transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Đổi mục tiêu
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
