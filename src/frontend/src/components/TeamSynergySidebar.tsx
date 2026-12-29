import type { TeamSynergySummary } from '@nuzlify/shared/types/pokemon';
import type { Pokemon } from '@nuzlify/shared/types/pokemon';
import { battleRulesFor } from '@nuzlify/shared/utils/romhackBattle';

const ALL_TYPES = [
  'normal', 'fire', 'water', 'electric', 'grass', 'ice',
  'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
  'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy',
] as const;

const TYPE_ABBR: Record<string, string> = {
  normal: 'NRM', fire: 'FIR', water: 'WAT', electric: 'ELC',
  grass: 'GRS', ice: 'ICE', fighting: 'FGT', poison: 'PSN',
  ground: 'GND', flying: 'FLY', psychic: 'PSY', bug: 'BUG',
  rock: 'RCK', ghost: 'GHO', dragon: 'DRG', dark: 'DRK',
  steel: 'STL', fairy: 'FRY', aether: 'AET',
};

// Defensive type chart: CHART[attacking][defending] = multiplier
const CHART: Record<string, Record<string, number>> = {
  normal:   { rock: 0.5, ghost: 0, steel: 0.5 },
  fire:     { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water:    { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass:    { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice:      { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison:   { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground:   { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying:   { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic:  { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug:      { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock:     { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost:    { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon:   { dragon: 2, fairy: 0 },
  dark:     { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel:    { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy:    { fire: 0.5, poison: 0.5, fighting: 2, dragon: 2, dark: 2, steel: 0.5 },
};

function getDefensiveMultiplier(chart: Record<string, Record<string, number>>, attackingType: string, defenderTypes: string[]): number {
  let mult = 1;
  for (const dt of defenderTypes) {
    const matchups = chart[attackingType];
    if (matchups && dt in matchups) {
      mult *= matchups[dt];
    }
  }
  return mult;
}

function formatMult(m: number): string {
  if (m === 0) return '0';
  if (m === 0.25) return '¼';
  if (m === 0.5) return '½';
  if (m === 2) return '2';
  if (m === 4) return '4';
  return String(m);
}

function multColor(m: number): string | null {
  if (m === 0) return 'var(--color-pokemon-yellow)';
  if (m < 1) return 'var(--color-pokemon-green)';
  if (m > 1) return '#E05555';
  return null;
}

interface Props {
  isLoading: boolean;
  isError: boolean;
  synergy?: TeamSynergySummary;
  partyPokemon?: Pokemon[];
  /** For rom hacks with their own type chart. */
  gameName?: string | null;
}

export const TeamSynergySidebar = ({
  isLoading,
  isError,
  synergy,
  partyPokemon = [],
  gameName,
}: Props) => {
  const generation = synergy?.generation ?? 9;

  const hackChart = battleRulesFor(gameName)?.type_chart;
  const typesForGen: readonly string[] = hackChart ? Object.keys(hackChart) : ALL_TYPES.filter((t) => {
    if (t === 'dark' || t === 'steel') return generation >= 2;
    if (t === 'fairy') return generation >= 6;
    return true;
  });

  const grid: { type: string; mults: number[]; score: number }[] = [];

  for (const atkType of typesForGen) {
    const mults = partyPokemon.map((p) => {
      const types = (p.types || []).map((t: string) => t.toLowerCase());
      return getDefensiveMultiplier(hackChart ?? CHART, atkType, types);
    });
    const score = mults.reduce((acc, m) => {
      if (m > 1) return acc + 1;
      if (m < 1 && m > 0) return acc - 1;
      if (m === 0) return acc - 1;
      return acc;
    }, 0);
    grid.push({ type: atkType, mults, score });
  }

  const worstWeaknesses = grid
    .filter((r) => r.mults.filter((m) => m > 1).length >= 2)
    .sort((a, b) => b.mults.filter((m) => m > 1).length - a.mults.filter((m) => m > 1).length)
    .slice(0, 3);

  const pixelFont = {
    fontFamily: 'var(--font-pokemon)',
    letterSpacing: '0.5px',
  };

  const cellSize = partyPokemon.length > 0
    ? `${Math.min(36, Math.floor(220 / Math.max(partyPokemon.length, 1)))}px`
    : '36px';

  return (
    <div
      style={{
        border: '1px solid var(--color-border)',
        borderRadius: '10px',
        backgroundColor: 'var(--color-bg-card)',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div>
        <div style={{ ...pixelFont, fontSize: '0.6rem', color: 'var(--color-text-primary)', textTransform: 'uppercase' }}>
          Synergy
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
          One row per type &middot; one dot per party slot
        </div>
      </div>

      {isLoading ? (
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>Loading synergy...</p>
      ) : isError ? (
        <p style={{ color: '#B91C1C', fontSize: '0.85rem' }}>Failed to load synergy.</p>
      ) : partyPokemon.length === 0 ? (
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>Add Pokemon to your party to see synergy.</p>
      ) : (
        <>
          {worstWeaknesses.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {worstWeaknesses.map((row) => {
                const weakCount = row.mults.filter((m) => m > 1).length;
                return (
                  <div
                    key={row.type}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '6px 10px',
                      borderRadius: '6px',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-bg-light)',
                    }}
                  >
                    <span
                      style={{
                        ...pixelFont,
                        fontSize: '0.45rem',
                        padding: '3px 6px',
                        borderRadius: '4px',
                        backgroundColor: `var(--color-type-${row.type})`,
                        color: 'white',
                        flexShrink: 0,
                      }}
                    >
                      {TYPE_ABBR[row.type] ?? row.type.slice(0, 3).toUpperCase()}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)' }}>
                      {weakCount} of {partyPokemon.length} take super-effective damage
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Matchup grid */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
              <tbody>
                {grid.map((row) => (
                  <tr key={row.type}>
                    <td
                      style={{
                        padding: '2px 0',
                        width: '42px',
                      }}
                    >
                      <span
                        style={{
                          ...pixelFont,
                          fontSize: '0.4rem',
                          padding: '2px 5px',
                          borderRadius: '3px',
                          backgroundColor: `var(--color-type-${row.type})`,
                          color: 'white',
                          display: 'inline-block',
                        }}
                      >
                        {TYPE_ABBR[row.type] ?? row.type.slice(0, 3).toUpperCase()}
                      </span>
                    </td>
                    {row.mults.map((m, i) => {
                      const bg = multColor(m);
                      return (
                        <td
                          key={i}
                          style={{
                            padding: '2px',
                            textAlign: 'center',
                            width: cellSize,
                          }}
                        >
                          {bg && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: '26px',
                                height: '20px',
                                borderRadius: '4px',
                                backgroundColor: bg,
                                color: 'white',
                                fontSize: '0.65rem',
                                fontWeight: 700,
                              }}
                            >
                              {formatMult(m)}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td
                      style={{
                        padding: '2px 4px',
                        textAlign: 'right',
                        width: '32px',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        color: row.score > 0
                          ? '#E05555'
                          : row.score < 0
                            ? 'var(--color-pokemon-green)'
                            : 'var(--color-text-secondary)',
                      }}
                    >
                      {row.score > 0 ? `+${row.score}` : row.score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#E05555', display: 'inline-block' }} />
              <span style={{ fontSize: '0.65rem', color: 'var(--color-text-secondary)' }}>weak</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: 'var(--color-pokemon-green)', display: 'inline-block' }} />
              <span style={{ fontSize: '0.65rem', color: 'var(--color-text-secondary)' }}>resist</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: 'var(--color-pokemon-yellow)', display: 'inline-block' }} />
              <span style={{ fontSize: '0.65rem', color: 'var(--color-text-secondary)' }}>immune</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
