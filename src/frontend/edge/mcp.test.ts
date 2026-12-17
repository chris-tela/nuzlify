import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { handleMcp, MCP_SERVER_INFO, MCP_TOOLS, sitePath, type McpDeps } from './mcp';

// Loose JSON for poking at JSON-RPC replies in assertions.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

const pub = resolve(dirname(fileURLToPath(import.meta.url)), '../public/.well-known');
const readJson = (p: string) => JSON.parse(readFileSync(resolve(pub, p), 'utf8'));

const deps: McpDeps = {
  search: async (q, limit) => `# Search results for: "${q}" (limit ${limit})`,
  getPage: async (path) => (path === '/guides/emerald' ? '# Emerald Nuzlocke Guide' : null),
};

const post = (body: unknown) =>
  handleMcp(
    new Request('https://nuzlify.com/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    deps,
  );

const call = async (name: string, args: Record<string, unknown>) => {
  const res = await post({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name, arguments: args } });
  return (await res.json() as Json).result;
};

describe('MCP server', () => {
  it('initializes, echoing a supported protocol version', async () => {
    const res = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
    expect(res.headers.get('content-type')).toBe('application/json');
    const { result } = await res.json() as Json;
    expect(result.protocolVersion).toBe('2025-06-18');
    expect(result.serverInfo).toEqual(MCP_SERVER_INFO);
    expect(result.capabilities.tools).toBeDefined();
  });

  it('accepts the initialized notification with 202', async () => {
    const res = await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(res.status).toBe(202);
  });

  it('lists the tools', async () => {
    const res = await post({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const names = (await res.json() as Json).result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(['search_site', 'get_page']);
  });

  it('runs search_site and get_page', async () => {
    expect((await call('search_site', { query: 'ralts', limit: 3 })).content[0].text).toBe(
      '# Search results for: "ralts" (limit 3)',
    );
    expect((await call('get_page', { url: 'https://nuzlify.com/guides/emerald' })).content[0].text).toBe(
      '# Emerald Nuzlocke Guide',
    );
    const missing = await call('get_page', { url: '/nope' });
    expect(missing.isError).toBe(true);
    const offSite = await call('get_page', { url: 'https://example.com/guides/emerald' });
    expect(offSite.isError).toBe(true);
  });

  it('reports protocol errors', async () => {
    expect((await (await post({ jsonrpc: '2.0', id: 4, method: 'nope' })).json() as Json).error.code).toBe(-32601);
    expect((await (await post({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'x' } })).json() as Json).error.code).toBe(-32602);
    const bad = await post('{not json');
    expect(bad.status).toBe(400);
    expect((await bad.json() as Json).error.code).toBe(-32700);
  });

  it('rejects GET (no SSE stream)', async () => {
    const res = await handleMcp(new Request('https://nuzlify.com/mcp'), deps);
    expect(res.status).toBe(405);
  });
});

describe('sitePath', () => {
  it('accepts site URLs and paths only', () => {
    expect(sitePath('/guides/emerald', 'https://nuzlify.com')).toBe('/guides/emerald');
    expect(sitePath('https://www.nuzlify.com/faq', 'https://nuzlify.com')).toBe('/faq');
    expect(sitePath('https://nuzlify.com/faq', 'https://preview.vercel.app')).toBe('/faq');
    expect(sitePath('https://evil.com/faq', 'https://nuzlify.com')).toBeNull();
  });
});

describe('discovery documents', () => {
  it('server card matches the server', () => {
    const card = readJson('mcp/server-card.json');
    expect(card.serverInfo).toEqual(MCP_SERVER_INFO);
    expect(card.transport.endpoint).toBe('https://nuzlify.com/mcp');
    expect(card.tools.map((t: { name: string; description: string }) => [t.name, t.description])).toEqual(
      MCP_TOOLS.map((t) => [t.name, t.description]),
    );
  });

  it('ai-catalog entries are well formed', () => {
    const catalog = readJson('ai-catalog.json');
    expect(catalog.specVersion).toBeTruthy();
    expect(catalog.host.identifier).toBeTruthy();
    for (const e of catalog.entries) {
      expect(e.identifier).toMatch(/^urn:air:nuzlify\.com:[a-z-]+:[a-z-]+$/);
      expect(e.displayName && e.type).toBeTruthy();
      expect('url' in e !== 'data' in e).toBe(true);
      expect(e.representativeQueries.length).toBeGreaterThanOrEqual(2);
      expect(e.representativeQueries.length).toBeLessThanOrEqual(5);
    }
  });

  it('api-catalog is a linkset with service-desc for each API', () => {
    const { linkset } = readJson('api-catalog');
    const apis = linkset.filter((l: { anchor: string }) => l.anchor !== 'https://nuzlify.com/');
    expect(apis.length).toBe(2);
    for (const l of apis) expect(l['service-desc'][0].href).toMatch(/^https:\/\/nuzlify\.com\//);
  });

  it('poppy.json declares a website-only organization', () => {
    expect(readJson('poppy.json')).toEqual({
      protocol_version: '0.1',
      organization: { name: 'Nuzlify', domain: 'nuzlify.com' },
      web: {},
    });
  });
});
