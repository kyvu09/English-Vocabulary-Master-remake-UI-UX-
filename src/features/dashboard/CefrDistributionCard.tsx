import { useMemo } from 'react';
import { GraduationCap, Sparkles } from 'lucide-react';
import { useNavigate } from '@/lib/navigation';
import { CEFR_META, CEFR_ORDERED_LEVELS, getCefrCounts } from '@/features/cefr/cefrUtils';
import type { VocabularyWord } from '@/types/models';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface CefrDistributionCardProps {
  words: VocabularyWord[];
}

export function CefrDistributionCard({ words }: CefrDistributionCardProps) {
  const navigate = useNavigate();
  const counts = useMemo(() => getCefrCounts(words), [words]);
  const classifiedTotal = words.length - counts.UNKNOWN;
  const maxTierCount = Math.max(
    1,
    ...CEFR_ORDERED_LEVELS.map((lvl) => counts[lvl])
  );

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" aria-hidden="true" />
              Hồ sơ vốn từ theo chuẩn CEFR (A1 → C2)
            </CardTitle>
            <CardDescription>
              Đã phân loại{' '}
              <strong className="text-foreground tabular-nums">
                {classifiedTotal}/{words.length}
              </strong>{' '}
              từ · Nhấn vào từng cấp độ để lọc và ôn luyện riêng.
            </CardDescription>
          </div>
          {counts.UNKNOWN > 0 && words.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/vocabulary?cefr=UNKNOWN')}
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Phân loại {counts.UNKNOWN} từ còn lại
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CEFR_ORDERED_LEVELS.map((lvl) => {
            const meta = CEFR_META[lvl];
            const count = counts[lvl];
            const barPct = count > 0 ? Math.max(8, Math.round((count / maxTierCount) * 100)) : 0;

            return (
              <button
                key={lvl}
                type="button"
                onClick={() => navigate(`/vocabulary?cefr=${lvl}`)}
                className="group flex flex-col justify-between rounded-xl border border-border bg-secondary/30 p-3.5 text-left transition-all hover:border-primary/35 hover:bg-card hover:shadow-xs cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-sm font-bold"
                    style={{ color: meta.color }}
                  >
                    {lvl}
                  </span>
                  <span className="text-[11px] font-medium text-muted-foreground truncate">
                    {meta.title}
                  </span>
                </div>

                <div className="mt-2.5 text-2xl font-bold tabular-nums text-foreground">
                  {count}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">từ</span>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${barPct}%`, backgroundColor: meta.color }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
