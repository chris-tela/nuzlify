import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { usePokemonRouteIndex, useRouteProgress, useRoutes, useUpcomingRoutes } from '@nuzlify/shared/hooks/useRoutes';
import { useOwnedEvolutionFamilies, usePokemon } from '@nuzlify/shared/hooks/usePokemon';
import { getParentRoute } from '@nuzlify/shared/services/routeService';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import type { MapNode, MapRegion, PlaceSlugs } from './types';
import { normKey } from './normKey';
import { versionToMapId } from './mapIds';
import { useRouteMapFile } from './useRouteMapFile';
import {
  STATUS_LABEL,
  buildPlaceSlugs,
  buildProgressIndex,
  placeStatus,
  withDerived,
  type PlaceStatus,
  catchTokens,
  encounterSet,
} from './status';
import { RegionMapSvg } from './RegionMapSvg';
import { LocationList } from './LocationList';
import { PlacePanel, type PlaceActions } from './PlacePanel';
import { ownedNameSet } from '@nuzlify/shared/hooks/useCatchFlowState';
import type { CatchFlow } from '../catchFlow/useCatchFlow';
import { MapKey } from './MapKey';
import './routeMap.css';

export interface RouteMapViewProps {
  gameFileId: number;
  gameName: string;
  versionId: number | null;
  /** The page's shared catch flow; without it the panel is read-only. */
  catchFlow?: Pick<CatchFlow, 'openCatch' | 'markAsSeen'> & Partial<Pick<CatchFlow, 'seenError'>>;
}

const STATUSES: PlaceStatus[] = ['caught', 'missed', 'seen', 'unlogged'];
const matches = (q: string) => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches;

export default function RouteMapView({ gameFileId, gameName, versionId, catchFlow }: RouteMapViewProps) {
  const mapId = versionToMapId(gameName);
  const { data: file, isLoading, isError, fetchStatus: mapFetchStatus } = useRouteMapFile(mapId);
  const { data: locationsOrdered = [] } = useRoutes(gameFileId);
  const { data: routeProgress = [] } = useRouteProgress(gameFileId);
  const { data: upcomingRoutes } = useUpcomingRoutes(gameFileId);
  const { data: owned = [] } = usePokemon(gameFileId);
  const {
    data: encounterIndex = {},
    isPending: indexPending,
    fetchStatus: indexFetchStatus,
  } = usePokemonRouteIndex(versionId, true);
  const queryClient = useQueryClient();
  const { data: ownedFamilyNames = [] } = useOwnedEvolutionFamilies(gameFileId);

  const [regionId, setRegionId] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [focusStatus, setFocusStatus] = useState<PlaceStatus | null>(null);
  const [showCatches, setShowCatches] = useState(false);
  const [panToKey, setPanToKey] = useState<string | null>(null);

  const region = file?.regions.find((r) => r.id === regionId) ?? file?.regions[0] ?? null;

  const idx = useMemo(() => buildProgressIndex(routeProgress, owned), [routeProgress, owned]);

  // the list's rules: a main route can be logged while it's upcoming (a revisit's second entry counts), a
  // sub-area while it isn't logged; a caught route locks its rows; the dupes clause greys owned families
  const ownedNames = useMemo(() => ownedNameSet(owned, ownedFamilyNames), [owned, ownedFamilyNames]);
  const canLog = useMemo(() => {
    const lower = (xs: string[]) => new Set(xs.map((x) => x.toLowerCase()));
    const listed = lower(locationsOrdered);
    const logged = lower(routeProgress);
    const upcoming = upcomingRoutes ? lower(upcomingRoutes) : null;
    return (slug: string) => {
      const k = slug.toLowerCase();
      return listed.has(k) && upcoming ? upcoming.has(k) : !logged.has(k);
    };
  }, [locationsOrdered, routeProgress, upcomingRoutes]);
  const actions = useMemo<PlaceActions | undefined>(
    () =>
      catchFlow && {
        canLog,
        rowState: (slug, pokemon, sectionStatus) =>
          sectionStatus === 'caught' || !canLog(slug)
            ? 'locked'
            : ownedNames.has(pokemon.toLowerCase())
              ? 'owned'
              : 'catchable',
        onCatch: (slug, pokemon) => catchFlow.openCatch(slug, pokemon),
        onMarkSeen: (slug) => void catchFlow.markAsSeen(slug),
        seenError: (slug) =>
          catchFlow.seenError && catchFlow.seenError.route.toLowerCase() === slug.toLowerCase()
            ? catchFlow.seenError.message
            : null,
      },
    [catchFlow, ownedNames, canLog],
  );

  // Names logged or caught on that aren't in locations_ordered are derived routes (cave floors, sub-areas):
  // ask the server for their parent so the parent's place lights up.
  const unlisted = useMemo(() => {
    const listed = new Set(locationsOrdered.map((l) => l.toLowerCase()));
    const names = new Set<string>();
    for (const n of [...idx.progressed, ...idx.caught.keys()]) if (!listed.has(n)) names.add(n);
    return locationsOrdered.length ? [...names].sort() : [];
  }, [idx, locationsOrdered]);
  const parentQueries = useQueries({
    queries: unlisted.map((name) => ({
      queryKey: ['parentRoute', gameFileId, name],
      // a floor list the panel already loaded (kept offline) answers without the network
      queryFn: () => {
        const known = queryClient
          .getQueriesData<string[]>({ queryKey: ['derivedRoutes', gameFileId] })
          .find(([, list]) => list?.some((d) => d.toLowerCase() === name));
        if (known) return { parent_route: String(known[0][2]), is_derived: true };
        return getParentRoute(gameFileId, name);
      },
      staleTime: Infinity,
      retry: false,
    })),
  });
  const parentsKey = parentQueries.map((q) => q.data?.parent_route ?? '').join('|');
  const parents = useMemo(() => {
    const m = new Map<string, string>();
    parentsKey.split('|').forEach((p, i) => {
      if (p) m.set(unlisted[i], p);
    });
    return m;
  }, [parentsKey, unlisted]);

  // a derived route has encounters when its parent does (the index folds sub-areas into their parent)
  const encIndex = useMemo(() => {
    const out: Record<string, string[]> = { ...encounterIndex };
    const lower = new Map(Object.entries(encounterIndex).map(([k, v]) => [k.toLowerCase(), v]));
    for (const [d, p] of parents) out[d] = lower.get(p.toLowerCase()) ?? [];
    return out;
  }, [encounterIndex, parents]);

  // places as the game file lists them (panel + list); the panel fetches each name's derived routes itself
  const places = useMemo(
    () => (region ? buildPlaceSlugs(region, locationsOrdered) : new Map<string, PlaceSlugs>()),
    [region, locationsOrdered],
  );
  // ...and with logged derived routes attached, for colouring and catch tokens
  const statusPlaces = useMemo(() => {
    const m = new Map<string, PlaceSlugs>();
    for (const [k, p] of places) m.set(k, withDerived(p, parents));
    return m;
  }, [places, parents]);

  const withEncounters = useMemo(() => encounterSet(encIndex), [encIndex]);
  const statusByKey = useMemo(() => {
    const towns = new Set(region?.nodes.filter((n) => n.type === 'town').map((n) => n.key));
    const m = new Map<string, PlaceStatus>();
    for (const [k, p] of statusPlaces) {
      // a town or city you passed through reads Seen even if it has wild Pokémon (water, Old Rod); places inside it
      // (Great Marsh, Pokémon Tower, ...) still read Missed
      const own = towns.has(k) ? new Set(p.slugs.map((s) => s.toLowerCase())) : null;
      const enc = own ? { has: (s: string) => !own.has(s) && withEncounters.has(s) } : withEncounters;
      m.set(k, placeStatus(p, idx, enc));
    }
    return m;
  }, [region, statusPlaces, idx, withEncounters]);
  const statusOf = useCallback((n: MapNode) => statusByKey.get(n.twinOf ?? n.key) ?? 'unlogged', [statusByKey]);

  const townNumbers = useMemo(() => {
    const m = new Map<string, number>();
    if (!region) return m;
    region.nodes
      .filter((n) => n.type === 'town' && !n.twinOf && places.has(n.key))
      .sort((a, b) => places.get(a.key)!.first - places.get(b.key)!.first)
      .forEach((n, i) => m.set(n.key, i + 1));
    return m;
  }, [region, places]);
  const townNumberOf = useCallback((n: MapNode) => townNumbers.get(n.key), [townNumbers]);

  const counts = useMemo(() => {
    const c: Record<PlaceStatus, number> = { caught: 0, missed: 0, seen: 0, unlogged: 0 };
    if (region) for (const n of region.nodes) if (!n.twinOf && places.has(n.key)) c[statusOf(n)]++;
    return c;
  }, [region, places, statusOf]);

  const catches = useMemo(() => {
    if (!showCatches || !region) return null;
    return catchTokens(statusPlaces, idx).map((t) => ({ nodeKey: t.nodeKey, spriteSrc: getPokemonSpritePath(t.pokemon) }));
  }, [showCatches, region, statusPlaces, idx]);

  // the next stop in story order: the first upcoming route the map draws, in whichever region holds it
  const nextStop = useMemo(
    () => findNextStop(file?.regions ?? [], upcomingRoutes ?? [], locationsOrdered, routeProgress),
    [file, upcomingRoutes, locationsOrdered, routeProgress],
  );

  const select = useCallback((key: string) => setSelectedKey(key), []);
  const stageRef = useRef<HTMLDivElement>(null);
  const selectFromList = useCallback((key: string) => {
    setSelectedKey(key);
    // on wide screens the panel sits beside the map: bring the map back if the list has scrolled it away
    // (phones get a bottom sheet, which is always on screen)
    const stage = stageRef.current;
    if (stage && !matches('(max-width: 900px)')) {
      const r = stage.getBoundingClientRect();
      if (r.bottom < 160 || r.top > window.innerHeight - 160) {
        stage.scrollIntoView({ behavior: matches('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth', block: 'start' });
      }
    }
    setPanToKey(null);
    // let the effect see a change even when the same place is picked twice
    requestAnimationFrame(() => setPanToKey(key));
  }, []);

  // switching region clears the selection; the status filter carries over
  const pickRegion = (id: string) => {
    setRegionId(id);
    setSelectedKey(null);
    setPanToKey(null);
  };

  // Escape closes the panel
  useEffect(() => {
    if (!selectedKey) return;
    const onKey = (e: KeyboardEvent) => {
      // the catch form and the full-area question handle their own Escape
      if (e.key === 'Escape' && !document.querySelector('.modal-overlay')) setSelectedKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedKey]);

  // offline with no saved copy, the fetch pauses instead of failing
  if (isError || (mapFetchStatus === 'paused' && !file)) {
    return <p className="route-map-message">Couldn’t load the map for this game. The route list still works.</p>;
  }
  // wait for the encounter data too, or logged places flash Seen before turning Missed
  if (isLoading || !file || !region || (indexPending && indexFetchStatus === 'fetching')) {
    return <p className="route-map-message">Loading map…</p>;
  }

  const selected = selectedKey ? region.nodes.find((n) => n.key === selectedKey) ?? null : null;
  const selectedPlace = selected ? places.get(selected.key) ?? { slugs: [], subSlugs: [], first: 0 } : null;

  return (
    <div className="route-map-view route-map-scope">
      <div className="route-map-toolbar">
        {file.regions.length > 1 && (
          <div className="route-map-seg" role="group" aria-label="Region">
            {file.regions.map((r) => (
              <button key={r.id} type="button" aria-pressed={r.id === region.id} onClick={() => pickRegion(r.id)}>
                {r.label}
              </button>
            ))}
          </div>
        )}
        <div className="route-map-chips" role="group" aria-label="Show only">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              className="route-map-chip"
              aria-pressed={focusStatus === s}
              onClick={() => setFocusStatus((f) => (f === s ? null : s))}
            >
              <span className="route-map-sw" data-status={s} aria-hidden="true" />
              {STATUS_LABEL[s]} <span className="route-map-n">{counts[s]}</span>
            </button>
          ))}
          <button type="button" className="route-map-chip" aria-pressed={showCatches} onClick={() => setShowCatches((v) => !v)}>
            Show catches
          </button>
          {nextStop && nextStop.regionId !== region.id && (
            <button
              type="button"
              className="route-map-chip route-map-next-chip"
              onClick={() => {
                pickRegion(nextStop.regionId);
                setSelectedKey(nextStop.key);
                // pan once the new region has drawn
                requestAnimationFrame(() => setPanToKey(nextStop.key));
              }}
            >
              Next stop is in {nextStop.regionLabel}: {nextStop.label}
            </button>
          )}
        </div>
      </div>

      <MapKey />

      <div ref={stageRef} className={`route-map-stage${selected ? ' has-panel' : ''}`}>
        <RegionMapSvg
          region={region}
          statusOf={statusOf}
          townNumberOf={townNumberOf}
          selectedKey={selectedKey}
          hoverKey={hoverKey}
          focusStatus={focusStatus}
          catches={catches}
          onSelect={select}
          panToKey={panToKey}
          nextKey={nextStop && nextStop.regionId === region.id ? nextStop.key : null}
        />
        {selected && selectedPlace && (
          <div className="route-map-sheet">
            <PlacePanel
              key={selected.key}
              node={selected}
              place={selectedPlace}
              gameFileId={gameFileId}
              gameName={gameName}
              idx={idx}
              norates={file.norates}
              onClose={() => setSelectedKey(null)}
              actions={actions}
              withEncounters={withEncounters}
            />
          </div>
        )}
        {!selected && (
          // wide screens keep the panel's column so the map doesn't resize (and the list doesn't jump) on a pick
          <div className="route-map-sheet route-map-sheet-empty">
            <p>Pick a place on the map or from the list below to see its Pokémon and log it.</p>
          </div>
        )}
      </div>

      <LocationList
        region={region}
        places={places}
        statusOf={statusOf}
        townNumberOf={townNumberOf}
        selectedKey={selectedKey}
        onSelect={selectFromList}
        onHover={setHoverKey}
        nextKey={nextStop && nextStop.regionId === region.id ? nextStop.key : null}
      />
    </div>
  );
}

/**
 * The next stop: the first upcoming route after the furthest place logged in story order (so towns and gyms left
 * unlogged behind the player don't hold the pin back), else the first upcoming route; only names some region draws.
 */
function findNextStop(regions: MapRegion[], upcoming: string[], ordered: string[], progress: string[]) {
  const logged = new Set(progress.map((p) => p.toLowerCase()));
  const pending = new Set(upcoming.map((u) => u.toLowerCase()));
  let furthest = -1;
  ordered.forEach((n, i) => {
    if (logged.has(n.toLowerCase())) furthest = i;
  });
  const ahead = ordered.slice(furthest + 1).filter((n) => pending.has(n.toLowerCase()));
  return locate(regions, ahead) ?? locate(regions, upcoming);
}

function locate(regions: MapRegion[], names: string[]) {
  for (const name of names) {
    for (const r of regions) {
      const key = (r.match[normKey(name, false)] ?? r.match[normKey(name, true)])?.nodes[0];
      if (key) {
        const label = r.nodes.find((n) => n.key === key)?.label ?? key;
        return { regionId: r.id, regionLabel: r.label, key, label };
      }
    }
  }
  return null;
}
