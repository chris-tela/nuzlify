// Titles, descriptions, URLs and row merging for the public /maps pages.
// Plain JS so both the React pages and scripts/prerender.mjs (Node) use the same strings.
// Types: mapSeo.d.mts.

export const SITE = 'https://nuzlify.com';

export const mapsPath = () => '/maps';
export const mapPath = (mapId) => `/maps/${mapId}`;
export const placePath = (mapId, slug) => `/maps/${mapId}/${slug}`;

export const indexTitle = () => 'Pokémon Region Maps with Encounters | Nuzlify';
export const indexDescription = () =>
  'Region maps for every game Nuzlify tracks, with the Pokémon on each route and the levels and rates for each one.';
export const mapTitle = (snap) => `Pokémon ${snap.title} Map – Every Route's Encounters | Nuzlify`;
export const placeTitle = (snap, place) => `${place.label} – ${snap.title} Nuzlocke Encounters | Nuzlify`;

/** "HeartGold and SoulSilver" */
export const versionsText = (snap) => snap.versions.map((v) => v.label).join(' and ');

/** "ho-oh" -> "Ho-Oh" */
export const speciesName = (name) => String(name).replace(/(^|[-\s])([a-z])/g, (_, sep, c) => sep + c.toUpperCase());

/** Each species once, in order of first appearance (areas in order, versions in order). */
export function placeSpecies(place) {
  const seen = new Set();
  for (const area of place.areas) {
    for (const rows of Object.values(area.encounters)) {
      for (const row of rows) {
        const n = row?.[0]?.name;
        if (n) seen.add(n.toLowerCase());
      }
    }
  }
  return [...seen];
}

const ratesPhrase = (snap) => (snap.norates ? 'with levels and methods' : 'with levels and rates');

export function placeDescription(snap, place) {
  const species = placeSpecies(place);
  const first = species.slice(0, 3).map(speciesName).join(', ');
  const more = species.length > 3 ? ` and ${species.length - 3} more` : '';
  return `${species.length} Pokémon on ${place.label} in ${versionsText(snap)}, ${ratesPhrase(snap)}: ${first}${more}.`;
}

export function mapDescription(snap) {
  const pages = snap.places.filter((p) => p.hasWild).length;
  return `The ${snap.title} map with the Pokémon on each place, ${ratesPhrase(snap)}. ${pages} of its ${snap.places.length} places have wild Pokémon.`;
}

export function breadcrumb(snap, place) {
  const items = [
    { name: 'Maps', item: SITE + mapsPath() },
    { name: snap.title, item: SITE + mapPath(snap.mapId) },
  ];
  if (place) items.push({ name: place.label, item: SITE + placePath(snap.mapId, place.slug) });
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, ...it })),
  };
}

/** One entry per distinct row across versions (the game_name cell ignored), with the versions that have it. */
export function mergedAreaRows(area, versions) {
  const out = [];
  const byKey = new Map();
  for (const v of versions) {
    for (const row of area.encounters[v.name] ?? []) {
      const key = JSON.stringify(row.filter((_, i) => i !== 3));
      let entry = byKey.get(key);
      if (!entry) {
        entry = { row, versions: [] };
        byKey.set(key, entry);
        out.push(entry);
      }
      if (!entry.versions.includes(v.name)) entry.versions.push(v.name);
    }
  }
  return out;
}

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
