import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from '@/lib/navigation';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Library,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
  Trash2,
  Volume2
} from 'lucide-react';
import { toast } from 'sonner';
import { useVocabulary } from './useVocabulary';
import { useSessions } from '@/features/sessions/useSessions';
import { WordFormDialog } from './WordFormDialog';
import { VocabDataTable } from './VocabDataTable';
import { isWordDue, formatNextReviewLabel } from '@/features/srs/sm2';
import { speakWord } from '@/lib/audio/speech';
import {
  getPosLabel,
  getWordEnglish,
  getWordStatusCategory,
  normalizeSearch,
  PART_OF_SPEECH_LABELS,
  PRIMARY_POS_OPTIONS
} from '@/lib/utils/text';
import { toMillis } from '@/lib/utils/date';
import { cn } from '@/lib/utils/cn';
import type { VocabularyWord } from '@/types/models';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';

type StatusFilter = 'all' | 'due' | 'mastered' | 'weak' | 'new';
type SortBy = 'az' | 'recent' | 'weak' | 'srs_due';

export function VocabularyPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { words, loading, saveWord, deleteWord } = useVocabulary();
  const { sessions } = useSessions();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [sessionFilter, setSessionFilter] = useState(searchParams.get('session') || 'all');
  const [posFilter, setPosFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortBy>('az');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<VocabularyWord | null>(null);
  const [deletingWord, setDeletingWord] = useState<VocabularyWord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const action = searchParams.get('action');
    const sess = searchParams.get('session');
    const st = searchParams.get('status') as StatusFilter | null;

    if (sess) setSessionFilter(sess);
    if (st && ['all', 'due', 'mastered', 'weak', 'new'].includes(st)) {
      setStatusFilter(st);
    }
    if (action === 'add') {
      setEditingWord(null);
      setDialogOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const kpis = useMemo(() => {
    let mastered = 0;
    let weak = 0;
    let fresh = 0;
    let due = 0;
    const now = Date.now();
    for (const w of words) {
      if (isWordDue(w, now)) due += 1;
      const cat = getWordStatusCategory(w);
      if (cat.key === 'mastered') mastered += 1;
      else if (cat.key === 'weak') weak += 1;
      else if (cat.key === 'new') fresh += 1;
    }
    return { total: words.length, due, mastered, weak, fresh };
  }, [words]);

  const filteredWords = useMemo(() => {
    const keyword = normalizeSearch(searchQuery);
    const sessionName = sessions.find((s) => s.id === sessionFilter)?.name || '';
    const now = Date.now();

    const list = words.filter((w) => {
      const matchSession =
        sessionFilter === 'all' ||
        w.sessionId === sessionFilter ||
        (!w.sessionId && w.sessionName === sessionName);

      const matchPos = posFilter === 'all' || (w.partOfSpeech || 'other') === posFilter;

      let matchStatus = true;
      if (statusFilter === 'due') {
        matchStatus = isWordDue(w, now);
      } else if (statusFilter !== 'all') {
        matchStatus = getWordStatusCategory(w).key === statusFilter;
      }

      if (!matchSession || !matchPos || !matchStatus) return false;
      if (!keyword) return true;

      const bag = normalizeSearch(
        [
          getWordEnglish(w),
          w.meaning,
          w.phonetic,
          w.sessionName,
          getPosLabel(w.partOfSpeech)
        ].join(' ')
      );
      return bag.includes(keyword);
    });

    const sorted = [...list];
    if (sortBy === 'recent') {
      sorted.sort((a, b) => (toMillis(b.createdAt) ?? 0) - (toMillis(a.createdAt) ?? 0));
    } else if (sortBy === 'weak') {
      sorted.sort((a, b) => {
        const ca = getWordStatusCategory(a);
        const cb = getWordStatusCategory(b);
        return cb.wrongRate - ca.wrongRate || cb.total - ca.total;
      });
    } else if (sortBy === 'srs_due') {
      sorted.sort(
        (a, b) =>
          (a.srs?.nextReviewAt ?? Number.MAX_SAFE_INTEGER) -
          (b.srs?.nextReviewAt ?? Number.MAX_SAFE_INTEGER)
      );
    } else {
      sorted.sort((a, b) => getWordEnglish(a).localeCompare(getWordEnglish(b)));
    }
    return sorted;
  }, [words, sessions, searchQuery, sessionFilter, posFilter, statusFilter, sortBy]);

  const hasFilters = Boolean(
    searchQuery || sessionFilter !== 'all' || posFilter !== 'all' || statusFilter !== 'all'
  );

  const clearFilters = () => {
    setSearchQuery('');
    setSessionFilter('all');
    setPosFilter('all');
    setStatusFilter('all');
    setSortBy('az');
  };

  const confirmDelete = async () => {
    if (!deletingWord) return;
    setDeleting(true);
    try {
      await deleteWord(deletingWord.id);
      toast.success(`Đã xóa từ "${getWordEnglish(deletingWord)}"`);
      setDeletingWord(null);
    } catch (err) {
      toast.error((err as Error).message || 'Không thể xóa từ vựng.');
    } finally {
      setDeleting(false);
    }
  };

  const kpiCards: Array<{
    key: StatusFilter;
    label: string;
    value: number;
    icon: typeof Library;
    iconBg: string;
  }> = [
    {
      key: 'all',
      label: 'Tất cả từ',
      value: kpis.total,
      icon: Library,
      iconBg: 'bg-primary/10 text-primary'
    },
    {
      key: 'due',
      label: 'Cần ôn SRS',
      value: kpis.due,
      icon: Clock,
      iconBg: 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
    },
    {
      key: 'mastered',
      label: 'Đã thuộc',
      value: kpis.mastered,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
    },
    {
      key: 'weak',
      label: 'Hay làm sai',
      value: kpis.weak,
      icon: AlertCircle,
      iconBg: 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
    },
    {
      key: 'new',
      label: 'Từ mới',
      value: kpis.fresh,
      icon: Sparkles,
      iconBg: 'bg-violet-500/12 text-violet-600 dark:text-violet-400'
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kho từ vựng"
        subtitle="Quản lý kho từ cá nhân, tra cứu nghĩa & phiên âm IPA tự động và lịch ôn tập SRS"
        icon={<BookOpen />}
        actions={
          <>
            {kpis.due > 0 && (
              <Button
                variant="outline"
                onClick={() => navigate('/practice?mode=srs_flashcard&source=srs_due')}
              >
                <Clock className="h-4 w-4 text-amber-500" aria-hidden="true" /> Ôn {kpis.due} từ đến hạn
              </Button>
            )}
            <Button
              onClick={() => {
                setEditingWord(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Thêm từ mới
            </Button>
          </>
        }
      />

      {/* Clean KPI Filter Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((item) => {
          const active = statusFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              aria-pressed={active}
              className={cn(
                'flex items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-150 cursor-pointer',
                active
                  ? 'border-primary/50 bg-primary/[0.05] shadow-[0_1px_2px_rgba(79,70,229,0.08)] ring-1 ring-primary/20'
                  : 'border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-primary/25 hover:bg-secondary/40'
              )}
            >
              <div
                aria-hidden="true"
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                  item.iconBg
                )}
              >
                <item.icon className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xl font-bold tabular-nums leading-tight text-foreground">
                  {item.value}
                </div>
                <div className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                  {item.label}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Table Card */}
      <Card>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                placeholder="Tìm từ tiếng Anh, nghĩa, phiên âm, buổi học..."
                className="pl-10 rounded-xl"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="md:col-span-3">
              <Select value={sessionFilter} onValueChange={setSessionFilter}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Tất cả buổi học" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả buổi học</SelectItem>
                  {sessions.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select value={posFilter} onValueChange={setPosFilter}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Loại từ" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả loại từ</SelectItem>
                  {PRIMARY_POS_OPTIONS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {PART_OF_SPEECH_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="az">Sắp xếp: A → Z</SelectItem>
                  <SelectItem value="recent">Mới thêm gần đây</SelectItem>
                  <SelectItem value="weak">Hay sai nhất</SelectItem>
                  <SelectItem value="srs_due">Đến hạn SRS trước</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {loading
                ? 'Đang tải kho từ vựng...'
                : words.length
                  ? `Hiển thị ${filteredWords.length} / ${words.length} từ vựng`
                  : 'Chưa có từ vựng nào trong kho'}
            </span>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Xóa bộ lọc
              </Button>
            )}
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredWords.length === 0 ? (
            <EmptyState
              icon={
                words.length === 0 ? (
                  <BookOpen className="h-6 w-6 text-primary" />
                ) : (
                  <SearchX className="h-6 w-6 text-muted-foreground" />
                )
              }
              title={
                words.length === 0 ? 'Chưa có từ vựng nào' : 'Không tìm thấy từ phù hợp'
              }
              description={
                words.length === 0
                  ? 'Thêm từ đầu tiên — EV Master sẽ tự tra nghĩa, phiên âm IPA và loại từ cho bạn.'
                  : 'Hãy thử đổi từ khóa hoặc nhấn "Xóa bộ lọc" ở phía trên.'
              }
              action={
                words.length === 0 ? (
                  <Button
                    onClick={() => {
                      setEditingWord(null);
                      setDialogOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" /> Thêm từ đầu tiên
                  </Button>
                ) : (
                  <Button variant="outline" onClick={clearFilters}>
                    <RotateCcw className="h-4 w-4" /> Xóa bộ lọc
                  </Button>
                )
              }
            />
          ) : (
            <>
              <VocabDataTable
                words={filteredWords}
                showSessionTag={sessionFilter === 'all'}
                onEdit={(w) => {
                  setEditingWord(w);
                  setDialogOpen(true);
                }}
                onDelete={(w) => setDeletingWord(w)}
              />

              <div className="grid gap-3 md:hidden">
                {filteredWords.map((w) => {
                  const eng = getWordEnglish(w);
                  const posLabel = getPosLabel(w.partOfSpeech);
                  const cat = getWordStatusCategory(w);
                  const srs = formatNextReviewLabel(w.srs);

                  return (
                    <article
                      key={w.id}
                      className="rounded-xl border border-border bg-card p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-base font-semibold text-foreground truncate">
                            {eng}
                          </div>
                          {w.phonetic && (
                            <div className="font-mono text-xs text-muted-foreground">
                              {w.phonetic}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9"
                            onClick={() => speakWord(eng, { audioUrl: w.audioUrl })}
                            aria-label={`Nghe phát âm ${eng}`}
                          >
                            <Volume2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9"
                            onClick={() => {
                              setEditingWord(w);
                              setDialogOpen(true);
                            }}
                            aria-label={`Sửa ${eng}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-muted-foreground hover:text-destructive"
                            onClick={() => setDeletingWord(w)}
                            aria-label={`Xóa ${eng}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="text-sm text-foreground">{w.meaning}</div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {posLabel && <Badge variant="secondary">{posLabel}</Badge>}
                        {w.sessionName && <Badge variant="outline">{w.sessionName}</Badge>}
                        <Badge variant={srs.isDue ? 'warning' : srs.isNew ? 'purple' : 'outline'}>
                          {srs.label}
                        </Badge>
                        {cat.total > 0 && (
                          <Badge
                            variant={
                              cat.acc >= 80
                                ? 'success'
                                : cat.acc >= 60
                                  ? 'warning'
                                  : 'destructive'
                            }
                          >
                            {cat.acc}% ({cat.total})
                          </Badge>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <WordFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingWord={editingWord}
        sessions={sessions}
        defaultSessionId={sessionFilter}
        onSave={saveWord}
      />

      <Dialog open={Boolean(deletingWord)} onOpenChange={(o) => !o && setDeletingWord(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Xác nhận xóa từ vựng</DialogTitle>
            <DialogDescription>
              Bạn có chắc muốn xóa từ{' '}
              <strong className="text-foreground">
                "{deletingWord ? getWordEnglish(deletingWord) : ''}"
              </strong>
              ? Thao tác này không thể hoàn tác.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingWord(null)} disabled={deleting}>
              Hủy
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
              Xóa từ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
