import { describe, expect, it } from 'vitest';
import { addGuideEncounters, enrichGuideArticle, keyEncounters, requireGuideData, slimGuideHtml } from './prerender-guides.mjs';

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

describe('guide encounters', () => {
  const html =
    '<h2 id="gym-1">Gym 1: Roxanne – <span>Stone Badge</span></h2>' +
    '<div><strong>Key encounters:</strong> <!-- -->Lotad (Route 102) &amp; Shroomish.</div>' +
    '<div><strong>Strategy:</strong> Use Water moves.</div>' +
    '<h2 id="gym-2">Gym 2: Brawly</h2>' +
    '<div><strong>Catch before this fight:</strong> <strong>Ralts</strong> on Route 102.</div>';
  const facts = {
    game: 'Pokemon Emerald',
    direct: [{ name: 'Tentacool', description: 'No setup needed. Surfing: Route 105.' }],
    chains: [{ name: 'Staryu', description: 'Lilycove City (Super Rod). Catch these first.' }],
    questions: [{ question: 'Which?', answer: 'Tentacool.' }],
  };
  const route = (staticContent) => ({
    canonical: 'https://nuzlify.com/guides/emerald',
    staticContent,
    jsonLd: [{ '@type': 'Article' }, { '@type': 'BreadcrumbList' }],
  });

  it('reads each labelled tip with its heading', () => {
    expect(keyEncounters(html)).toEqual([
      { name: 'Gym 1: Roxanne', description: 'Lotad (Route 102) & Shroomish.' },
      { name: 'Gym 2: Brawly', description: 'Ralts on Route 102.' },
    ]);
  });

  it('adds the FAQ, the lists, the search sections and keywords', () => {
    const r = addGuideEncounters(route(html), facts);
    expect(r.extraJsonLd.map((ld) => ld['@type'])).toEqual(['FAQPage', 'ItemList', 'ItemList', 'ItemList']);
    expect(r.extraJsonLd[1].itemListElement[0]).toEqual({ '@type': 'ListItem', position: 1, ...facts.direct[0] });
    expect(r.sections.map((s) => s.title)).toEqual(['Pokemon Emerald Guaranteed Encounters', 'Pokemon Emerald Key Encounters']);
    expect(r.sections[0].url).toBe('https://nuzlify.com/guides/emerald#guaranteed-encounters');
    expect(r.jsonLd[0].keywords).toContain('Pokemon Emerald guaranteed encounters');
  });

  it('claims no key encounters when the guide has no such tips', () => {
    const r = addGuideEncounters(route('<h2>Gym 1</h2><div><strong>Strategy:</strong> x</div>'), facts);
    expect(r.extraJsonLd).toHaveLength(3);
    expect(r.sections).toHaveLength(1);
    expect(r.jsonLd[0].keywords).not.toContain('Pokemon Emerald key encounters');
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
