import { describe, expect, it } from 'vitest';
import { PRODUCTION_API_URL, resolveApiUrl } from '../env';

describe('resolveApiUrl', () => {
  it('uses the configured value without a trailing slash', () => {
    expect(resolveApiUrl('http://localhost:3000/', 'development')).toBe('http://localhost:3000');
    expect(resolveApiUrl(' https://api.example.com ', 'production')).toBe('https://api.example.com');
  });

  it('throws when missing outside production', () => {
    expect(() => resolveApiUrl(undefined, 'development')).toThrow(/NEXT_PUBLIC_API_URL is not set/);
    expect(() => resolveApiUrl('  ', 'test')).toThrow();
  });

  it('falls back to the live API in production builds', () => {
    expect(resolveApiUrl(undefined, 'production')).toBe(PRODUCTION_API_URL);
  });
});
