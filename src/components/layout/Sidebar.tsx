import { NavLink } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  Gamepad2,
  Home,
  Layers,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const LEARN_NAV = [
  { to: '/dashboard', label: 'Trang chủ', icon: Home },
  { to: '/vocabulary', label: 'Từ vựng', icon: BookOpen },
  { to: '/sessions', label: 'Buổi học', icon: Layers },
  { to: '/practice', label: 'Luyện tập', icon: Gamepad2 }
] as const;

const TRACK_NAV = [
  { to: '/results', label: 'Kết quả', icon: BarChart3 },
  { to: '/leaderboard', label: 'Xếp hạng', icon: Award },
  { to: '/settings', label: 'Cài đặt', icon: Settings }
] as const;

export function Sidebar() {
  const { user, logout } = useAuth();
  const collapsed = useSettingsStore((s) => s.sidebarCollapsed);
  const setCollapsed = useSettingsStore((s) => s.setSidebarCollapsed);

  const label = user?.displayName || user?.email || 'Học viên';
  const initial = label.trim().charAt(0).toUpperCase() || 'U';

  const renderGroup = (
    heading: string,
    items: ReadonlyArray<{ to: string; label: string; icon: typeof Home }>
  ) => (
    <div className="space-y-1">
      {!collapsed && (
        <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/75">
          {heading}
        </div>
      )}
      {items.map((item) => {
        const link = (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                collapsed && 'justify-center px-0',
                isActive
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'text-muted-foreground hover:bg-secondary/80 hover:text-foreground'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && !collapsed && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary"
                  />
                )}
                <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </>
            )}
          </NavLink>
        );

        if (collapsed) {
          return (
            <Tooltip key={item.to} delayDuration={120}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        }

        return link;
      })}
    </div>
  );

  return (
    <aside
      className={cn(
        'hidden lg:flex flex-col border-r border-border/80 bg-card transition-all duration-200 shrink-0 sticky top-0 h-screen',
        collapsed ? 'w-[76px]' : 'w-[252px]'
      )}
    >
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-border/70">
        <NavLink to="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold text-sm shadow-xs">
            EV
          </div>
          {!collapsed && (
            <div className="truncate">
              <div className="text-sm font-bold tracking-tight text-foreground leading-tight">
                EV Master
              </div>
              <div className="text-[11px] font-medium text-muted-foreground leading-tight">
                English Vocab Studio
              </div>
            </div>
          )}
        </NavLink>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
          aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 space-y-4 p-3 overflow-y-auto" aria-label="Điều hướng chính">
        {renderGroup('Học tập', LEARN_NAV)}
        {renderGroup('Tiến độ & Hệ thống', TRACK_NAV)}
      </nav>

      {/* User Footer */}
      <div className="border-t border-border/70 p-3">
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-xl bg-secondary/50 p-2',
            collapsed && 'flex-col justify-center gap-2 bg-transparent p-1'
          )}
        >
          <NavLink to="/settings" className="flex items-center gap-2.5 min-w-0 flex-1">
            <Avatar className="h-8.5 w-8.5 shrink-0 border border-border">
              <AvatarImage src={user?.photoURL || undefined} alt={label} />
              <AvatarFallback>{initial}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-foreground">{label}</div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {user?.email || ''}
                </div>
              </div>
            )}
          </NavLink>
          <Tooltip delayDuration={120}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={logout}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
                aria-label="Đăng xuất"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Đăng xuất</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </aside>
  );
}
