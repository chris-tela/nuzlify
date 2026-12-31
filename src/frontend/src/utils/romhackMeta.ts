/**
 * Rom hacks register themselves through their public meta.json
 * (src/data/rom_hacks/<folder>/meta.json; format in
 * src/data/rom_hacks/schema/meta.schema.json). Vite bundles every one at build
 * time, so a hack with a valid meta.json gets its display name, damage-calc
 * generation, level caps and cover art without edits here. The backend reads
 * the same files (src/backend/romhack_meta.py).
 *
 * Folders starting with "_" (the template) are skipped.
 */

export interface RomhackLevelCap {
  boss: string;
  trainer_name: string;
  location: string;
  battle_order: number;
  cap: number;
  /** The cap in the difficulties where it isn't `cap`. */
  cap_by_difficulty?: Record<string, number>;
}

export interface RomhackMeta {
  game: string;
  slug?: string;
  slugs?: string[];
  display_name?: string;
  display_names?: Record<string, string>;
  species_generation?: number;
  starters?: string[];
  /** A trainer's starter_filter -> the starters it covers. */
  starter_groups?: Record<string, string[]>;
  difficulties?: unknown[];
  level_caps?: Array<[string, number] | RomhackLevelCap>;
  cover_art?: string | Record<string, string>;
  trainer_notes?: string;
}

interface RomhackEntry {
  folder: string;
  slug: string;
  /** Short name for the UI, or undefined to title-case the slug. */
  displayName?: string;
  speciesGeneration?: number;
  starters: string[];
  starterGroups: Record<string, string[]>;
  /** Difficulty modes, the default first. */
  difficulties: string[];
  /** Level caps in the object form (the [label, cap] pairs carry no fight to attach to). */
  levelCaps: RomhackLevelCap[];
  /** File name under /images/games/, or undefined for the placeholder. */
  coverArt?: string;
  /** What the trainer data leaves out, shown on the Trainers page. */
  trainerNotes?: string;
}

function slugsOf(meta: RomhackMeta): string[] {
  if (meta.slugs?.length) return meta.slugs;
  return meta.slug ? [meta.slug] : [];
}

/** Build the slug -> entry registry from meta.json files keyed by their path. */
export function buildRomhackRegistry(files: Record<string, RomhackMeta>): Map<string, RomhackEntry> {
  const registry = new Map<string, RomhackEntry>();
  for (const [path, meta] of Object.entries(files)) {
    const folder = path.split('/').slice(-2, -1)[0] ?? '';
    if (!folder || folder.startsWith('_') || !meta) continue;
    for (const slug of slugsOf(meta)) {
      const coverArt = typeof meta.cover_art === 'string' ? meta.cover_art : meta.cover_art?.[slug];
      registry.set(slug.toLowerCase(), {
        folder,
        slug,
        displayName: meta.display_names?.[slug] ?? meta.display_name,
        speciesGeneration: meta.species_generation,
        starters: meta.starters ?? [],
        starterGroups: meta.starter_groups ?? {},
        difficulties: (meta.difficulties ?? []).filter((d): d is string => typeof d === 'string'),
        levelCaps: (meta.level_caps ?? []).filter(
          (c): c is RomhackLevelCap => !Array.isArray(c) && typeof c === 'object',
        ),
        coverArt,
        trainerNotes: meta.trainer_notes,
      });
    }
  }
  return registry;
}

const META_FILES = import.meta.glob<RomhackMeta>('../../../data/rom_hacks/*/meta.json', {
  eager: true,
  import: 'default',
});

export const ROMHACKS: Map<string, RomhackEntry> = buildRomhackRegistry(META_FILES);

export function romhackFor(gameName: string | null | undefined): RomhackEntry | undefined {
  if (!gameName) return undefined;
  return ROMHACKS.get(gameName.trim().toLowerCase());
}

/**
 * Tiers of the older hacks, whose meta.json lists them in another order or spelling
 * than the trainer rows. The first is the default.
 */
const DIFFICULTY_TIERS: Record<string, string[]> = {
  'unbound': ['Difficult', 'Expert', 'Insane'],
  'blaze-black-2-redux': ['challenge', 'normal', 'easy'],
  'volt-white-2-redux': ['challenge', 'normal', 'easy'],
};

/** The difficulty modes to offer for a game, the default first, or null when it has none. */
export function difficultiesFor(gameName: string | null | undefined): string[] | null {
  const tiers = DIFFICULTY_TIERS[gameName ?? ''] ?? romhackFor(gameName)?.difficulties ?? [];
  return tiers.length > 0 ? tiers : null;
}

/** Whether a fight that depends on the starter (its starter_filter) is the one this starter gets. */
export function isStarterFight(gameNames: string[], filter: string | null, starter: string | undefined): boolean {
  if (!filter || !starter) return false;
  const chosen = starter.toLowerCase();
  if (filter.toLowerCase() === chosen) return true;
  return gameNames.some((game) => romhackFor(game)?.starterGroups[filter]?.includes(chosen));
}
