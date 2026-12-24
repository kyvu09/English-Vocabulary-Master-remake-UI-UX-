import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Save,
  Settings,
  Sparkles
} from 'lucide-react';
import { toast } from 'sonner';
import {
  runHybridCefrClassification,
  type CefrClassificationProposal,
  type ClassifyProgress
} from './cefrClassifier';
import { ALL_CEFR_LEVELS, CEFR_META, CEFR_ORDERED_LEVELS, getWordCefrLevel } from './cefrUtils';
import { CefrBadge } from './CefrBadge';
import { getEffectiveGeminiApiKey } from '@/lib/ai/gemini';
import { navigateTo } from '@/lib/navigation';
import type { CefrLevel, VocabularyWord } from '@/types/models';
import type { CefrBatchUpdateItem } from '@/features/vocabulary/useVocabulary';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';

interface BatchCefrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  words: VocabularyWord[];
  onCommit: (items: CefrBatchUpdateItem[]) => Promise<number>;
}

type Stage = 'ready' | 'running' | 'preview';

export function BatchCefrDialog({
  open,
  onOpenChange,
  words,
  onCommit
}: BatchCefrDialogProps) {
  const [stage, setStage] = useState<Stage>('ready');
  const [reclassifyAuto, setReclassifyAuto] = useState(false);
  const [progress, setProgress] = useState<ClassifyProgress | null>(null);
  const [proposals, setProposals] = useState<CefrClassificationProposal[]>([]);
  const [aiWarning, setAiWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hasGeminiKey = Boolean(getEffectiveGeminiApiKey());

  const targetWords = useMemo(() => {
    return words.filter((w) => {
      if (w.cefrSource === 'manual') return false; // Never overwrite manual edits
      const current = getWordCefrLevel(w);
      if (reclassifyAuto) return true;
      return current === 'UNKNOWN';
    });
  }, [words, reclassifyAuto]);

  const previewCounts = useMemo(() => {
    const counts: Record<CefrLevel, number> = {
      A1: 0,
      A2: 0,
      B1: 0,
      B2: 0,
      C1: 0,
      C2: 0,
      UNKNOWN: 0
    };
    for (const p of proposals) {
      counts[p.cefrLevel] += 1;
    }
    return counts;
  }, [proposals]);

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && stage !== 'running' && !saving) {
      setStage('ready');
      setProposals([]);
      setAiWarning(null);
      setProgress(null);
      onOpenChange(false);
    }
  };

  const handleRun = async () => {
    if (targetWords.length === 0) {
      toast.info('Tất cả từ vựng đều đã được phân loại.');
      return;
    }

    setStage('running');
    setAiWarning(null);
    setProgress({
      processed: 0,
      total: targetWords.length,
      stage: 'lexicon',
      message: 'Đang chuẩn bị danh sách từ...'
    });

    try {
      const res = await runHybridCefrClassification(targetWords, {
        useAi: true,
        onProgress: (p) => setProgress(p)
      });
      setProposals(res.proposals);
      setAiWarning(res.aiWarning || null);
      setStage('preview');
    } catch (err) {
      toast.error((err as Error).message || 'Phân loại thất bại.');
      setStage('ready');
    }
  };

  const handleOverrideProposal = (wordId: string, level: CefrLevel) => {
    setProposals((prev) =>
      prev.map((p) =>
        p.wordId === wordId
          ? { ...p, cefrLevel: level, cefrSource: 'manual', cefrConfidence: 1 }
          : p
      )
    );
  };

  const handleSaveAll = async () => {
    if (!proposals.length) return;
    setSaving(true);
    try {
      const items: CefrBatchUpdateItem[] = proposals.map((p) => ({
        wordId: p.wordId,
        cefrLevel: p.cefrLevel,
        cefrSource: p.cefrSource,
        cefrConfidence: p.cefrConfidence
      }));
      const count = await onCommit(items);
      toast.success(`Đã cập nhật trình độ CEFR cho ${count} từ vựng!`);
      setStage('ready');
      setProposals([]);
      onOpenChange(false);
    } catch (err) {
      toast.error((err as Error).message || 'Không thể lưu vào Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const progressPct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.processed / progress.total) * 100))
      : 0;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[88vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
            Phân loại CEFR tự động (A1 → C2)
          </DialogTitle>
          <DialogDescription>
            Đối chiếu chuẩn CEFR kết hợp Gemini AI phân tích đúng theo nghĩa tiếng Việt và loại từ.
            Không xóa hay thay đổi dữ liệu học tập hiện có.
          </DialogDescription>
        </DialogHeader>

        {stage === 'ready' && (
          <div className="space-y-4 py-2">
            <div className="rounded-2xl border border-border bg-secondary/40 p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Số từ sẽ được phân loại:</span>
                <strong className="text-base tabular-nums text-foreground">
                  {targetWords.length} từ
                </strong>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Từ bạn đã chỉnh tay (luôn được bảo vệ):</span>
                <span className="font-semibold tabular-nums">
                  {words.filter((w) => w.cefrSource === 'manual').length} từ
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
              <div>
                <div className="text-sm font-semibold">Phân loại lại cả từ đã gán tự động</div>
                <div className="text-xs text-muted-foreground">
                  Tắt để chỉ phân loại các từ chưa có cấp độ (nhanh và tiết kiệm hơn)
                </div>
              </div>
              <Switch checked={reclassifyAuto} onCheckedChange={setReclassifyAuto} />
            </div>

            {!hasGeminiKey && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1.5">
                  <p>
                    Chưa cấu hình <strong>Gemini API Key</strong>. Hệ thống vẫn có thể đối chiếu bộ
                    từ cơ bản offline, nhưng nên thêm key miễn phí để AI phân loại chính xác toàn bộ
                    kho từ theo ngữ cảnh.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigateTo('/settings')}
                  >
                    <Settings className="h-3.5 w-3.5" /> Cấu hình Gemini Key
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {stage === 'running' && (
          <div className="py-8 space-y-4 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-foreground">
                {progress?.message || 'Đang phân loại...'}
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                {progress?.processed || 0} / {progress?.total || targetWords.length} từ ({progressPct}%)
              </div>
            </div>
            <Progress value={progressPct} className="h-2.5 max-w-md mx-auto" />
          </div>
        )}

        {stage === 'preview' && (
          <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
            {aiWarning && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{aiWarning}</span>
              </div>
            )}

            {/* Distribution preview strip */}
            <div className="flex flex-wrap items-center gap-1.5">
              {CEFR_ORDERED_LEVELS.map((lvl) => (
                <div
                  key={lvl}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-2.5 py-1 text-xs"
                >
                  <CefrBadge level={lvl} showTooltip={false} />
                  <span className="font-bold tabular-nums">{previewCounts[lvl]}</span>
                </div>
              ))}
              {previewCounts.UNKNOWN > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-2.5 py-1 text-xs">
                  <CefrBadge level="UNKNOWN" showTooltip={false} />
                  <span className="font-bold tabular-nums">{previewCounts.UNKNOWN}</span>
                </div>
              )}
            </div>

            {/* Scrollable review list */}
            <div className="flex-1 overflow-y-auto rounded-xl border border-border divide-y divide-border/70 max-h-[340px]">
              {proposals.map((p) => (
                <div
                  key={p.wordId}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm bg-card"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-foreground truncate">{p.english}</div>
                    <div className="text-xs text-muted-foreground truncate">{p.meaning}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-[11px] text-muted-foreground">
                      {p.cefrSource === 'ai'
                        ? 'AI'
                        : p.cefrSource === 'manual'
                          ? 'Thủ công'
                          : 'Chuẩn'}
                    </span>
                    <Select
                      value={p.cefrLevel}
                      onValueChange={(v) => handleOverrideProposal(p.wordId, v as CefrLevel)}
                    >
                      <SelectTrigger className="h-8 w-28 rounded-lg text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ALL_CEFR_LEVELS.map((lvl) => (
                          <SelectItem key={lvl} value={lvl}>
                            {lvl === 'UNKNOWN' ? 'Chưa rõ' : `${lvl} · ${CEFR_META[lvl].title}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <DialogFooter className="pt-2">
          {stage === 'ready' && (
            <>
              <Button variant="outline" onClick={() => handleClose(false)}>
                Hủy
              </Button>
              <Button onClick={handleRun} disabled={targetWords.length === 0}>
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Bắt đầu phân loại (
                {targetWords.length} từ)
              </Button>
            </>
          )}

          {stage === 'preview' && (
            <>
              <Button variant="outline" onClick={() => setStage('ready')} disabled={saving}>
                Chạy lại
              </Button>
              <Button onClick={handleSaveAll} disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Lưu {proposals.length} từ vào Firestore
              </Button>
            </>
          )}

          {stage === 'running' && (
            <Button variant="outline" disabled>
              <CheckCircle2 className="h-4 w-4" /> Đang xử lý...
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
