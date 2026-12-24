import { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef
} from '@tanstack/react-table';
import { Clock, Pencil, Sparkles, Trash2, Volume2 } from 'lucide-react';
import { speakWord } from '@/lib/audio/speech';
import { getPosLabel, getWordEnglish, getWordStatusCategory } from '@/lib/utils/text';
import { formatNextReviewLabel } from '@/features/srs/sm2';
import { CefrBadge } from '@/features/cefr/CefrBadge';
import { cn } from '@/lib/utils/cn';
import type { VocabularyWord } from '@/types/models';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface VocabDataTableProps {
  words: VocabularyWord[];
  showSessionTag: boolean;
  onEdit: (word: VocabularyWord) => void;
  onDelete: (word: VocabularyWord) => void;
}

export function VocabDataTable({
  words,
  showSessionTag,
  onEdit,
  onDelete
}: VocabDataTableProps) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const handleSpeak = (word: VocabularyWord) => {
    speakWord(getWordEnglish(word), {
      audioUrl: word.audioUrl,
      onStart: () => setSpeakingId(word.id),
      onEnd: () => setSpeakingId((cur) => (cur === word.id ? null : cur))
    });
  };

  const columns = useMemo<ColumnDef<VocabularyWord>[]>(
    () => [
      {
        id: 'english',
        header: 'Từ tiếng Anh',
        cell: ({ row }) => {
          const w = row.original;
          const eng = getWordEnglish(w);
          const isSpeaking = speakingId === w.id;
          return (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleSpeak(w)}
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary cursor-pointer',
                  isSpeaking && 'bg-primary/15 text-primary animate-pulse'
                )}
                aria-label={`Nghe phát âm ${eng}`}
                title="Nghe phát âm"
              >
                <Volume2 className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="font-bold text-foreground truncate">{eng}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  {w.phonetic && (
                    <span className="font-mono text-xs text-muted-foreground">{w.phonetic}</span>
                  )}
                  {showSessionTag && w.sessionName && (
                    <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {w.sessionName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        }
      },
      {
        id: 'cefr',
        header: 'CEFR',
        cell: ({ row }) => <CefrBadge level={row.original.cefrLevel} />
      },
      {
        id: 'pos',
        header: 'Loại từ',
        cell: ({ row }) => {
          const label = getPosLabel(row.original.partOfSpeech);
          return label ? (
            <Badge variant="secondary">{label}</Badge>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          );
        }
      },
      {
        id: 'meaning',
        header: 'Nghĩa tiếng Việt',
        cell: ({ row }) => (
          <span className="text-sm text-foreground">{row.original.meaning}</span>
        )
      },
      {
        id: 'srs',
        header: 'Lịch ôn SRS',
        cell: ({ row }) => {
          const srsInfo = formatNextReviewLabel(row.original.srs);
          if (srsInfo.isNew) {
            return (
              <Badge variant="purple">
                <Sparkles className="h-3 w-3" /> Mới
              </Badge>
            );
          }
          return (
            <Badge variant={srsInfo.isDue ? 'warning' : 'outline'}>
              <Clock className="h-3 w-3" /> {srsInfo.label}
            </Badge>
          );
        }
      },
      {
        id: 'mastery',
        header: 'Thành thạo',
        cell: ({ row }) => {
          const cat = getWordStatusCategory(row.original);
          if (cat.total === 0) {
            return <span className="text-xs text-muted-foreground">Chưa luyện</span>;
          }
          const barColor =
            cat.acc >= 80
              ? 'bg-emerald-500'
              : cat.acc >= 60
                ? 'bg-amber-500'
                : 'bg-red-500';
          const textColor =
            cat.acc >= 80
              ? 'text-emerald-600 dark:text-emerald-400'
              : cat.acc >= 60
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-red-600 dark:text-red-400';

          return (
            <div className="w-28 space-y-1">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className={cn('font-bold', textColor)}>{cat.acc}%</span>
                <span className="text-muted-foreground">{cat.total} lượt</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn('h-full rounded-full transition-all', barColor)}
                  style={{ width: `${cat.acc}%` }}
                />
              </div>
            </div>
          );
        }
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Thao tác</div>,
        cell: ({ row }) => {
          const w = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => onEdit(w)}
                title="Chỉnh sửa"
                aria-label={`Sửa ${getWordEnglish(w)}`}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={() => onDelete(w)}
                title="Xóa"
                aria-label={`Xóa ${getWordEnglish(w)}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          );
        }
      }
    ],
    [speakingId, showSessionTag, onEdit, onDelete]
  );

  const table = useReactTable({
    data: words,
    columns,
    getCoreRowModel: getCoreRowModel()
  });

  return (
    <div className="hidden md:block overflow-x-auto rounded-xl border border-border/80">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-secondary/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id} className="border-b border-border/80">
              {hg.headers.map((header) => (
                <th key={header.id} className="px-4 py-3 font-semibold">
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-border/70 bg-card">
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="transition-colors hover:bg-secondary/35">
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-4 py-3 align-middle">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
