import { StrictMode, useEffect, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Toaster } from 'sonner';
import '@/styles/globals.css';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { PwaPrompt } from '@/components/shared/PwaPrompt';
import { AppShell } from '@/components/layout/AppShell';
import {
  applyThemeToDocument,
  useSettingsStore
} from '@/features/settings/settingsStore';
import { navigateTo } from '@/lib/navigation';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      retry: 1
    }
  }
});

function ThemeSync() {
  const theme = useSettingsStore((s) => s.theme);
  const rankThemeEnabled = useSettingsStore((s) => s.rankThemeEnabled);
  const currentRankSlug = useSettingsStore((s) => s.currentRankSlug);

  useEffect(() => {
    applyThemeToDocument(theme, rankThemeEnabled, currentRankSlug);

    if (theme !== 'system') return;
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = () => applyThemeToDocument('system', rankThemeEnabled, currentRankSlug);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [theme, rankThemeEnabled, currentRankSlug]);

  return null;
}

function ProtectedPageGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      navigateTo('/login', { replace: true });
    }
  }, [loading, user]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm font-medium">Đang tải EV Master...</p>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}

export function mountPage(
  PageComponent: ComponentType,
  options: { requireAuth?: boolean } = { requireAuth: true }
) {
  const requireAuth = options.requireAuth ?? true;
  const rootEl = document.getElementById('root');
  if (!rootEl) return;

  createRoot(rootEl).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <ThemeSync />
            <PwaPrompt />
            {requireAuth ? (
              <ProtectedPageGate>
                <PageComponent />
              </ProtectedPageGate>
            ) : (
              <PageComponent />
            )}
            <Toaster position="top-right" richColors closeButton />
          </AuthProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </StrictMode>
  );
}
