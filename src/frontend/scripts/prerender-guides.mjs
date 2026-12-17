// Full guide content in the static HTML: renders the guide pages with the SSR
// bundle (dist-ssr/guides.js, from src/ssr/guides.tsx) and the trainer
// snapshots in guide-data/, then slims the markup down to plain content for
// the #seo-fallback block. React replaces it with the real page on load.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

/**
 * Plain content from a rendered guide: the hero and the article only (no nav or
 * footer), without inline styles, classes, image preloads, buttons or React's
 * text separators. The fallback stylesheet in index.html styles what is left.
 */
export function slimGuideHtml(html) {
  const start = html.indexOf('<section');
  const end = html.lastIndexOf('</main>');
  const body = start >= 0 && end > start ? html.slice(start, end + '</main>'.length) : html;
  return body
    .replace(/<link rel="preload"[^>]*>/g, '')
    .replace(/<!-- -->/g, '')
    .replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '')
    .replace(/ (style|class|data-[a-z-]+|aria-[a-z-]+|role|tabindex|loading|decoding)="[^"]*"/g, '')
    .replace(/<(div|span)>\s*<\/\1>/g, '')
    // Section headings carry the badge in a styled <span>: "Gym 1: Roxanne – Stone Badge".
    .replace(/(<h2[^>]*>[^<]+)<span>/g, '$1 – <span>')
    .replace(/<\/span><span>/g, '</span> <span>');
}

/**
 * Whether a missing guide-data snapshot should fail the build. The snapshots
 * are private data (see private-data.txt), so local and contributor builds
 * skip them with a warning. A production deploy without them would quietly
 * ship thin guide pages, so it fails instead. NUZLIFY_REQUIRE_FULL_DATA=1 or 0
 * overrides the default, which is to fail only on Vercel production builds.
 */
export function requireGuideData(env = process.env) {
  if (env.NUZLIFY_REQUIRE_FULL_DATA === '1') return true;
  if (env.NUZLIFY_REQUIRE_FULL_DATA === '0') return false;
  return env.VERCEL_ENV === 'production';
}

/** Rendered static content for each guide route that has an SSR renderer and a snapshot. */
export async function renderGuides(root, distSsrDir, strict = requireGuideData()) {
  const entry = path.join(distSsrDir, 'guides.js');
  if (!fs.existsSync(entry)) return new Map();
  const { GUIDES, renderGuide, snapshotFile } = await import(pathToFileURL(entry).href);
  const out = new Map();
  for (const [routePath, guide] of Object.entries(GUIDES)) {
    const name = snapshotFile(guide);
    const file = path.join(root, 'guide-data', name);
    if (!fs.existsSync(file)) {
      if (strict) {
        throw new Error(
          `No guide-data/${name} for ${routePath}. Production builds need the full data: ` +
          'run `python scripts/sync_data.py pull` with NUZLIFY_DATA_DIR set before building.',
        );
      }
      console.warn(`No guide-data/${name}: ${routePath} keeps its short static summary.`);
      continue;
    }
    const html = renderGuide(routePath, JSON.parse(fs.readFileSync(file, 'utf8')));
    if (html) out.set(routePath, slimGuideHtml(html));
  }
  return out;
}

// When the guide content (or the trainer data behind it) last changed. Bump it
// with substantive guide updates; it becomes the Article's dateModified.
export const GUIDE_CONTENT_UPDATED = '2026-12-03';

/**
 * Completes a guide's Article schema with what Google recommends and the static
 * route data already has: the page as mainEntityOfPage, the cover image, and
 * the content update date. Leaves other schemas (the breadcrumb) untouched.
 */
export function enrichGuideArticle(route, modified = GUIDE_CONTENT_UPDATED) {
  const schemas = Array.isArray(route.jsonLd) ? route.jsonLd : route.jsonLd ? [route.jsonLd] : [];
  for (const ld of schemas) {
    if (ld['@type'] !== 'Article') continue;
    if (route.canonical) ld.mainEntityOfPage = { '@type': 'WebPage', '@id': route.canonical };
    if (route.ogImage && !ld.image) ld.image = route.ogImage;
    if (!ld.dateModified || ld.dateModified < modified) ld.dateModified = modified;
  }
  return route;
}
