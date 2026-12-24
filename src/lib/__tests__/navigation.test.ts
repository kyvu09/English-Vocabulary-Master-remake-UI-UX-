import { describe, expect, it } from 'vitest';
import { isRouteActive, normalizeRoutePath } from '../navigation';

describe('MPA Navigation Utilities', () => {
  it('normalizes trailing slashes and /index.html suffixes cleanly', () => {
    expect(normalizeRoutePath('/dashboard')).toBe('/dashboard');
    expect(normalizeRoutePath('/dashboard/')).toBe('/dashboard');
    expect(normalizeRoutePath('/dashboard/index.html')).toBe('/dashboard');
    expect(normalizeRoutePath('/vocabulary/index.html')).toBe('/vocabulary');
    expect(normalizeRoutePath('/')).toBe('/');
  });

  it('matches active route accurately across clean and index.html URLs', () => {
    expect(isRouteActive('/vocabulary', '/vocabulary')).toBe(true);
    expect(isRouteActive('/vocabulary', '/vocabulary/')).toBe(true);
    expect(isRouteActive('/vocabulary', '/vocabulary/index.html')).toBe(true);
    expect(isRouteActive('/vocabulary', '/sessions')).toBe(false);
  });
});
