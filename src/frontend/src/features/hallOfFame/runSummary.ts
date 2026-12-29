import type { GymProgressEntry, Pokemon, VersionGym } from '@nuzlify/shared/types';
import { formatGameName } from '@nuzlify/shared/utils/formatGameName';
import { formatRouteName } from '@nuzlify/shared/utils/formatRouteName';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { normalizeTypeName, resolveBadgeImageUrl, resolveTypeIconUrl } from '@nuzlify/shared/utils/spriteResolvers';

export type RunOutcome = 'won' | 'wiped';

export interface CardMon {
  id: number;
  name: string;
  sprite: string;
  type: string | null;
  caughtOn: string;
  isMvp: boolean;
}

export interface CardBadge {
  url: string | null;
  label: string;
  earned: boolean;
}

/** Everything the end-of-run image shows, ready to lay out. */
export interface RunSummary {
  outcome: RunOutcome;
  gameTitle: string;
  title: string;
  subtitle: string;
  teamLabel: string;
  team: CardMon[];
  retired: CardMon[];
  fainted: CardMon[];
  /** Only filled for a wiped run. */
  badges: CardBadge[];
}

export interface RunSummaryInput {
  gameName: string;
  pokemon: Pokemon[];
  outcome: RunOutcome;
  mvpId: number | null;
  gymProgress: GymProgressEntry[];
  versionGyms: VersionGym[];
}

const REGION_PREFIX = /^(kanto|johto|hoenn|sinnoh|unova|kalos|alola)[-\s]+(?=\S)/i;

/** "hoenn-route-102" -> "Route 102". Empty when the run doesn't say. */
export const formatCaughtOn = (caughtOn?: string | null): string =>
  formatRouteName((caughtOn ?? '').trim().replace(REGION_PREFIX, ''));

export const displayName = (pokemon: Pick<Pokemon, 'name' | 'nickname'>): string =>
  pokemon.nickname?.trim() || formatRouteName(pokemon.name);

function wipedSubtitle(count: number, noun: string): string {
  if (count === 0) return `Wiped before the first ${noun}`;
  return `Wiped after ${count} ${noun}${count === 1 ? '' : 's'}`;
}

export function buildRunSummary({ gameName, pokemon, outcome, mvpId, gymProgress, versionGyms }: RunSummaryInput): RunSummary {
  const toCard = (p: Pokemon): CardMon => ({
    id: p.id,
    name: displayName(p),
    sprite: getPokemonSpritePath(p.name),
    type: normalizeTypeName(p.types?.[0]),
    caughtOn: formatCaughtOn(p.caught_on),
    isMvp: p.id === mvpId,
  });
  const mvpFirst = (list: CardMon[]) => [...list].sort((a, b) => Number(b.isMvp) - Number(a.isMvp));

  const cleared = new Set(gymProgress.map((g) => Number(g.gym_number)));
  // A hack can list one gym several times, once per difficulty.
  const gyms = [...new Map([...versionGyms].reverse().map((g) => [Number(g.gym_number), g])).entries()].sort((a, b) => a[0] - b[0]);
  const noun = versionGyms.some((g) => g.gym_subtype) ? 'trial' : 'badge';
  const won = outcome === 'won';

  return {
    outcome,
    gameTitle: `Pokémon ${formatGameName(gameName).replace(/^pok[eé]mon\s+/i, '')}`,
    title: won ? 'HALL OF FAME' : 'GAME OVER',
    subtitle: won ? 'Pokémon League champion!' : wipedSubtitle(cleared.size, noun),
    teamLabel: won ? 'Champions' : 'Final team',
    team: pokemon.filter((p) => p.status === 'Party').map(toCard),
    retired: mvpFirst(pokemon.filter((p) => p.status !== 'Party' && p.status !== 'Fainted').map(toCard)),
    fainted: mvpFirst(pokemon.filter((p) => p.status === 'Fainted').map(toCard)),
    badges: won
      ? []
      : gyms.map(([number, gym]) => ({
          url: resolveBadgeImageUrl(gym.badge_path || gym.gym_path) ?? resolveTypeIconUrl(gym.badge_type),
          label: gym.badge_name || `Gym ${number}`,
          earned: cleared.has(number),
        })),
  };
}
