import { NavLink } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Home,
  Layers,
  LogOut,
  Settings
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Trang chủ', icon: Home },
  { to: '/vocabulary', label: 'Từ vựng', icon: BookOpen },
  { to: '/sessions', label: 'Buổi học', icon: Layers },
  { to: '/practice', label: 'Luyện tập', icon: Gamepad2 },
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

  return (
    <aside
      className={cn(
        'hidden lg:flex flex-col border-r border-border bg-card/80 backdrop-blur-sm transition-all duration-200 shrink-0 sticky top-0 h-screen',
        collapsed ? 'w-[76px]' : 'w-[248px]'
      )}
    >
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-border">
        <NavLink to="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground font-extrabold text-sm shadow-xs">
            EV
          </div>
          {!collapsed && (
            <div className="truncate">
              <div className="text-sm font-extrabold tracking-tight leading-tight">EV Master</div>
              <div className="text-[11px] text-muted-foreground leading-tight">Vocab Studio</div>
            </div>
          )}
        </NavLink>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
          aria-label={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-3 overflow-y-auto" aria-label="Điều hướng chính">
        {NAV_ITEMS.map((item) => {
          const link = (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all',
                  collapsed && 'justify-center px-0',
                  isActive
                    ? 'bg-primary/12 text-primary shadow-2xs'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                )
              }
            >
              <item.icon className="h-4.5 w-4.5 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );

          if (collapsed) {
            return (
              <Tooltip key={item.to} delayDuration={150}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          }

          return link;
        })}
      </nav>

      {/* User Footer */}
      <div className="border-t border-border p-3">
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-xl p-2',
            collapsed && 'flex-col justify-center gap-2'
          )}
        >
          <NavLink to="/settings" className="flex items-center gap-2.5 min-w-0 flex-1">
            <Avatar className="h-8.5 w-8.5 shrink-0">
              <AvatarImage src={user?.photoURL || undefined} alt={label} />
              <AvatarFallback>{initial}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-foreground">{label}</div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {user?.email || ''}
                </div>
              </div>
            )}
          </NavLink>
          <Tooltip delayDuration={150}>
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
