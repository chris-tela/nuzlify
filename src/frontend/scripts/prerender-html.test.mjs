import { describe, expect, it } from 'vitest';
import { applyRouteMeta } from './prerender-html.mjs';

const TEMPLATE = `<!doctype html>
<html>
<head>
  <title>Nuzlocke Tracker - Pokemon Nuzlocke Run Tracker | Nuzlify</title>
  <meta name="description" content="homepage description" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="https://nuzlify.com/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Nuzlocke Tracker" />
  <meta property="og:description" content="homepage description" />
  <meta property="og:image" content="https://nuzlify.com/cover.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content="https://nuzlify.com" />
  <meta name="twitter:title" content="Nuzlocke Tracker" />
  <meta name="twitter:description" content="homepage description" />
  <meta name="twitter:image" content="https://nuzlify.com/cover.png" />
  <script type="application/ld+json">{"@type":"WebApplication"}</script>
</head>
<body>
  <div id="root">
    <div id="seo-fallback"><div class="sf-wrap">home</div></div>
  </div>
</body>
</html>`;

describe('applyRouteMeta extraJsonLd', () => {
  it('adds blocks marked with the page they belong to, with < escaped', () => {
    const html = applyRouteMeta(TEMPLATE, {
      title: 'T', description: 'D', ogType: 'article',
      canonical: 'https://nuzlify.com/guides/emerald',
      jsonLd: { '@type': 'Article' },
      extraJsonLd: [{ '@type': 'ItemList', name: '</script>' }],
    });
    const blocks = [...html.matchAll(/<script type="application\/ld\+json"([^>]*)>([\s\S]*?)<\/script>/g)];
    expect(blocks.map((b) => b[1])).toEqual(['', ' data-page="https://nuzlify.com/guides/emerald"']);
    expect(JSON.parse(blocks[1][2])).toEqual({ '@type': 'ItemList', name: '</script>' });
  });
});

describe('applyRouteMeta', () => {
  it('mirrors ogImage onto twitter:image and drops cover.png size tags', () => {
    const html = applyRouteMeta(TEMPLATE, {
      title: 'Pokemon Red & Blue Nuzlocke Guide | Nuzlify',
      description: 'Complete Nuzlocke guide for Pokemon Red and Blue.',
      canonical: 'https://nuzlify.com/guides/red-blue',
      ogType: 'article',
      ogImage: 'https://nuzlify.com/images/games/red.webp',
      jsonLd: { '@type': 'Article' },
      staticContent: '<h1>Red & Blue</h1>',
    });

    expect(html).toContain('content="https://nuzlify.com/images/games/red.webp"');
    expect(html).toMatch(/<meta name="twitter:image" content="https:\/\/nuzlify.com\/images\/games\/red.webp"/);
    expect(html).not.toContain('og:image:width');
    expect(html).not.toContain('og:image:height');
    expect(html).not.toContain('https://nuzlify.com/cover.png');
  });

  it('emits a crawler-safe 404 document: noindex, no canonical, no homepage JSON-LD', () => {
    const html = applyRouteMeta(TEMPLATE, {
      title: 'Page Not Found | Nuzlify',
      description: 'The page you are looking for does not exist.',
      canonical: null,
      ogType: 'website',
      jsonLd: null,
      noindex: true,
      staticContent: '<h1>404</h1><p>This page does not exist.</p><a href="/">Back to Home</a>',
    });

    expect(html).toContain('<meta name="robots" content="noindex"');
    expect(html).not.toMatch(/<link rel="canonical"/);
    expect(html).not.toContain('application/ld+json');
    expect(html).not.toContain('https://nuzlify.com/"');
    expect(html).toContain('<title>Page Not Found | Nuzlify</title>');
    expect(html).toContain('This page does not exist.');
  });
});
