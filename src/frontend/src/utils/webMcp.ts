// WebMCP: expose a couple of read-only site tools to AI agents running in the
// browser (https://webmachinelearning.github.io/webmcp/). No-op where the API
// is missing, which is every browser without the experimental flag today.

interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Record<string, unknown>) => Promise<unknown>;
}

interface ModelContext {
  registerTool: (tool: WebMcpTool, options?: { signal?: AbortSignal }) => unknown;
}

function modelContext(): ModelContext | null {
  const doc = document as Document & { modelContext?: ModelContext };
  const nav = navigator as Navigator & { modelContext?: ModelContext };
  const ctx = doc.modelContext ?? nav.modelContext;
  return ctx && typeof ctx.registerTool === 'function' ? ctx : null;
}

const text = (value: string) => ({ content: [{ type: 'text', text: value }] });

export function webMcpTools(): WebMcpTool[] {
  return [
    {
      name: 'search_nuzlify',
      description:
        'Search Nuzlify’s public pages: Pokémon Nuzlocke guides (gym leaders, level caps, guaranteed encounters, key encounters), region maps and route pages with every wild Pokémon, levels and rates. Returns Markdown results with page URLs.',
      inputSchema: {
        type: 'object',
        properties: { query: { type: 'string', description: 'Keywords or a question, e.g. "ralts emerald".' } },
        required: ['query'],
      },
      annotations: { readOnlyHint: true },
      execute: async ({ query }) => {
        const q = typeof query === 'string' ? query.trim() : '';
        if (!q) return text('Pass a non-empty "query".');
        const res = await fetch(`/.well-known/search?q=${encodeURIComponent(q)}`);
        return text(await res.text());
      },
    },
    {
      name: 'open_nuzlify_page',
      description:
        'Navigate this tab to a page on Nuzlify, such as a guide (/guides/emerald), a map (/maps/emerald) or a URL from search_nuzlify.',
      inputSchema: {
        type: 'object',
        properties: { url: { type: 'string', description: 'A nuzlify.com URL or a path starting with /.' } },
        required: ['url'],
      },
      execute: async ({ url }) => {
        let target: URL;
        try {
          target = new URL(String(url ?? ''), window.location.origin);
        } catch {
          return text('Pass a nuzlify.com URL or a path starting with /.');
        }
        if (target.origin !== window.location.origin) return text('Only pages on this site can be opened.');
        window.location.assign(target.pathname + target.search + target.hash);
        return text(`Opening ${target.pathname}`);
      },
    },
  ];
}

/** Register the tools if the browser supports WebMCP. Returns an AbortController that unregisters them. */
export function registerWebMcpTools(): AbortController | null {
  const ctx = modelContext();
  if (!ctx) return null;
  const controller = new AbortController();
  for (const tool of webMcpTools()) {
    try {
      // registerTool returns a Promise in current drafts; older builds return nothing.
      Promise.resolve(ctx.registerTool(tool, { signal: controller.signal })).catch(() => {});
    } catch {
      // A browser with an incompatible draft of the API: skip the tool.
    }
  }
  return controller;
}
