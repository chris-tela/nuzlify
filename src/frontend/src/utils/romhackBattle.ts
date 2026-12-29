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
}

export interface HackAbility {
  name: string;
  effect: string;
  boost?: { types: string[]; multiplier: number };
  converts?: { from: string; to: string; multiplier: number };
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

export function hackMove(rules: BattleRules | undefined, name: string): HackMove | undefined {
  return rules && lookup(rules.moves, name);
}

export function hackAbility(rules: BattleRules | undefined, name: string | null | undefined): HackAbility | undefined {
  return rules && name ? lookup(rules.abilities, name) : undefined;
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
