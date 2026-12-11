import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from '../redirect';

describe('safeRedirectPath', () => {
  it('keeps same-origin relative paths', () => {
    expect(safeRedirectPath('/expenses')).toBe('/expenses');
    expect(safeRedirectPath('/expenses?month=2026-11#top')).toBe('/expenses?month=2026-11#top');
  });

  it('falls back for empty or off-site values', () => {
    for (const bad of [
      null,
      undefined,
      '',
      'expenses',
      '//evil.com',
      '/\\evil.com',
      'https://evil.com/dashboard',
      'javascript:alert(1)',
      '/\t/evil.com',
      '/login',
      '/login?redirect=/x',
    ]) {
      expect(safeRedirectPath(bad)).toBe('/dashboard');
    }
  });

  it('uses the given fallback', () => {
    expect(safeRedirectPath('//evil.com', '/')).toBe('/');
  });
});
