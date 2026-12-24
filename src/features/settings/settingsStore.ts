import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RankSlug, ThemePreference } from '@/types/models';

export interface SettingsState {
  theme: ThemePreference;
  rankThemeEnabled: boolean;
  currentRankSlug: RankSlug;
  dailyGoal: number;
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  ttsRate: number; // 0.75 | 0.9 | 1.0
  autoSpeak: boolean;
  srsDailyNewLimit: number;
  customGeminiKey: string;
  sidebarCollapsed: boolean;

  setTheme: (theme: ThemePreference) => void;
  cycleTheme: () => ThemePreference;
  setRankThemeEnabled: (enabled: boolean) => void;
  setCurrentRankSlug: (slug: RankSlug) => void;
  setDailyGoal: (goal: number) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setSfxVolume: (volume: number) => void;
  setTtsRate: (rate: number) => void;
  setAutoSpeak: (enabled: boolean) => void;
  setSrsDailyNewLimit: (limit: number) => void;
  setCustomGeminiKey: (key: string) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

function readLegacyNumber(key: string, allowed: number[], fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  const val = Number(localStorage.getItem(key));
  return allowed.includes(val) ? val : fallback;
}

function readLegacyTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  const saved = localStorage.getItem('app-theme');
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
}

function readLegacyRankEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  return localStorage.getItem('app-rank-theme') !== 'off';
}

export function applyThemeToDocument(
  theme: ThemePreference,
  rankThemeEnabled: boolean,
  rankSlug: RankSlug
) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  const isDark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  html.classList.toggle('dark', isDark);

  if (rankThemeEnabled && rankSlug) {
    html.setAttribute('data-rank-theme', rankSlug);
  } else {
    html.removeAttribute('data-rank-theme');
  }

  // Keep legacy keys in sync so the early index.html anti-FOUC script stays accurate
  try {
    localStorage.setItem('app-theme', theme);
    localStorage.setItem('app-rank-theme', rankThemeEnabled ? 'on' : 'off');
    localStorage.setItem('app-rank-name', rankSlug);
  } catch {
    // ignore storage errors
  }
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      theme: readLegacyTheme(),
      rankThemeEnabled: readLegacyRankEnabled(),
      currentRankSlug: 'iron',
      dailyGoal: readLegacyNumber('daily-goal', [10, 20, 30, 50], 20),
      sfxEnabled: true,
      sfxVolume: 0.65,
      ttsRate: 0.9,
      autoSpeak: true,
      srsDailyNewLimit: 20,
      customGeminiKey: '',
      sidebarCollapsed: false,

      setTheme: (theme) => {
        set({ theme });
        applyThemeToDocument(theme, get().rankThemeEnabled, get().currentRankSlug);
      },

      cycleTheme: () => {
        const order: ThemePreference[] = ['light', 'dark', 'system'];
        const next = order[(order.indexOf(get().theme) + 1) % order.length];
        get().setTheme(next);
        return next;
      },

      setRankThemeEnabled: (rankThemeEnabled) => {
        set({ rankThemeEnabled });
        applyThemeToDocument(get().theme, rankThemeEnabled, get().currentRankSlug);
      },

      setCurrentRankSlug: (currentRankSlug) => {
        set({ currentRankSlug });
        applyThemeToDocument(get().theme, get().rankThemeEnabled, currentRankSlug);
      },

      setDailyGoal: (dailyGoal) => {
        set({ dailyGoal });
        try {
          localStorage.setItem('daily-goal', String(dailyGoal));
        } catch {
          // ignore
        }
      },

      setSfxEnabled: (sfxEnabled) => set({ sfxEnabled }),
      setSfxVolume: (sfxVolume) => set({ sfxVolume: Math.min(1, Math.max(0, sfxVolume)) }),
      setTtsRate: (ttsRate) => set({ ttsRate }),
      setAutoSpeak: (autoSpeak) => set({ autoSpeak }),
      setSrsDailyNewLimit: (srsDailyNewLimit) => set({ srsDailyNewLimit }),
      setCustomGeminiKey: (customGeminiKey) => set({ customGeminiKey: customGeminiKey.trim() }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed })
    }),
    {
      name: 'ev-master-settings-v2'
    }
  )
);
