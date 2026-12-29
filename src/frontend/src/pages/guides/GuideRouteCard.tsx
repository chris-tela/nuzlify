import { useState, useMemo, memo } from 'react';
import { useRouteEncounters } from '@nuzlify/shared/hooks/useRoutes';
import { usePokemonInfoByName } from '@nuzlify/shared/hooks/usePokemon';
import { PokemonTypeBadge } from '../../components/PokemonTypeBadge';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { formatRouteName } from '@nuzlify/shared/utils/formatRouteName';
import { resolveTypes } from '@nuzlify/shared/utils/typeUtils';
import { parseEncounters, type ParsedEncounter } from '@nuzlify/shared/utils/encounterIcons';

const DEFAULT_GENERATION = 5;

const getEncounterMethodIcon = (method: string): string | null => {
  const m = method.toLowerCase();
  if (m === 'gift' || m === 'gift-egg') return '/images/encounters/gift.png';
  if (m === 'surf' || m === 'surf-spots') return '/images/encounters/surf.png';
  if (m === 'super-rod' || m === 'super-rod-spots') return '/images/encounters/super-rod.png';
  const map: Record<string, string> = {
    'walk': '/images/encounters/walk.png',
    'dark-grass': '/images/encounters/dark-grass.png',
    'good-rod': '/images/encounters/good-rod.png',
    'grass-spots': '/images/encounters/grass-spots.png',
    'old-rod': '/images/encounters/old-rod.png',
    'rock-smash': '/images/encounters/rock-smash.png',
  };
  return map[m] || null;
};

const getConditionIcon = (condition: string): string | null => {
  const c = condition.toLowerCase();
  if (c.startsWith('story-progress')) return '/images/conditions/story-progress.png';
  const map: Record<string, string> = {
    'time-morning': '/images/conditions/time-morning.png',
    'time-day': '/images/conditions/time-day.png',
    'time-night': '/images/conditions/time-night.png',
    'season-spring': '/images/conditions/season-spring.png',
    'season-summer': '/images/conditions/season-summer.png',
    'season-autumn': '/images/conditions/season-autumn.png',
    'season-winter': '/images/conditions/season-winter.png',
  };
  return map[c] || null;
};

const GuideEncounterCard = memo(({ encounter, generation }: { encounter: ParsedEncounter; generation: number }) => {
  const { data: pokemonInfo } = usePokemonInfoByName(encounter.pokemon.toLowerCase(), { official: true });

  const normalMethods = encounter.methods?.filter(m => !m.special) ?? [];

  const rows: Array<{ method: string; cond: string | null; rate: number }> = [];
  for (const m of normalMethods) {
    const entries = Object.entries(m.rates);
    if (entries.length === 1 && entries[0][0] === 'default') {
      rows.push({ method: m.method, cond: null, rate: entries[0][1] });
    } else {
      for (const [cond, rate] of entries) {
        rows.push({ method: m.method, cond, rate });
      }
    }
  }

  const renderRow = (row: { method: string; cond: string | null; rate: number }, idx: number) => {
    const methodIcon = getEncounterMethodIcon(row.method);
    const condIcon = row.cond ? getConditionIcon(row.cond) : null;
    return (
      <div
        key={`${row.method}-${row.cond ?? 'default'}-${idx}`}
        style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.75rem' }}
      >
        {methodIcon ? (
          <img src={methodIcon} alt={row.method} title={row.method}
            style={{ width: '18px', height: '18px', objectFit: 'contain', flexShrink: 0 }}
            onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        ) : (
          <span style={{ color: 'var(--color-text-secondary)', textTransform: 'capitalize', flexShrink: 0, whiteSpace: 'nowrap', fontSize: '0.65rem' }}>
            {row.method.replace(/-/g, ' ')}
          </span>
        )}
        {condIcon ? (
          <img src={condIcon} alt={row.cond!}
            title={row.cond!.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
            style={{ width: '16px', height: '16px', objectFit: 'contain', flexShrink: 0 }}
            onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        ) : row.cond ? (
          <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.6rem', flexShrink: 0 }}>
            {row.cond.replace(/-/g, ' ')}
          </span>
        ) : null}
        {row.rate > 0 && row.rate < 100 && (
          <span style={{ color: 'var(--color-text-primary)', fontWeight: 600, flexShrink: 0 }}>
            {row.rate}%
          </span>
        )}
      </div>
    );
  };

  const hasVisibleMethods = normalMethods.length > 0;
  if (!hasVisibleMethods) return null;

  const isSingle = rows.length === 1;
  const hasOddLast = rows.length > 2 && rows.length % 2 === 1;
  const gridRows = hasOddLast ? rows.slice(0, -1) : rows;
  const lastRow = hasOddLast ? rows[rows.length - 1] : null;

  return (
    <div style={{
      padding: '12px',
      borderRadius: '12px',
      border: '1px solid var(--color-border)',
      backgroundColor: 'var(--color-bg-card)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '8px',
    }}>
      <div style={{
        width: '80px', height: '80px', borderRadius: '8px',
        backgroundColor: 'var(--color-bg-light)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        overflow: 'hidden',
      }}>
        <img
          src={getPokemonSpritePath(encounter.pokemon)}
          alt={encounter.pokemon}
          style={{ width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' }}
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      </div>
      <div style={{ textAlign: 'center', width: '100%' }}>
        <div style={{
          fontWeight: 600, color: 'var(--color-text-primary)', textTransform: 'capitalize',
          marginBottom: '2px', fontFamily: 'var(--font-pokemon)', fontSize: '0.7rem',
        }}>
          {encounter.pokemon}
        </div>
        {pokemonInfo?.types && pokemonInfo.types.length > 0 && (
          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '2px' }}>
            {resolveTypes(pokemonInfo, generation).map((type) => (
              <PokemonTypeBadge key={type} type={type} />
            ))}
          </div>
        )}
        {encounter.minLevel > 0 && (
          <div style={{
            fontSize: '0.65rem', color: 'var(--color-text-primary)',
            fontWeight: 500, marginBottom: '2px', fontFamily: 'var(--font-pokemon)',
          }}>
            Lv. {encounter.minLevel}
            {encounter.maxLevel !== encounter.minLevel && encounter.maxLevel > 0
              ? `-${encounter.maxLevel}` : ''}
          </div>
        )}
        <div style={{ marginTop: '6px', width: '100%' }}>
          {isSingle ? (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              {renderRow(rows[0], 0)}
            </div>
          ) : (
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr',
              gap: '4px 12px', justifyItems: 'center',
            }}>
              {gridRows.map((row, idx) => renderRow(row, idx))}
            </div>
          )}
          {lastRow && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '4px' }}>
              {renderRow(lastRow, rows.length - 1)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

GuideEncounterCard.displayName = 'GuideEncounterCard';

export function GuideRouteCard({ routeName, gameName, generation = DEFAULT_GENERATION }: { routeName: string; gameName: string; generation?: number }) {
  const [expanded, setExpanded] = useState(false);
  const { data: routeEncounters, isLoading } = useRouteEncounters(routeName, gameName);

  const encounterRows = routeEncounters?.data;
  const encounters = useMemo(
    () => (Array.isArray(encounterRows) ? parseEncounters(encounterRows) : []),
    [encounterRows],
  );

  const visibleEncounters = useMemo(
    () => encounters.filter(e => e.methods?.some(m => !m.special)),
    [encounters],
  );

  if (!isLoading && visibleEncounters.length === 0) return null;

  return (
    <div
      className="card"
      style={{ margin: '12px 0', padding: '0', overflow: 'hidden' }}
    >
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '12px 16px',
          border: 'none',
          background: 'none',
          cursor: 'pointer',
          color: 'var(--color-text-primary)',
          fontFamily: 'var(--font-pokemon)',
          fontSize: '0.7rem',
          textAlign: 'left',
        }}
      >
        <span style={{
          display: 'inline-block',
          fontSize: '0.7rem',
          transition: 'transform 150ms ease',
          transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)',
          color: 'var(--color-text-secondary)',
        }}>
          &#9660;
        </span>
        {formatRouteName(routeName)}
        <span style={{
          fontSize: '0.6rem',
          fontFamily: 'var(--font-body)',
          color: 'var(--color-text-secondary)',
          fontWeight: 400,
        }}>
          - {visibleEncounters.length} encounters
        </span>
      </button>

      {expanded && (
        <div style={{ padding: '8px 16px 16px' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>
              Loading encounters...
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              gap: '12px',
            }}>
              {visibleEncounters.map((enc) => (
                <GuideEncounterCard key={enc.pokemon} encounter={enc} generation={generation} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
