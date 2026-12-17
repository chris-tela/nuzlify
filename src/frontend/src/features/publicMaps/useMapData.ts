import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MAP_IDS } from '../routeMap/mapIds';
import type { MapIndex, MapSnapshot, MapVersion } from './types';

/** A file under /map-data, or null when it isn't there (a dev server answers unknown files with index.html). */
async function fetchJson<T>(path: string): Promise<T | null> {
  const res = await fetch(path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  if (!(res.headers.get('content-type') ?? '').includes('json')) return null;
  return (await res.json()) as T;
}

/** The saved snapshot for one map; null for an unknown map id. It only changes with a deploy. */
export function useMapData(mapId: string | undefined) {
  const known = !!mapId && MAP_IDS.includes(mapId);
  return useQuery({
    queryKey: ['publicMap', mapId],
    queryFn: () => (known ? fetchJson<MapSnapshot>(`/map-data/${mapId}.json`) : Promise.resolve(null)),
    staleTime: Infinity,
    retry: false,
  });
}

export function useMapIndex() {
  return useQuery({
    queryKey: ['publicMapIndex'],
    queryFn: () => fetchJson<MapIndex>('/map-data/index.json'),
    staleTime: Infinity,
    retry: false,
  });
}

const storageKey = (mapId: string) => `nuzlify.mapVersion.${mapId}`;

/** The version shown on a paired map (HeartGold | SoulSilver); defaults to the first, remembered per map. */
export function useVersionChoice(mapId: string, versions: MapVersion[]): [string, (v: string) => void] {
  const names = versions.map((v) => v.name);
  const [picked, setPicked] = useState<string | null>(() => {
    try {
      return localStorage.getItem(storageKey(mapId));
    } catch {
      return null;
    }
  });
  const current = picked && names.includes(picked) ? picked : names[0] ?? '';
  const choose = (v: string) => {
    setPicked(v);
    try {
      localStorage.setItem(storageKey(mapId), v);
    } catch {
      // private mode or blocked storage: the choice lasts for this page only
    }
  };
  return [current, choose];
}
