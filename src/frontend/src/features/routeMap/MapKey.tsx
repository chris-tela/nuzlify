import { useState, type ReactNode } from 'react';
import { GymBadgeShape } from './GymBadge';

const FILL = 'var(--rm-st-unlogged)';
const Sw = ({ children, wide = false }: { children: ReactNode; wide?: boolean }) => (
  <svg viewBox={wide ? '-1.8 -1.1 3.6 2.2' : '-1.1 -1.1 2.2 2.2'} style={wide ? { width: 36 } : undefined} aria-hidden="true">
    {children}
  </svg>
);
const Badge = ({ kind }: { kind: string }) => (
  <Sw>
    <circle r={0.95} fill={`var(--rm-k-${kind})`} stroke="var(--rm-ink)" strokeWidth={0.16} />
    <use href={`#rm-g-${kind}`} x={-0.85} y={-0.85} width={1.7} height={1.7} />
  </Sw>
);
const road = <path d="M-1 0H1" stroke="var(--rm-ink)" strokeWidth={0.95} strokeLinecap="round" />;

const ITEMS: [string, ReactNode][] = [
  [
    'Route',
    <Sw>
      {road}
      <path d="M-1 0H1" stroke={FILL} strokeWidth={0.55} strokeLinecap="round" />
    </Sw>,
  ],
  [
    'Route change',
    <Sw>
      {road}
      <path d="M-1 0H0" stroke={FILL} strokeWidth={0.55} />
      <path d="M0 0H1" stroke="var(--rm-st-caught)" strokeWidth={0.55} strokeLinecap="round" />
      <path d="M-1 0H-0.6" stroke={FILL} strokeWidth={0.55} strokeLinecap="round" />
      <circle r={0.34} fill="var(--rm-card)" stroke="var(--rm-ink)" strokeWidth={0.14} />
    </Sw>,
  ],
  [
    'Water route',
    <Sw>
      {road}
      <path d="M-1 0H1" stroke={FILL} strokeWidth={0.55} strokeLinecap="round" />
      <path d="M-0.95 0H0.95" stroke="var(--rm-sea-deep)" strokeWidth={0.2} strokeDasharray="0.42 0.3" />
    </Sw>,
  ],
  [
    'City / town',
    <Sw>
      <rect x={-0.85} y={-0.85} width={1.7} height={1.7} rx={0.25} fill={FILL} stroke="var(--rm-ink)" strokeWidth={0.2} />
      <text y={0.32} textAnchor="middle" fontSize={0.9} fontWeight={500} fill="var(--rm-ink)">
        1
      </text>
    </Sw>,
  ],
  [
    'Has a gym',
    <Sw>
      <rect x={-0.85} y={-0.85} width={1.7} height={1.7} rx={0.25} fill={FILL} stroke="var(--rm-ink)" strokeWidth={0.2} />
      <text y={0.32} textAnchor="middle" fontSize={0.9} fontWeight={500} fill="var(--rm-ink)">
        1
      </text>
      <GymBadgeShape x={-0.72} y={-0.72} size={0.9} />
    </Sw>,
  ],
  [
    'Next in story',
    <Sw>
      <circle r={0.8} fill="none" stroke="var(--rm-accent)" strokeWidth={0.22} />
    </Sw>,
  ],
  ['Cave', <Badge kind="cave" />],
  ['Lake', <Badge kind="lake" />],
  ['Forest', <Badge kind="forest" />],
  ['Landmark', <Badge kind="landmark" />],
  ['Island', <Badge kind="island" />],
  ['Area', <Badge kind="area" />],
  [
    'Victory Road',
    <Sw wide>
      <path d="M-1.6 0H1.6" stroke="var(--rm-ink)" strokeWidth={0.95} strokeLinecap="round" />
      <path d="M-1.6 0H1.6" stroke="var(--rm-victory)" strokeWidth={0.6} strokeLinecap="round" />
      <path d="M-1.5 0H1.5" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={0.42} strokeDasharray="0.12 0.28" />
      <circle r={0.85} fill="var(--rm-victory)" stroke="var(--rm-ink)" strokeWidth={0.16} />
      <use href="#rm-g-victory" x={-0.75} y={-0.75} width={1.5} height={1.5} />
    </Sw>,
  ],
];

/** Shown on a run's map only (the public maps have no next pin and no status colours). */
const RUN_ONLY = new Set(['Next in story']);

/** What the map's shapes mean. Always open on wide screens; collapsed behind a toggle on phones. */
export function MapKey({ readOnly = false }: { readOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`route-map-key${open ? ' open' : ''}`} id="route-map-key">
      <button type="button" className="route-map-key-title" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Key<span className="route-map-key-chev" aria-hidden="true" />
      </button>
      {ITEMS.filter(([label]) => !readOnly || !RUN_ONLY.has(label)).map(([label, icon]) => (
        <span key={label} className="route-map-key-item">
          {icon}
          {label}
        </span>
      ))}
      {!readOnly && (
        <span className="route-map-key-note">
          Routes and towns fill with their status colour. Caves, lakes and other places keep their own colour and get a
          status ring. Missed means you logged a route or other place with wild Pokémon without catching one; towns and cities you mark as seen stay Seen.
        </span>
      )}
    </div>
  );
}
