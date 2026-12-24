import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { PwaPrompt } from '@/components/shared/PwaPrompt';
import {
  applyThemeToDocument,
  useSettingsStore
} from '@/features/settings/settingsStore';
import { AppRouter } from './router';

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

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter>
          <AuthProvider>
            <ThemeSync />
            <PwaPrompt />
            <AppRouter />
            <Toaster position="top-right" richColors closeButton />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
