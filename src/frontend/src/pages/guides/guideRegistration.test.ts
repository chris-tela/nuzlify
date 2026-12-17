// A guide page is registered in several places (see
// docs/contributing/writing-a-guide.md). Missing one fails quietly: no route
// means a blank page, no prerender entry means the build drops the rendered
// guide, no sitemap entry means search engines never find it. This test names
// the place that was missed.
import { describe, expect, it } from 'vitest';
import { GUIDES } from './guideList';
import { GUIDES as SSR_GUIDES } from '../../ssr/guides';
import app from '../../App.tsx?raw';
import prerender from '../../../scripts/prerender.mjs?raw';
import sitemap from '../../../public/sitemap.xml?raw';

describe.each(GUIDES.map((g) => [g.path]))('guide %s', (path) => {
  it('has a route in src/App.tsx', () => {
    expect(app, `add <Route path="${path}" ...> to src/App.tsx`).toContain(`path="${path}"`);
  });

  it('has a build-time renderer in src/ssr/guides.tsx', () => {
    expect(Object.keys(SSR_GUIDES), `add '${path}' to GUIDES in src/ssr/guides.tsx`).toContain(path);
  });

  it('has a page entry and an /guides listing in scripts/prerender.mjs', () => {
    expect(prerender, `add a route with path: '${path}' to scripts/prerender.mjs`).toContain(`path: '${path}'`);
    expect(prerender, `add <li><a href="${path}"> to the /guides staticContent`).toContain(`href="${path}"`);
    expect(prerender, `add ${path} to the /guides ItemList`).toContain(`url: 'https://nuzlify.com${path}'`);
  });

  it('is in public/sitemap.xml', () => {
    expect(sitemap, `add <loc>https://nuzlify.com${path}</loc>`).toContain(`<loc>https://nuzlify.com${path}</loc>`);
  });
});

describe('src/ssr/guides.tsx', () => {
  it('only renders guides listed in guideList.ts', () => {
    const listed = GUIDES.map((g) => g.path);
    for (const path of Object.keys(SSR_GUIDES)) expect(listed, `add ${path} to guideList.ts`).toContain(path);
  });
});
