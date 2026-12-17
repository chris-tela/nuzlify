/**
 * The `?from=` a page passes to /login, if it is safe to send someone back to after signing in:
 * only a path on this site, never another site (`//evil.com`, `https://…`, `/\evil.com`) and never the login page itself.
 */
export function safeReturnPath(from: string | null): string | null {
  if (!from || !from.startsWith('/') || from.startsWith('//') || from.includes('\\')) return null;
  if (/^\/login(?:[/?#]|$)/.test(from)) return null;
  return from;
}
