/**
 * Track route progression and log encounters
 */
import { useState, useEffect, useRef, useMemo, useCallback, memo, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameFile } from '@nuzlify/shared/hooks/useGameFile';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useNearTop } from '../hooks/useNearTop';
import { useUpcomingRoutes, useRouteProgress, useRouteEncounters, useDerivedRoutes, usePokemonRouteIndex } from '@nuzlify/shared/hooks/useRoutes';
import { usePokemonInfoByName, usePokemon, useOwnedEvolutionFamilies, useOwnedFamilyMap } from '@nuzlify/shared/hooks/usePokemon';
import type { Pokemon } from '@nuzlify/shared/types';
import { PokemonTypeBadge } from '../components/PokemonTypeBadge';
import { LoadMoreSentinel } from '../components/LoadMoreSentinel';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { resolveTypes } from '@nuzlify/shared/utils/typeUtils';
import { formatRouteName } from '@nuzlify/shared/utils/formatRouteName';
import { buildRouteCaughtMap, caughtOffTable, caughtOnRoute, type FamilyMap } from '@nuzlify/shared/utils/routeCaughtMap';
import { useVersion } from '@nuzlify/shared/hooks/useVersions';
import { dataErrorMessage } from '@nuzlify/shared/services/rateLimit';
import { ownedNameSet } from '@nuzlify/shared/hooks/useCatchFlowState';
import { useCatchFlow } from '../features/catchFlow/useCatchFlow';
import { formatConditionLabel, getConditionIcon, getEncounterMethodIcon, hasVisibleMethods, parseEncounters } from '@nuzlify/shared/utils/encounterIcons';
import { versionToMapId } from '../features/routeMap/mapIds';

const RouteMapView = lazy(() => import('../features/routeMap/RouteMapView'));

// List | Map choice for /routes, remembered per browser.
const VIEW_KEY = 'nuzlify.routes.view';
type RoutesView = 'list' | 'map';
const readView = (): RoutesView => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'map' ? 'map' : 'list';
  } catch {
    return 'list';
  }
};
const writeView = (v: RoutesView) => {
  try {
    localStorage.setItem(VIEW_KEY, v);
  } catch {
    // storage blocked (private mode): the choice just isn't remembered
  }
};
// the Map tab says "New" until it has been opened once
const MAP_TRIED_KEY = 'nuzlify.routes.mapTried';
const readMapTried = (): boolean => {
  try {
    if (localStorage.getItem(MAP_TRIED_KEY) === '1') return true;
    // already on the map from before the tag existed: remember that, so switching to List doesn't bring it back
    if (localStorage.getItem(VIEW_KEY) === 'map') {
      localStorage.setItem(MAP_TRIED_KEY, '1');
      return true;
    }
    return false;
  } catch {
    return false;
  }
};
const writeMapTried = () => {
  try {
    localStorage.setItem(MAP_TRIED_KEY, '1');
  } catch {
    // storage blocked: the tag just shows again next time
  }
};
import { findExactPokemon, formatPokemonName, MIN_SUGGEST_LENGTH, normalizePokemonName, suggestPokemon } from '@nuzlify/shared/utils/pokemonRouteFilter';
import { useKeyChange } from '@nuzlify/shared/hooks/useKeyChange';

// Lazy loading image component using Intersection Observer
const LazyImage = ({ 
  src, 
  alt, 
  style,
  onError 
}: { 
  src: string; 
  alt: string; 
  style?: React.CSSProperties;
  onError?: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void;
}) => {
  const [isInView, setIsInView] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsInView(true);
            observer.disconnect();
          }
        });
      },
      {
        rootMargin: '50px', // Start loading 50px before entering viewport
      }
    );

    if (imgRef.current) {
      observer.observe(imgRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={imgRef} style={{ ...style, position: 'relative' }}>
        {isInView && (
          <img
            src={src}
            alt={alt}
            style={{
              ...style,
              opacity: isLoaded ? 1 : 0,
              transition: 'opacity 0.2s ease-in-out',
              position: 'relative',
            }}
            onLoad={() => setIsLoaded(true)}
            onError={onError}
            loading="lazy"
          />
        )}
        {!isLoaded && isInView && (
          <div
            style={{
              ...style,
              backgroundColor: 'var(--color-bg-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'absolute',
              top: 0,
              left: 0,
            }}
          >
            <div
              style={{
                width: '20px',
                height: '20px',
                border: '2px solid var(--color-border)',
                borderTopColor: 'var(--color-pokemon-primary)',
                borderRadius: '50%',
                animation: 'spin 0.6s linear infinite',
              }}
            />
          </div>
        )}
      </div>
  );
};

// Component to display Pokemon sprite with loading state.
// Accepts an optional pre-fetched spriteName to avoid a duplicate usePokemonInfoByName call
// when the parent (EncounterCard) already has the data.
const PokemonSprite = memo(({ pokemonName, spriteName }: { pokemonName: string; spriteName?: string }) => {
  const resolvedName = spriteName ?? null;

  if (!resolvedName) {
    return (
      <div
        style={{
          width: '96px',
          height: '96px',
          borderRadius: '8px',
          backgroundColor: 'var(--color-bg-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.7rem',
          color: 'var(--color-text-secondary)',
        }}
      >
        ?
      </div>
    );
  }

  return (
    <div
      style={{
        width: '96px',
        height: '96px',
        borderRadius: '8px',
        backgroundColor: 'var(--color-bg-light)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <LazyImage
        src={getPokemonSpritePath(resolvedName)}
        alt={pokemonName}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          imageRendering: 'pixelated',
        }}
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
    </div>
  );
});

PokemonSprite.displayName = 'PokemonSprite';


// Component for individual encounter card with types
const EncounterCard = memo(({
  encounter,
  isClickable,
  onLogEncounterWithPokemon,
  isCaught,
  isCaughtOnThisRoute,
  isAlreadyOwned,
  isEncounteredRoute,
  generation,
}: {
  encounter: {
    pokemon: string;
    minLevel: number;
    maxLevel: number;
    methods?: Array<{
      method: string;
      rates: Record<string, number>;
      special: boolean;
      special_condition?: string | null;
    }>;
  };
  isClickable: boolean;
  onLogEncounterWithPokemon: (pokemonName: string) => void;
  isCaught?: boolean;
  isCaughtOnThisRoute?: boolean;
  isAlreadyOwned?: boolean;
  isEncounteredRoute?: boolean;
  generation?: number | null;
}) => {
  const { data: pokemonInfo } = usePokemonInfoByName(encounter.pokemon.toLowerCase());

  // Only disable/grey out if owned but NOT caught on this route AND it's an upcoming route
  // In encountered routes, show owned Pokemon normally (not greyed out)
  const isDisabled = isAlreadyOwned && !isCaught && !isEncounteredRoute;
  
  return (
    <div
      onClick={() => {
        if (isClickable && !isDisabled) {
          onLogEncounterWithPokemon(encounter.pokemon);
        }
      }}
      style={{
        padding: '12px',
        borderRadius: '12px',
        border: isCaught 
          ? `3px solid ${isCaughtOnThisRoute ? '#A855F7' : 'var(--color-pokemon-primary)'}` 
          : '1px solid var(--color-border)',
        backgroundColor: isDisabled ? 'var(--color-bg-light)' : 'var(--color-bg-card)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        cursor: (isClickable && !isDisabled) ? 'pointer' : (isCaught ? 'default' : 'not-allowed'),
        transition: isClickable ? 'all 150ms ease' : 'none',
        boxShadow: isCaught 
          ? `0 0 0 2px ${isCaughtOnThisRoute ? '#A855F7' : 'var(--color-pokemon-primary)'}, 0 4px 6px rgba(0, 0, 0, 0.1)` 
          : 'none',
        position: 'relative',
        opacity: isDisabled ? 0.5 : 1,
        filter: isDisabled ? 'grayscale(100%)' : 'none',
        overflow: 'hidden',
      }}
      onMouseEnter={(e) => {
        if (isClickable && !isDisabled && !isCaughtOnThisRoute) {
          e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
          e.currentTarget.style.backgroundColor = 'var(--color-bg-light)';
        }
      }}
      onMouseLeave={(e) => {
        if (isClickable && !isDisabled && !isCaughtOnThisRoute) {
          e.currentTarget.style.borderColor = isCaught 
            ? (isCaughtOnThisRoute ? '#A855F7' : 'var(--color-pokemon-primary)')
            : 'var(--color-border)';
          e.currentTarget.style.backgroundColor = 'var(--color-bg-card)';
        }
      }}
    >
      {isCaught && (
        <div
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            backgroundColor: isCaughtOnThisRoute ? '#A855F7' : 'var(--color-pokemon-primary)',
            color: 'white',
            fontSize: '0.7rem',
            fontWeight: 600,
            padding: '2px 6px',
            borderRadius: '4px',
            zIndex: 1,
          }}
        >
          ✓ Caught
        </div>
      )}
      {isAlreadyOwned && !isCaught && (
        <div
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            backgroundColor: '#A855F7',
            color: 'white',
            fontSize: '0.7rem',
            fontWeight: 600,
            padding: '2px 6px',
            borderRadius: '4px',
            zIndex: 1,
          }}
        >
          Owned
        </div>
      )}
      <PokemonSprite pokemonName={encounter.pokemon} spriteName={pokemonInfo?.name} />
      <div
        style={{
          textAlign: 'center',
          width: '100%',
        }}
      >
        <div
          style={{
            fontWeight: 600,
            color: 'var(--color-text-primary)',
            textTransform: 'capitalize',
            marginBottom: '2px',
            fontFamily: 'var(--font-pokemon)',
            fontSize: '0.7rem',
          }}
        >
          {encounter.pokemon}
        </div>
        {pokemonInfo?.types && pokemonInfo.types.length > 0 && (
          <div
            style={{
              display: 'flex',
              gap: '6px',
              justifyContent: 'center',
              flexWrap: 'wrap',
              marginBottom: '2px',
            }}
          >
            {resolveTypes(pokemonInfo, generation).map((type) => (
              <PokemonTypeBadge key={type} type={type} />
            ))}
          </div>
        )}
        {encounter.minLevel > 0 && (
          <div
            style={{
              fontSize: '0.65rem',
              color: 'var(--color-text-primary)',
              fontWeight: 500,
              marginBottom: '2px',
              fontFamily: 'var(--font-pokemon)',
            }}
          >
            Lv. {encounter.minLevel}
            {encounter.maxLevel !== encounter.minLevel && encounter.maxLevel > 0
              ? `-${encounter.maxLevel}`
              : ''}
          </div>
        )}
        {encounter.methods && encounter.methods.length > 0 && (() => {
          const normalMethods = encounter.methods.filter(m => !m.special);
          if (normalMethods.length === 0) return null;

          // Flatten: one row per method+condition combination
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
            const methodIconPath = getEncounterMethodIcon(row.method);
            const condIcon = row.cond ? getConditionIcon(row.cond) : null;
            return (
              <div
                key={`${row.method}-${row.cond ?? 'default'}-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '0.75rem',
                  minWidth: 0,
                  maxWidth: '100%',
                }}
              >
                {methodIconPath ? (
                  <img
                    src={methodIconPath}
                    alt={row.method}
                    title={row.method}
                    style={{ width: '18px', height: '18px', objectFit: 'contain', flexShrink: 0 }}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <span style={{ color: 'var(--color-text-secondary)', textTransform: 'capitalize', flexShrink: 0, whiteSpace: 'nowrap', fontSize: '0.65rem' }}>
                    {row.method.replace(/-/g, ' ')}
                  </span>
                )}
                {condIcon ? (
                  <img
                    src={condIcon}
                    alt={row.cond!}
                    title={row.cond!.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    style={{ width: '16px', height: '16px', objectFit: 'contain', flexShrink: 0 }}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : row.cond ? (
                  <span style={{
                    color: 'var(--color-text-secondary)',
                    fontSize: '0.6rem',
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}>
                    {formatConditionLabel(row.cond, row.method)}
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

          // Layout: 1 row = full width centered, 2 = side by side,
          // 3 = 2 on top + 1 centered below, 4+ = 2-column grid.
          // A row showing a spelled-out method *and* a text condition (no icon
          // for either) is too wide for a half-width cell, so those stack.
          const needsFullWidth = rows.some(
            row => !getEncounterMethodIcon(row.method)
              && row.cond != null && !getConditionIcon(row.cond)
          );
          const isSingle = rows.length === 1;
          const hasOddLast = !needsFullWidth && rows.length > 2 && rows.length % 2 === 1;
          const gridRows = hasOddLast ? rows.slice(0, -1) : rows;
          const lastRow = hasOddLast ? rows[rows.length - 1] : null;

          return (
            <div style={{ marginTop: '6px', width: '100%' }}>
              {isSingle ? (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  {renderRow(rows[0], 0)}
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: needsFullWidth ? '1fr' : '1fr 1fr',
                  gap: '4px 12px',
                  justifyItems: 'center',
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
          );
        })()}
        {encounter.methods?.filter(m => m.special).map((m, idx) => (
          <div key={`special-${idx}`} style={{
            display: 'inline-block',
            padding: '2px 6px',
            borderRadius: '4px',
            backgroundColor: 'var(--color-bg-light)',
            color: 'var(--color-text-secondary)',
            fontSize: '0.65rem',
            fontStyle: 'italic',
            marginTop: '2px',
          }}>
            {m.special_condition ? m.special_condition.charAt(0).toUpperCase() + m.special_condition.slice(1) : 'Special'}{(() => { const r = m.rates.default || Object.values(m.rates)[0]; return r > 0 && r < 100 ? ` — ${r}%` : ''; })()}
          </div>
        ))}
      </div>
    </div>
  );
});

EncounterCard.displayName = 'EncounterCard';

// Component to render a single route with its encounters
const RouteCard = memo(({
  routeName,
  isEncountered,
  onMarkAsSeen,
  seenError = null,
  onLogEncounter,
  onLogEncounterWithPokemon,
  gameName,
  gameFileId,
  caughtPokemon,
  ownedPokemonNames,
  pokemonCaughtOn,
  families,
  encounteredRoutes = [],
  generation,
  defaultCollapsed = true,
}: {
  routeName: string;
  isEncountered: boolean;
  onMarkAsSeen: () => void;
  /** Why the last Mark as Seen on this route failed. */
  seenError?: string | null;
  onLogEncounter: (actualRouteName?: string) => void;
  onLogEncounterWithPokemon: (pokemonName: string, actualRouteName?: string) => void;
  gameName: string | null;
  gameFileId: number | null;
  caughtPokemon?: string | null;
  ownedPokemonNames?: Set<string>;
  pokemonCaughtOn?: Map<string, Pokemon[]>;
  /** Owned species -> evolution family, so an evolved catch lights up its base tile. */
  families?: FamilyMap;
  encounteredRoutes?: string[];
  generation?: number | null;
  defaultCollapsed?: boolean;
}) => {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [selectedDerivedRoute, setSelectedDerivedRoute] = useState<string | null>(null);

  // Defer data fetching until the card scrolls into the viewport.
  const [isInViewport, setIsInViewport] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setIsInViewport(true); observer.disconnect(); } },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shouldFetch = isInViewport && !isCollapsed;
  const { data: derivedRoutes = [] } = useDerivedRoutes(shouldFetch ? gameFileId : null, shouldFetch ? routeName : null);

  // Filter out derived routes that are already encountered
  const availableDerivedRoutes = useMemo(() => {
    return derivedRoutes.filter(route => !encounteredRoutes.includes(route));
  }, [derivedRoutes, encounteredRoutes]);

  // Drop the selected sub-area once it has been logged
  if (selectedDerivedRoute && encounteredRoutes.includes(selectedDerivedRoute)) {
    setSelectedDerivedRoute(null);
  }

  // Detect repeat visits: this route is upcoming but already in encounteredRoutes
  const isRepeatVisit = !isEncountered && encounteredRoutes.includes(routeName);
  const hasCaughtOnRoute = isRepeatVisit && (pokemonCaughtOn?.get(routeName.toLowerCase())?.length ?? 0) > 0;

  const displayRouteName = selectedDerivedRoute || routeName;
  const { data: routeEncounters, isLoading: isLoadingEncounters, fetchStatus, error: encountersError } = useRouteEncounters(shouldFetch ? displayRouteName : null, gameName);
  // React Query v5: disabled queries have isLoading=false but no data.
  // Treat "idle + no data" as loading so we don't flash "No encounters found."
  const effectivelyLoading = !encountersError && (isLoadingEncounters || (!routeEncounters && fetchStatus === 'idle'));


  const encounterRows = routeEncounters?.data;
  const encounters = useMemo(
    () => (Array.isArray(encounterRows) ? parseEncounters(encounterRows) : []),
    [encounterRows],
  );

  return (
    <div
      ref={cardRef}
      className="card"
      style={{
        padding: '24px',
        marginBottom: '16px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: isCollapsed ? '0' : '20px',
          gap: '12px',
          flexWrap: 'wrap',
          cursor: 'pointer',
        }}
        onClick={() => setIsCollapsed(!isCollapsed)}
      >
        <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{
            display: 'inline-block',
            fontSize: '0.8rem',
            color: 'var(--color-text-secondary)',
            transition: 'transform 150ms ease',
            transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
          }}>
            &#9660;
          </span>
          <h3
            style={{
              color: 'var(--color-text-primary)',
              fontSize: '1.2rem',
              marginTop: 0,
              marginBottom: 0,
              fontWeight: 600,
            }}
          >
            {formatRouteName(displayRouteName)}
          </h3>
          {isRepeatVisit && (
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                color: hasCaughtOnRoute ? '#F59E0B' : 'var(--color-text-secondary)',
                marginTop: '2px',
                display: 'inline-block',
              }}
            >
              {hasCaughtOnRoute ? 'Already Caught' : 'Already Visited'}
            </span>
          )}
        </div>
        {availableDerivedRoutes.length > 0 && !isCollapsed && (
          <select
            value={selectedDerivedRoute || ''}
            onChange={(e) => setSelectedDerivedRoute(e.target.value || null)}
            onClick={(e) => e.stopPropagation()}
            className="input"
            style={{
              fontSize: '0.9rem',
              cursor: 'pointer',
              // Grow to fill its line (full width when wrapped below the name on
              // mobile), but share the row and cap at 300px on wider screens.
              flex: '1 1 180px',
              maxWidth: '300px',
              minWidth: 0,
              backgroundColor: 'var(--color-bg-card)',
              color: 'var(--color-text-primary)',
            }}
            onFocus={(e) => {
              e.target.style.backgroundColor = 'var(--color-bg-card)';
            }}
            onBlur={(e) => {
              e.target.style.backgroundColor = 'var(--color-bg-card)';
            }}
          >
            <option value="" style={{ backgroundColor: 'var(--color-bg-card)', color: 'var(--color-text-primary)' }}>
              {formatRouteName(routeName)} (Main)
            </option>
            {availableDerivedRoutes.map((derivedRoute) => (
              <option
                key={derivedRoute}
                value={derivedRoute}
                style={{ backgroundColor: 'var(--color-bg-card)', color: 'var(--color-text-primary)' }}
              >
                {formatRouteName(derivedRoute)}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Catches the wild table doesn't list (gifts, statics): all of them, labelled as caught here. */}
      {!isCollapsed && !effectivelyLoading && (() => {
        const offTable = caughtOffTable(pokemonCaughtOn, displayRouteName, encounters.map(e => e.pokemon), families);
        if (offTable.length === 0) return null;
        return (
          <div data-testid="caught-here" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>Caught here:</span>
            {offTable.map(p => (
              <span key={p.id} style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px 2px 2px',
                border: '2px solid #A855F7', borderRadius: '999px', fontSize: '0.8rem', textTransform: 'capitalize',
              }}>
                <img src={getPokemonSpritePath(p.name)} alt="" style={{ width: '28px', height: '28px', imageRendering: 'pixelated' }}
                  onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                {p.nickname || p.name}
                <span style={{ color: '#fff', backgroundColor: '#A855F7', borderRadius: '999px', padding: '0 6px', fontSize: '0.7rem' }}>✓ Caught</span>
              </span>
            ))}
          </div>
        );
      })()}

      {!isCollapsed && (effectivelyLoading ? (
        <p style={{ color: 'var(--color-text-secondary)' }}>Loading encounters...</p>
      ) : encountersError && !routeEncounters ? (
        <p style={{ color: 'var(--color-text-secondary)' }}>
          {dataErrorMessage(encountersError, 'Could not load encounters for this route. Try refreshing.')}
        </p>
      ) : encounters.length === 0 ? (
        <p style={{ color: 'var(--color-text-secondary)' }}>No encounters found.</p>
      ) : (
        <>
          {/* Encounter Grid with Sprites */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
              gap: '16px',
              marginBottom: '20px',
            }}
          >
            {encounters.filter((e) => hasVisibleMethods(e.methods)).map((encounter) => {
              const isClickable = !isEncountered && !hasCaughtOnRoute && encounters.length > 0;
              const pokemonNameLower = encounter.pokemon.toLowerCase();
              const routeNameLower = displayRouteName.toLowerCase();

              // Check if caught in this session (temporary state)
              const isCaughtThisSession = Boolean(isEncountered && caughtPokemon &&
                pokemonNameLower === caughtPokemon.toLowerCase());

              // Check if permanently caught on this route (from caught_on field)
              const isCaughtOnThisRoute = caughtOnRoute(pokemonCaughtOn, routeNameLower, pokemonNameLower, families);

              // Show purple border if permanently caught on this route
              const isCaught = isCaughtThisSession || isCaughtOnThisRoute;
              const isAlreadyOwned = Boolean(ownedPokemonNames?.has(pokemonNameLower));
              return (
                <EncounterCard
                  key={encounter.pokemon}
                  encounter={encounter}
                  isClickable={isClickable}
                  onLogEncounterWithPokemon={(pokemonName) => {
                    const routeToUse = selectedDerivedRoute || routeName;
                    onLogEncounterWithPokemon(pokemonName, routeToUse);
                  }}
                  isCaught={isCaught}
                  isCaughtOnThisRoute={isCaughtOnThisRoute}
                  isAlreadyOwned={isAlreadyOwned}
                  isEncounteredRoute={isEncountered}
                  generation={generation}
                />
              );
            })}
          </div>
          {(() => {
            const specialEncounters = encounters
              .filter(e => e.methods?.some(m => m.special));
            if (specialEncounters.length === 0) return null;

            return (
              <details style={{ marginTop: '8px', marginBottom: '16px', width: '100%' }}>
                <summary style={{
                  cursor: 'pointer',
                  color: 'var(--color-text-secondary)',
                  fontSize: '0.8rem',
                  fontStyle: 'italic',
                  padding: '4px 0',
                }}>
                  Special encounters ({specialEncounters.length})
                </summary>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                  gap: '16px',
                  marginTop: '8px',
                }}>
                  {specialEncounters.map((encounter) => {
                    const isClickable = !isEncountered && !hasCaughtOnRoute && encounters.length > 0;
                    const pokemonNameLower = encounter.pokemon.toLowerCase();
                    const routeNameLower = displayRouteName.toLowerCase();
                    const isCaughtThisSession = Boolean(isEncountered && caughtPokemon &&
                      pokemonNameLower === caughtPokemon.toLowerCase());
                    const isCaughtOnThisRoute = caughtOnRoute(pokemonCaughtOn, routeNameLower, pokemonNameLower, families);
                    const isCaught = isCaughtThisSession || isCaughtOnThisRoute;
                    const isAlreadyOwned = Boolean(ownedPokemonNames?.has(pokemonNameLower));
                    return (
                      <EncounterCard
                        key={`special-${encounter.pokemon}`}
                        encounter={encounter}
                        isClickable={isClickable}
                        onLogEncounterWithPokemon={(pokemonName) => {
                          const routeToUse = selectedDerivedRoute || routeName;
                          onLogEncounterWithPokemon(pokemonName, routeToUse);
                        }}
                        isCaught={isCaught}
                        isCaughtOnThisRoute={isCaughtOnThisRoute}
                        isAlreadyOwned={isAlreadyOwned}
                        isEncounteredRoute={isEncountered}
                        generation={generation}
                      />
                    );
                  })}
                </div>
              </details>
            );
          })()}
        </>
      ))}

      {/* Actions - only show for upcoming routes (not encountered) */}
      {!isCollapsed && !isEncountered && (
        <div
          style={{
            display: 'flex',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          {/* Log Encounter button - shown on every route (even ones with no wild
              encounters, so a Pokemon can always be logged) unless one has
              already been caught here on a repeat visit */}
          {!hasCaughtOnRoute && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1, minWidth: '140px' }}
              onClick={() => {
                // Use the selected derived route if one is selected, otherwise use the original route
                const routeToUse = selectedDerivedRoute || routeName;
                onLogEncounter(routeToUse);
              }}
            >
              Log Encounter
            </button>
          )}
          {/* Mark as Seen button - always show for upcoming routes */}
          <button
            type="button"
            className="btn btn-outline"
            style={{ flex: 1, minWidth: '140px' }}
            onClick={onMarkAsSeen}
          >
            Mark as Seen
          </button>
        </div>
      )}
      {seenError && (
        <p
          role="alert"
          style={{
            margin: '10px 0 0',
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '0.875rem',
            color: 'var(--color-error-text)',
            background: 'var(--color-error-bg)',
            border: '1px solid var(--color-error-border)',
          }}
        >
          {seenError}
        </p>
      )}
    </div>
  );
});

RouteCard.displayName = 'RouteCard';

export const RoutesPage = () => {
  useDocumentTitle('Route Tracker - Nuzlocke Tracker | Nuzlify');
  const navigate = useNavigate();
  const { currentGameFile } = useGameFile();
  const gameFileId = currentGameFile?.id ?? null;
  const gameName = currentGameFile?.game_name ?? null;
  const { data: versionData } = useVersion(gameName);
  const hasMap = versionToMapId(gameName) !== null;
  const [view, setViewState] = useState<RoutesView>(readView);
  const [mapTried, setMapTried] = useState(readMapTried);
  const setView = (v: RoutesView) => {
    setViewState(v);
    writeView(v);
    if (v === 'map' && !mapTried) {
      setMapTried(true);
      writeMapTried();
    }
  };
  const showMap = hasMap && view === 'map';
  const generation = versionData?.generation_id ?? null;

  const { data: upcomingRoutes = [], isLoading: isLoadingUpcoming } = useUpcomingRoutes(gameFileId);
  const { data: encounteredRoutes = [], isLoading: isLoadingEncountered } = useRouteProgress(gameFileId);
  const { data: allOwnedPokemon = [] } = usePokemon(gameFileId);
  const { data: ownedFamilyNames = [] } = useOwnedEvolutionFamilies(gameFileId);
  const { data: familyMap } = useOwnedFamilyMap(gameFileId);

  // Deduplicate routes
  const uniqueUpcomingRoutes = useMemo(() => [...new Set(upcomingRoutes)], [upcomingRoutes]);
  const uniqueEncounteredRoutes = useMemo(() => [...new Set(encounteredRoutes)], [encounteredRoutes]);


  // Track which Pokemon was caught from each route

  const [searchQuery, setSearchQuery] = useState('');

  const matchesSearch = useCallback((routeName: string, query: string): boolean => {
    // Normalize: "kanto-route-5" → "kanto route 5"
    const normalized = routeName.toLowerCase().replace(/-/g, ' ');
    // Split query into tokens, all must appear somewhere in the name
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    return tokens.every(token => normalized.includes(token));
  }, []);

  // Filter by Pokemon: show only routes where the chosen Pokemon can be found.
  // The filter is active once the input spells a full name, either typed out
  // or filled in by picking a suggestion.
  const [pokemonFilterInput, setPokemonFilterInput] = useState('');
  const [showFilterSuggestions, setShowFilterSuggestions] = useState(false);
  const [filterSuggestionIndex, setFilterSuggestionIndex] = useState(-1);
  const {
    data: pokemonRouteIndex,
    isLoading: isLoadingPokemonIndex,
    isError: isPokemonIndexError,
    error: pokemonIndexError,
  } = usePokemonRouteIndex(versionData?.version_id ?? null, pokemonFilterInput.trim().length > 0);

  // Every Pokemon found anywhere in this game, so suggestions never offer one
  // that would filter the list down to nothing.
  const filterCandidates = useMemo(() => {
    if (!pokemonRouteIndex) return [];
    return [...new Set(Object.values(pokemonRouteIndex).flat())].sort();
  }, [pokemonRouteIndex]);

  const activeFilterPokemon = useMemo(
    () => findExactPokemon(pokemonFilterInput, filterCandidates),
    [pokemonFilterInput, filterCandidates]
  );

  const filterSuggestions = useMemo(() => {
    const suggestions = suggestPokemon(pokemonFilterInput, filterCandidates);
    // Nothing left to pick when the only suggestion is the one already applied.
    return suggestions.length === 1 && suggestions[0] === activeFilterPokemon ? [] : suggestions;
  }, [pokemonFilterInput, filterCandidates, activeFilterPokemon]);

  const selectFilterPokemon = useCallback((name: string) => {
    setPokemonFilterInput(formatPokemonName(name));
    setShowFilterSuggestions(false);
    setFilterSuggestionIndex(-1);
  }, []);

  const clearPokemonFilter = useCallback(() => {
    setPokemonFilterInput('');
    setShowFilterSuggestions(false);
    setFilterSuggestionIndex(-1);
  }, []);

  const handleFilterKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setShowFilterSuggestions(false);
      setFilterSuggestionIndex(-1);
      return;
    }
    if (filterSuggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setShowFilterSuggestions(true);
      setFilterSuggestionIndex(prev => Math.min(prev + 1, filterSuggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFilterSuggestionIndex(prev => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === 'Enter') {
      // Enter takes the highlighted suggestion, or the top one if none is highlighted.
      e.preventDefault();
      selectFilterPokemon(filterSuggestions[Math.max(filterSuggestionIndex, 0)]);
    }
  }, [filterSuggestions, filterSuggestionIndex, selectFilterPokemon]);

  const matchesPokemonFilter = useCallback((routeName: string): boolean => {
    if (!activeFilterPokemon) return true;
    return pokemonRouteIndex?.[routeName]?.includes(activeFilterPokemon) ?? false;
  }, [activeFilterPokemon, pokemonRouteIndex]);

  const filteredUpcoming = useMemo(() => {
    return uniqueUpcomingRoutes.filter(
      name => (!searchQuery.trim() || matchesSearch(name, searchQuery)) && matchesPokemonFilter(name)
    );
  }, [uniqueUpcomingRoutes, searchQuery, matchesSearch, matchesPokemonFilter]);

  const filteredEncountered = useMemo(() => {
    return uniqueEncounteredRoutes.filter(
      name => (!searchQuery.trim() || matchesSearch(name, searchQuery)) && matchesPokemonFilter(name)
    );
  }, [uniqueEncounteredRoutes, searchQuery, matchesSearch, matchesPokemonFilter]);

  // Set of names that count as "already owned" for greying on upcoming routes:
  // the literally-owned Pokemon PLUS every other member of their evolution
  // families (dupes clause). Family-only members are NOT in pokemonCaughtOn,
  // so they grey with the "Owned" badge but never get the caught border.
  const ownedPokemonNames = useMemo(() => ownedNameSet(allOwnedPokemon, ownedFamilyNames), [allOwnedPokemon, ownedFamilyNames]);

  // Owned Pokemon by the route they were caught on, so two of the same
  // species each show on their own route.
  const pokemonCaughtOn = useMemo(() => buildRouteCaughtMap(allOwnedPokemon), [allOwnedPokemon]);

  // Visibility toggles
  // Encountered routes start hidden as one section, so a long run's finished
  // routes don't push the upcoming ones off screen.
  const [showEncounteredRoutes, setShowEncounteredRoutes] = useState(false);
  const [showUpcomingRoutes, setShowUpcomingRoutes] = useState(true);

  // Hide header buttons when scrolled (Dashboard is in navbar; Icon Legend accessible when at top)
  const showHeaderButtons = useNearTop();

  const [displayedEncounteredCount, setDisplayedEncounteredCount] = useState(15);
  const [displayedUpcomingCount, setDisplayedUpcomingCount] = useState(5);

  // Log Encounter form, Mark as Seen and the full-area question (shared with the map)
  const catchFlow = useCatchFlow(gameFileId ?? null, gameName ?? null);

  useEffect(() => {
    if (!currentGameFile) {
      navigate('/game-files');
    }
  }, [currentGameFile, navigate]);

  // Reset the infinite-scroll counters only when the visible result set truly
  // changes identity (different game file, or a new search filter). We do NOT
  // reset on every routes-array length change, otherwise marking a route as seen
  // or catching a Pokemon would collapse the lists back to the top 15 and jump
  // the scroll position, which reads as a full-page refresh.
  if (useKeyChange(JSON.stringify([gameFileId, searchQuery, activeFilterPokemon]))) {
    setDisplayedEncounteredCount(15);
    setDisplayedUpcomingCount(5);
  }

  if (!currentGameFile || !gameFileId) {
    return null;
  }


  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-light)',
        padding: '40px 20px',
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}
      >
        {/* Header: back on the left, the title centred, the legend on the right; the List | Map switch below */}
        <div className="routes-header">
          <div className="routes-header-bar">
            <div className="routes-header-side">
              {showHeaderButtons && (
                <button
                  className="btn btn-outline routes-header-btn"
                  aria-label="Back to Dashboard"
                  onClick={() => navigate('/dashboard')}
                >
                  {/* .btn is a flex box, which drops spaces at the edges of its items, so these are non-breaking */}
                  {'<-'}&nbsp;
                  <span className="routes-back-long">Back to&nbsp;</span>Dashboard
                </button>
              )}
            </div>
            <h1 className="routes-header-title">Routes</h1>
            <div className="routes-header-side routes-header-side-end">
              {showHeaderButtons && (
                <button className="btn btn-outline routes-header-btn" onClick={() => navigate('/icon-legend')}>
                  Icon Legend
                </button>
              )}
            </div>
          </div>
          {hasMap && (
            <div className="routes-view-switch" role="group" aria-label="Routes view">
              {(['list', 'map'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  aria-describedby={v === 'map' && !mapTried ? 'routes-map-new' : undefined}
                  onClick={() => setView(v)}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    {v === 'list' ? (
                      <path d="M7 5h10M7 10h10M7 15h10M3 5h.01M3 10h.01M3 15h.01" />
                    ) : (
                      <path d="M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2zM7 3v12M13 5v12" />
                    )}
                  </svg>
                  {v === 'list' ? 'List' : 'Map'}
                  {v === 'map' && !mapTried && (
                    <span className="routes-view-new" aria-hidden="true">
                      New
                    </span>
                  )}
                  {v === 'map' && !mapTried && (
                    <span id="routes-map-new" hidden>
                      New: see your routes on a map
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {showMap ? (
          <Suspense fallback={<p style={{ textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading map…</p>}>
            <RouteMapView gameFileId={gameFileId} gameName={gameName!} versionId={versionData?.version_id ?? null} catchFlow={catchFlow} />
          </Suspense>
        ) : (
        <>
        {/* Search + Pokemon filter */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <input
            type="text"
            className="input"
            placeholder="Search routes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ flex: '1 1 240px', minWidth: 0 }}
          />
          <div style={{ flex: '1 1 240px', minWidth: 0, position: 'relative' }}>
            <input
              type="text"
              className="input"
              placeholder="Filter by Pokémon..."
              aria-label="Filter routes by Pokémon"
              value={pokemonFilterInput}
              onChange={(e) => {
                setPokemonFilterInput(e.target.value);
                setShowFilterSuggestions(true);
                setFilterSuggestionIndex(-1);
              }}
              onFocus={() => setShowFilterSuggestions(true)}
              onBlur={() => setShowFilterSuggestions(false)}
              onKeyDown={handleFilterKeyDown}
              autoComplete="off"
              style={{ width: '100%', paddingRight: pokemonFilterInput ? '36px' : undefined }}
            />
            {pokemonFilterInput && (
              <button
                type="button"
                onClick={clearPokemonFilter}
                aria-label="Clear Pokémon filter"
                title="Clear Pokémon filter"
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-text-secondary)',
                  cursor: 'pointer',
                  fontSize: '1.1rem',
                  lineHeight: 1,
                  padding: '4px',
                }}
              >
                ×
              </button>
            )}
            {showFilterSuggestions && pokemonFilterInput.trim() && !activeFilterPokemon && (() => {
              const hintStyle: React.CSSProperties = { padding: '12px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '0.85rem' };
              let body: React.ReactNode;
              if (isLoadingPokemonIndex) {
                body = <div style={hintStyle}>Loading Pokémon...</div>;
              } else if (isPokemonIndexError) {
                body = <div style={hintStyle}>{dataErrorMessage(pokemonIndexError, "Couldn't load Pokémon for this game.")}</div>;
              } else if (filterSuggestions.length > 0) {
                body = filterSuggestions.map((name, index) => (
                  <div
                    key={name}
                    role="option"
                    aria-selected={filterSuggestionIndex === index}
                    // preventDefault keeps focus in the input so blur doesn't
                    // close the list before the click lands.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectFilterPokemon(name)}
                    onMouseEnter={() => setFilterSuggestionIndex(index)}
                    style={{
                      padding: '6px 12px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      backgroundColor: filterSuggestionIndex === index ? 'var(--color-pokemon-primary)' : 'transparent',
                      color: filterSuggestionIndex === index ? 'white' : 'var(--color-text-primary)',
                      transition: 'background-color 150ms ease',
                    }}
                  >
                    <img
                      src={getPokemonSpritePath(name)}
                      alt=""
                      style={{ width: '40px', height: '40px', objectFit: 'contain', imageRendering: 'pixelated' }}
                      onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                    />
                    <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{formatPokemonName(name)}</span>
                  </div>
                ));
              } else if (normalizePokemonName(pokemonFilterInput).length < MIN_SUGGEST_LENGTH) {
                body = <div style={hintStyle}>Keep typing to see matches...</div>;
              } else {
                body = <div style={hintStyle}>No Pokémon in this game match.</div>;
              }
              return (
                <div
                  role="listbox"
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    marginTop: '4px',
                    backgroundColor: 'var(--color-bg-card)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    maxHeight: '280px',
                    overflowY: 'auto',
                    zIndex: 1000,
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                  }}
                >
                  {body}
                </div>
              );
            })()}
          </div>
        </div>
        {activeFilterPokemon && (() => {
          const total = filteredEncountered.length + filteredUpcoming.length;
          const pokemonLabel = formatPokemonName(activeFilterPokemon);
          return (
            <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
              {total === 0
                ? `No routes with ${pokemonLabel}${searchQuery.trim() ? ' match your search' : ' in this game'}.`
                : `Showing ${total} route${total === 1 ? '' : 's'} with ${pokemonLabel}.`}
            </p>
          );
        })()}

        {/* Encountered Routes Section */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            <h2
              onClick={() => setShowEncounteredRoutes(!showEncounteredRoutes)}
              style={{
                color: 'var(--color-text-primary)',
                fontSize: '1rem',
                margin: 0,
                fontWeight: 600,
                fontFamily: 'var(--font-pokemon)',
                cursor: 'pointer',
              }}
            >
              Encountered Routes
              {!isLoadingEncountered && uniqueEncounteredRoutes.length > 0 && ` (${filteredEncountered.length})`}
            </h2>
            <button
              type="button"
              onClick={() => setShowEncounteredRoutes(!showEncounteredRoutes)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-text-primary)',
                cursor: 'pointer',
                fontSize: '1.2rem',
                padding: '4px 8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'transform 150ms ease',
              }}
              title={showEncounteredRoutes ? 'Hide section' : 'Show section'}
            >
              {showEncounteredRoutes ? '▼' : '▲'}
            </button>
          </div>
          {showEncounteredRoutes && (
            isLoadingEncountered ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>Loading routes...</p>
            ) : uniqueEncounteredRoutes.length === 0 ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>
                No routes encountered yet.
              </p>
            ) : (
              <div>
                {filteredEncountered.length === 0 && (
                  <p style={{ color: 'var(--color-text-secondary)' }}>No encountered routes match your filters.</p>
                )}
                {filteredEncountered.slice(0, displayedEncounteredCount).map((routeName) => (
                  <RouteCard
                    key={routeName}
                    routeName={routeName}
                    isEncountered={true}
                    onMarkAsSeen={() => catchFlow.markAsSeen(routeName)}
                    seenError={catchFlow.seenError?.route === routeName ? catchFlow.seenError.message : null}
                    onLogEncounter={(actualRouteName) => catchFlow.openCatch(actualRouteName || routeName)}
                    onLogEncounterWithPokemon={(pokemonName, actualRouteName) => catchFlow.openCatch(actualRouteName || routeName, pokemonName)}
                    gameName={gameName}
                    gameFileId={gameFileId}
                    caughtPokemon={catchFlow.caughtThisSession[routeName]}
                    ownedPokemonNames={ownedPokemonNames}
                    pokemonCaughtOn={pokemonCaughtOn}
                    families={familyMap}
                    generation={generation}
                    defaultCollapsed={false}
                  />
                ))}
                {displayedEncounteredCount < filteredEncountered.length && (
                  <LoadMoreSentinel
                    shown={displayedEncounteredCount}
                    onVisible={() => setDisplayedEncounteredCount(prev => Math.min(prev + 15, filteredEncountered.length))}
                  />
                )}
              </div>
            )
          )}
        </div>

        {/* Upcoming Routes Section */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            <h2
              style={{
                color: 'var(--color-text-primary)',
                fontSize: '1rem',
                margin: 0,
                fontWeight: 600,
                fontFamily: 'var(--font-pokemon)',
              }}
            >
              Upcoming Routes
            </h2>
            <button
              type="button"
              onClick={() => setShowUpcomingRoutes(!showUpcomingRoutes)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-text-primary)',
                cursor: 'pointer',
                fontSize: '1.2rem',
                padding: '4px 8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'transform 150ms ease',
              }}
              title={showUpcomingRoutes ? 'Hide section' : 'Show section'}
            >
              {showUpcomingRoutes ? '▼' : '▲'}
            </button>
          </div>
          {showUpcomingRoutes && (
            isLoadingUpcoming ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>Loading routes...</p>
            ) : uniqueUpcomingRoutes.length === 0 ? (
              <p style={{ color: 'var(--color-text-secondary)' }}>
                No upcoming routes. All routes have been completed!
              </p>
            ) : (
              <div>
                {filteredUpcoming.length === 0 && (
                  <p style={{ color: 'var(--color-text-secondary)' }}>No upcoming routes match your filters.</p>
                )}
                {filteredUpcoming.slice(0, displayedUpcomingCount).map((routeName) => (
                  <RouteCard
                    key={routeName}
                    routeName={routeName}
                    isEncountered={false}
                    onMarkAsSeen={() => catchFlow.markAsSeen(routeName)}
                    seenError={catchFlow.seenError?.route === routeName ? catchFlow.seenError.message : null}
                    onLogEncounter={(actualRouteName) => catchFlow.openCatch(actualRouteName || routeName)}
                    onLogEncounterWithPokemon={(pokemonName, actualRouteName) => catchFlow.openCatch(actualRouteName || routeName, pokemonName)}
                    gameName={gameName}
                    gameFileId={gameFileId}
                    ownedPokemonNames={ownedPokemonNames}
                    pokemonCaughtOn={pokemonCaughtOn}
                    families={familyMap}
                    encounteredRoutes={encounteredRoutes}
                    generation={generation}
                    defaultCollapsed={false}
                  />
                ))}
                {displayedUpcomingCount < filteredUpcoming.length && (
                  <LoadMoreSentinel
                    shown={displayedUpcomingCount}
                    onVisible={() => setDisplayedUpcomingCount(prev => Math.min(prev + 15, filteredUpcoming.length))}
                  />
                )}
              </div>
            )
          )}
        </div>
        </>
        )}
      </div>

      {catchFlow.modals}
    </div>
  );
};
