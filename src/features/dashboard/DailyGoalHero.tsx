import { useNavigate } from '@/lib/navigation';
import { motion } from 'motion/react';
import { Clock, Play, Plus, SlidersHorizontal, Sparkles, Zap } from 'lucide-react';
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
  const percent = Math.min(100, Math.round((doneToday / Math.max(dailyGoal, 1)) * 100));
  const reached = doneToday >= dailyGoal;

  let message = '';
  if (!hasWords) {
    message = 'Thêm những từ vựng đầu tiên để bắt đầu xây dựng vốn tiếng Anh mỗi ngày.';
  } else if (reached) {
    message = 'Bạn đã hoàn thành mục tiêu hôm nay — duy trì nhịp học đều đặn nhé!';
  } else if (srsDueCount > 0) {
    message = `Có ${srsDueCount} từ đến hạn ôn SRS. Ôn ngay trong thời điểm vàng để ghi nhớ sâu.`;
  } else if (doneToday === 0) {
    message = `Mục tiêu hôm nay là ${dailyGoal} từ. Bắt đầu một phiên luyện tập ngắn ngay nhé.`;
  } else {
    message = `Chỉ còn ${dailyGoal - doneToday} từ nữa để hoàn thành mục tiêu hôm nay.`;
  }

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 p-5 sm:p-8 text-white shadow-sm">
      {/* Subtle architectural glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #818cf8, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #34d399, transparent 70%)' }}
      />

      <div className="relative z-10 flex flex-col gap-5 sm:gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-3 sm:space-y-3.5 max-w-xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mục tiêu học tập hôm nay</span>
          </div>

          <h1 className="text-xl sm:text-3xl font-bold tracking-tight leading-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-[13.5px] sm:text-[15px] text-slate-300 leading-relaxed">{message}</p>

          <div className="flex flex-col xs:flex-row sm:flex-row flex-wrap gap-2.5 pt-1">
            {!hasWords ? (
              <Button
                size="lg"
                className="w-full sm:w-auto bg-white text-slate-900 hover:bg-slate-100"
                onClick={() => navigate('/vocabulary?action=add')}
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Thêm từ đầu tiên
              </Button>
            ) : srsDueCount > 0 ? (
              <Button
                size="lg"
                className="w-full sm:w-auto bg-white text-slate-900 hover:bg-slate-100"
                onClick={() => navigate('/practice?mode=srs_flashcard&source=srs_due')}
              >
                <Clock className="h-4 w-4 text-indigo-600" aria-hidden="true" /> Ôn {srsDueCount}{' '}
                từ SRS đến hạn
              </Button>
            ) : weakCount > 0 && doneToday === 0 ? (
              <Button
                size="lg"
                className="w-full sm:w-auto bg-white text-slate-900 hover:bg-slate-100"
                onClick={() => navigate('/practice?source=weak')}
              >
                <Zap className="h-4 w-4 text-amber-500" aria-hidden="true" /> Ôn {weakCount} từ hay sai
              </Button>
            ) : (
              <Button
                size="lg"
                className="w-full sm:w-auto bg-white text-slate-900 hover:bg-slate-100"
                onClick={() => navigate('/practice')}
              >
                <Play className="h-4 w-4 text-indigo-600" aria-hidden="true" />{' '}
                {doneToday > 0 ? 'Luyện tập tiếp' : 'Bắt đầu luyện tập'}
              </Button>
            )}

            <Button
              size="lg"
              variant="outline"
              className="w-full sm:w-auto border-white/20 bg-white/8 text-white hover:bg-white/15 hover:text-white"
              onClick={() => navigate('/vocabulary?action=add')}
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Thêm từ mới
            </Button>
          </div>
        </div>

        {/* SVG Goal Ring */}
        <div className="flex flex-row sm:flex-col items-center justify-between sm:justify-center gap-3.5 sm:gap-2 shrink-0 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 sm:border-0 sm:bg-transparent sm:p-0">
          <div className="relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full bg-white/[0.04] p-1">
            <svg className="h-22 w-22 sm:h-26 sm:w-26 -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
              <circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="8"
              />
              <motion.circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                stroke={reached ? '#34d399' : '#818cf8'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-bold tabular-nums leading-none">
                {doneToday}/{dailyGoal}
              </span>
              <span className="mt-1 text-[11px] font-medium text-slate-300">từ hôm nay</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/16 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" /> Đổi mục tiêu
          </button>
        </div>
      </div>
    </section>
  );
}
