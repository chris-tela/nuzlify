import { useState, type CSSProperties, type ReactNode } from 'react';
import type { InferredRoute, ParsedPokemonPreview, RouteTimelineEntry, RouteTimelineStatus } from '@nuzlify/shared/types';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { formatRouteName } from '@nuzlify/shared/utils/formatRouteName';
import { getTypeAccent } from '@nuzlify/shared/utils/typeUtils';

/**
 * The import screen's route timeline: every route from the start to the
 * furthest one the save reaches, in story order, each with a marker for what
 * the save says about it. Only "attention" routes ask for an answer.
 */
interface SaveRouteTimelineProps {
  timeline: RouteTimelineEntry[];
  pokemon: ParsedPokemonPreview[];
  inferred: InferredRoute[];
  /** save_key -> picked route: a sub-area (one_to_many) or, for saves with no
   * catch location, one of the Pokémon's possible routes (candidates). "" = none. */
  areaPicks: Record<string, string>;
  onPick: (saveKey: string, slug: string) => void;
  seen: Set<string>;
  onToggleSeen: (slug: string) => void;
  isFainted: (p: ParsedPokemonPreview) => boolean;
  /** Start expanded (the default); the title collapses it. */
  defaultOpen?: boolean;
}

const PURPLE = '#A855F7';
const AMBER = '#F59E0B';
const GREEN = '#22C55E';
const RAIL = 'var(--color-border)';
/** Marker centre from the row top: 6px padding + 3px offset + half of 14px. */
const MARKER_Y = '16px';

/** A sub-area's name without its route's: "Union Cave B1F" on the Union Cave row reads "B1F". */
const areaLabel = (slug: string, routeSlug: string) => {
  const full = formatRouteName(slug);
  const route = formatRouteName(routeSlug);
  return full.startsWith(route + ' ') ? full.slice(route.length + 1) : full;
};

const displayName = (p: { nickname?: string | null; name: string }) =>
  p.nickname ? `${p.nickname} (${p.name})` : p.name;

const Marker = ({ status, color, seen = false }: { status: RouteTimelineStatus; color?: string | null; seen?: boolean }) => {
  const base: CSSProperties = {
    width: '14px', height: '14px', flexShrink: 0, boxSizing: 'border-box',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '10px', fontWeight: 700, lineHeight: 1,
  };
  if (status === 'caught') {
    return <span aria-label="Caught here" style={{ ...base, borderRadius: '50%', backgroundColor: PURPLE }} />;
  }
  if (status === 'gym') {
    return (
      <span aria-label="Gym beaten" style={{
        ...base, borderRadius: '3px', backgroundColor: color ?? GREEN, color: color ? '#fff' : '#0b2e17',
      }}>★</span>
    );
  }
  if (status === 'trainers') {
    return (
      <span aria-label="Trainers beaten" style={{
        ...base, width: '11px', height: '11px', margin: '0 1.5px',
        backgroundColor: 'var(--color-text-secondary)', transform: 'rotate(45deg)',
      }} />
    );
  }
  if (status === 'done') {
    return (
      <span aria-label="Already in your progress" style={{
        ...base, borderRadius: '50%', border: `2px solid ${RAIL}`, color: 'var(--color-text-secondary)',
      }}>✓</span>
    );
  }
  if (seen) {
    return (
      <span aria-label="Marked seen" style={{
        ...base, borderRadius: '50%', backgroundColor: PURPLE, color: '#fff',
      }}>✓</span>
    );
  }
  return (
    <span aria-label="Needs your answer" style={{
      ...base, borderRadius: '50%', border: `2px solid ${AMBER}`, color: AMBER,
      backgroundColor: 'var(--color-bg-card, var(--color-bg-light))',
    }}>!</span>
  );
};

export const SaveRouteTimeline = ({
  timeline,
  pokemon,
  inferred,
  areaPicks,
  onPick,
  seen,
  onToggleSeen,
  isFainted,
  defaultOpen = true,
}: SaveRouteTimelineProps) => {
  const [open, setOpen] = useState(defaultOpen);
  const [onlyAttention, setOnlyAttention] = useState(false);
  const byKey = new Map(pokemon.filter(p => p.save_key).map(p => [p.save_key as string, p]));
  const trainers = new Map(inferred.map(r => [r.slug, r]));
  const trainerText = (slug: string): string | null => {
    const r = trainers.get(slug);
    if (!r) return null;
    if (r.partial) return `${r.defeated} trainer${r.defeated === 1 ? '' : 's'} beaten`;
    if (r.cleared) return r.total === 1 ? '1 trainer beaten' : `all ${r.total} trainers beaten`;
    return `${r.defeated} of ${r.total} trainers beaten`;
  };
  const picked = new Set(Object.values(areaPicks).filter(Boolean));
  // Pokémon placed on a route by a candidates pick show in that route's row.
  const pickedHere = new Map<string, string[]>();
  for (const [key, slug] of Object.entries(areaPicks)) {
    if (slug && byKey.get(key)?.route_suggestion?.kind === 'candidates') {
      pickedHere.set(slug, [...(pickedHere.get(slug) ?? []), key]);
    }
  }

  // A route the user picked as a Pokémon's area or catch route no longer needs an answer.
  const rows = timeline.map(e => {
    const keys = pickedHere.get(e.slug);
    if (keys && e.status !== 'gym') return { ...e, status: 'caught' as const, keys: [...e.keys, ...keys] };
    return e.status === 'attention' && picked.has(e.slug) ? { ...e, status: 'caught' as const } : e;
  });
  const attentionRows = rows.filter(r => r.status === 'attention');
  const attentionCount = attentionRows.length;
  const seenCount = attentionRows.filter(r => seen.has(r.slug)).length;
  const shown = onlyAttention ? rows.filter(r => r.status === 'attention') : rows;
  const last = timeline[timeline.length - 1];

  const detail = (row: RouteTimelineEntry): ReactNode => {
    if (row.status === 'caught') {
      const mons = row.keys.map(k => (k ? byKey.get(k) : undefined)).filter((p): p is ParsedPokemonPreview => !!p);
      if (mons.length === 0) return <span style={{ color: 'var(--color-text-secondary)' }}>Picked as an area</span>;
      return (
        <div className="timeline-mons" style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, var(--mon-cell, 200px)), 1fr))',
          gap: '8px 14px', width: '100%', minWidth: 0,
        }}>
        {mons.map(p => {
        const s = p.route_suggestion;
        const key = p.save_key as string;
        const src = getPokemonSpritePath(p.name);
        return (
          <span key={key} data-testid={`timeline-mon-${key}`} data-fainted={isFainted(p)}
            style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            {src && (
              <img src={src} alt="" style={{
                width: '28px', height: '28px', flexShrink: 0, imageRendering: 'pixelated',
                // Fainted shows as a greyed sprite: a tag on every row got cluttered.
                ...(isFainted(p) ? { filter: 'grayscale(1)', opacity: 0.45 } : {}),
              }}
                onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            )}
            <span style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, flex: 1 }}>
              <span className="timeline-mon-name" style={{ display: 'flex', alignItems: 'baseline', gap: '0 5px', flexWrap: 'wrap' }}>
                <span style={{ textTransform: 'capitalize', overflowWrap: 'anywhere' }}>{displayName(p)}</span>
                <span style={{ whiteSpace: 'nowrap', color: 'var(--color-text-secondary)' }}>Lv.{p.level}</span>
                {s?.gift_label && <span style={{ color: 'var(--color-text-secondary)' }}>{s.gift_label}</span>}
              </span>
              {s?.kind === 'one_to_many' && (
                <select
                  className="input timeline-area"
                  value={areaPicks[key] ?? s.chosen ?? s.slugs[0]}
                  onChange={e => onPick(key, e.target.value)}
                  aria-label={`Route for ${displayName(p)}`}
                  style={{
                    width: '100%', maxWidth: '200px', fontSize: '13px',
                    padding: '5px 28px 5px 8px', borderWidth: '1.5px', borderStyle: 'solid',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {s.slugs.map(slug => <option key={slug} value={slug}>{areaLabel(slug, row.slug)}</option>)}
                </select>
              )}
            </span>
          </span>
        );
      })}
        </div>
      );
    }
    if (row.status === 'gym') {
      return <span style={{ color: getTypeAccent(row.badge_type) ?? GREEN, fontWeight: 600 }}>{row.label ?? 'Gym beaten'}</span>;
    }
    if (row.status === 'trainers') return trainerText(row.slug) ?? 'Trainers beaten';
    if (row.status === 'done') return 'Already in your progress';
    return (
      <>
      <button
        type="button"
        onClick={() => onToggleSeen(row.slug)}
        aria-pressed={seen.has(row.slug)}
        aria-label={`Seen: ${formatRouteName(row.slug)}`}
        className={seen.has(row.slug) ? 'btn btn-primary' : 'btn btn-outline'}
        style={{ padding: '4px 16px', fontSize: '12px', minWidth: '84px' }}
      >
        {seen.has(row.slug) ? '✓ Seen' : 'Seen'}
      </button>
      {row.no_match && <span>No Pokémon you own lives here</span>}
      </>
    );
  };

  return (
    <section style={{ marginBottom: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: open ? '6px' : 0 }}>
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          aria-controls="route-so-far"
          className="route-toggle"
        >
          <svg aria-hidden width="14" height="14" viewBox="0 0 16 16" style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 150ms ease', flexShrink: 0 }}>
            <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Your route so far
        </button>
        {attentionCount > 0 && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', fontSize: '13px', flexWrap: 'wrap' }}>
            <span style={{ color: AMBER, fontWeight: 600 }}>
              {seenCount === attentionCount ? `${attentionCount} marked Seen` : `${seenCount} of ${attentionCount} marked Seen`}
            </span>
            {open && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--color-text-secondary)' }}>
                <input type="checkbox" checked={onlyAttention} onChange={e => setOnlyAttention(e.target.checked)} />
                Only show these
              </label>
            )}
          </span>
        )}
      </div>
      {open && (<div id="route-so-far">
      <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: '0 0 12px 0', maxWidth: '64ch' }}>
        Routes you passed without a catch are marked Seen. Click <strong>✓ Seen</strong> to unmark any whose encounter you haven't used yet.
      </p>

      <ol style={{ listStyle: 'none', margin: 0, padding: 0, position: 'relative' }}>
        {shown.map((row, i) => (
          <li
            key={row.slug}
            data-testid="timeline-row"
            data-status={row.status}
            className="timeline-row"
            style={{
              columnGap: '12px', alignItems: 'start', padding: '6px 0', fontSize: '13px', position: 'relative',
              opacity: row.status === 'done' ? 0.65 : 1,
            }}
          >
            {shown.length > 1 && (
              <span aria-hidden style={{
                position: 'absolute', left: '6px', width: '2px', backgroundColor: RAIL,
                // Markers sit at the row top; the rail runs marker to marker.
                top: i === 0 ? MARKER_Y : 0, bottom: i === shown.length - 1 ? `calc(100% - ${MARKER_Y})` : 0,
              }} />
            )}
            <span className="timeline-marker" style={{ position: 'relative', zIndex: 1, display: 'flex', marginTop: '3px' }}><Marker status={row.status} color={row.status === 'gym' ? getTypeAccent(row.badge_type) : null}
              seen={row.status === 'attention' && seen.has(row.slug)} /></span>
            <span style={{
              color: 'var(--color-text-primary)', fontWeight: row.status === 'attention' ? 700 : 500,
            }}>
              {formatRouteName(row.slug)}
            </span>
            <span className="timeline-detail" style={{
              display: 'flex', flexWrap: 'wrap', gap: '6px 14px', alignItems: 'center', minWidth: 0,
              color: row.status === 'caught' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
            }}>
              {detail(row)}
            </span>
          </li>
        ))}
      </ol>
      {last && !onlyAttention && (
        <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: '10px 0 0 26px' }}>
          You are here: <strong style={{ color: 'var(--color-text-primary)' }}>{formatRouteName(last.slug)}</strong>
        </p>
      )}
      </div>)}
    </section>
  );
};
