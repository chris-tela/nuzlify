// Vercel Routing Middleware (runs before the static files are served).
//  - Accept: text/markdown on a page returns its prerendered Markdown copy.
//  - GET /.well-known/search?q= searches the public pages and returns Markdown.
//  - POST /mcp is a read-only MCP server (edge/mcp.ts) over the same content.
// The Markdown copies and the search index are written at build time by
// scripts/prerender-agents.mjs.
import { next } from '@vercel/functions';
import { handleMcp } from './edge/mcp';
import { estimateTokens, isPagePath, markdownPathFor, prefersMarkdown } from './edge/negotiate';
import { prepareIndex, renderResults, search, usageMarkdown, type SearchEntry, type SearchIndex } from './edge/search';

export const config = {
  // Extensionless paths (pages, /mcp) plus the search endpoint; files and /api never reach the middleware.
  matcher: ['/((?!api/|assets/|data-sprites/|data-badges/|_vercel/|.*\\..*).*)', '/.well-known/search'],
};

const SEARCH_PATH = '/.well-known/search';
const MCP_PATH = '/mcp';
const SEARCH_INDEX_PATH = '/agent/search-index.json';
const MARKDOWN = 'text/markdown; charset=utf-8';

/** Same-deployment fetch; forwards cookies so protected preview deployments still answer. */
function fetchOwn(path: string, request: Request): Promise<Response> {
  const cookie = request.headers.get('cookie');
  return fetch(new URL(path, request.url), { headers: cookie ? { cookie } : {} });
}

let indexPromise: Promise<SearchIndex> | null = null;

function loadIndex(request: Request): Promise<SearchIndex> {
  indexPromise ??= fetchOwn(SEARCH_INDEX_PATH, request)
    .then((res) => {
      if (!res.ok) throw new Error(`search index ${res.status}`);
      return res.json() as Promise<SearchEntry[]>;
    })
    .then(prepareIndex)
    .catch((err) => {
      indexPromise = null; // retry on the next request
      throw err;
    });
  return indexPromise;
}

function markdownResponse(body: string, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': MARKDOWN, 'x-markdown-tokens': String(estimateTokens(body)), ...extra },
  });
}

async function handleSearch(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const endpoint = `${url.origin}${SEARCH_PATH}?q={query}`;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return markdownResponse(usageMarkdown(endpoint), 405, { Allow: 'GET, HEAD' });
  }
  const query = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
  if (!query) return markdownResponse(usageMarkdown(endpoint), 400);
  let index: SearchIndex;
  try {
    index = await loadIndex(request);
  } catch {
    return markdownResponse('# Search unavailable\n\nThe search index could not be loaded. Try again shortly.\n', 503, {
      'Retry-After': '60',
    });
  }
  return markdownResponse(renderResults(query, search(index, query)), 200, {
    'Cache-Control': 'public, max-age=300, s-maxage=3600',
  });
}

/** A page's prerendered Markdown copy, or null when it has none. */
async function pageMarkdown(pathname: string, request: Request): Promise<string | null> {
  if (!isPagePath(pathname)) return null;
  const res = await fetchOwn(markdownPathFor(pathname), request);
  return res.ok ? res.text() : null;
}

function mcp(request: Request): Promise<Response> {
  return handleMcp(request, {
    search: async (query, limit) => {
      try {
        return renderResults(query, search(await loadIndex(request), query, limit));
      } catch {
        return null;
      }
    },
    getPage: (path) => pageMarkdown(path, request),
  });
}

export default async function middleware(request: Request): Promise<Response | undefined> {
  const { pathname } = new URL(request.url);
  if (pathname === SEARCH_PATH) return handleSearch(request);
  if (pathname === MCP_PATH) return mcp(request);
  if (!isPagePath(pathname)) return next();

  if (prefersMarkdown(request.headers.get('accept'))) {
    const body = await pageMarkdown(pathname, request);
    if (body !== null) {
      return markdownResponse(body, 200, { Vary: 'Accept', 'Cache-Control': 'public, max-age=0, must-revalidate' });
    }
    // No Markdown copy (an app-only page like /dashboard): fall through to the HTML.
  }
  return next({ headers: { Vary: 'Accept' } });
}
