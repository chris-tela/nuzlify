import { useMemo } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { resolvePokemonSpriteUrl } from '@nuzlify/shared/utils/spriteResolvers';
import { hideMissingSprite } from '../../utils/imageErrors';
import type { Pokemon } from '@nuzlify/shared/types/pokemon';
import type { TrainerPokemon } from '@nuzlify/shared/types/trainer';
import type { GenerationNum } from '@smogon/calc';
import {
  ownedToSmogon,
  trainerToSmogon,
  calcMatchup,
  getKOLabel,
  getOffensiveColor,
  type MatchupGridCell,
} from '@nuzlify/shared/utils/damageCalc';

interface MatchupGridProps {
  party: Pokemon[];
  opponents: TrainerPokemon[];
  gen: GenerationNum;
  gameName: string;
  selectedUserIdx: number;
  selectedOpponentIdx: number;
  onCellClick: (userIdx: number, opponentIdx: number) => void;
}

const COLOR_MAP = {
  green: 'var(--color-hp-green)',
  yellow: 'var(--color-hp-yellow)',
  red: 'var(--color-hp-red)',
  gray: 'var(--color-text-secondary)',
};

export function MatchupGrid({
  party,
  opponents,
  gen,
  gameName,
  selectedUserIdx,
  selectedOpponentIdx,
  onCellClick,
}: MatchupGridProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const { grid } = useMemo(() => {
    if (!party.length || !opponents.length) return { grid: [] as MatchupGridCell[][], failedParty: new Set<number>(), failedOpponents: new Set<number>() };

    const failedP = new Set<number>();
    const failedO = new Set<number>();
    const smogonParty = party.map((p, i) => {
      try { return ownedToSmogon(p, gen, true, undefined, null, { gameName }); } catch { failedP.add(i); return null; }
    });
    const smogonOpponents = opponents.map((p, i) => {
      try { return trainerToSmogon(p, gen, { gameName }); } catch { failedO.add(i); return null; }
    });
    const partyMoves = party.map(p => p.moves ?? []);
    const opponentMoves = opponents.map(p => p.moves ?? []);

    const result: MatchupGridCell[][] = party.map((_, pi) =>
      opponents.map((_, oi) => {
        const atk = smogonParty[pi];
        const def = smogonOpponents[oi];
        if (!atk || !def) return { bestMove: null, bestDefensiveMove: null };
        try {
          const offensive = calcMatchup(gen, atk, def, partyMoves[pi] ?? []);
          const defensive = calcMatchup(gen, def, atk, opponentMoves[oi] ?? []);
          return { bestMove: offensive[0] ?? null, bestDefensiveMove: defensive[0] ?? null };
        } catch {
          return { bestMove: null, bestDefensiveMove: null };
        }
      }),
    );
    return { grid: result, failedParty: failedP, failedOpponents: failedO };
  }, [party, opponents, gen, gameName]);

  if (!grid.length) return null;

  const capName = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

  return (
    <div style={{
      overflowX: 'auto',
      borderRadius: 'var(--radius-md)',
      border: '1px solid var(--color-border)',
    }}>
      <table style={{
        width: '100%',
        borderCollapse: 'collapse',
        fontSize: '0.8rem',
      }}>
        <thead>
          <tr>
            <th style={{
              padding: '8px 12px',
              textAlign: 'left',
              borderBottom: '1px solid var(--color-border)',
              backgroundColor: isLight ? '#F0EDF5' : '#2A2540',
              color: 'var(--color-text-secondary)',
              fontWeight: 600,
              fontSize: '0.75rem',
              textTransform: 'uppercase',
            }}>
              Matchup
            </th>
            {opponents.map((opp, oi) => {
              const oppSprite = resolvePokemonSpriteUrl(opp.name, opp.poke_id);
              return (
                <th key={oi} style={{
                  padding: '6px 8px',
                  textAlign: 'center',
                  borderBottom: '1px solid var(--color-border)',
                  backgroundColor: oi === selectedOpponentIdx
                    ? (isLight ? '#E8E0F5' : '#3A3060')
                    : (isLight ? '#F0EDF5' : '#2A2540'),
                  color: isLight ? '#1A1A1A' : '#F1F5F9',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                    {oppSprite && (
                      <img
                        {...hideMissingSprite}
                        src={oppSprite}
                        alt={opp.name}
                        style={{
                          width: 28,
                          height: 28,
                          objectFit: 'contain',
                          imageRendering: 'pixelated',
                        }}
                      />
                    )}
                    <span style={{ fontSize: '0.72rem' }}>{capName(opp.name)}</span>
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {party.map((pkmn, pi) => {
            const pkmnSprite = resolvePokemonSpriteUrl(pkmn.name, pkmn.poke_id);
            return (
              <tr key={pi}>
                <td style={{
                  padding: '6px 8px',
                  borderBottom: '1px solid var(--color-border)',
                  backgroundColor: pi === selectedUserIdx
                    ? (isLight ? '#E8E0F5' : '#3A3060')
                    : 'transparent',
                  fontWeight: 600,
                  color: isLight ? '#1A1A1A' : '#F1F5F9',
                  whiteSpace: 'nowrap',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {pkmnSprite && (
                      <img
                        {...hideMissingSprite}
                        src={pkmnSprite}
                        alt={pkmn.name}
                        style={{
                          width: 24,
                          height: 24,
                          objectFit: 'contain',
                          imageRendering: 'pixelated',
                        }}
                      />
                    )}
                    <span style={{ fontSize: '0.78rem' }}>
                      {pkmn.nickname || capName(pkmn.name)}
                    </span>
                  </div>
                </td>
                {opponents.map((_opp, oi) => {
                  const cell = grid[pi]?.[oi];
                  const bestMove = cell?.bestMove;
                  const isSelected = pi === selectedUserIdx && oi === selectedOpponentIdx;

                  if (!bestMove || bestMove.isStatus) {
                    return (
                      <td
                        key={oi}
                        onClick={() => onCellClick(pi, oi)}
                        style={{
                          padding: '8px 12px',
                          textAlign: 'center',
                          borderBottom: '1px solid var(--color-border)',
                          cursor: 'pointer',
                          backgroundColor: isSelected
                            ? (isLight ? '#E8E0F5' : '#3A3060')
                            : 'transparent',
                          color: 'var(--color-text-secondary)',
                          fontSize: '0.75rem',
                        }}
                      >
                        {!pkmn.moves?.length ? 'No moves' : '--'}
                      </td>
                    );
                  }

                  const color = getOffensiveColor(bestMove);
                  const label = getKOLabel(bestMove);

                  return (
                    <td
                      key={oi}
                      onClick={() => onCellClick(pi, oi)}
                      style={{
                        padding: '8px 12px',
                        textAlign: 'center',
                        borderBottom: '1px solid var(--color-border)',
                        cursor: 'pointer',
                        backgroundColor: isSelected
                          ? (isLight ? '#E8E0F5' : '#3A3060')
                          : 'transparent',
                        color: COLOR_MAP[color],
                        fontWeight: 700,
                        transition: 'background-color var(--transition-fast) ease',
                      }}
                    >
                      {label}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
