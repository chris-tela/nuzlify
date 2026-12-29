/**
 * Cache-aware move-detail fetching.
 *
 * Each move is cached on its own under ['moves', 'detail', <name>]. 'moves' is
 * one of main.tsx's PERSISTED_KEY_PREFIXES, so details are shared across
 * trainers, survive reloads, and work offline once seeded (usePrefetchRunData
 * batch-loads every trainer move when a run is selected).
 */
import type { QueryClient } from '@tanstack/react-query';
import { getTrainerMoveDetails } from '../services/trainerService';
import { withHackMoveDetails } from './romhackBattle';
import type { TrainerMoveDetail } from '../types/trainer';

export const moveDetailKey = (name: string) =>
  ['moves', 'detail', name.trim().toLowerCase()] as const;

/**
 * Same contract as getTrainerMoveDetails, but serves each move from the
 * React Query cache when present and batch-fetches only the rest. Fetched
 * details are seeded back into the cache. If the network fails but some moves
 * were cached, the cached subset is returned instead of throwing, so an
 * offline trainer card degrades to partial data rather than an error.
 *
 * The cache holds official data, which every game shares. `gameName` swaps in a
 * rom hack's own moves on the way out.
 */
export async function fetchMoveDetailsCached(
  queryClient: QueryClient,
  names: string[],
  gameName?: string | null,
): Promise<TrainerMoveDetail[]> {
  const wanted = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  const hits: TrainerMoveDetail[] = [];
  const missing: string[] = [];
  for (const name of wanted) {
    const cached = queryClient.getQueryData<TrainerMoveDetail>(moveDetailKey(name));
    if (cached) hits.push(cached);
    else missing.push(name);
  }
  if (missing.length === 0) return withHackMoveDetails(gameName, hits);
  try {
    const fetched = await getTrainerMoveDetails(missing);
    for (const detail of fetched) {
      queryClient.setQueryData(moveDetailKey(detail.requested_name), detail);
    }
    return withHackMoveDetails(gameName, [...hits, ...fetched]);
  } catch (err) {
    if (hits.length > 0) return withHackMoveDetails(gameName, hits); // offline: partial data beats an error
    throw err;
  }
}
