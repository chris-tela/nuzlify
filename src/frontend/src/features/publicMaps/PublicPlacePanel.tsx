import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { bestRate, hasVisibleMethods } from '@nuzlify/shared/utils/encounterIcons';
import type { MapNode } from '../routeMap/types';
import { KIND_LABEL } from '../routeMap/kindLabel';
import { useSignUpPrompt } from './SignUpPrompt';
import { EncounterRow } from '../routeMap/EncounterRow';
import { exclusiveSpecies, rowsForVersion } from './encounters';
import { placePath } from './mapSeo.mjs';
import type { MapVersion, SnapshotArea, SnapshotPlace } from './types';
import '../routeMap/routeMap.css';

interface PublicPlacePanelProps {
  node: MapNode;
  /** The snapshot places this node draws, in story order. */
  places: SnapshotPlace[];
  version: string;
  versions: MapVersion[];
  mapId: string;
  norates: boolean;
  onClose: () => void;
}

function AreaRows({
  area,
  version,
  versions,
  norates,
  onLog,
}: {
  area: SnapshotArea;
  version: string;
  versions: MapVersion[];
  norates: boolean;
  onLog: (pokemon?: string) => void;
}) {
  const encounters = useMemo(() => rowsForVersion(area, version), [area, version]);
  const visible = useMemo(
    () => encounters.filter((e) => hasVisibleMethods(e.methods)).sort((a, b) => bestRate(b) - bestRate(a)),
    [encounters],
  );
  const special = useMemo(() => encounters.filter((e) => e.methods.some((m) => m.special)), [encounters]);
  const only = useMemo(
    () => exclusiveSpecies(area, versions.map((v) => v.name)).get(version) ?? new Set<string>(),
    [area, versions, version],
  );
  const label = versions.find((v) => v.name === version)?.label ?? version;
  const tagOf = (pokemon: string) => (only.has(pokemon.toLowerCase()) ? `${label} only` : undefined);

  if (encounters.length === 0) {
    return <p className="place-note">{versions.length > 1 ? `No Pokémon recorded here in ${label}.` : 'No Pokémon recorded here.'}</p>;
  }
  return (
    <>
      {visible.length > 0 && (
        <ul className="place-rows">
          {visible.map((e, i) => (
            <EncounterRow key={`${e.pokemon}-${i}`} encounter={e} norates={norates} tag={tagOf(e.pokemon)} onLog={() => onLog(e.pokemon)} />
          ))}
        </ul>
      )}
      {special.length > 0 && (
        <details className="place-special">
          <summary>Special encounters ({special.length})</summary>
          <ul className="place-rows">
            {special.map((e, i) => (
              <EncounterRow key={`${e.pokemon}-${i}`} encounter={e} norates={norates} special tag={tagOf(e.pokemon)} onLog={() => onLog(e.pokemon)} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function PlaceBlock({
  place,
  heading,
  ...rest
}: Omit<PublicPlacePanelProps, 'node' | 'places' | 'onClose'> & { place: SnapshotPlace; heading: boolean }) {
  const askFor = useSignUpPrompt();
  const versionLabel = rest.versions.find((v) => v.name === rest.version)?.label ?? rest.version;
  const ask = (pokemon?: string) => askFor({ version: rest.version, versionLabel, pokemon });
  const pickerId = useId();
  const [picked, setPicked] = useState(place.areas[0]?.name ?? '');
  const area = place.areas.find((a) => a.name === picked) ?? place.areas[0];
  const hasRows = place.areas.some((a) => Object.values(a.encounters).some((rows) => rows.length > 0));

  return (
    <section className="place-section" aria-label={place.label}>
      {heading && (
        <div className="place-section-head">
          <h3>{place.label}</h3>
        </div>
      )}
      {place.areas.length > 1 && (
        <div className="place-area-picker">
          <label htmlFor={pickerId}>Area</label>
          <select id={pickerId} value={area.name} onChange={(e) => setPicked(e.target.value)}>
            {place.areas.map((a) => (
              <option key={a.name} value={a.name}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
      )}
      {area ? (
        <AreaRows key={area.name} area={area} onLog={ask} {...rest} />
      ) : (
        <p className="place-note">No Pokémon recorded here.</p>
      )}
      {(hasRows || place.hasWild) && (
        <div className="place-section-actions">
          {hasRows && (
            <button type="button" className="btn btn-primary place-btn" onClick={() => ask()}>
              Log Pokémon
            </button>
          )}
          {place.hasWild && (
            <Link className="btn btn-outline place-btn" to={placePath(rest.mapId, place.slug)}>
              Open full page
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

/** The map's side panel on the public pages: the snapshot's rows for one version, where logging offers an account. */
export function PublicPlacePanel({ node, places, onClose, ...rest }: PublicPlacePanelProps) {
  const kind = node.type === 'spot' ? node.spotKind ?? 'area' : node.type;

  // focus moves into the panel when it opens and back to the opener when it closes (as PlacePanel does)
  const closeRef = useRef<HTMLButtonElement>(null);
  const fromRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    fromRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, []);
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      const from = fromRef.current;
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  }, []);

  return (
    <aside className="place-panel route-map-scope" aria-label={node.label}>
      <div className="place-panel-head">
        <div>
          <div className="place-eyebrow">{KIND_LABEL[kind] ?? kind}</div>
          <h2>{node.label}</h2>
        </div>
        <button ref={closeRef} type="button" className="place-close" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {places.length === 0 ? (
        <p className="place-note">No Pokémon recorded here.</p>
      ) : (
        places.map((p) => <PlaceBlock key={p.slug} place={p} heading={places.length > 1} {...rest} />)
      )}
    </aside>
  );
}
