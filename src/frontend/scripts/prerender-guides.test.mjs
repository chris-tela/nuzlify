import { describe, expect, it } from 'vitest';
import { enrichGuideArticle, requireGuideData, slimGuideHtml } from './prerender-guides.mjs';

describe('slimGuideHtml', () => {
  const rendered =
    '<div style="x"><nav class="nav"><a href="/">Nuzlify</a></nav>' +
    '<link rel="preload" as="image" href="/a.webp"/>' +
    '<section style="text-align:center"><h1 style="a">Emerald<!-- --> Guide</h1></section>' +
    '<main style="b"><article><h2 id="gym-1" style="c">Gym 1: Roxanne<span style="d">Stone Badge</span></h2>' +
    '<p class="p">Rock types.</p><button type="button" aria-label="Top">↑</button><div style="e"></div></article></main>' +
    '<footer>© Nuzlify</footer></div>';

  it('keeps the hero and article only, as plain markup', () => {
    expect(slimGuideHtml(rendered)).toBe(
      '<section><h1>Emerald Guide</h1></section>' +
        '<main><article><h2 id="gym-1">Gym 1: Roxanne – <span>Stone Badge</span></h2><p>Rock types.</p></article></main>',
    );
  });
});

describe('enrichGuideArticle', () => {
  const route = () => ({
    canonical: 'https://nuzlify.com/guides/emerald',
    ogImage: 'https://nuzlify.com/images/games/emerald.webp',
    jsonLd: [
      { '@type': 'Article', headline: 'Emerald', dateModified: '2026-08-28' },
      { '@type': 'BreadcrumbList', itemListElement: [] },
    ],
  });

  it('adds mainEntityOfPage, image and the content date to the Article only', () => {
    const [article, crumbs] = enrichGuideArticle(route(), '2026-12-03').jsonLd;
    expect(article.mainEntityOfPage).toEqual({ '@type': 'WebPage', '@id': 'https://nuzlify.com/guides/emerald' });
    expect(article.image).toBe('https://nuzlify.com/images/games/emerald.webp');
    expect(article.dateModified).toBe('2026-12-03');
    expect(crumbs).toEqual({ '@type': 'BreadcrumbList', itemListElement: [] });
  });

  it('never moves dateModified backwards', () => {
    const r = route();
    r.jsonLd[0].dateModified = '2027-01-01';
    expect(enrichGuideArticle(r, '2026-12-03').jsonLd[0].dateModified).toBe('2027-01-01');
  });
});

describe('requireGuideData', () => {
  it('fails only Vercel production builds by default', () => {
    expect(requireGuideData({})).toBe(false);
    expect(requireGuideData({ VERCEL_ENV: 'preview' })).toBe(false);
    expect(requireGuideData({ VERCEL_ENV: 'production' })).toBe(true);
  });

  it('lets NUZLIFY_REQUIRE_FULL_DATA override the default', () => {
    expect(requireGuideData({ NUZLIFY_REQUIRE_FULL_DATA: '1' })).toBe(true);
    expect(requireGuideData({ VERCEL_ENV: 'production', NUZLIFY_REQUIRE_FULL_DATA: '0' })).toBe(false);
  });
});
