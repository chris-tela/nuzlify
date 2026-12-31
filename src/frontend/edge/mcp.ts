// A small read-only MCP server (Streamable HTTP, stateless, JSON responses only).
// Tools: search_site and get_page, both backed by the same Markdown the site
// already serves to agents. Advertised by public/.well-known/mcp/server-card.json.

export const MCP_SERVER_INFO = { name: 'nuzlify', title: 'Nuzlify', version: '1.0.0' };

const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

export const MCP_TOOLS = [
  {
    name: 'search_site',
    title: 'Search Nuzlify',
    description:
      'Search Nuzlify’s public pages: Pokémon Nuzlocke guides (gym leaders, level caps, guaranteed encounters, key encounters), region maps and route pages listing every wild Pokémon with levels and rates, the damage calculator and the FAQ. Returns Markdown results with page URLs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords or a question, e.g. "ralts emerald" or "heartgold gym leaders".' },
        limit: { type: 'integer', minimum: 1, maximum: 10, description: 'Maximum results (default 5).' },
      },
      required: ['query'],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_page',
    title: 'Read a Nuzlify page',
    description:
      'Get a Nuzlify page as Markdown, such as a guide or a route’s encounter table. Pass a URL from search_site, or a path like /guides/emerald.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'A https://nuzlify.com URL or a path such as /maps/emerald/hoenn-route-102.' },
      },
      required: ['url'],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
] as const;

export interface McpDeps {
  /** Markdown search results, or null when the index is unavailable. */
  search(query: string, limit: number): Promise<string | null>;
  /** A page's Markdown copy for a site path, or null if there is none. */
  getPage(path: string): Promise<string | null>;
}

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
}

const rpcError = (id: JsonRpcRequest['id'], code: number, message: string) => ({
  jsonrpc: '2.0',
  id: id ?? null,
  error: { code, message },
});
const rpcResult = (id: JsonRpcRequest['id'], result: unknown) => ({ jsonrpc: '2.0', id, result });
const toolText = (text: string, isError = false) => ({ content: [{ type: 'text', text }], isError });

/** A site path from a nuzlify URL or a bare path; null for anything off-site. */
export function sitePath(input: string, origin: string): string | null {
  try {
    const url = new URL(input, origin);
    const host = url.hostname.replace(/^www\./, '');
    if (host !== new URL(origin).hostname.replace(/^www\./, '') && host !== 'nuzlify.com') return null;
    return url.pathname;
  } catch {
    return null;
  }
}

async function callTool(name: unknown, args: Record<string, unknown>, origin: string, deps: McpDeps) {
  if (name === 'search_site') {
    const query = typeof args.query === 'string' ? args.query.trim().slice(0, 200) : '';
    if (!query) return toolText('Pass a non-empty "query".', true);
    const limit = Math.min(10, Math.max(1, Number.isInteger(args.limit) ? (args.limit as number) : 5));
    const results = await deps.search(query, limit);
    return results === null ? toolText('Search is temporarily unavailable. Try again shortly.', true) : toolText(results);
  }
  if (name === 'get_page') {
    const path = typeof args.url === 'string' ? sitePath(args.url, origin) : null;
    if (!path) return toolText('Pass a nuzlify.com URL or a path such as /guides/emerald.', true);
    const page = await deps.getPage(path);
    return page === null ? toolText(`No public page at ${path}. Use search_site to find one.`, true) : toolText(page);
  }
  return null;
}

async function handleMessage(msg: JsonRpcRequest, origin: string, deps: McpDeps): Promise<object | null> {
  const isNotification = msg.id === undefined;
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return isNotification ? null : rpcError(msg.id, -32600, 'Invalid Request');
  }
  if (isNotification) return null; // notifications/initialized and friends need no reply
  const params = msg.params ?? {};
  switch (msg.method) {
    case 'initialize': {
      const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
      return rpcResult(msg.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: MCP_SERVER_INFO,
        instructions:
          'Read-only access to Nuzlify’s public Pokémon Nuzlocke content. Use search_site to find guides, maps and route encounter tables, then get_page to read one as Markdown.',
      });
    }
    case 'ping':
      return rpcResult(msg.id, {});
    case 'tools/list':
      return rpcResult(msg.id, { tools: MCP_TOOLS });
    case 'tools/call': {
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      const result = await callTool(params.name, args, origin, deps);
      return result ? rpcResult(msg.id, result) : rpcError(msg.id, -32602, `Unknown tool: ${String(params.name)}`);
    }
    default:
      return rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function handleMcp(request: Request, deps: McpDeps): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') {
    // Stateless server: no SSE stream to open, no session to delete.
    return new Response('This MCP server accepts POST (Streamable HTTP, JSON responses).', {
      status: 405,
      headers: { Allow: 'POST, OPTIONS', 'Content-Type': 'text/plain; charset=utf-8', ...CORS },
    });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(rpcError(null, -32700, 'Parse error'), 400);
  }
  const origin = new URL(request.url).origin;
  if (Array.isArray(body)) {
    const replies = (await Promise.all(body.map((m) => handleMessage(m as JsonRpcRequest, origin, deps)))).filter(Boolean);
    return replies.length ? json(replies) : new Response(null, { status: 202, headers: CORS });
  }
  const reply = await handleMessage((body ?? {}) as JsonRpcRequest, origin, deps);
  return reply ? json(reply) : new Response(null, { status: 202, headers: CORS });
}
