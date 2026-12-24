import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@/lib/navigation';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query
} from 'firebase/firestore';
import {
  Award,
  BarChart3,
  ClipboardCheck,
  Flame,
  History,
  Play,
  Target,
  Volume2
} from 'lucide-react';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/features/auth/AuthProvider';
import { useVocabulary } from '@/features/vocabulary/useVocabulary';
import { getModeMeta } from '@/features/practice/practiceUtils';
import { speakWord } from '@/lib/audio/speech';
import { getPosLabel, getWordEnglish } from '@/lib/utils/text';
import { formatDateTimeVN, formatDateVN } from '@/lib/utils/date';
import type { PracticeDirection, QuizAttempt } from '@/types/models';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { NumberTicker } from '@/components/shared/NumberTicker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';

function formatDirection(direction?: PracticeDirection): string {
  if (direction === 'en-vi') return 'EN → VI';
  if (direction === 'vi-en') return 'VI → EN';
  if (direction === 'ai') return 'AI CEFR';
  if (direction === 'both') return 'Hai chiều';
  return 'Ngẫu nhiên';
}

export function ResultsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { words, loading: vocabLoading } = useVocabulary();

  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [attemptsLoading, setAttemptsLoading] = useState(true);
  const [tab, setTab] = useState<'all' | 'history' | 'mastered'>('all');

  useEffect(() => {
    if (!user || !db) {
      setAttempts([]);
      setAttemptsLoading(false);
      return;
    }

    const q = query(
      collection(db, 'users', user.uid, 'quizAttempts'),
      orderBy('createdAt', 'desc'),
      limit(25)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setAttempts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }))
        );
        setAttemptsLoading(false);
      },
      (err) => {
        console.error('Load quizAttempts error:', err);
        setAttemptsLoading(false);
      }
    );

    return unsub;
  }, [user]);

  const masteredWords = useMemo(() => {
    return words
      .filter((w) => (w.stats?.accuracy || 0) >= 80 && (w.stats?.totalAnswered || 0) > 0)
      .sort(
        (a, b) =>
          (b.stats?.accuracy || 0) - (a.stats?.accuracy || 0) ||
          (b.stats?.totalAnswered || 0) - (a.stats?.totalAnswered || 0)
      )
      .slice(0, 20);
  }, [words]);

  const kpis = useMemo(() => {
    const totalAttempts = attempts.length;
    const avgAcc = totalAttempts
      ? Math.round(
          attempts.reduce((sum, a) => {
            const total = a.totalQuestions || a.total || 0;
            const correct = a.correctAnswers || a.correct || 0;
            const pct =
              a.scorePercent ?? a.percent ?? Math.round((correct / Math.max(total, 1)) * 100);
            return sum + pct;
          }, 0) / totalAttempts
        )
      : 0;
    const bestPoints = attempts.reduce((max, a) => Math.max(max, Number(a.points || 0)), 0);
    return { totalAttempts, avgAcc, masteredCount: masteredWords.length, bestPoints };
  }, [attempts, masteredWords.length]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kết quả học tập"
        subtitle="Theo dõi độ chính xác, lịch sử bài làm gần đây và những từ đã thuộc vững"
        icon={<BarChart3 />}
        actions={
          <Button onClick={() => navigate('/practice')}>
            <Play className="h-4 w-4" aria-hidden="true" /> Luyện tập ngay
          </Button>
        }
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Bài gần đây</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-foreground">
            <NumberTicker value={kpis.totalAttempts} />
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Chính xác TB</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <Target className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            <NumberTicker value={kpis.avgAcc} suffix="%" />
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Từ đạt ≥ 80%</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-violet-600 dark:text-violet-400">
            <NumberTicker value={kpis.masteredCount} />
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Điểm cao nhất / bài</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            <NumberTicker value={kpis.bestPoints} suffix="đ" />
          </div>
        </Card>
      </div>

      {/* View Filter Tabs */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
          <TabsTrigger value="all" className="text-xs sm:text-sm">Tất cả</TabsTrigger>
          <TabsTrigger value="history" className="text-xs sm:text-sm">Lịch sử</TabsTrigger>
          <TabsTrigger value="mastered" className="text-xs sm:text-sm">Đã thuộc</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* History Section */}
      {tab !== 'mastered' && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" /> Lịch sử bài làm gần đây
            </CardTitle>
            <CardDescription>Tối đa 25 lượt luyện tập mới nhất trên cả 6 chế độ</CardDescription>
          </CardHeader>
          <CardContent>
            {attemptsLoading ? (
              <div className="space-y-2.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 rounded-xl" />
                ))}
              </div>
            ) : attempts.length === 0 ? (
              <EmptyState
                icon={<ClipboardCheck className="h-6 w-6 text-primary" />}
                title="Chưa có bài luyện tập nào"
                description="Hoàn thành bài đầu tiên để xem thống kê chi tiết tại đây."
                action={
                  <Button size="sm" onClick={() => navigate('/practice')}>
                    Bắt đầu luyện tập
                  </Button>
                }
              />
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-border">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground">
                      <tr className="border-b border-border">
                        <th className="px-4 py-3 font-semibold">Ngày làm</th>
                        <th className="px-4 py-3 font-semibold">Chế độ</th>
                        <th className="px-4 py-3 font-semibold">Chiều dịch</th>
                        <th className="px-4 py-3 font-semibold">Đúng / Tổng</th>
                        <th className="px-4 py-3 font-semibold">Điểm</th>
                        <th className="px-4 py-3 font-semibold text-right">Kết quả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-card">
                      {attempts.map((a) => {
                        const total = a.totalQuestions || a.total || 0;
                        const correct = a.correctAnswers || a.correct || 0;
                        const pct =
                          a.scorePercent ??
                          a.percent ??
                          Math.round((correct / Math.max(total, 1)) * 100);
                        const meta = getModeMeta(a.mode);

                        return (
                          <tr key={a.id} className="hover:bg-secondary/40 transition-colors">
                            <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                              {formatDateTimeVN(a.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="default">{meta.shortLabel}</Badge>
                            </td>
                            <td className="px-4 py-3 text-xs font-medium text-muted-foreground">
                              {formatDirection(a.direction || a.directionMode)}
                            </td>
                            <td className="px-4 py-3 font-semibold tabular-nums">
                              {correct}/{total}
                            </td>
                            <td className="px-4 py-3 font-bold text-primary tabular-nums">
                              {a.points ? `+${a.points}đ` : '—'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Badge
                                variant={
                                  pct >= 80 ? 'success' : pct >= 60 ? 'warning' : 'destructive'
                                }
                              >
                                {pct}%
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="grid gap-2.5 md:hidden">
                  {attempts.map((a) => {
                    const total = a.totalQuestions || a.total || 0;
                    const correct = a.correctAnswers || a.correct || 0;
                    const pct =
                      a.scorePercent ??
                      a.percent ??
                      Math.round((correct / Math.max(total, 1)) * 100);
                    const meta = getModeMeta(a.mode);
                    return (
                      <div
                        key={a.id}
                        className="rounded-xl border border-border bg-card p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="default">{meta.shortLabel}</Badge>
                          <Badge
                            variant={pct >= 80 ? 'success' : pct >= 60 ? 'warning' : 'destructive'}
                          >
                            {pct}%
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">
                            Đúng {correct}/{total}
                            {a.points ? ` · +${a.points}đ` : ''}
                          </span>
                          <span className="text-muted-foreground">{formatDateVN(a.createdAt)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Mastered Words Section */}
      {tab !== 'history' && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-emerald-500" /> Từ đã thuộc vững
            </CardTitle>
            <CardDescription>Top 20 từ có độ chính xác ≥ 80%</CardDescription>
          </CardHeader>
          <CardContent>
            {vocabLoading ? (
              <div className="space-y-2.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 rounded-xl" />
                ))}
              </div>
            ) : masteredWords.length === 0 ? (
              <EmptyState
                icon={<Award className="h-6 w-6 text-emerald-500" />}
                title="Chưa có từ nào đạt mốc 80%"
                description="Luyện tập đều mỗi ngày để chinh phục danh sách này nhé."
                action={
                  <Button size="sm" onClick={() => navigate('/practice')}>
                    Luyện tập ngay
                  </Button>
                }
              />
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-border">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground">
                      <tr className="border-b border-border">
                        <th className="px-4 py-3 font-semibold">#</th>
                        <th className="px-4 py-3 font-semibold">Từ tiếng Anh</th>
                        <th className="px-4 py-3 font-semibold">Loại từ</th>
                        <th className="px-4 py-3 font-semibold">Nghĩa</th>
                        <th className="px-4 py-3 font-semibold">Độ chính xác</th>
                        <th className="px-4 py-3 font-semibold text-right">Số lượt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-card">
                      {masteredWords.map((w, idx) => {
                        const eng = getWordEnglish(w);
                        const pos = getPosLabel(w.partOfSpeech);
                        return (
                          <tr key={w.id} className="hover:bg-secondary/40 transition-colors">
                            <td className="px-4 py-3 font-bold text-muted-foreground tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => speakWord(eng, { audioUrl: w.audioUrl })}
                                  className="text-muted-foreground hover:text-primary cursor-pointer"
                                  aria-label={`Nghe ${eng}`}
                                >
                                  <Volume2 className="h-4 w-4" />
                                </button>
                                <span className="font-bold">{eng}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {pos ? <Badge variant="secondary">{pos}</Badge> : '—'}
                            </td>
                            <td className="px-4 py-3">{w.meaning}</td>
                            <td className="px-4 py-3">
                              <Badge variant="success">{w.stats?.accuracy || 0}%</Badge>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-muted-foreground tabular-nums">
                              {w.stats?.totalAnswered || 0}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="grid gap-2.5 md:hidden">
                  {masteredWords.map((w, idx) => {
                    const eng = getWordEnglish(w);
                    const pos = getPosLabel(w.partOfSpeech);
                    return (
                      <div
                        key={w.id}
                        className="rounded-xl border border-border bg-card p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-muted-foreground tabular-nums">
                              #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => speakWord(eng, { audioUrl: w.audioUrl })}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-primary cursor-pointer"
                              aria-label={`Nghe ${eng}`}
                            >
                              <Volume2 className="h-4 w-4" />
                            </button>
                            <span className="font-bold text-foreground truncate">{eng}</span>
                          </div>
                          <Badge variant="success" className="shrink-0 tabular-nums">
                            {w.stats?.accuracy || 0}%
                          </Badge>
                        </div>
                        <div className="text-sm text-foreground">{w.meaning}</div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground pt-0.5">
                          <span>{pos ? <Badge variant="secondary">{pos}</Badge> : '—'}</span>
                          <span className="tabular-nums">{w.stats?.totalAnswered || 0} lượt ôn</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
