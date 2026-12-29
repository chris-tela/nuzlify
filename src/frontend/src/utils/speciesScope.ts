import type { GameFile } from '../types';
import { romhackFor } from './romhackMeta';

export interface SpeciesScope {
  /** Query string for the lookup, empty for official data. */
  query: string;
  /** Added to the query key, so a hack's species never mix with the official ones. */
  key: readonly unknown[];
}

/**
 * Whose species data to look up. A ROM hack can change types, abilities and base stats (and a
 * variant can turn that off), so its runs ask for that hack's; every other game shares one copy.
 * It names the game, not the run: the API answers from memory and runs of one hack share a cache.
 */
export function speciesScope(run: Pick<GameFile, 'game_name' | 'romhack_variant'> | null | undefined): SpeciesScope {
  if (!run || !romhackFor(run.game_name)) return { query: '', key: [] };
  const params = new URLSearchParams({ game: run.game_name.toLowerCase() });
  if (run.romhack_variant) params.set('variant', run.romhack_variant);
  return { query: params.toString(), key: ['game', run.game_name.toLowerCase(), run.romhack_variant ?? null] };
}
