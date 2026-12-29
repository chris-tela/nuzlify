import type { Pokemon } from '@nuzlify/shared/types/pokemon';
import type { MapRegion, PlaceSlugs } from './types';
import { normKey } from './normKey';

export type PlaceStatus = 'caught' | 'missed' | 'seen' | 'unlogged';

export const STATUS_LABEL: Record<PlaceStatus, string> = {
  caught: 'Caught',
  missed: 'Missed',
  seen: 'Seen',
  unlogged: 'Not logged',
};

/** Keys are lowercased route names (slugs for mainline games, display names for hacks). */
export interface ProgressIndex {
  caught: Map<string, Pokemon>;
  progressed: Set<string>;
}

export function buildProgressIndex(routeProgress: string[], owned: Pokemon[]): ProgressIndex {
  const caught = new Map<string, Pokemon>();
  for (const p of owned) {
    const k = p.caught_on?.toLowerCase();
    if (k && !caught.has(k)) caught.set(k, p);
  }
  return { caught, progressed: new Set(routeProgress.map((r) => r.toLowerCase())) };
}

/**
 * Caught: a Pokémon was caught there. Missed: logged (marked as seen) at a place with wild encounters but nothing
 * caught. Seen: logged at a place without encounters (the map also shows towns and cities as Seen when logged
 * without a catch). Unlogged: not in route_progress.
 */
export function slugStatus(slug: string, idx: ProgressIndex, hasEncounters: boolean): PlaceStatus {
  const k = slug.toLowerCase();
  if (idx.caught.has(k)) return 'caught';
  if (!idx.progressed.has(k)) return 'unlogged';
  return hasEncounters ? 'missed' : 'seen';
}

const RANK: Record<PlaceStatus, number> = { caught: 3, missed: 2, seen: 1, unlogged: 0 };

/** Lowercased route names that have wild Pokémon, from the version's Pokémon index. Build once, share. */
export function encounterSet(encounterIndex: Record<string, string[]>): Set<string> {
  return new Set(
    Object.entries(encounterIndex)
      .filter(([, v]) => v?.length > 0)
      .map(([k]) => k.toLowerCase()),
  );
}

/** Best status across a place's own route names and its sub-areas'. `withEnc` comes from encounterSet. */
export function placeStatus(
  place: Pick<PlaceSlugs, 'slugs' | 'subSlugs'>,
  idx: ProgressIndex,
  withEnc: Pick<ReadonlySet<string>, 'has'>,
): PlaceStatus {
  let best: PlaceStatus = 'unlogged';
  for (const s of [...place.slugs, ...place.subSlugs]) {
    const st = slugStatus(s, idx, withEnc.has(s.toLowerCase()));
    if (RANK[st] > RANK[best]) best = st;
  }
  return best;
}

/**
 * Match the game file's live locations_ordered onto this region's nodes: exact normalised key first, then with
 * parentheses stripped (revisits fold onto their place). A name can light several nodes (a route drawn in halves).
 */
export function buildPlaceSlugs(region: MapRegion, locationsOrdered: string[]): Map<string, PlaceSlugs> {
  const out = new Map<string, PlaceSlugs>();
  locationsOrdered.forEach((name, i) => {
    const hit = region.match[normKey(name, false)] ?? region.match[normKey(name, true)];
    if (!hit) return;
    for (const key of hit.nodes) {
      let p = out.get(key);
      if (!p) out.set(key, (p = { slugs: [], subSlugs: [], first: i }));
      const list = hit.sub ? p.subSlugs : p.slugs;
      if (!list.includes(name)) list.push(name);
    }
  });
  return out;
}

/**
 * Add logged derived routes (cave floors, sub-areas: names that aren't in locations_ordered) to the place that
 * owns their parent. `parents` maps a lowercased derived route name to its parent's locations_ordered name.
 */
export function withDerived(place: PlaceSlugs, parents: Map<string, string>): PlaceSlugs {
  const own = new Set([...place.slugs, ...place.subSlugs].map((s) => s.toLowerCase()));
  const extra = [...parents].filter(([d, p]) => own.has(p.toLowerCase()) && !own.has(d)).map(([d]) => d);
  return extra.length ? { ...place, subSlugs: [...place.subSlugs, ...extra] } : place;
}

/**
 * One sprite token per caught Pokémon, on the first place that holds its route. Some routes are drawn as several
 * strips (FireRed/LeafGreen's Route 2 west and east); without this the same catch would show on each strip.
 */
export function catchTokens(places: Map<string, PlaceSlugs>, idx: ProgressIndex): { nodeKey: string; pokemon: string }[] {
  const shown = new Set<Pokemon>();
  const out: { nodeKey: string; pokemon: string }[] = [];
  for (const [nodeKey, p] of places) {
    const mon = [...p.slugs, ...p.subSlugs]
      .map((s) => idx.caught.get(s.toLowerCase()))
      .find((m): m is Pokemon => !!m && !shown.has(m));
    if (!mon) continue;
    shown.add(mon);
    out.push({ nodeKey, pokemon: mon.name });
  }
  return out;
}
