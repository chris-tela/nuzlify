// Static HTML for the public /maps pages, built from the snapshot in dist/map-data (public/map-data at build).
// The React pages render the same data once JS runs; this is what crawlers and no-JS visitors get.
import fs from 'node:fs';
import path from 'node:path';
import { applyRouteMeta } from './prerender-html.mjs';
import {
  SITE,
  breadcrumb,
  escapeHtml,
  indexDescription,
  indexTitle,
  mapDescription,
  mapPath,
  mapTitle,
  mapsPath,
  mergedAreaRows,
  placeDescription,
  placePath,
  placeTitle,
  versionsText,
} from '../src/features/publicMaps/mapSeo.mjs';

/** Escaped for HTML; "$" too, because applyRouteMeta splices these in with String.replace. */
const esc = (s) => escapeHtml(s).replace(/\$/g, '&#36;');
/** JSON-LD sits in a <script>: keep angle brackets out of its strings. */
const ldSafe = (value) => JSON.parse(JSON.stringify(value, (_, v) => (typeof v === 'string' ? v.replace(/[<>]/g, '') : v)));

const titleCase = (s) => String(s).replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

/** index.json plus each map's snapshot from a map-data directory; null when there is none. */
export function loadSnapshots(dir) {
  const indexFile = path.join(dir, 'index.json');
  if (!fs.existsSync(indexFile)) return null;
  const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
  const snapshots = new Map();
  for (const m of index.maps) {
    const file = path.join(dir, `${m.mapId}.json`);
    if (fs.existsSync(file)) snapshots.set(m.mapId, JSON.parse(fs.readFileSync(file, 'utf8')));
  }
  return { index, snapshots };
}

function levelText(row) {
  const lo = row[1]?.min_level ?? 0;
  const hi = row[2]?.max_level ?? 0;
  if (!(lo > 0)) return '–';
  return `Lv. ${lo}${hi > 0 && hi !== lo ? `-${hi}` : ''}`;
}

/** One table line per method and condition, as on the page. */
function rowLines(row) {
  const out = [];
  for (const m of row[5] ?? []) {
    const entries = Object.entries(m.rates ?? {});
    if (m.special) {
      out.push({ method: m.method, cond: m.special_condition || 'special', rate: m.rates?.default || entries[0]?.[1] || 0 });
    } else if (entries.length === 0 || (entries.length === 1 && entries[0][0] === 'default')) {
      out.push({ method: m.method, cond: null, rate: entries[0]?.[1] ?? 0 });
    } else {
      for (const [cond, rate] of entries) out.push({ method: m.method, cond, rate });
    }
  }
  return out;
}

function areaTable(snap, area) {
  const merged = mergedAreaRows(area, snap.versions);
  if (merged.length === 0) return `\n      <h2>${esc(area.label)}</h2>\n      <p>No Pokémon recorded here.</p>`;
  const pair = snap.versions.length > 1;
  const labelOf = new Map(snap.versions.map((v) => [v.name, v.label]));
  const head = ['Pokémon', 'Method', 'Levels', ...(snap.norates ? [] : ['Rate']), 'Conditions', ...(pair ? ['Versions'] : [])];
  const body = [];
  for (const { row, versions } of merged) {
    for (const l of rowLines(row)) {
      const cells = [
        `<th scope="row">${esc(row[0]?.name ?? '')}</th>`,
        `<td>${esc(titleCase(l.method))}</td>`,
        `<td>${esc(levelText(row))}</td>`,
        ...(snap.norates ? [] : [`<td>${l.rate > 0 ? `${l.rate}%` : '–'}</td>`]),
        `<td>${l.cond ? esc(l.cond.replace(/-/g, ' ')) : '–'}</td>`,
        ...(pair ? [`<td>${esc(versions.map((v) => labelOf.get(v) ?? v).join(', '))}</td>`] : []),
      ];
      body.push(`<tr>${cells.join('')}</tr>`);
    }
  }
  return `
      <h2>${esc(area.label)}</h2>
      <table>
        <thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
        <tbody>
          ${body.join('\n          ')}
        </tbody>
      </table>`;
}

const ratesPhrase = (snap) => (snap.norates ? 'with levels and methods' : 'with levels and rates');

function indexRoute(index) {
  const groups = new Map();
  for (const m of index.maps) groups.set(m.group, [...(groups.get(m.group) ?? []), m]);
  const sections = [...groups]
    .map(
      ([group, maps]) => `
      <h2>${esc(group)}</h2>
      <ul>
        ${maps.map((m) => `<li><a href="${mapPath(m.mapId)}">${esc(m.title)}</a> – ${m.places} places, ${m.pages} with wild Pokémon</li>`).join('\n        ')}
      </ul>`,
    )
    .join('');
  return {
    path: mapsPath(),
    title: esc(indexTitle()),
    description: esc(indexDescription()),
    canonical: SITE + mapsPath(),
    ogType: 'website',
    jsonLd: null,
    staticContent: `
      <h1>Pokémon Region Maps</h1>
      <p>Each game’s region map with the Pokémon on every route, town and cave, with their levels and how to find them.</p>${sections}
      <p><a href="/login">Track your run</a></p>`,
  };
}

function mapRoute(snap) {
  const places = [...snap.places].sort((a, b) => a.order - b.order);
  const items = places.map((p) =>
    p.hasWild ? `<li><a href="${placePath(snap.mapId, p.slug)}">${esc(p.label)}</a></li>` : `<li>${esc(p.label)}</li>`,
  );
  return {
    path: mapPath(snap.mapId),
    title: esc(mapTitle(snap)),
    description: esc(mapDescription(snap)),
    canonical: SITE + mapPath(snap.mapId),
    ogType: 'website',
    jsonLd: ldSafe(breadcrumb(snap)),
    staticContent: `
      <h1>${esc(snap.title)} Map</h1>
      <p>The places in ${esc(versionsText(snap))} in story order, ${ratesPhrase(snap)} for each Pokémon on the place pages.</p>
      <ul>
        ${items.join('\n        ')}
      </ul>
      <p><a href="/maps">All maps</a> · <a href="/login">Track your run</a></p>`,
  };
}

function placeRoute(snap, place, prev, next) {
  const story = [
    prev ? `<a href="${placePath(snap.mapId, prev.slug)}">Previous: ${esc(prev.label)}</a>` : null,
    next ? `<a href="${placePath(snap.mapId, next.slug)}">Next: ${esc(next.label)}</a>` : null,
    `<a href="${mapPath(snap.mapId)}">Back to the ${esc(snap.title)} map</a>`,
  ].filter(Boolean);
  return {
    path: placePath(snap.mapId, place.slug),
    title: esc(placeTitle(snap, place)),
    description: esc(placeDescription(snap, place)),
    canonical: SITE + placePath(snap.mapId, place.slug),
    ogType: 'article',
    jsonLd: ldSafe(breadcrumb(snap, place)),
    staticContent: `
      <h1>${esc(place.label)}</h1>
      <p>Pokémon on ${esc(place.label)} in ${esc(versionsText(snap))}, ${ratesPhrase(snap)}.</p>${place.areas.map((a) => areaTable(snap, a)).join('')}
      <p>${story.join(' · ')}</p>
      <p><a href="/login">Track your run</a></p>`,
  };
}

/** The /maps index, each map page, and a page per place with wild Pokémon, in index order. */
export function buildMapRoutes(index, snapshots) {
  const routes = [indexRoute(index)];
  for (const entry of index.maps) {
    const snap = snapshots.get(entry.mapId);
    if (!snap) continue;
    routes.push(mapRoute(snap));
    const pages = snap.places.filter((p) => p.hasWild).sort((a, b) => a.order - b.order);
    pages.forEach((p, i) => routes.push(placeRoute(snap, p, pages[i - 1] ?? null, pages[i + 1] ?? null)));
  }
  return routes;
}

/** Write each route as <dist>/<path>/index.html; returns how many were written. */
export function writeRoutePages(distDir, template, routes) {
  let count = 0;
  for (const route of routes) {
    const outDir = path.join(distDir, route.path);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), applyRouteMeta(template, route));
    count++;
  }
  return count;
}
