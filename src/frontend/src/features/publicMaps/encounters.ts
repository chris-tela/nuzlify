import { parseEncounters, type ParsedEncounter } from '@nuzlify/shared/utils/encounterIcons';
import type { SnapshotArea } from './types';

export function rowsForVersion(area: SnapshotArea, version: string): ParsedEncounter[] {
  return parseEncounters(area.encounters[version] ?? []);
}

/** Per version: species this area has in that version and in none of the others. */
export function exclusiveSpecies(area: SnapshotArea, versions: string[]): Map<string, Set<string>> {
  const sets = new Map(versions.map((v) => [v, new Set(rowsForVersion(area, v).map((e) => e.pokemon.toLowerCase()))]));
  const out = new Map<string, Set<string>>();
  for (const v of versions) {
    const others = versions.filter((o) => o !== v);
    const only = new Set<string>();
    if (others.length) for (const s of sets.get(v)!) if (others.every((o) => !sets.get(o)!.has(s))) only.add(s);
    out.set(v, only);
  }
  return out;
}
