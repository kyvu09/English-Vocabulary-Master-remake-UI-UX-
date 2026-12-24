import { useCallback, useState } from 'react';

export const APP_ROUTES = [
  '/login',
  '/dashboard',
  '/vocabulary',
  '/sessions',
  '/practice',
  '/results',
  '/leaderboard',
  '/settings'
] as const;

export function normalizeRoutePath(pathname: string): string {
  const cleaned = pathname
    .replace(/\/index\.html$/i, '')
    .replace(/\/+$/, '');
  return cleaned || '/';
}

export function getCurrentRoutePath(): string {
  if (typeof window === 'undefined') return '/dashboard';
  return normalizeRoutePath(window.location.pathname);
}

export function isRouteActive(targetPath: string, currentPathname?: string): boolean {
  const current = normalizeRoutePath(currentPathname ?? getCurrentRoutePath());
  const target = normalizeRoutePath(targetPath);
  return current === target;
}

export function navigateTo(url: string, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.replace) {
    window.location.replace(url);
  } else {
    window.location.assign(url);
  }
}

export function useNavigate() {
  return useCallback((to: string, options?: { replace?: boolean }) => {
    navigateTo(to, options);
  }, []);
}

export function useSearchParams(): [
  URLSearchParams,
  (next: URLSearchParams, options?: { replace?: boolean }) => void
] {
  const [params, setParamsState] = useState<URLSearchParams>(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  });

  const setParams = useCallback(
    (next: URLSearchParams, options?: { replace?: boolean }) => {
      const qs = next.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      if (options?.replace) {
        window.history.replaceState(null, '', nextUrl);
      } else {
        window.history.pushState(null, '', nextUrl);
      }
      setParamsState(new URLSearchParams(next));
    },
    []
  );

  return [params, setParams];
}
