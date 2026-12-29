import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import StatsTab from './StatsTab';
import type { Pokemon, StatSpread, StatSpreadValue } from '@nuzlify/shared/types/pokemon';

let spread: StatSpread;

vi.mock('@nuzlify/shared/hooks/usePokemonStats', () => ({
  usePokemonStats: () => ({ data: spread, isLoading: false, isError: false }),
}));

const pokemon: Pokemon = {
  id: 1,
  game_file_id: 1,
  poke_id: 25,
  name: 'pikachu',
  types: ['electric'],
  level: 50,
  status: 'party',
};

// This repo doesn't enable vitest globals, so testing-library's automatic
// cleanup never registers — unmount explicitly or renders leak between tests.
afterEach(cleanup);

function value(over: Partial<StatSpreadValue> = {}): StatSpreadValue {
  return {
    base: 55,
    iv_min: 31,
    iv_max: 31,
    ev: 0,
    total_min: 75,
    total_max: 75,
    nature_effect: null,
    ...over,
  };
}

test('collapses a range to one number when min equals max', () => {
  spread = {
    system: 'iv',
    level: 50,
    nature: null,
    values: { attack: value({ total_min: 75, total_max: 75 }) },
  };
  render(<StatsTab pokemon={pokemon} gameFileId={1} onClose={() => {}} />);

  expect(screen.getByText('75')).toBeTruthy();
  expect(screen.queryByText('75 – 75')).toBeNull();
});

test('shows a range when the IV is not pinned', () => {
  spread = {
    system: 'iv',
    level: 50,
    nature: null,
    values: { attack: value({ iv_min: 5, iv_max: 20, total_min: 67, total_max: 76 }) },
  };
  render(<StatsTab pokemon={pokemon} gameFileId={1} onClose={() => {}} />);

  expect(screen.getByText('67 – 76')).toBeTruthy();
  expect(screen.getByText('5 – 20')).toBeTruthy();
});

test('marks nature-boosted and hindered stats', () => {
  spread = {
    system: 'iv',
    level: 50,
    nature: 'Adamant',
    values: {
      attack: value({ nature_effect: 'up' }),
      special_attack: value({ nature_effect: 'down', total_min: 60, total_max: 60 }),
    },
  };
  render(<StatsTab pokemon={pokemon} gameFileId={1} onClose={() => {}} />);

  expect(screen.getByLabelText('boosted by nature')).toBeTruthy();
  expect(screen.getByLabelText('reduced by nature')).toBeTruthy();
});

test('uses DV and Stat Exp headers and no nature for gen 1-2', () => {
  spread = {
    system: 'dv',
    level: 50,
    nature: null,
    values: { special: value({ iv_min: 15, iv_max: 15 }) },
  };
  render(<StatsTab pokemon={pokemon} gameFileId={1} onClose={() => {}} />);

  expect(screen.getByText('DV')).toBeTruthy();
  expect(screen.getByText('Stat Exp')).toBeTruthy();
  expect(screen.queryByLabelText('boosted by nature')).toBeNull();
  expect(screen.getByText('Special')).toBeTruthy();
});
