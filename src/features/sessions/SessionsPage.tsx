import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from '@/lib/navigation';
import { motion } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  FolderOpen,
  Layers,
  Loader2,
  Play,
  Plus,
  Save,
  Search,
  SearchX,
  Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import { useSessions } from './useSessions';
import { useVocabulary } from '@/features/vocabulary/useVocabulary';
import { isWordDue } from '@/features/srs/sm2';
import { getWordStatusCategory, normalizeSearch } from '@/lib/utils/text';
import type { StudySession } from '@/types/models';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';

export function SessionsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { sessions, loading, createSession, deleteSession } = useSessions();
  const { words } = useVocabulary();

  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const [deletingSession, setDeletingSession] = useState<StudySession | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setCreateOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const sessionStats = useMemo(() => {
    const now = Date.now();
    const map = new Map<
      string,
      { total: number; mastered: number; weak: number; due: number; pct: number }
    >();

    for (const s of sessions) {
      const sWords = words.filter(
        (w) => w.sessionId === s.id || (!w.sessionId && w.sessionName === s.name)
      );
      const total = sWords.length;
      let mastered = 0;
      let weak = 0;
      let due = 0;
      for (const w of sWords) {
        const cat = getWordStatusCategory(w);
        if (cat.key === 'mastered') mastered += 1;
        if (cat.key === 'weak') weak += 1;
        if (isWordDue(w, now)) due += 1;
      }
      const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
      map.set(s.id, { total, mastered, weak, due, pct });
    }
    return map;
  }, [sessions, words]);

  const filteredSessions = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return sessions;
    return sessions.filter((s) => normalizeSearch(s.name).includes(q));
  }, [sessions, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      toast.warning('Vui lòng nhập tên buổi học.');
      return;
    }
    setCreating(true);
    try {
      await createSession(trimmed);
      toast.success(`Đã tạo buổi học "${trimmed}"`);
      setNewName('');
      setCreateOpen(false);
    } catch (err) {
      toast.error((err as Error).message || 'Không thể tạo buổi học.');
    } finally {
      setCreating(false);
    }
  };

  const handleRequestDelete = (session: StudySession) => {
    const stats = sessionStats.get(session.id);
    if (stats && stats.total > 0) {
      toast.warning(
        `Buổi "${session.name}" đang có ${stats.total} từ. Hãy xóa hoặc chuyển các từ trước khi xóa buổi học.`
      );
      return;
    }
    setDeletingSession(session);
  };

  const confirmDelete = async () => {
    if (!deletingSession) return;
    setDeleting(true);
    try {
      await deleteSession(deletingSession.id);
      toast.success(`Đã xóa buổi học "${deletingSession.name}"`);
      setDeletingSession(null);
    } catch (err) {
      toast.error((err as Error).message || 'Xóa buổi học thất bại.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buổi học"
        subtitle="Tổ chức từ vựng theo chủ đề hoặc ngày học và theo dõi mức độ thành thạo"
        icon={<Layers />}
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Tạo buổi học mới
          </Button>
        }
      />

      {/* Toolbar: Metrics + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="tabular-nums">{sessions.length} buổi học</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span className="tabular-nums">{words.length} từ vựng</span>
          </div>
        </div>

        <div className="relative w-full sm:w-80">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Tìm nhanh buổi học..."
            className="pl-10 rounded-xl bg-card"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Sessions Grid — Clean uniform cards, NO colored top borders */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-52 w-full rounded-2xl" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-6 w-6 text-primary" />}
          title="Chưa có buổi học nào"
          description="Gom 10–20 từ cùng chủ đề vào một buổi học sẽ giúp não dễ liên kết và ôn tập hiệu quả hơn."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Tạo buổi học đầu tiên
            </Button>
          }
        />
      ) : filteredSessions.length === 0 ? (
        <EmptyState
          icon={<SearchX className="h-6 w-6 text-muted-foreground" />}
          title="Không tìm thấy buổi học phù hợp"
          description="Hãy thử tìm với từ khóa khác."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSessions.map((session, idx) => {
            const st = sessionStats.get(session.id) || {
              total: 0,
              mastered: 0,
              weak: 0,
              due: 0,
              pct: 0
            };
            const isComplete = st.total > 0 && st.pct === 100;

            return (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.2), duration: 0.2 }}
              >
                <Card className="group flex h-full flex-col justify-between p-4 sm:p-5 hover:border-primary/35 hover:shadow-md">
                  <div className="space-y-4">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          aria-hidden="true"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary transition-colors group-hover:bg-primary/10"
                        >
                          <FolderOpen className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-semibold text-foreground truncate">
                            {session.name}
                          </h3>
                          <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            {st.total} từ vựng
                          </div>
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 shrink-0 text-muted-foreground/70 hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleRequestDelete(session)}
                        title="Xóa buổi học"
                        aria-label={`Xóa ${session.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Status Badges */}
                    <div className="flex min-h-[24px] flex-wrap items-center gap-1.5">
                      {st.due > 0 && (
                        <Badge variant="warning">
                          <Clock className="h-3 w-3" aria-hidden="true" /> {st.due} đến hạn SRS
                        </Badge>
                      )}
                      {st.weak > 0 && (
                        <Badge variant="destructive">
                          <AlertCircle className="h-3 w-3" aria-hidden="true" /> {st.weak} hay sai
                        </Badge>
                      )}
                      {isComplete && (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Đã thuộc hết
                        </Badge>
                      )}
                      {st.total === 0 && <Badge variant="outline">Chưa có từ</Badge>}
                      {st.total > 0 && !isComplete && st.weak === 0 && st.due === 0 && (
                        <Badge variant="secondary">Đang học</Badge>
                      )}
                    </div>

                    {/* Progress */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Tiến độ thuộc từ</span>
                        <span className="font-semibold text-foreground tabular-nums">
                          {st.mastered}/{st.total}{' '}
                          <span className="text-muted-foreground font-normal">({st.pct}%)</span>
                        </span>
                      </div>
                      <Progress
                        value={st.pct}
                        className="h-2"
                        indicatorClassName={isComplete ? 'bg-emerald-500' : 'bg-primary'}
                      />
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="mt-4 sm:mt-5 flex items-center gap-2 pt-3 border-t border-border/60">
                    <Button
                      size="sm"
                      className="flex-1 h-10 sm:h-9"
                      disabled={st.total === 0}
                      onClick={() => navigate(`/practice?session=${encodeURIComponent(session.id)}`)}
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" /> Luyện tập
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-10 sm:h-9"
                      onClick={() =>
                        navigate(`/vocabulary?session=${encodeURIComponent(session.id)}`)
                      }
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Xem từ
                    </Button>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Create Session Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Tạo buổi học mới</DialogTitle>
            <DialogDescription>
              Đặt tên theo chủ đề hoặc ngày học để dễ quản lý và ôn luyện.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="session-name">Tên buổi học *</Label>
              <Input
                id="session-name"
                autoFocus
                placeholder="Ví dụ: Buổi 1 - Giao tiếp công sở"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                disabled={creating}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={creating}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Tạo buổi học
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deletingSession)} onOpenChange={(o) => !o && setDeletingSession(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Xác nhận xóa buổi học</DialogTitle>
            <DialogDescription>
              Bạn có chắc muốn xóa buổi học{' '}
              <strong className="text-foreground">"{deletingSession?.name}"</strong> không?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingSession(null)}
              disabled={deleting}
            >
              Hủy
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
              Xóa buổi học
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
