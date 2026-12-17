import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MapNode, PlaceSlugs } from '../routeMap/types';
import { useRouteMapFile } from '../routeMap/useRouteMapFile';
import { buildPlaceSlugs, type PlaceStatus } from '../routeMap/status';
import { RegionMapSvg } from '../routeMap/RegionMapSvg';
import { LocationList } from '../routeMap/LocationList';
import { MapKey } from '../routeMap/MapKey';
import { PublicPlacePanel } from './PublicPlacePanel';
import type { MapSnapshot, SnapshotPlace } from './types';
import '../routeMap/routeMap.css';
import './publicMaps.css';

const matches = (q: string) => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches;
const unlogged = (): PlaceStatus => 'unlogged';

/**
 * The region map with the snapshot's encounters: the logged-in Map tab's drawing, list and panel, read-only and
 * without any run's progress (every place draws plain).
 */
export function PublicMapView({ snap, version }: { snap: MapSnapshot; version: string }) {
  const { data: file, isLoading, isError } = useRouteMapFile(snap.mapId);
  const [regionId, setRegionId] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [panToKey, setPanToKey] = useState<string | null>(null);
  const region = file?.regions.find((r) => r.id === regionId) ?? file?.regions[0] ?? null;

  const byName = useMemo(() => new Map(snap.places.map((p) => [p.name.toLowerCase(), p])), [snap]);
  const places = useMemo(
    () => (region ? buildPlaceSlugs(region, snap.places.map((p) => p.name)) : new Map<string, PlaceSlugs>()),
    [region, snap],
  );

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

  const select = useCallback((key: string) => setSelectedKey(key), []);
  const stageRef = useRef<HTMLDivElement>(null);
  const selectFromList = useCallback((key: string) => {
    setSelectedKey(key);
    const stage = stageRef.current;
    if (stage && !matches('(max-width: 900px)')) {
      const r = stage.getBoundingClientRect();
      if (r.bottom < 160 || r.top > window.innerHeight - 160) {
        stage.scrollIntoView({ behavior: matches('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth', block: 'start' });
      }
    }
    setPanToKey(null);
    requestAnimationFrame(() => setPanToKey(key));
  }, []);

  useEffect(() => {
    if (!selectedKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedKey]);

  if (isError) return <p className="route-map-message">Couldn’t load the map. Try again in a moment.</p>;
  if (isLoading || !file || !region) return <p className="route-map-message">Loading map…</p>;

  const selected = selectedKey ? region.nodes.find((n) => n.key === selectedKey) ?? null : null;
  const selectedPlaces: SnapshotPlace[] = selected
    ? (places.get(selected.twinOf ?? selected.key)?.slugs ?? [])
        .concat(places.get(selected.twinOf ?? selected.key)?.subSlugs ?? [])
        .map((name) => byName.get(name.toLowerCase()))
        .filter((p): p is SnapshotPlace => !!p)
    : [];

  return (
    <div className="route-map-view route-map-scope">
      {file.regions.length > 1 && (
        <div className="route-map-toolbar">
          <div className="route-map-seg" role="group" aria-label="Region">
            {file.regions.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={r.id === region.id}
                onClick={() => {
                  setRegionId(r.id);
                  setSelectedKey(null);
                  setPanToKey(null);
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <MapKey readOnly />

      <div ref={stageRef} className={`route-map-stage${selected ? ' has-panel' : ''}`}>
        <RegionMapSvg
          region={region}
          statusOf={unlogged}
          townNumberOf={townNumberOf}
          selectedKey={selectedKey}
          hoverKey={hoverKey}
          focusStatus={null}
          catches={null}
          onSelect={select}
          panToKey={panToKey}
        />
        {selected ? (
          <div className="route-map-sheet">
            <PublicPlacePanel
              key={selected.key}
              node={selected}
              places={selectedPlaces}
              version={version}
              versions={snap.versions}
              mapId={snap.mapId}
              norates={snap.norates}
              onClose={() => setSelectedKey(null)}
            />
          </div>
        ) : (
          <div className="route-map-sheet route-map-sheet-empty">
            <p>Pick a place on the map or from the list below to see its Pokémon.</p>
          </div>
        )}
      </div>

      <LocationList
        region={region}
        places={places}
        statusOf={unlogged}
        townNumberOf={townNumberOf}
        selectedKey={selectedKey}
        onSelect={selectFromList}
        onHover={setHoverKey}
        showStatus={false}
      />
    </div>
  );
}
