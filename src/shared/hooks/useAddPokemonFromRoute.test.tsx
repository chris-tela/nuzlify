import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useAddPokemonFromRoute } from './useRoutes';
import { queryKeys } from './queryKeys';

vi.mock('../offline/outbox', () => ({ enqueue: vi.fn(async () => {}) }));
vi.mock('../services/routeService', () => ({ addPokemonFromRoute: vi.fn(), addRouteProgress: vi.fn() }));

afterEach(() => Object.defineProperty(navigator, 'onLine', { value: true, configurable: true }));

describe('useAddPokemonFromRoute offline', () => {
  test('the optimistic Pokémon carries the route it was caught on and its name, so the map recolours', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    const client = new QueryClient();
    client.setQueryData(queryKeys.pokemon(1), []);
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useAddPokemonFromRoute(1), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        routeName: 'sinnoh-route-201',
        pokemon: { poke_id: 396, nickname: null, level: 3 } as never,
        pokemonName: 'Starly',
      }),
    );
    const list = client.getQueryData<{ id: number; name: string; caught_on: string }[]>(queryKeys.pokemon(1))!;
    expect(list).toHaveLength(1);
    expect(list[0].id).toBeLessThan(0);
    expect(list[0]).toMatchObject({ name: 'starly', caught_on: 'sinnoh-route-201' });
  });
});
