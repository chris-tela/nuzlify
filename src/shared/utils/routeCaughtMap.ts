import type { Pokemon } from '../types';

/**
 * Owned Pokémon grouped by the route they were caught on (lowercased slug).
 *
 * Keyed by route, not species, so two Zubat caught on different routes
 * each show on their own route.
 */
export function buildRouteCaughtMap(owned: Pokemon[]): Map<string, Pokemon[]> {
  const map = new Map<string, Pokemon[]>();
  for (const p of owned) {
    if (!p.caught_on) continue;
    const route = p.caught_on.toLowerCase();
    const list = map.get(route);
    if (list) list.push(p);
    else map.set(route, [p]);
  }
  return map;
}

/** Owned species (lowercased) -> every species in its evolution family. */
export type FamilyMap = Record<string, string[]>;

/** The species a caught Pokémon stands for: itself and its whole family. */
function familyOf(p: Pokemon, families?: FamilyMap): Set<string> {
  const name = p.name.toLowerCase();
  return new Set([name, ...(families?.[name] ?? [])]);
}

/**
 * Whether a Pokémon of this species, or one that evolved from or into it,
 * was caught on this route (a Liepard caught here lights up Purrloin).
 */
export function caughtOnRoute(
  map: Map<string, Pokemon[]> | undefined,
  route: string,
  species: string,
  families?: FamilyMap,
): boolean {
  const s = species.toLowerCase();
  return (map?.get(route.toLowerCase()) ?? []).some(p => familyOf(p, families).has(s));
}

/**
 * Owned Pokémon caught on this route with no member of their evolution family
 * in its encounter table: gifts, statics and other catches the wild list
 * doesn't show. Every one is returned, so several from one place all appear.
 */
export function caughtOffTable(
  map: Map<string, Pokemon[]> | undefined,
  route: string,
  encounterNames: string[],
  families?: FamilyMap,
): Pokemon[] {
  const inTable = new Set(encounterNames.map(n => n.toLowerCase()));
  return (map?.get(route.toLowerCase()) ?? []).filter(p => ![...familyOf(p, families)].some(n => inTable.has(n)));
}
