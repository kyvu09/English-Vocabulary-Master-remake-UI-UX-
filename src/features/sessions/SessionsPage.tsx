import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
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

const SESSION_ACCENTS = ['#2563eb', '#059669', '#7c3aed', '#d97706', '#e11d48', '#0284c7'];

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
        subtitle="Gom nhóm từ vựng theo chủ đề và theo dõi tiến độ thuộc & lịch ôn từng buổi"
        icon={<Layers className="h-7 w-7 text-primary" />}
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Tạo buổi học mới
          </Button>
        }
      />

      {/* Summary & Search Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold shadow-2xs">
            <Layers className="h-4 w-4 text-primary" />
            <span className="tabular-nums">{sessions.length} buổi học</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold shadow-2xs">
            <BookOpen className="h-4 w-4 text-emerald-500" />
            <span className="tabular-nums">{words.length} từ vựng</span>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Tìm nhanh buổi học..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Sessions Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-2xl" />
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
            const accent = SESSION_ACCENTS[idx % SESSION_ACCENTS.length];

            return (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.04, 0.25), duration: 0.22 }}
              >
                <Card
                  className="group relative flex h-full flex-col justify-between overflow-hidden p-5 hover:shadow-md transition-shadow"
                  style={{ borderTopWidth: '3px', borderTopColor: accent }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-foreground line-clamp-2">
                        {session.name}
                      </h3>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleRequestDelete(session)}
                        title="Xóa buổi học"
                        aria-label={`Xóa ${session.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-3xl font-extrabold tabular-nums text-foreground">
                        {st.total}
                        <span className="ml-1 text-xs font-semibold text-muted-foreground">từ</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {st.due > 0 && (
                          <Badge variant="warning">
                            <Clock className="h-3 w-3" /> {st.due} đến hạn
                          </Badge>
                        )}
                        {st.weak > 0 ? (
                          <Badge variant="destructive">
                            <AlertCircle className="h-3 w-3" /> {st.weak} hay sai
                          </Badge>
                        ) : st.total > 0 && st.pct === 100 ? (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" /> Đã thuộc hết
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Tiến độ thuộc từ</span>
                        <span className="font-semibold tabular-nums">
                          {st.mastered}/{st.total} ({st.pct}%)
                        </span>
                      </div>
                      <Progress
                        value={st.pct}
                        className="h-2"
                        indicatorStyle={{ backgroundColor: accent }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={st.total === 0}
                      onClick={() => navigate(`/practice?session=${encodeURIComponent(session.id)}`)}
                    >
                      <Play className="h-3.5 w-3.5" /> Luyện tập
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() =>
                        navigate(`/vocabulary?session=${encodeURIComponent(session.id)}`)
                      }
                    >
                      <BookOpen className="h-3.5 w-3.5" /> Xem từ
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
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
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
