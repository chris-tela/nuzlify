export interface ParsedPokemonPreview {
  poke_id: number;
  name: string;
  nickname?: string | null;
  nature?: string | null;
  ability?: string | null;
  level: number;
  status: string;
  caught_on?: string | null;
  ivs?: Record<string, number> | null;
  evs?: Record<string, number> | null;
  moves?: string[] | null;
  held_item?: string | null;
  /** Identity that survives evolution; null for unhatched eggs. */
  save_key?: string | null;
  met_location_id?: number | null;
  met_location_name?: string | null;
  egg_location_id?: number | null;
  origin_kind?: OriginKind;
  route_suggestion?: RouteSuggestion | null;
  save_storage?: 'party' | 'box' | 'daycare' | 'battle_box' | null;
  save_box?: number | null;
  save_slot?: number;
  /** A party member at 0 HP: possibly fainted, for the user to confirm. */
  party_fainted?: boolean;
  /** The save's own trainer caught it (not a trade). */
  ot_is_player?: boolean | null;
}

export type OriginKind =
  | 'wild'
  | 'egg'
  | 'unhatched_egg'
  | 'npc_trade'
  | 'traded_in'
  | 'event'
  | 'transfer'
  | 'unknown';

/** Where the save says a Pokémon was caught, as app route slugs. */
export interface RouteSuggestion {
  /** candidates: the save has no catch location; routes where the Pokémon's family appears. */
  kind: 'exact' | 'many_to_one' | 'one_to_many' | 'non_route' | 'unmapped' | 'candidates';
  slugs: string[];
  /** The suggested slug; null when the user must pick or there is none. */
  chosen: string | null;
  gift_label: string | null;
}

export interface RouteSummary {
  mapped: number;
  ambiguous: number;
  unmapped_ids: number[];
  /** Places the app deliberately has no route for (after the main story). */
  untracked_ids?: number[];
  non_route: number;
  unknown: number;
}

export interface SaveProgress {
  badge_count: number;
  tid: number;
  sid: number | null;
}

export interface ParsedSavePreview {
  generation: number;
  game: string;
  compatible_versions: string[];
  trainer_name: string;
  badges: string[];
  pokemon: ParsedPokemonPreview[];
  route_summary?: RouteSummary;
  progress?: SaveProgress;
  /** The player's box names by 0-based box index. */
  box_names?: Record<string, string>;
  /** Routes reached according to the save's beaten trainers, in story order. */
  inferred_routes?: InferredRoute[];
  /** Routes before the furthest one reached that the save shows nothing for. */
  seen_candidates?: string[];
  /** Routes up to the furthest one reached, in story order, each with a status. */
  route_timeline?: RouteTimelineEntry[];
}

export type RouteTimelineStatus = 'caught' | 'gym' | 'trainers' | 'done' | 'attention';

export interface RouteTimelineEntry {
  slug: string;
  status: RouteTimelineStatus;
  /** save_keys of the Pokémon caught there. */
  keys: (string | null)[];
  /** Gym rows: "<Badge> from <leader>". */
  label?: string | null;
  /** Gym rows: the gym's specialty type, which sets its colour. */
  badge_type?: string | null;
  /** attention: no Pokémon the player owns could have come from here. */
  no_match?: boolean;
}

export interface InferredRoute {
  slug: string;
  /** Trainers beaten on this route, out of `total`. */
  defeated: number;
  total: number;
  cleared: boolean;
  /** Only some of the game's trainers are known (Gen 6), so `total` isn't the
   * route's real total: show the count beaten, not "x of y". */
  partial?: boolean;
}

/** Johto games have 16 badges; everyone else has 8. */
export function getSaveBadgeMax(generation: number, game: string): number {
  if (generation === 2) return 16;
  const g = game.toLowerCase();
  if (g.includes('heartgold') || g.includes('soulsilver')) return 16;
  return 8;
}

/** What the user confirmed on the import screen. */
export interface SaveImportChoices {
  /** save_key -> picked area, for Pokémon met somewhere with several areas. */
  confirmed_routes?: Record<string, string | null>;
  /** Save box indexes whose Pokémon are dead, for this import only. */
  death_boxes?: number[];
  /** save_keys the user marked Fainted. */
  fainted_keys?: string[];
  /** Update only: row ids of uncertain matches that are a different Pokémon. */
  rejected_matches?: number[];
  /** Old screens only; the server applies every inferred route when omitted. */
  confirmed_inferred?: string[];
  /** Routes from seen_candidates the user marked seen. */
  seen_routes?: string[];
}

export interface MergeRowRef {
  id: number;
  name: string;
  nickname?: string | null;
  level?: number | null;
  caught_on?: string | null;
}

export interface UncertainMatch {
  row: MergeRowRef;
  save_key: string | null;
  incoming_name: string;
  incoming_nickname?: string | null;
  incoming_level: number;
}

/** What updating a game file from a save would do. Nothing is written yet. */
export interface MergePreview {
  blocked_reason: string | null;
  update_count: number;
  create_count: number;
  possibly_gone: MergeRowRef[];
  uncertain_matches: UncertainMatch[];
  moved_out_of_death_box: MergeRowRef[];
  death_boxes: number[];
  route_progress: string[];
}

const DEATH_BOX_WORDS = /DEAD|RIP|GRAVE|DEATH|FAINT/i;

/** Boxes whose name suggests a graveyard. A hint the user confirms. */
export function suggestDeathBoxes(boxNames: Record<string, string> | undefined): number[] {
  return Object.entries(boxNames ?? {})
    .filter(([, name]) => DEATH_BOX_WORDS.test(name))
    .map(([i]) => Number(i))
    .sort((a, b) => a - b);
}
