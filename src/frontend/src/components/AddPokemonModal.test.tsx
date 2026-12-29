import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi, type Mock } from 'vitest';
import { AddPokemonModal } from './AddPokemonModal';
import type { Pokemon } from '@nuzlify/shared/types/pokemon';

const pikachuInfo = {
  id: 25,
  poke_id: 25,
  name: 'pikachu',
  types: ['electric'],
  abilities: ['static'],
  weight: 60,
  base_hp: 35,
  base_attack: 55,
  base_defense: 40,
  base_special_attack: 50,
  base_special_defense: 50,
  base_speed: 90,
  created_at: '2024-01-01',
};

vi.mock('@nuzlify/shared/hooks/usePokemon', () => ({
  useSearchPokemon: () => ({ data: [], isLoading: false }),
  usePokemonInfoByName: (name: string | null) => ({ data: name ? pikachuInfo : null }),
}));

vi.mock('@nuzlify/shared/hooks/useIVCalculator', () => ({
  useCalculateIVs: () => ({ mutate: vi.fn(), isPending: false, isError: false, data: undefined }),
  useSaveIVs: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }),
}));

vi.mock('@nuzlify/shared/hooks/useEVCalculator', () => ({
  useCalculateEVs: () => ({ mutate: vi.fn(), isPending: false, isError: false, data: undefined }),
  useSaveEVs: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }),
}));

const created: Pokemon = {
  id: 7,
  game_file_id: 1,
  poke_id: 25,
  name: 'pikachu',
  types: ['electric'],
  level: 20,
  status: 'party',
};

// This repo doesn't enable vitest globals, so testing-library's automatic
// cleanup never registers — unmount explicitly or renders leak between tests.
afterEach(cleanup);

let onClose: Mock<() => void>;

/** Drive the modal through phase 1 so the IV/EV step is on screen. */
async function renderIVStep() {
  const onAdd = vi.fn().mockResolvedValue(created);
  render(<AddPokemonModal onClose={onClose} onAdd={onAdd} gameFileId={1} />);
  const nameInput = screen.getByPlaceholderText(/pikachu/i);
  fireEvent.change(nameInput, { target: { value: 'pikachu' } });
  fireEvent.click(screen.getByRole('button', { name: /^add pokemon$/i }));
  const done = await screen.findByRole('button', { name: /^done$/i });
  // Phase 2 renders from a promise resolution, so its passive effects (the
  // Escape listener) can still be pending here. Flush them before dispatching.
  await act(async () => {});
  return done;
}

beforeEach(() => {
  onClose = vi.fn<() => void>();
});

test('Escape closes the IV/EV step', async () => {
  await renderIVStep();

  fireEvent.keyDown(window, { key: 'Escape' });

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('clicking the backdrop closes the IV/EV step', async () => {
  const done = await renderIVStep();
  const overlay = done.closest('.modal-overlay');
  expect(overlay).toBeTruthy();

  fireEvent.click(overlay!);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('clicking inside the IV/EV card does not close it', async () => {
  const done = await renderIVStep();
  const card = done.closest('.card');
  expect(card).toBeTruthy();

  fireEvent.click(card!);

  expect(onClose).not.toHaveBeenCalled();
});
