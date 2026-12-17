import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const vercel = JSON.parse(
  readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../vercel.json'), 'utf8'),
);

const SPA_SHELL_ROUTES = [
  '/game-files',
  '/dashboard',
  '/team',
  '/routes',
  '/gyms',
  '/trainer',
  '/trainers',
  '/starters',
  '/icon-legend',
  '/auth/callback',
];

describe('vercel.json rewrites', () => {
  it('does not rewrite unknown extensionless paths to the homepage', () => {
    const catchAlls = vercel.rewrites.filter(
      (rule) =>
        rule.destination === '/index.html' &&
        (rule.source === '/:p1([^.]+)' || rule.source === '/:p1([^.]+)/:p2([^.]+)'),
    );
    expect(catchAlls).toEqual([]);
  });

  it('still serves the SPA shell for authenticated client-router paths', () => {
    for (const route of SPA_SHELL_ROUTES) {
      expect(vercel.rewrites).toContainEqual({ source: route, destination: '/index.html' });
    }
  });
});

describe('vercel.json API proxy', () => {
  // The API only trusts X-Forwarded-For (and, with EDGE_SHARED_SECRET set on
  // Railway, only serves game data) when this header carries the shared secret.
  // `set` replaces any copy a visitor sends, so it can't be forged through Vercel.
  it('forwards /api to the backend with the edge secret header', () => {
    const api = vercel.routes.find((route) => route.src === '/api/(.*)');
    expect(api.dest).toMatch(/^https:\/\/.+\/api\/\$1$/);
    expect(api.transforms).toContainEqual({
      type: 'request.headers',
      op: 'set',
      target: { key: 'x-nuzlify-edge-secret' },
      args: '$EDGE_SHARED_SECRET',
      env: ['EDGE_SHARED_SECRET'],
    });
  });

  it('has no second /api rule that would skip the header', () => {
    expect(vercel.rewrites.filter((rule) => rule.source.startsWith('/api'))).toEqual([]);
  });
});
