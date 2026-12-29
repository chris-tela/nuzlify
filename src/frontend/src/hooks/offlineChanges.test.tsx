import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import type { ReactNode } from 'react';
import type { Pokemon } from '../types';
import { GameFileProvider } from '../contexts/GameFileContext';
import { enqueue } from '../offline/db';
import { addPokemon } from '../services/pokemonService';
import { addPokemonFromRoute } from '../services/routeService';
import { queryKeys } from './queryKeys';
import { useAddPokemon, useUpdatePokemon } from './usePokemon';
import { useAddPokemonFromRoute } from './useRoutes';

vi.mock('../offline/db', () => ({ enqueue: vi.fn(async () => {}), dependencyFor: vi.fn(async () => []) }));
vi.mock('../services/routeService', () => ({ addPokemonFromRoute: vi.fn(), addRouteProgress: vi.fn() }));
vi.mock('../services/pokemonService', () => ({ addPokemon: vi.fn(), updatePokemon: vi.fn() }));

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}><GameFileProvider>{children}</GameFileProvider></QueryClientProvider>
);
const setOnline = (value: boolean) => Object.defineProperty(navigator, 'onLine', { value, configurable: true });

beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient();
});
afterEach(() => setOnline(true));

const noAnswer = () => new AxiosError('timeout', 'ECONNABORTED', undefined, {});
const starly = { poke_id: 396, nickname: null, level: 3 } as never;

test('a route catch whose answer was lost is queued under the id already sent', async () => {
  vi.mocked(addPokemonFromRoute).mockRejectedValue(noAnswer());
  const { result } = renderHook(() => useAddPokemonFromRoute(1), { wrapper });
  await act(() => result.current.mutateAsync({ routeName: 'sinnoh-route-201', pokemon: starly }));
  const sentId = vi.mocked(addPokemonFromRoute).mock.calls[0][4];
  expect(sentId).toBeTruthy();
  expect(vi.mocked(enqueue).mock.calls[0][0].clientOpId).toBe(sentId);
});

test('so is a Pokémon added without a route', async () => {
  vi.mocked(addPokemon).mockRejectedValue(noAnswer());
  const { result } = renderHook(() => useAddPokemon(1), { wrapper });
  await act(() => result.current.mutateAsync(starly));
  const sentId = vi.mocked(addPokemon).mock.calls[0][2];
  expect(sentId).toBeTruthy();
  expect(vi.mocked(enqueue).mock.calls[0][0].clientOpId).toBe(sentId);
});

test('an offline edit shows a new held item and cleared fields', async () => {
  setOnline(false);
  const mon = { id: 7, nickname: 'Bidoof', held_item: null, ability: 'simple', level: 5, status: 'Party' } as unknown as Pokemon;
  client.setQueryData(queryKeys.partyPokemon(1), [mon]);
  const { result } = renderHook(() => useUpdatePokemon(1), { wrapper });
  await act(() => result.current.mutateAsync({ pokemonId: 7, update: { nickname: null, held_item: 'leftovers' } as never }));
  expect(client.getQueryData<Pokemon[]>(queryKeys.partyPokemon(1))![0]).toMatchObject({
    nickname: null, held_item: 'leftovers', ability: 'simple', level: 5, status: 'Party',
  });
});
