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
      className="fixed bottom-0 inset-x-0 z-40 flex lg:hidden items-center justify-around border-t border-border/80 bg-card/95 backdrop-blur-md px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      {MOBILE_TABS.map((item) => {
        const active = isRouteActive(item.to);
        return (
          <a
            key={item.to}
            href={item.to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium transition-colors',
              active ? 'text-primary font-semibold' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <item.icon className="h-5 w-5" aria-hidden="true" />
            <span>{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
