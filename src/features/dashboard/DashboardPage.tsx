import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@/lib/navigation';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  Award,
  BookOpen,
  Check,
  Clock,
  Gamepad2,
  Layers,
  Lightbulb,
  Plus,
  ThumbsUp,
  Volume2,
  Zap
} from 'lucide-react';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/features/auth/AuthProvider';
import { useVocabulary } from '@/features/vocabulary/useVocabulary';
import { useSessions } from '@/features/sessions/useSessions';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { getNextRank } from '@/lib/firebase/userService';
import { isWordDue } from '@/features/srs/sm2';
import { speakWord } from '@/lib/audio/speech';
import { getWordEnglish, getWordStatusCategory } from '@/lib/utils/text';
import { formatDateVN, getDayKey, toMillis } from '@/lib/utils/date';
import { DailyGoalHero } from './DailyGoalHero';
import { ActivityHeatmap } from './ActivityHeatmap';
import { WeeklyChart } from './WeeklyChart';
import { CefrDistributionCard } from './CefrDistributionCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { NumberTicker } from '@/components/shared/NumberTicker';
import { RankIcon } from '@/components/shared/RankIcon';

const TIPS = [
  {
    title: 'Học ít nhưng đều mỗi ngày',
    text: 'Chỉ 10–15 phút mỗi ngày hiệu quả hơn học dồn một buổi dài. Duy trì chuỗi Streak để hình thành thói quen tự nhiên.'
  },
  {
    title: 'Tận dụng lặp lại ngắt quãng (SRS)',
    text: 'Ưu tiên ôn các từ đến hạn SRS mỗi sáng — đó là thời điểm vàng giúp chuyển từ vựng vào trí nhớ dài hạn.'
  },
  {
    title: 'Đa dạng chế độ luyện tập',
    text: 'Kết hợp Flashcard SRS, Nghe – gõ và Ghép cặp để rèn đồng thời nhận diện, chính tả và phản xạ.'
  },
  {
    title: 'Ôn lại từ hay làm sai',
    text: 'Dành vài phút ôn riêng nhóm từ hay sai — đây là cách cải thiện độ chính xác nhanh nhất.'
  },
  {
    title: 'Nghe phát âm thật nhiều',
    text: 'Bấm biểu tượng loa ở từng từ để nghe cách đọc chuẩn và đọc nhẩm theo giúp ghi nhớ sâu hơn.'
  }
];

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, userDoc, rank, totalPoints } = useAuth();
  const { words, loading: vocabLoading } = useVocabulary();
  const { sessions, loading: sessionsLoading } = useSessions();
  const dailyGoal = useSettingsStore((s) => s.dailyGoal);

  const [quizzesCount, setQuizzesCount] = useState(0);
  const [quizzesLoaded, setQuizzesLoaded] = useState(false);

  useEffect(() => {
    if (!user || !db) return;
    const unsub = onSnapshot(
      collection(db, 'users', user.uid, 'quizAttempts'),
      (snap) => {
        setQuizzesCount(snap.size);
        setQuizzesLoaded(true);
      },
      () => setQuizzesLoaded(true)
    );
    return unsub;
  }, [user]);

  const dailyActivity = userDoc.dailyActivity || {};
  const todayCount = Number(dailyActivity[getDayKey()] || 0);

  const firstName = useMemo(() => {
    const label = user?.displayName || user?.email?.split('@')[0] || '';
    return label.trim().split(/\s+/).slice(-1)[0] || 'bạn';
  }, [user]);

  const stats = useMemo(() => {
    const now = Date.now();
    let mastered = 0;
    let srsDue = 0;
    const weakList: Array<{ word: (typeof words)[number]; wrongRate: number; total: number }> = [];

    for (const w of words) {
      if (isWordDue(w, now)) srsDue += 1;
      const cat = getWordStatusCategory(w);
      if (cat.key === 'mastered') mastered += 1;
      if (cat.key === 'weak') {
        weakList.push({ word: w, wrongRate: cat.wrongRate, total: cat.total });
      }
    }

    weakList.sort((a, b) => b.wrongRate - a.wrongRate || b.total - a.total);

    const recent = [...words]
      .sort((a, b) => (toMillis(b.createdAt) ?? 0) - (toMillis(a.createdAt) ?? 0))
      .slice(0, 5);

    const masteryPct = words.length ? Math.round((mastered / words.length) * 100) : 0;

    return { mastered, srsDue, weakList, recent, masteryPct };
  }, [words]);

  const nextRank = getNextRank(rank);
  const rankPct = nextRank
    ? Math.min(
        100,
        Math.max(0, Math.round(((totalPoints - rank.min) / (nextRank.min - rank.min)) * 100))
      )
    : 100;

  const onboardingSteps = [
    {
      done: sessions.length > 0,
      text: 'Tạo buổi học đầu tiên',
      cta: 'Tạo buổi học',
      to: '/sessions?action=new'
    },
    {
      done: words.length >= 5,
      text: `Thêm ít nhất 5 từ vựng (${Math.min(words.length, 5)}/5)`,
      cta: 'Thêm từ',
      to: '/vocabulary?action=add'
    },
    {
      done: quizzesCount > 0,
      text: 'Hoàn thành bài luyện tập đầu tiên',
      cta: 'Luyện tập',
      to: '/practice'
    }
  ];
  const onboardingDone = onboardingSteps.filter((s) => s.done).length;
  const showOnboarding =
    !vocabLoading && !sessionsLoading && quizzesLoaded && onboardingDone < onboardingSteps.length;

  const todayTip = TIPS[Math.floor(Date.now() / 86_400_000) % TIPS.length];

  return (
    <div className="space-y-6">
      <DailyGoalHero
        firstName={firstName}
        doneToday={todayCount}
        dailyGoal={dailyGoal}
        hasWords={words.length > 0 || vocabLoading}
        srsDueCount={stats.srsDue}
        weakCount={stats.weakList.length}
      />

      {/* Quick Actions */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" aria-label="Thao tác nhanh">
        {[
          {
            title: 'Thêm từ mới',
            desc: 'Tra nghĩa & IPA tự động',
            icon: Plus,
            color: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
            to: '/vocabulary?action=add'
          },
          {
            title: 'Tạo buổi học',
            desc: 'Gom từ theo chủ đề',
            icon: Layers,
            color: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
            to: '/sessions?action=new'
          },
          {
            title: 'Luyện tập',
            desc: '6 chế độ kể cả SRS',
            icon: Gamepad2,
            color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
            to: '/practice'
          },
          {
            title: 'Xếp hạng',
            desc: 'Xem cấp bậc tuần này',
            icon: Award,
            color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
            to: '/leaderboard'
          }
        ].map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => navigate(item.to)}
            className="flex items-center gap-2.5 sm:gap-3.5 rounded-2xl border border-border bg-card p-3 sm:p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-primary/35 hover:shadow-md cursor-pointer"
          >
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl ${item.color}`}
            >
              <item.icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] sm:text-sm font-semibold text-foreground truncate">
                {item.title}
              </span>
              <span className="block text-[11px] sm:text-xs text-muted-foreground truncate">{item.desc}</span>
            </span>
          </button>
        ))}
      </section>

      {/* Onboarding Checklist */}
      {showOnboarding && (
        <Card className="border-primary/25 bg-primary/[0.02]">
          <CardHeader className="pb-3">
            <CardTitle>
              Bắt đầu nhanh — {onboardingDone}/{onboardingSteps.length} bước
            </CardTitle>
            <CardDescription>Hoàn thành 3 bước cơ bản để mở khóa trải nghiệm tốt nhất.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {onboardingSteps.map((step, i) => {
              const isNext = !step.done && onboardingSteps.findIndex((s) => !s.done) === i;
              return (
                <div
                  key={step.text}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        step.done
                          ? 'bg-emerald-500 text-white'
                          : 'border border-border bg-secondary text-muted-foreground'
                      }`}
                    >
                      {step.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        step.done ? 'line-through text-muted-foreground' : 'text-foreground'
                      }`}
                    >
                      {step.text}
                    </span>
                  </div>
                  {isNext && (
                    <Button size="sm" onClick={() => navigate(step.to)}>
                      {step.cta}
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Row 1: Stats Overview + Rank Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="pb-4">
            <CardTitle>Tổng quan học tập</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {vocabLoading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-22 rounded-xl" />
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-border bg-secondary/35 p-3 sm:p-4">
                    <div className="text-xs font-medium text-muted-foreground">Tổng từ vựng</div>
                    <div className="mt-1 text-xl sm:text-2xl font-bold tabular-nums text-foreground">
                      <NumberTicker value={words.length} />
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/35 p-3 sm:p-4">
                    <div className="text-xs font-medium text-muted-foreground">
                      Đã thuộc ({stats.masteryPct}%)
                    </div>
                    <div className="mt-1 text-xl sm:text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      <NumberTicker value={stats.mastered} />
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/35 p-3 sm:p-4">
                    <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-hidden="true" />{' '}
                      <span className="truncate">Đến hạn SRS</span>
                    </div>
                    <div className="mt-1 text-xl sm:text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      <NumberTicker value={stats.srsDue} />
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/35 p-3 sm:p-4">
                    <div className="text-xs font-medium text-muted-foreground truncate">
                      Bài đã làm ({sessions.length} buổi)
                    </div>
                    <div className="mt-1 text-xl sm:text-2xl font-bold tabular-nums text-primary">
                      <NumberTicker value={quizzesCount} />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Tiến độ thành thạo kho từ</span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {stats.mastered}/{words.length} từ ({stats.masteryPct}%)
                    </span>
                  </div>
                  <Progress value={stats.masteryPct} indicatorClassName="bg-emerald-500" />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 flex flex-col justify-between">
          <CardHeader className="pb-3">
            <CardTitle>Cấp bậc tuần này</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl border"
                style={{
                  borderColor: `${rank.color}40`,
                  backgroundColor: `${rank.color}14`,
                  color: rank.color
                }}
              >
                <RankIcon icon={rank.icon} className="h-6 w-6" />
              </div>
              <div>
                <div className="text-lg font-bold" style={{ color: rank.color }}>
                  {rank.name}
                </div>
                <div className="text-xs font-mono text-muted-foreground tabular-nums">
                  {totalPoints} điểm tuần này
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Progress value={rankPct} indicatorStyle={{ backgroundColor: rank.color }} />
              <div className="text-xs text-muted-foreground">
                {nextRank
                  ? `Cần thêm ${nextRank.min - totalPoints}đ để lên ${nextRank.name}`
                  : 'Bạn đang ở cấp bậc cao nhất!'}
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => navigate('/leaderboard')}
            >
              Xem bảng xếp hạng & 7 bậc
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: CEFR Vocabulary Profile + Activity Heatmap */}
      <CefrDistributionCard words={words} />
      <ActivityHeatmap dailyActivity={dailyActivity} weeks={26} />

      {/* Row 3: 7-day Recharts + Weak Words */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <WeeklyChart dailyActivity={dailyActivity} dailyGoal={dailyGoal} />

        <Card className="flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4.5 w-4.5 text-rose-500" aria-hidden="true" /> Từ hay làm sai
            </CardTitle>
            <CardDescription>Ôn lại những từ này giúp tăng độ chính xác nhanh nhất</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-4">
            {stats.weakList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <ThumbsUp className="h-5 w-5" />
                </div>
                <p className="text-sm text-muted-foreground">
                  {words.length
                    ? 'Chưa có từ nào hay sai. Tiếp tục phát huy!'
                    : 'Thêm từ và luyện tập để xem thống kê tại đây.'}
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-border/70">
                  {stats.weakList.slice(0, 5).map(({ word, wrongRate }) => (
                    <li
                      key={word.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            speakWord(getWordEnglish(word), { audioUrl: word.audioUrl })
                          }
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-primary cursor-pointer"
                          aria-label={`Nghe ${getWordEnglish(word)}`}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <span className="font-semibold text-foreground truncate">
                          {getWordEnglish(word)}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          — {word.meaning}
                        </span>
                      </div>
                      <Badge variant="destructive" className="shrink-0 tabular-nums">
                        {Math.round(wrongRate * 100)}% sai
                      </Badge>
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-fit border-rose-500/30 text-rose-600 hover:bg-rose-500/8 dark:text-rose-400"
                  onClick={() => navigate('/practice?source=weak')}
                >
                  <Zap className="h-4 w-4" aria-hidden="true" /> Ôn {stats.weakList.length} từ hay sai
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Recent Words + Daily Tip */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4.5 w-4.5 text-primary" aria-hidden="true" /> Từ mới thêm gần đây
            </CardTitle>
            {words.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => navigate('/vocabulary')}>
                Xem tất cả
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {stats.recent.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                Chưa có từ vựng nào. Nhấn <strong>Thêm từ mới</strong> để bắt đầu.
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {stats.recent.map((w) => {
                  const eng = getWordEnglish(w);
                  return (
                    <div
                      key={w.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => speakWord(eng, { audioUrl: w.audioUrl })}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-primary cursor-pointer"
                          aria-label={`Nghe ${eng}`}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <span className="font-semibold text-foreground">{eng}</span>
                        <span className="text-muted-foreground truncate">— {w.meaning}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {w.sessionName && <Badge variant="secondary">{w.sessionName}</Badge>}
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatDateVN(w.createdAt)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
              </span>
              Mẹo học hôm nay
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <div className="text-sm font-semibold text-foreground">{todayTip.title}</div>
            <p className="text-sm leading-relaxed text-muted-foreground">{todayTip.text}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
