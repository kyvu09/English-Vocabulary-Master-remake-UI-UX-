import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Clock, Play, Plus, SlidersHorizontal, Zap } from 'lucide-react';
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
    message = 'Hãy thêm vài từ vựng đầu tiên để bắt đầu hành trình chinh phục tiếng Anh nhé!';
  } else if (reached) {
    message = 'Tuyệt vời! Bạn đã hoàn thành xuất sắc mục tiêu hôm nay.';
  } else if (srsDueCount > 0) {
    message = `Bạn có ${srsDueCount} từ đến hạn ôn SRS — ôn ngay để nhớ lâu dài!`;
  } else if (doneToday === 0) {
    message = `Mục tiêu hôm nay: luyện ${dailyGoal} từ. Bắt đầu ngay thôi!`;
  } else {
    message = `Còn ${dailyGoal - doneToday} từ nữa là hoàn thành mục tiêu hôm nay. Cố lên!`;
  }

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-6 sm:p-8 text-white shadow-lg">
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #60a5fa, transparent 70%)' }}
      />

      <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-3 max-w-xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {getGreeting()}, {firstName}!
          </h1>
          <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed">{message}</p>

          <div className="flex flex-wrap gap-2.5 pt-1">
            {!hasWords ? (
              <Button
                size="lg"
                className="bg-white text-slate-950 hover:bg-slate-100"
                onClick={() => navigate('/vocabulary?action=add')}
              >
                <Plus className="h-4 w-4" /> Thêm từ đầu tiên
              </Button>
            ) : srsDueCount > 0 ? (
              <Button
                size="lg"
                className="bg-white text-slate-950 hover:bg-slate-100"
                onClick={() => navigate('/practice?mode=srs_flashcard&source=srs_due')}
              >
                <Clock className="h-4 w-4 text-violet-600" /> Ôn {srsDueCount} từ SRS đến hạn
              </Button>
            ) : weakCount > 0 && doneToday === 0 ? (
              <Button
                size="lg"
                className="bg-white text-slate-950 hover:bg-slate-100"
                onClick={() => navigate('/practice?source=weak')}
              >
                <Zap className="h-4 w-4 text-amber-500" /> Ôn {weakCount} từ hay sai
              </Button>
            ) : (
              <Button
                size="lg"
                className="bg-white text-slate-950 hover:bg-slate-100"
                onClick={() => navigate('/practice')}
              >
                <Play className="h-4 w-4" /> {doneToday > 0 ? 'Luyện tập tiếp' : 'Bắt đầu luyện tập'}
              </Button>
            )}

            <Button
              size="lg"
              variant="outline"
              className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              onClick={() => navigate('/vocabulary?action=add')}
            >
              <Plus className="h-4 w-4" /> Thêm từ mới
            </Button>
          </div>
        </div>

        {/* SVG Goal Ring */}
        <div className="flex flex-row sm:flex-col items-center gap-3 sm:gap-1.5 shrink-0">
          <div className="relative flex h-28 w-28 items-center justify-center">
            <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="10"
              />
              <motion.circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke={reached ? '#34d399' : '#60a5fa'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-extrabold tabular-nums leading-none">
                {doneToday}/{dailyGoal}
              </span>
              <span className="mt-0.5 text-[11px] text-slate-300">từ hôm nay</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/20 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3" /> Đổi mục tiêu
          </button>
        </div>
      </div>
    </section>
  );
}
