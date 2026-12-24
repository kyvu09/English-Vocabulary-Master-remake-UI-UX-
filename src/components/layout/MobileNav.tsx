import { Award, BookOpen, Gamepad2, Home, Layers } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { isRouteActive } from '@/lib/navigation';

const MOBILE_TABS = [
  { to: '/dashboard', label: 'Trang chủ', icon: Home },
  { to: '/vocabulary', label: 'Từ vựng', icon: BookOpen },
  { to: '/practice', label: 'Luyện tập', icon: Gamepad2 },
  { to: '/sessions', label: 'Buổi học', icon: Layers },
  { to: '/leaderboard', label: 'Xếp hạng', icon: Award }
] as const;

export function MobileNav() {
  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 lg:hidden items-center border-t border-border/80 bg-card/95 backdrop-blur-md px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
    >
      {MOBILE_TABS.map((item) => {
        const active = isRouteActive(item.to);
        return (
          <a
            key={item.to}
            href={item.to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10.5px] leading-tight font-medium transition-colors',
              active
                ? 'text-primary font-semibold'
                : 'text-muted-foreground active:text-foreground'
            )}
          >
            <span
              className={cn(
                'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                active && 'bg-primary/12'
              )}
            >
              <item.icon className="h-[19px] w-[19px]" aria-hidden="true" />
            </span>
            <span className="truncate max-w-full">{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
