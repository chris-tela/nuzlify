import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import middleware from '../middleware';

// Loose JSON for poking at JSON-RPC replies in assertions.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

const files: Record<string, string> = {
  '/guides/emerald/index.md': '---\ntitle: "Emerald"\n---\n\n# Emerald Nuzlocke Guide\n',
  '/agent/search-index.json': JSON.stringify([
    { url: 'https://nuzlify.com/guides/emerald', title: 'Emerald Nuzlocke Guide', description: 'Guide.', text: 'Gym leaders.' },
  ]),
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL | string) => {
      const body = files[new URL(input).pathname];
      return body ? new Response(body) : new Response('missing', { status: 404 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const req = (path: string, accept?: string) =>
  new Request(`https://nuzlify.com${path}`, { headers: accept ? { accept } : {} });

describe('middleware', () => {
  it('returns the Markdown copy for Accept: text/markdown', async () => {
    const res = (await middleware(req('/guides/emerald', 'text/markdown')))!;
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(res.headers.get('vary')).toBe('Accept');
    expect(Number(res.headers.get('x-markdown-tokens'))).toBeGreaterThan(0);
    expect(await res.text()).toContain('# Emerald Nuzlocke Guide');
  });

  it('lets browsers through to the HTML', async () => {
    const res = (await middleware(req('/guides/emerald', 'text/html,*/*;q=0.8')))!;
    expect(res.headers.get('x-middleware-next')).toBe('1');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('falls back to the HTML when a page has no Markdown copy', async () => {
    const res = (await middleware(req('/dashboard', 'text/markdown')))!;
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('answers /.well-known/search with Markdown results', async () => {
    const res = (await middleware(req('/.well-known/search?q=emerald')))!;
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    const body = await res.text();
    expect(body.startsWith('# Search results for: "emerald"')).toBe(true);
    expect(body).toContain('https://nuzlify.com/guides/emerald');
  });

  it('serves the MCP server at /mcp over the same content', async () => {
    const rpc = (params: object) =>
      middleware(
        new Request('https://nuzlify.com/mcp', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }),
        }),
      );
    const searched = await (await rpc({ name: 'search_site', arguments: { query: 'emerald' } }))!.json() as Json;
    expect(searched.result.content[0].text).toContain('https://nuzlify.com/guides/emerald');
    const page = await (await rpc({ name: 'get_page', arguments: { url: '/guides/emerald' } }))!.json() as Json;
    expect(page.result.content[0].text).toContain('# Emerald Nuzlocke Guide');
  });

  it('rejects a search with no query', async () => {
    const res = (await middleware(req('/.well-known/search')))!;
    expect(res.status).toBe(400);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
  });
});
