import { CEFR_META, normalizeCefrLevel } from './cefrUtils';
import { cn } from '@/lib/utils/cn';
import type { CefrLevel } from '@/types/models';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface CefrBadgeProps {
  level?: CefrLevel | string | null;
  showTooltip?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function CefrBadge({
  level,
  showTooltip = true,
  size = 'sm',
  className
}: CefrBadgeProps) {
  const normalized = normalizeCefrLevel(level);
  const meta = CEFR_META[normalized];

  const pill = (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full border font-mono font-semibold tracking-tight whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs',
        meta.badgeClass,
        className
      )}
    >
      {meta.shortLabel}
    </span>
  );

  if (!showTooltip) return pill;

  return (
    <Tooltip delayDuration={180}>
      <TooltipTrigger asChild>{pill}</TooltipTrigger>
      <TooltipContent>
        <div className="text-xs font-bold">
          {normalized === 'UNKNOWN' ? meta.title : `${normalized} · ${meta.title}`}
        </div>
        <div className="text-[11px] text-muted-foreground">{meta.desc}</div>
      </TooltipContent>
    </Tooltip>
  );
}
