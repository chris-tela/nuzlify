import { describe, expect, it } from 'vitest';

// Vercel proxies /api/* to Railway, but a path with a trailing slash
// (e.g. /api/versions/) gets Vercel's own 404 instead of reaching the backend.
// That emptied the new-game picker and the damage calculator in 3.0.0.
const sources = import.meta.glob(['./*.ts', '!./*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('API paths', () => {
  it('never end in a trailing slash', () => {
    const offenders: string[] = [];
    for (const [file, text] of Object.entries(sources)) {
      for (const match of text.matchAll(/['`](\/api\/[^'`]*?)\/(?:\?[^'`]*)?['`]/g)) {
        offenders.push(`${file}: ${match[1]}/`);
      }
    }
    expect(Object.keys(sources).length).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });
});
