/** q-value of a media type in an Accept header, or 0 if it is not listed. */
function qualityOf(accept: string, type: string): number {
  let best = 0;
  for (const part of accept.split(',')) {
    const [media, ...params] = part.trim().toLowerCase().split(';');
    if (media.trim() !== type) continue;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    const value = q ? Number(q.slice(2)) : 1;
    if (Number.isFinite(value)) best = Math.max(best, value);
  }
  return best;
}

/**
 * True when the client asks for Markdown at least as much as HTML. Browsers never
 * list text/markdown, so they always get HTML.
 */
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false;
  const md = qualityOf(accept, 'text/markdown');
  return md > 0 && md >= qualityOf(accept, 'text/html');
}

/** Pages that can have a Markdown copy: extensionless paths only (no files, no /api). */
export function isPagePath(pathname: string): boolean {
  if (/^\/(api|assets|data-sprites|data-badges|_vercel)(\/|$)/.test(pathname)) return false;
  const last = pathname.split('/').pop() ?? '';
  return !last.includes('.');
}

/** Path of the Markdown copy written by scripts/prerender-agents.mjs (markdownFile). */
export function markdownPathFor(pathname: string): string {
  const clean = pathname.replace(/^\/+|\/+$/g, '');
  return clean ? `/${clean}/index.md` : '/index.md';
}

/** Rough token count for x-markdown-tokens (about 4 characters a token). */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
