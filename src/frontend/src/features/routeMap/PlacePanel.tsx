import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDerivedRoutes, useRouteEncounters } from '@nuzlify/shared/hooks/useRoutes';
import { formatRouteName } from '@nuzlify/shared/utils/formatRouteName';
import { bestRate, hasVisibleMethods, parseEncounters } from '@nuzlify/shared/utils/encounterIcons';
import type { MapNode, PlaceSlugs } from './types';
import { STATUS_LABEL, slugStatus, type PlaceStatus, type ProgressIndex } from './status';
import { EncounterRow } from './EncounterRow';
import { KIND_LABEL } from './kindLabel';
import './routeMap.css';


export type RowState = 'catchable' | 'owned' | 'locked';

/** What the panel can do on a game file: the shared catch flow plus the list's row rules. */
export interface PlaceActions {
  /** locked when the section is Caught; owned when the Pokémon or its family is owned (dupes clause). */
  rowState: (slug: string, pokemon: string, sectionStatus: PlaceStatus) => RowState;
  /** Whether the route can still be logged, by the list's rule (upcoming, or an unlogged sub-area). */
  canLog: (slug: string) => boolean;
  /** Open the catch form for a route, with a Pokémon picked or (gift / trade) without. */
  onCatch: (slug: string, pokemon?: string) => void;
  onMarkSeen: (slug: string) => void;
  /** Why the last Mark as seen on this route failed, if it did. */
  seenError?: (slug: string) => string | null;
}

interface PlacePanelProps {
  node: MapNode;
  /** The node's live route names (Task 2's buildPlaceSlugs). */
  place: Pick<PlaceSlugs, 'slugs' | 'subSlugs'>;
  gameFileId: number;
  gameName: string;
  idx: ProgressIndex;
  norates: boolean;
  /** Lowercased names with wild Pokémon (the index folds floors into their area), so a section's pill agrees
   * with the place colour. */
  withEncounters?: ReadonlySet<string>;
  onClose: () => void;
  /** Catch and mark-as-seen controls; without them the panel is read-only. */
  actions?: PlaceActions;
}


function StatusPill({ status }: { status: PlaceStatus }) {
  return (
    <span className="place-status-pill" data-status={status}>
      <span className="place-status-sw" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

type SectionProps = Omit<PlacePanelProps, 'node' | 'place' | 'onClose'> & { slug: string; isTown?: boolean };

function PlaceSection({ slug, gameName, idx, norates, actions, withEncounters, isTown }: SectionProps) {
  const { data, isLoading, fetchStatus } = useRouteEncounters(slug, gameName);
  const loading = isLoading || (!data && fetchStatus !== 'idle');
  const encounters = useMemo(() => (Array.isArray(data?.data) ? parseEncounters(data.data) : []), [data]);
  const visible = useMemo(
    () => encounters.filter((e) => hasVisibleMethods(e.methods)).sort((a, b) => bestRate(b) - bestRate(a)),
    [encounters],
  );
  const special = useMemo(() => encounters.filter((e) => e.methods.some((m) => m.special)), [encounters]);
  // towns read Seen, not Missed, when logged without a catch (matches the map)
  const status = slugStatus(slug, idx, !isTown && (encounters.length > 0 || !!withEncounters?.has(slug.toLowerCase())));
  const seenError = actions?.seenError?.(slug) ?? null;
  const rowProps = (pokemon: string) =>
    actions ? { state: actions.rowState(slug, pokemon, status), onCatch: () => actions.onCatch(slug, pokemon) } : {};
  const label = formatRouteName(slug);

  return (
    <section className="place-section" aria-label={label}>
      <div className="place-section-head">
        <h3>{label}</h3>
        <StatusPill status={status} />
      </div>
      {loading ? (
        <p className="place-note">Loading encounters…</p>
      ) : encounters.length === 0 ? (
        <p className="place-note">No wild Pokémon here</p>
      ) : (
        <>
          {visible.length > 0 && (
            <ul className="place-rows">
              {visible.map((e, i) => (
                <EncounterRow key={`${e.pokemon}-${i}`} encounter={e} norates={norates} {...rowProps(e.pokemon)} />
              ))}
            </ul>
          )}
          {special.length > 0 && (
            <details className="place-special">
              <summary>Special encounters ({special.length})</summary>
              <ul className="place-rows">
                {special.map((e, i) => (
                  <EncounterRow key={`${e.pokemon}-${i}`} encounter={e} norates={norates} special {...rowProps(e.pokemon)} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      {!loading && actions?.canLog(slug) && (
        <div className="place-section-actions" role="group" aria-label={`Log ${label}`}>
          <button type="button" className="btn btn-primary place-btn" onClick={() => actions.onCatch(slug)}>
            Log Pokémon
          </button>
          <button type="button" className="btn btn-outline place-btn" onClick={() => actions.onMarkSeen(slug)}>
            Mark as Seen
          </button>
        </div>
      )}
      {seenError && (
        <p role="alert" className="place-error">
          {seenError}
        </p>
      )}
    </section>
  );
}

/** A route name's own section followed by one per derived route (floors, sub-areas). */
function SlugGroup(props: SectionProps & { gameFileId: number; listed: Set<string> }) {
  const { slug, gameFileId, listed } = props;
  const { data: derived = [] } = useDerivedRoutes(gameFileId, slug);
  const extra = derived.filter((d) => !listed.has(d.toLowerCase()));
  const pickerId = useId();
  const [picked, setPicked] = useState<string>(slug);
  const areas = [slug, ...extra];
  const current = areas.includes(picked) ? picked : slug;
  // the same query the shown section uses, so its option and its pill always agree
  const { data: currentEnc } = useRouteEncounters(current, props.gameName);
  if (extra.length === 0) return <PlaceSection {...props} />;

  // an area with floors or sub-areas: pick one from a dropdown (like the route list), each option with its status
  // only the town's own name reads Seen without a catch; its floors and sub-areas can be Missed
  const statusOf = (s: string) => {
    const shownHasEnc = s === current && parseEncounters(currentEnc?.data ?? []).length > 0;
    const hasEnc = shownHasEnc || !!props.withEncounters?.has(s.toLowerCase());
    return slugStatus(s, props.idx, !(props.isTown && s === slug) && hasEnc);
  };
  return (
    <>
      <div className="place-area-picker">
        <label htmlFor={pickerId}>Area</label>
        <select id={pickerId} value={current} onChange={(e) => setPicked(e.target.value)}>
          {areas.map((a) => (
            <option key={a} value={a}>
              {formatRouteName(a)} · {STATUS_LABEL[statusOf(a)]}
            </option>
          ))}
        </select>
      </div>
      <PlaceSection key={current} {...props} slug={current} isTown={props.isTown && current === slug} />
    </>
  );
}

export function PlacePanel({ node, place, onClose, ...rest }: PlacePanelProps) {
  const slugs = useMemo(() => {
    const seen = new Set<string>();
    return [...place.slugs, ...place.subSlugs].filter((s) => {
      const k = s.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [place]);
  const listed = useMemo(() => new Set(slugs.map((s) => s.toLowerCase())), [slugs]);
  // a town's own names (not the places inside it, like Great Marsh)
  const ownSlugs = useMemo(() => new Set(place.slugs), [place]);
  const kind = node.type === 'spot' ? node.spotKind : node.type;

  // focus moves into the panel when it opens and goes back where it came from when it closes
  const closeRef = useRef<HTMLButtonElement>(null);
  const fromRef = useRef<HTMLElement | null>(null);
  // record the opener in a layout effect: it runs before a replaced panel's cleanup moves focus elsewhere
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
      {slugs.length === 0 ? (
        <p className="place-note">This place isn’t on this game file’s route list.</p>
      ) : (
        slugs.map((s) => (
          <SlugGroup key={s} {...rest} slug={s} listed={listed} isTown={node.type === 'town' && ownSlugs.has(s)} />
        ))
      )}
    </aside>
  );
}
