import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildMapRoutes, loadSnapshots, writeRoutePages } from './prerender-maps.mjs';
import { fixtureSnapshot } from '../src/features/publicMaps/fixture';
import { fixtureIndex } from '../src/features/publicMaps/testMapFile';

const TEMPLATE = `<!doctype html>
<html>
<head>
  <title>Home | Nuzlify</title>
  <meta name="description" content="home" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="https://nuzlify.com/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Home" />
  <meta property="og:description" content="home" />
  <meta property="og:url" content="https://nuzlify.com" />
  <meta name="twitter:title" content="Home" />
  <meta name="twitter:description" content="home" />
  <script type="application/ld+json">{"@type":"WebApplication"}</script>
</head>
<body>
  <div id="root">
    <div id="seo-fallback"><div class="sf-wrap">home</div></div>
  </div>
</body>
</html>`;

const index = { ...fixtureIndex, maps: fixtureIndex.maps.filter((m) => m.mapId === 'heartgold-soulsilver') };
const snapshots = new Map([['heartgold-soulsilver', fixtureSnapshot]]);
const dirs = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'maps-prerender-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});
const root = (html) => html.slice(html.indexOf('<div id="root">'));

describe('map prerender', () => {
  it('writes the index, the map and each place with wild Pokémon', () => {
    const dist = tmp();
    const routes = buildMapRoutes(index, snapshots);
    expect(routes.map((r) => r.path)).toEqual([
      '/maps',
      '/maps/heartgold-soulsilver',
      '/maps/heartgold-soulsilver/johto-route-29',
      '/maps/heartgold-soulsilver/dark-cave',
    ]);
    expect(writeRoutePages(dist, TEMPLATE, routes)).toBe(4);

    const html = readFileSync(join(dist, 'maps/heartgold-soulsilver/johto-route-29/index.html'), 'utf8');
    expect(html).toContain('<title>Route 29 – HeartGold &amp; SoulSilver Nuzlocke Encounters | Nuzlify</title>');
    expect(html).toContain('<link rel="canonical" href="https://nuzlify.com/maps/heartgold-soulsilver/johto-route-29"');
    expect(html).toContain('"BreadcrumbList"');
    const body = root(html);
    expect(body).toContain('<h1>Route 29</h1>');
    expect(body).toMatch(/<table>[\s\S]*pidgeotto[\s\S]*<\/table>/);
    expect(body).toContain('<th scope="col">Versions</th>');
    expect(body).toContain('Lv. 7-9');
    expect(body).toContain('href="/maps/heartgold-soulsilver/dark-cave"');

    const map = readFileSync(join(dist, 'maps/heartgold-soulsilver/index.html'), 'utf8');
    expect(root(map)).toContain('<a href="/maps/heartgold-soulsilver/johto-route-29">Route 29</a>');
    // a place without a page is listed without a link
    expect(root(map)).toContain('<li>Cherrygrove City</li>');
    expect(readFileSync(join(dist, 'maps/index.html'), 'utf8')).toContain('<a href="/maps/heartgold-soulsilver">');
  });

  it('places without wild Pokémon get no file', () => {
    const dist = tmp();
    writeRoutePages(dist, TEMPLATE, buildMapRoutes(index, snapshots));
    expect(existsSync(join(dist, 'maps/heartgold-soulsilver/cherrygrove-city/index.html'))).toBe(false);
    expect(existsSync(join(dist, 'maps/heartgold-soulsilver/new-bark-town/index.html'))).toBe(false);
  });

  it('a norates game has no rate column', () => {
    const routes = buildMapRoutes(index, new Map([['heartgold-soulsilver', { ...fixtureSnapshot, norates: true }]]));
    const place = routes.find((r) => r.path.endsWith('johto-route-29'));
    expect(place.staticContent).not.toContain('>Rate<');
    expect(place.description).toContain('with levels and methods');
  });

  it('escapes names in title, description and table', () => {
    const odd = structuredClone(fixtureSnapshot);
    odd.places[1].label = `Mr. "Bill's" <Lab> & $1 Co`;
    odd.places[1].areas[0].encounters.heartgold[0][0].name = 'mr-<mime>';
    const routes = buildMapRoutes(index, new Map([['heartgold-soulsilver', odd]]));
    const dist = tmp();
    writeRoutePages(dist, TEMPLATE, routes);
    const html = readFileSync(join(dist, 'maps/heartgold-soulsilver/johto-route-29/index.html'), 'utf8');
    expect(html).toContain('<title>Mr. &quot;Bill&#39;s&quot; &lt;Lab&gt; &amp; &#36;1 Co – HeartGold');
    expect(html).toMatch(/<meta name="description" content="[^"]*Mr\. &quot;Bill&#39;s&quot; &lt;Lab&gt; &amp; &#36;1 Co/);
    expect(html).toContain('mr-&lt;mime&gt;');
    expect(html).not.toContain('<Lab>');
    expect(html).not.toContain('<mime>');
  });

  it('loadSnapshots reads index.json and each map file', () => {
    const dir = tmp();
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.json'), JSON.stringify(index));
    writeFileSync(join(dir, 'heartgold-soulsilver.json'), JSON.stringify(fixtureSnapshot));
    const loaded = loadSnapshots(dir);
    expect(loaded.index.maps).toHaveLength(1);
    expect(loaded.snapshots.get('heartgold-soulsilver').title).toBe('HeartGold & SoulSilver');
    expect(loadSnapshots(join(dir, 'missing'))).toBeNull();
  });
});
