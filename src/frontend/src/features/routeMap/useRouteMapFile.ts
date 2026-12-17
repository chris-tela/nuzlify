import { useQuery } from '@tanstack/react-query';
import type { RouteMapFile } from './types';

async function fetchRouteMap(mapId: string): Promise<RouteMapFile> {
  const res = await fetch(`/route-maps/${mapId}.json`);
  if (!res.ok) throw new Error(`Could not load the ${mapId} map (${res.status})`);
  return res.json();
}

/** The static map file for a game. It only changes with a deploy, so it never goes stale. */
export function useRouteMapFile(mapId: string | null) {
  return useQuery({
    queryKey: ['routeMap', mapId],
    queryFn: () => fetchRouteMap(mapId!),
    enabled: !!mapId,
    staleTime: Infinity,
  });
}
