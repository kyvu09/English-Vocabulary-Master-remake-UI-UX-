import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@/lib/navigation';
import { collection, getDocs } from 'firebase/firestore';
import { motion } from 'motion/react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Flame,
  Lock,
  Trophy
} from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import {
  calcCarryOverPoints,
  getNextRank,
  RANKS
} from '@/lib/firebase/userService';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { PRACTICE_MODES } from '@/features/practice/practiceUtils';
import { toMillis } from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';
import type { PracticeMode } from '@/types/models';
import { PageHeader } from '@/components/shared/PageHeader';
import { RankIcon } from '@/components/shared/RankIcon';
import { NumberTicker } from '@/components/shared/NumberTicker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';

export function LeaderboardPage() {
  const navigate = useNavigate();
  const { user, userDoc, rank, totalPoints } = useAuth();
  const rankThemeEnabled = useSettingsStore((s) => s.rankThemeEnabled);
  const setRankThemeEnabled = useSettingsStore((s) => s.setRankThemeEnabled);

  const [modePoints, setModePoints] = useState<Record<PracticeMode, number>>({
    srs_flashcard: 0,
    multiple_choice: 0,
    quiz: 0,
    matchpairs: 0,
    listening: 0,
    ai_quiz: 0
  });
  const [highestCombo, setHighestCombo] = useState(0);

  useEffect(() => {
    if (!user || !db) return;
    let active = true;

    getDocs(collection(db, 'users', user.uid, 'quizAttempts'))
      .then((snap) => {
        if (!active) return;
        const acc: Record<PracticeMode, number> = {
          srs_flashcard: 0,
          multiple_choice: 0,
          quiz: 0,
          matchpairs: 0,
          listening: 0,
          ai_quiz: 0
        };
        let bestCombo = 0;

        snap.forEach((d) => {
          const data = d.data();
          const pts = Number(data.points || 0);
          const mode = data.mode as PracticeMode;
          if (mode in acc) {
            acc[mode] += pts;
          }
          if (Number(data.maxCombo || 0) > bestCombo) {
            bestCombo = Number(data.maxCombo);
          }
        });

        setModePoints(acc);
        setHighestCombo(bestCombo);
      })
      .catch((err) => console.error('Load attempts for leaderboard error:', err));

    return () => {
      active = false;
    };
  }, [user, totalPoints]);

  const currentRankIdx = RANKS.findIndex((r) => r.slug === rank.slug);
  const nextRank = getNextRank(rank);
  const progressPct = nextRank
    ? Math.min(100, Math.max(0, Math.round(((totalPoints - rank.min) / (nextRank.min - rank.min)) * 100)))
    : 100;

  const resetInfo = useMemo(() => {
    const startMs = toMillis(userDoc.rankPeriodStartAt);
    if (!startMs) {
      return { timeLeft: 'Chưa bắt đầu chu kỳ', resetDate: '--/--/----' };
    }
    const resetDate = new Date(startMs);
    resetDate.setDate(resetDate.getDate() + 7);
    resetDate.setHours(0, 0, 0, 0);

    const diffMs = resetDate.getTime() - Date.now();
    let timeLeft = 'Chu kỳ đã kết thúc · Sắp reset';
    if (diffMs > 0) {
      const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
      const hours = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      timeLeft = `${days} ngày ${hours} giờ`;
    }

    return {
      timeLeft,
      resetDate: resetDate.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    };
  }, [userDoc.rankPeriodStartAt]);

  const carryOverEstimate = calcCarryOverPoints(totalPoints);

  const handleRankThemeToggle = (checked: boolean) => {
    setRankThemeEnabled(checked);
    toast.info(
      checked
        ? `Đã bật màu giao diện theo Rank (${rank.name})`
        : 'Đã tắt màu giao diện theo Rank'
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Xếp hạng cá nhân"
        subtitle="Theo dõi cấp bậc tuần này, phân bổ điểm 6 chế độ và lộ trình thăng hạng 7 cấp"
        icon={<Award />}
        actions={
          <Button onClick={() => navigate('/practice')}>
            <Flame className="h-4 w-4" aria-hidden="true" /> Tích thêm điểm
          </Button>
        }
      />

      {/* Top Row: Current Rank Emblem (7 cols) + Weekly Stats & Mode Breakdown (5 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 flex flex-col justify-between p-4 sm:p-6">
          <div className="text-center py-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Cấp bậc hiện tại
            </div>
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 20 }}
              className="mx-auto flex h-22 w-22 items-center justify-center rounded-3xl border"
              style={{
                borderColor: `${rank.color}45`,
                backgroundColor: `${rank.color}14`
              }}
            >
              <RankIcon icon={rank.icon} className="h-11 w-11" style={{ color: rank.color }} />
            </motion.div>

            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ color: rank.color }}
            >
              {rank.name}
            </h2>
            <div className="text-3xl sm:text-4xl font-bold tabular-nums text-foreground">
              <NumberTicker value={totalPoints} />{' '}
              <span className="text-base font-medium text-muted-foreground">điểm</span>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-muted-foreground">
                {rank.name} ({rank.min}đ)
              </span>
              <span style={{ color: nextRank ? nextRank.color : rank.color }}>
                {nextRank ? `${nextRank.name} (${nextRank.min}đ)` : 'Hạng tối đa'}
              </span>
            </div>
            <Progress
              value={progressPct}
              className="h-3"
              indicatorStyle={{
                background: `linear-gradient(90deg, ${rank.color}, ${nextRank ? nextRank.color : rank.color})`
              }}
            />
            <div className="text-center text-xs font-semibold text-muted-foreground">
              {nextRank
                ? `Cần thêm ${nextRank.min - totalPoints}đ để lên hạng ${nextRank.name}`
                : 'Bạn đang giữ danh hiệu tối thượng Chromium!'}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border pt-4 mt-4">
              <div>
                <div className="text-sm font-semibold">Điểm nhấn màu theo Rank</div>
                <div className="text-xs text-muted-foreground">
                  Hiển thị màu đặc trưng của cấp bậc trên thanh điều hướng & huy hiệu
                </div>
              </div>
              <Switch checked={rankThemeEnabled} onCheckedChange={handleRankThemeToggle} />
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-5 w-5 text-primary" /> Chu kỳ tuần & Phân bổ điểm
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
                <div className="text-xs font-medium text-muted-foreground">Reset tuần sau</div>
                <div className="mt-1 text-sm font-bold text-foreground">{resetInfo.timeLeft}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">{resetInfo.resetDate}</div>
              </div>
              <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
                <div className="text-xs font-medium text-muted-foreground">Điểm bảo lưu (1/3)</div>
                <div className="mt-1 text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  ~ {carryOverEstimate}đ
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  Combo đỉnh: x{highestCombo}
                </div>
              </div>
            </div>

            <div className="divide-y divide-border text-sm">
              {PRACTICE_MODES.map((m) => (
                <div key={m.value} className="flex items-center justify-between py-2.5">
                  <span className="flex items-center gap-2 font-semibold">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: m.color }}
                    />
                    {m.shortLabel}
                  </span>
                  <span className="font-bold tabular-nums">{modePoints[m.value] || 0}đ</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 7-Tier Rank Ladder */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" /> Lộ trình 7 cấp bậc Rank
          </CardTitle>
          <CardDescription>
            Hệ thống gồm 7 bậc từ Iron đến Chromium. Sau mỗi chu kỳ 7 ngày, 1/3 tổng điểm sẽ được kế thừa sang tuần mới.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {RANKS.map((r, idx) => {
              const isCurrent = idx === currentRankIdx;
              const isPassed = idx < currentRankIdx;
              const isLast = idx === RANKS.length - 1;
              return (
                <div
                  key={r.slug}
                  className={cn(
                    'relative flex flex-col items-center rounded-2xl border p-3.5 sm:p-4 text-center transition-all',
                    isLast && 'col-span-2 sm:col-span-1',
                    isCurrent && 'shadow-md ring-2',
                    !isCurrent && !isPassed && 'opacity-65 bg-secondary/30'
                  )}
                  style={{
                    borderColor: isCurrent || isPassed ? `${r.color}65` : undefined,
                    backgroundColor: isCurrent ? `${r.color}12` : undefined
                  }}
                >
                  <div className="absolute right-2.5 top-2.5">
                    {isCurrent ? (
                      <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                        Hiện tại
                      </Badge>
                    ) : isPassed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                  </div>

                  <div
                    className="mt-3 mb-2 flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${r.color}1a`, color: r.color }}
                  >
                    <RankIcon icon={r.icon} className="h-6 w-6" />
                  </div>
                  <div className="text-sm font-extrabold" style={{ color: r.color }}>
                    {r.name}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-muted-foreground tabular-nums">
                    {r.min}đ{r.max === Infinity ? '+' : ` – ${r.max}đ`}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
