import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import IVCalculatorTab from './IVCalculatorTab';
import type { Pokemon } from '@nuzlify/shared/types/pokemon';

const calcMutate = vi.fn();
const saveMutate = vi.fn();

vi.mock('@nuzlify/shared/hooks/useIVCalculator', () => ({
  useCalculateIVs: () => ({ mutate: calcMutate, isPending: false, isError: false, data: undefined }),
  useSaveIVs: () => ({ mutate: saveMutate, isPending: false, isSuccess: false }),
}));

const basePokemon: Pokemon = {
  id: 1,
  game_file_id: 1,
  poke_id: 25,
  name: 'pikachu',
  types: ['electric'],
  level: 20,
  status: 'party',
};

const IV_LABELS = ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'];

// This repo doesn't enable vitest globals, so testing-library's automatic
// cleanup never registers — unmount explicitly or renders leak between tests.
afterEach(cleanup);

beforeEach(() => {
  calcMutate.mockReset();
  saveMutate.mockReset();
});

test('tabbing through the calculator walks the Observed column, skipping EVs', () => {
  render(<IVCalculatorTab pokemon={basePokemon} gameFileId={1} system="iv" onClose={() => {}} />);

  for (const label of IV_LABELS) {
    const observed = screen.getByLabelText(`${label} observed stat`);
    const evs = screen.getByLabelText(`${label} EVs`);
    expect(observed.tabIndex).toBe(0);
    expect(evs.tabIndex).toBe(-1);
  }
});

test('exact values can be entered and saved without running a calculation', () => {
  render(<IVCalculatorTab pokemon={basePokemon} gameFileId={1} system="iv" onClose={() => {}} />);

  fireEvent.click(screen.getByRole('button', { name: /enter exact values/i }));

  for (const label of IV_LABELS) {
    fireEvent.change(screen.getByLabelText(`${label} exact IV`), { target: { value: '31' } });
  }
  fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

  expect(calcMutate).not.toHaveBeenCalled();
  expect(saveMutate).toHaveBeenCalledTimes(1);
  expect(saveMutate.mock.calls[0][0].values).toEqual({
    hp: { min: 31, max: 31, pinned: 31 },
    attack: { min: 31, max: 31, pinned: 31 },
    defense: { min: 31, max: 31, pinned: 31 },
    special_attack: { min: 31, max: 31, pinned: 31 },
    special_defense: { min: 31, max: 31, pinned: 31 },
    speed: { min: 31, max: 31, pinned: 31 },
  });
});

test('exact values are validated against the system maximum', () => {
  render(<IVCalculatorTab pokemon={basePokemon} gameFileId={1} system="iv" onClose={() => {}} />);

  fireEvent.click(screen.getByRole('button', { name: /enter exact values/i }));
  fireEvent.change(screen.getByLabelText('HP exact IV'), { target: { value: '32' } });
  fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

  expect(saveMutate).not.toHaveBeenCalled();
  expect(screen.getByText(/HP must be 0-31/i)).toBeTruthy();
});

test('IVs imported from a save file can be edited instead of being a dead end', () => {
  const imported: Pokemon = {
    ...basePokemon,
    ivs: {
      system: 'iv',
      values: {
        hp: { min: 20, max: 20, pinned: 20 },
        attack: { min: 21, max: 21, pinned: 21 },
        defense: { min: 22, max: 22, pinned: 22 },
        special_attack: { min: 23, max: 23, pinned: 23 },
        special_defense: { min: 24, max: 24, pinned: 24 },
        speed: { min: 25, max: 25, pinned: 25 },
      },
    },
  };
  render(<IVCalculatorTab pokemon={imported} gameFileId={1} system="iv" onClose={() => {}} />);

  fireEvent.click(screen.getByRole('button', { name: /^edit$/i }));

  // Existing exact values pre-fill the editor.
  expect((screen.getByLabelText('HP exact IV') as HTMLInputElement).value).toBe('20');
  expect((screen.getByLabelText('Speed exact IV') as HTMLInputElement).value).toBe('25');

  fireEvent.change(screen.getByLabelText('HP exact IV'), { target: { value: '31' } });
  fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

  expect(saveMutate).toHaveBeenCalledTimes(1);
  expect(saveMutate.mock.calls[0][0].values.hp).toEqual({ min: 31, max: 31, pinned: 31 });
  expect(saveMutate.mock.calls[0][0].values.speed).toEqual({ min: 25, max: 25, pinned: 25 });
});

const SAVE_FILE_BANNER = /automatically extracted from your save file/i;

const exactValues = {
  hp: { min: 20, max: 20, pinned: 20 },
  attack: { min: 21, max: 21, pinned: 21 },
  defense: { min: 22, max: 22, pinned: 22 },
  special_attack: { min: 23, max: 23, pinned: 23 },
  special_defense: { min: 24, max: 24, pinned: 24 },
  speed: { min: 25, max: 25, pinned: 25 },
};

test('save-file imports (flat payload) do show the import banner', () => {
  // The importer writes a flat {stat: number} dict — see save_import.py.
  const fromSave = {
    ...basePokemon,
    ivs: { hp: 20, attack: 21, defense: 22, sp_attack: 23, sp_defense: 24, speed: 25 },
  } as unknown as Pokemon;
  render(<IVCalculatorTab pokemon={fromSave} gameFileId={1} system="iv" onClose={() => {}} />);

  expect(screen.queryByText(SAVE_FILE_BANNER)).toBeTruthy();
});

test('manually entered exact IVs do NOT claim to come from a save file', () => {
  // save_ivs writes the structured {system, values} shape — not an import.
  const manual: Pokemon = { ...basePokemon, ivs: { system: 'iv', values: exactValues } };
  render(<IVCalculatorTab pokemon={manual} gameFileId={1} system="iv" onClose={() => {}} />);

  expect(screen.queryByText(SAVE_FILE_BANNER)).toBeNull();
  // Still shows the exact values, just without the false claim.
  expect(screen.getByRole('button', { name: /^edit$/i })).toBeTruthy();
  expect(screen.getByText('25')).toBeTruthy();
});

test('calculating keeps exact values that were already saved', () => {
  // Mixed state: HP is exact, Attack is only a range — so this opens in the
  // calculator, not the imported-view.
  const partiallyExact: Pokemon = {
    ...basePokemon,
    ivs: {
      system: 'iv',
      values: {
        hp: { min: 31, max: 31, pinned: 31 },
        attack: { min: 5, max: 20, pinned: null },
      },
    },
  };
  calcMutate.mockImplementation((_req: unknown, opts: { onSuccess: (d: unknown) => void }) => {
    opts.onSuccess({ system: 'iv', values: { attack: { min: 10, max: 12, pinned: null } } });
  });

  render(<IVCalculatorTab pokemon={partiallyExact} gameFileId={1} system="iv" onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText('Attack observed stat'), { target: { value: '40' } });
  fireEvent.click(screen.getByRole('button', { name: /^calculate$/i }));

  const saved = saveMutate.mock.calls[0][0].values;
  expect(saved.hp).toEqual({ min: 31, max: 31, pinned: 31 });
  expect(saved.attack).toEqual({ min: 10, max: 12, pinned: null });
});

test('DV system caps exact values at 15', () => {
  render(<IVCalculatorTab pokemon={basePokemon} gameFileId={1} system="dv" onClose={() => {}} />);

  fireEvent.click(screen.getByRole('button', { name: /enter exact values/i }));
  fireEvent.change(screen.getByLabelText('HP exact DV'), { target: { value: '16' } });
  fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

  expect(saveMutate).not.toHaveBeenCalled();
  expect(screen.getByText(/HP must be 0-15/i)).toBeTruthy();
});

// Gen 1 HP is derived, so players typically save exact DVs for the other four
// and leave HP blank. Reopening the tab used to crash the whole page.
const fourExactDVs = {
  system: 'dv' as const,
  values: {
    attack: { min: 12, max: 12, pinned: 12 },
    defense: { min: 9, max: 9, pinned: 9 },
    special: { min: 14, max: 14, pinned: 14 },
    speed: { min: 6, max: 6, pinned: 6 },
  },
};

test('reopening DVs saved without HP does not crash', () => {
  const pokemon = { ...basePokemon, ivs: fourExactDVs } as Pokemon;
  render(<IVCalculatorTab pokemon={pokemon} gameFileId={1} system="dv" onClose={() => {}} />);

  expect(screen.getByText('12')).toBeTruthy();
  expect(screen.getByRole('button', { name: /^edit$/i })).toBeTruthy();
});

test('going back after saving partial exact DVs does not crash', () => {
  const pokemon = { ...basePokemon, ivs: fourExactDVs } as Pokemon;
  render(<IVCalculatorTab pokemon={pokemon} gameFileId={1} system="dv" onClose={() => {}} />);

  fireEvent.click(screen.getByRole('button', { name: /^edit$/i }));
  fireEvent.click(screen.getByRole('button', { name: /^back$/i }));

  expect(screen.getByRole('button', { name: /^edit$/i })).toBeTruthy();
});

test('a missing HP DV is derived from the other four', () => {
  const pokemon = { ...basePokemon, ivs: fourExactDVs } as Pokemon;
  render(<IVCalculatorTab pokemon={pokemon} gameFileId={1} system="dv" onClose={() => {}} />);

  const hpRow = screen.getByText('HP').closest('tr')!;
  expect(hpRow.textContent).toContain('4');
  expect(hpRow.textContent).toContain('(derived)');
});

test('a stat that cannot be derived shows as unknown instead of crashing', () => {
  const pokemon = {
    ...basePokemon,
    ivs: { system: 'dv', values: { attack: { min: 12, max: 12, pinned: 12 } } },
  } as Pokemon;
  render(<IVCalculatorTab pokemon={pokemon} gameFileId={1} system="dv" onClose={() => {}} />);

  expect(screen.getAllByText('Unknown')).toHaveLength(4);
});
