export const PRODUCTION_API_URL = 'https://fiscora-api.duckdns.org';

/**
 * Resolve the backend base URL. Outside production a missing value is a setup
 * mistake (it would silently send local work to the live API), so throw; a
 * production build still falls back to the live API so a deploy never breaks.
 */
export function resolveApiUrl(
  value: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
  name = 'NEXT_PUBLIC_API_URL',
): string {
  const trimmed = value?.trim();
  if (trimmed) return trimmed.replace(/\/+$/, '');
  if (nodeEnv !== 'production') {
    throw new Error(
      `[env] ${name} is not set. Copy .env.local.example to .env.local and point it at your API ` +
        '(e.g. http://localhost:3000), then restart `next dev`.',
    );
  }
  return PRODUCTION_API_URL;
}

// NEXT_PUBLIC_* values are inlined at build time, so they must be read with
// literal `process.env.X` expressions.
export function apiBaseUrl(): string {
  return resolveApiUrl(process.env.NEXT_PUBLIC_API_URL);
}

/** The RAG service may run separately; it defaults to the main API. */
export function ragBaseUrl(): string {
  return resolveApiUrl(
    process.env.NEXT_PUBLIC_RAG_API_URL || process.env.NEXT_PUBLIC_API_URL,
    process.env.NODE_ENV,
    'NEXT_PUBLIC_RAG_API_URL / NEXT_PUBLIC_API_URL',
  );
}
