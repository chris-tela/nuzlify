import type { MapNode, MapRegion, PlaceSlugs } from './types';
import { GymBadgeIcon } from './GymBadge';
import { STATUS_LABEL, type PlaceStatus } from './status';

interface LocationListProps {
  region: MapRegion;
  /** Live route names per node; only places on the game file's list are listed. */
  places: Map<string, PlaceSlugs>;
  statusOf: (node: MapNode) => PlaceStatus;
  townNumberOf: (node: MapNode) => number | undefined;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onHover: (key: string | null) => void;
  /** The next stop in story order (the map's NEXT pin). */
  nextKey?: string | null;
  /** Read the status to screen readers (off on the public maps, where nothing is logged). */
  showStatus?: boolean;
}

const GROUPS: [string, (n: MapNode) => boolean][] = [
  ['Towns & cities', (n) => n.type === 'town'],
  ['Routes', (n) => n.type === 'route'],
  ['Other places', (n) => n.type === 'spot'],
];

/** Every place on the map in story order, grouped, with its status; a second way to pick a place. */
export function LocationList({
  region,
  places,
  statusOf,
  townNumberOf,
  selectedKey,
  onSelect,
  onHover,
  nextKey,
  showStatus = true,
}: LocationListProps) {
  const listed = region.nodes
    .filter((n) => !n.twinOf && places.has(n.key))
    .sort((a, b) => places.get(a.key)!.first - places.get(b.key)!.first);

  return (
    <div className="loc-list route-map-scope">
      {GROUPS.map(([title, test]) => {
        const nodes = listed.filter(test);
        if (!nodes.length) return null;
        const id = `loc-${region.id}-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`;
        return (
          <section key={title} className="loc-group">
            <h3 id={id}>{title}</h3>
            <ol className="loc-items" aria-labelledby={id}>
              {nodes.map((n) => {
                const status = statusOf(n);
                const num = townNumberOf(n);
                const gym = n.type === 'town' && n.gym;
                return (
                  <li key={n.key}>
                    <button
                      type="button"
                      className={`loc-btn${num ? '' : ' is-loc'}`}
                      aria-current={selectedKey === n.key}
                      onClick={() => onSelect(n.key)}
                      onPointerEnter={() => onHover(n.key)}
                      onPointerLeave={() => onHover(null)}
                      onFocus={() => onHover(n.key)}
                      onBlur={() => onHover(null)}
                    >
                      {num ? (
                        <span className="loc-num" data-status={status} aria-hidden="true">
                          {num}
                        </span>
                      ) : (
                        <span className="loc-dot" data-status={status} aria-hidden="true" />
                      )}
                      <span className="loc-name">
                        {num ? <span className="sr-only">{num}. </span> : null}
                        {n.label}
                        {showStatus && <span className="sr-only">, {STATUS_LABEL[status]}</span>}
                        {nextKey === n.key && <span className="sr-only">, next stop</span>}
                      </span>
                      {nextKey === n.key && (
                        <span className="loc-next" aria-hidden="true">
                          Next
                        </span>
                      )}
                      {gym && (
                        <span className="loc-gym">
                          <GymBadgeIcon className="loc-gym-icon" />
                          Gym
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
