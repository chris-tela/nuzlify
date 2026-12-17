// Shape of public/map-data/<mapId>.json and index.json, written by scripts/export_public_maps.py.

/** A route.data row as stored: [{name}, {min_level}, {max_level}, {game_name}, {region_name}, methods]. */
export type EncounterRowData = [
  { name: string },
  { min_level: number },
  { max_level: number },
  { game_name?: string },
  { region_name?: string },
  { method: string; rates: Record<string, number>; special: boolean; special_condition?: string | null }[],
];

export interface SnapshotArea {
  /** Route name as stored (the place itself, or a floor / sub-area). */
  name: string;
  label: string;
  /** Rows per version name; a version without this area has an empty list. */
  encounters: Record<string, EncounterRowData[]>;
}

export interface SnapshotPlace {
  /** URL segment. */
  slug: string;
  /** locations_ordered spelling, used to match the map's nodes. */
  name: string;
  label: string;
  /** Story order. */
  order: number;
  /** At least one wild (not gift / trade / static) encounter: the place gets its own page. */
  hasWild: boolean;
  areas: SnapshotArea[];
}

export interface MapVersion {
  name: string;
  label: string;
}

export interface MapSnapshot {
  mapId: string;
  title: string;
  group: string;
  guide: string | null;
  norates: boolean;
  versions: MapVersion[];
  generatedAt: string;
  /** species -> evolution family key */
  families: Record<string, string>;
  places: SnapshotPlace[];
}

export interface MapIndexEntry {
  mapId: string;
  title: string;
  group: string;
  versions: MapVersion[];
  places: number;
  pages: number;
}

export interface MapIndex {
  generatedAt: string;
  maps: MapIndexEntry[];
}
