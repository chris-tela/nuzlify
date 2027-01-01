/**
 * Battle rules a rom hack changes: its type chart, new and reworked moves, and
 * new abilities. They come from a public battle.json next to the hack's
 * meta.json (written by its parsers) and are bundled the same way. The backend
 * reads the type chart from the same file (src/backend/romhack_battle.py).
 *
 * Every function returns the official data unchanged for games without one.
 */
import { romhackFor } from './romhackMeta';

export interface HackMove {
  name: string;
  type: string;
  category: 'physical' | 'special' | 'status';
  /** Null for status moves, and when the hack's docs give no number. */
  power: number | null;
  accuracy: number | null;
  pp: number | null;
  effect: string;
  /** Fewest and most hits of a multi-hit move. */
  hits?: [number, number];
  spread?: boolean;
  priority?: number;
  drain?: boolean;
  doubles_on_status?: boolean;
  /** Official move whose damage formula this one uses ("Night Shade": the user's level). */
  calc_as?: string;
  /** Official move this is a change of: what isn't given here stays as in that move. */
  extends?: string;
  /** Move flags the hack sets or clears (slicing, pulse, ...). */
  flags?: Record<string, boolean>;
  /** Power by how many times the target's Speed the user has: below 2x, 2x, 3x and up. */
  speed_power?: number[];
}

/** A damage multiplier and the moves it is for: those that meet every condition given. */
export interface DamageModifier {
  multiplier: number;
  types?: string[];
  category?: 'physical' | 'special';
  super_effective?: boolean;
  flag?: string;
  moves?: string[];
}

export interface HackAbility {
  name: string;
  effect: string;
  boost?: { types: string[]; multiplier: number };
  converts?: { from: string; to: string; multiplier: number };
  /** Official ability it works like in the damage calculator. */
  calc_as?: string;
  /** For the moves this Pokemon uses. */
  power?: DamageModifier;
  /** For the moves that hit it. */
  takes?: DamageModifier;
  /** Move types that don't affect it. */
  immune_to?: string[];
}

/** A form a held item gives in battle, with the hack's own stats. */
export interface HackMega {
  item: string;
  species: string;
  form: string;
  types: string[];
  ability: string;
  base_stats: Record<string, number>;
}

interface FightEffect {
  battle_order: number;
  difficulty?: string;
  effect: string;
}

export interface BattleRules {
  /** Every battle is a double battle: spread moves and screens are weaker. */
  doubles?: boolean;
  /** Official type -> the hack's type in its place. */
  replaces_type: Record<string, string>;
  /** Attacker -> defender -> multiplier; neutral matchups are left out. */
  type_chart: Record<string, Record<string, number>>;
  moves: Record<string, HackMove>;
  abilities: Record<string, HackAbility>;
  /** Held items the app's list lacks, or that the hack changes. */
  items?: Record<string, { name: string; effect: string }>;
  megas?: HackMega[];
  /** Rules of single fights ("Permanent sandstorm"). */
  fight_effects?: FightEffect[];
}

const BATTLE_FILES = import.meta.glob<BattleRules>('../../../data/rom_hacks/*/battle.json', {
  eager: true,
  import: 'default',
});

const RULES_BY_FOLDER = new Map(
  Object.entries(BATTLE_FILES).map(([path, rules]) => [path.split('/').slice(-2, -1)[0], rules]),
);

export function battleRulesFor(gameName: string | null | undefined): BattleRules | undefined {
  const hack = romhackFor(gameName?.trim().replace(/\s+/g, '-'));
  return hack && RULES_BY_FOLDER.get(hack.folder);
}

/** "Hi there!" / "hi-there" -> "hithere": move and ability names compare by letters and digits. */
const compact = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

function lookup<T>(table: Record<string, T>, name: string): T | undefined {
  const id = compact(name);
  return Object.entries(table).find(([slug]) => compact(slug) === id)?.[1];
}

export const isHackMove = (slug: string, name: string) => compact(slug) === compact(name);

export function hackMove(rules: BattleRules | undefined, name: string): HackMove | undefined {
  return rules && lookup(rules.moves, name);
}

export function hackAbility(rules: BattleRules | undefined, name: string | null | undefined): HackAbility | undefined {
  return rules && name ? lookup(rules.abilities, name) : undefined;
}

/** What a Pokemon turns into when it Mega Evolves with this item, if the hack lists its Megas. */
export function hackMega(gameName: string | null | undefined, species: string, item: string | null | undefined): HackMega | undefined {
  if (!item) return undefined;
  const [name, stone] = [compact(species), compact(item)];
  return battleRulesFor(gameName)?.megas?.find((m) => compact(m.species) === name && compact(m.item) === stone);
}

/** The rule of this fight alone, or null. */
export function fightEffectFor(
  trainer: { game_names?: string[] | null; battle_order: number | null; difficulty?: string | null },
): string | null {
  for (const game of trainer.game_names ?? []) {
    const own = battleRulesFor(game)?.fight_effects?.find(
      (f) => f.battle_order === trainer.battle_order && (!f.difficulty || f.difficulty === trainer.difficulty),
    );
    if (own) return own.effect;
  }
  return null;
}

/** Replace the details of moves the hack added or changed. */
export function withHackMoveDetails<T extends { requested_name: string }>(gameName: string | null | undefined, details: T[]): T[] {
  const rules = battleRulesFor(gameName);
  if (!rules) return details;
  return details.map((detail) => {
    const move = hackMove(rules, detail.requested_name);
    return move
      ? {
          ...detail,
          name: detail.requested_name,
          type_name: move.type,
          pp: move.pp,
          power: move.power,
          damage_class: move.category,
          effect: move.effect || null,
        }
      : detail;
  });
}

/** Fill in the descriptions of abilities the hack added or changed. */
export function withHackAbilities<T extends { name: string; description: string | null }>(gameName: string | null | undefined, results: T[]): T[] {
  const rules = battleRulesFor(gameName);
  if (!rules) return results;
  return results.map((r) => ({ ...r, description: hackAbility(rules, r.name)?.effect ?? r.description }));
}

/** Fill in the descriptions of held items the hack added or changed. */
export function withHackItems<T extends { name: string; description: string | null }>(gameName: string | null | undefined, results: T[]): T[] {
  const items = battleRulesFor(gameName)?.items;
  if (!items) return results;
  return results.map((r) => ({ ...r, description: lookup(items, r.name)?.effect ?? r.description }));
}

/** Put the hack's items that match a search in front of the official results. */
export function withHackItemResults<T extends { name: string; description: string | null; sprite: string | null }>(
  gameName: string | null | undefined,
  query: string,
  results: T[],
): (T | { name: string; description: string; sprite: null })[] {
  const items = battleRulesFor(gameName)?.items;
  const id = compact(query);
  if (!items || !id) return results;
  const known = new Set(results.map((r) => r.name));
  const added = Object.entries(items)
    .filter(([slug]) => compact(slug).includes(id) && !known.has(slug))
    .map(([slug, item]) => ({ name: slug, description: item.effect, sprite: null }));
  return [...added, ...withHackItems(gameName, results)];
}

/** Put the hack's moves that match a search in front of the official results. */
export function withHackMoveResults(
  gameName: string | null | undefined,
  query: string,
  results: { name: string; type_name: string }[],
): { name: string; type_name: string }[] {
  const rules = battleRulesFor(gameName);
  if (!rules) return results;
  const id = compact(query);
  const matches = Object.entries(rules.moves)
    .filter(([slug]) => id && compact(slug).includes(id))
    .map(([slug, move]) => ({ name: slug, type_name: move.type }));
  const own = new Set(matches.map((m) => m.name));
  return [...matches, ...results.filter((r) => !own.has(r.name))];
}
