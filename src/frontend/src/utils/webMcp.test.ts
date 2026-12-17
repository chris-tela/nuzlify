import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerWebMcpTools, webMcpTools } from './webMcp';

afterEach(() => {
  delete (document as unknown as { modelContext?: unknown }).modelContext;
  vi.unstubAllGlobals();
});

describe('registerWebMcpTools', () => {
  it('does nothing without WebMCP', () => {
    expect(registerWebMcpTools()).toBeNull();
  });

  it('registers each tool with an abort signal', () => {
    const registerTool = vi.fn(() => Promise.resolve());
    (document as unknown as { modelContext: unknown }).modelContext = { registerTool };
    const controller = registerWebMcpTools();
    expect(controller).not.toBeNull();
    expect(registerTool.mock.calls.map((c) => (c as unknown[])[0] as { name: string }).map((t) => t.name)).toEqual([
      'search_nuzlify',
      'open_nuzlify_page',
    ]);
    expect((registerTool.mock.calls[0] as unknown[])[1]).toEqual({ signal: controller!.signal });
  });
});

describe('search_nuzlify', () => {
  it('returns the search endpoint’s Markdown', async () => {
    const fetchMock = vi.fn(async () => new Response('# Search results for: "ralts"'));
    vi.stubGlobal('fetch', fetchMock);
    const result = (await webMcpTools()[0].execute({ query: 'ralts' })) as { content: { text: string }[] };
    expect(fetchMock).toHaveBeenCalledWith('/.well-known/search?q=ralts');
    expect(result.content[0].text).toBe('# Search results for: "ralts"');
  });
});

describe('open_nuzlify_page', () => {
  it('refuses other sites', async () => {
    const result = (await webMcpTools()[1].execute({ url: 'https://example.com/' })) as { content: { text: string }[] };
    expect(result.content[0].text).toContain('Only pages on this site');
  });
});
