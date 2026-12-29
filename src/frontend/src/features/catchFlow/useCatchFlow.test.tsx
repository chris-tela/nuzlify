import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createAppQueryClient } from '../../appQueryClient';
import * as pokemonService from '../../services/pokemonService';
import * as routeService from '../../services/routeService';
import { useCatchFlowState } from './useCatchFlow';

// Only the network is faked: the queries, mutations and the hook itself are real.
vi.mock('../../services/pokemonService');
vi.mock('../../services/routeService');
vi.mock('../../services/versionService', () => ({
  getVersion: vi.fn(async () => ({ version_id: 12, version_name: 'platinum', generation_id: 4 })),
}));

const RUN = 7;
const ROUTE = 'sinnoh-route-201';
const PARENT = 'mt-coronet';
const SUB = 'mt-coronet-1f';
const starly = [{ name: 'starly' }, { min_level: 3 }, { max_level: 4 }, { game_name: 'platinum' }, { region_name: 'sinnoh' }, []];
const refused = (detail: string) => ({ isAxiosError: true, response: { status: 500, data: { detail } } });

const addPokemon = vi.mocked(routeService.addPokemonFromRoute);
const addRoute = vi.mocked(routeService.addRouteProgress);
let logged: string[];

beforeEach(() => {
  vi.resetAllMocks();
  logged = [];
  for (const list of [pokemonService.getPokemon, pokemonService.getPartyPokemon, pokemonService.getStoredPokemon, pokemonService.getFaintedPokemon, pokemonService.getOwnedEvolutionFamilies]) {
    vi.mocked(list as () => Promise<never[]>).mockResolvedValue([]);
  }
  vi.mocked(pokemonService.getPokemonInfoByName).mockResolvedValue({ poke_id: 396, name: 'starly', abilities: ['keen-eye'] } as never);
  vi.mocked(routeService.getRouteProgress).mockImplementation(async () => [...logged]);
  vi.mocked(routeService.getRouteEncounters).mockImplementation(async (_version, route) => ({ route: String(route), data: [starly], route_id: 1 }));
  vi.mocked(routeService.getParentRoute).mockImplementation(async (_run, route) =>
    route === SUB ? { is_derived: true, parent_route: PARENT } : { is_derived: false, parent_route: null });
  addPokemon.mockResolvedValue({ id: 1 } as never);
  addRoute.mockImplementation(async (_run, route) => {
    logged.push(route);
    return { message: 'ok', route_progress: logged };
  });
});

async function setup() {
  const client = createAppQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => useCatchFlowState(RUN, 'platinum'), { wrapper });
  await waitFor(() => expect(result.current.generation).toBe(4));
  const submit = () => act(() => result.current.handleSubmitCatch({ preventDefault() {} }));
  const open = async (route = ROUTE) => {
    act(() => result.current.handleOpenCatchModal(route, 'starly'));
    await waitFor(() => expect(result.current.pokemonInfo?.poke_id).toBe(396));
    await waitFor(() => expect(result.current.hasRouteEncounters).toBe(true));
  };
  return { result, submit, open };
}

describe('saving a catch', () => {
  test('saves the Pokémon and logs its route, once each', async () => {
    const { result, submit, open } = await setup();
    await open();
    expect(result.current.levelInput).toBe('3'); // the lowest level it is found at here
    act(() => result.current.setNickname('  Birb '));
    await submit();

    expect(addPokemon).toHaveBeenCalledTimes(1);
    expect(addPokemon).toHaveBeenCalledWith(RUN, ROUTE, expect.objectContaining({ poke_id: 396, nickname: 'Birb', level: 3, status: 'Party' }), false, expect.any(String));
    expect(addRoute).toHaveBeenCalledTimes(1);
    expect(addRoute).toHaveBeenCalledWith(RUN, ROUTE, false);
    expect(result.current.showCatchModal).toBe(false);
    expect(result.current.error).toBeNull();
  });

  test('on a route that is already logged, only the Pokémon is saved', async () => {
    logged = [ROUTE];
    const { result, submit, open } = await setup();
    await waitFor(() => expect(result.current.encounteredRoutes).toEqual([ROUTE]));
    await open();
    await submit();
    expect(addPokemon).toHaveBeenCalledTimes(1);
    expect(addRoute).not.toHaveBeenCalled();
  });

  test('a Pokémon the server refuses leaves the form open, logs nothing, and can be tried again', async () => {
    addPokemon.mockRejectedValueOnce(refused('Party is full'));
    const { result, submit, open } = await setup();
    await open();
    await submit();
    expect(result.current.error).toBe('Party is full');
    expect(result.current.showCatchModal).toBe(true);
    expect(addRoute).not.toHaveBeenCalled();

    await submit();
    expect(addPokemon).toHaveBeenCalledTimes(2);
    expect(addRoute).toHaveBeenCalledTimes(1);
  });

  test('when the route fails to log, trying again does not add the Pokémon a second time', async () => {
    addRoute.mockRejectedValueOnce(refused('Route is locked'));
    const { result, submit, open } = await setup();
    await open();
    await submit();
    expect(addPokemon).toHaveBeenCalledTimes(1);
    expect(result.current.seenError).toEqual({ route: ROUTE, message: 'Route is locked' });
    expect(result.current.showCatchModal).toBe(false);

    await submit(); // the form is gone, so there is nothing to send again
    expect(addPokemon).toHaveBeenCalledTimes(1);

    await act(() => result.current.handleMarkAsSeen(ROUTE)); // what the screens offer
    expect(addPokemon).toHaveBeenCalledTimes(1);
    expect(addRoute).toHaveBeenCalledTimes(2);
    expect(result.current.seenError).toBeNull();
  });

  test('pressing Save twice while the area is being looked up adds one Pokémon', async () => {
    let answer!: () => void;
    vi.mocked(routeService.getParentRoute).mockReturnValue(new Promise((resolve) => { answer = () => resolve({ is_derived: false, parent_route: null }); }));
    const { result, open } = await setup();
    await open();
    const presses: Promise<void>[] = [];
    for (let i = 0; i < 2; i += 1) act(() => { presses.push(result.current.handleSubmitCatch({ preventDefault() {} })); });
    answer();
    await act(() => Promise.all(presses));
    expect(addPokemon).toHaveBeenCalledTimes(1);
  });
});

describe('what cannot be saved', () => {
  test.each(['', '0', '101', 'abc'])('level "%s" gives an error and saves nothing', async (level) => {
    const { result, submit, open } = await setup();
    await open();
    act(() => result.current.setLevelInput(level));
    await submit();
    expect(result.current.error).toBe('Level must be between 1 and 100');
    expect(addPokemon).not.toHaveBeenCalled();
    expect(addRoute).not.toHaveBeenCalled();
  });

  test('no Pokémon gives an error and saves nothing', async () => {
    const { result, submit } = await setup();
    act(() => result.current.handleOpenCatchModal(ROUTE));
    await submit();
    expect(result.current.error).toBe('Please select a Pokemon');
    expect(addPokemon).not.toHaveBeenCalled();
    expect(addRoute).not.toHaveBeenCalled();
  });
});

describe('the full-area question', () => {
  const askedByCatch = async () => {
    const flow = await setup();
    await flow.open(SUB);
    await flow.submit();
    expect(flow.result.current.showLogFullAreaModal).toBe(true);
    expect(flow.result.current.pendingRouteAction).toMatchObject({ route: SUB, parentRoute: PARENT, action: 'submitCatch' });
    expect(addPokemon).not.toHaveBeenCalled(); // nothing is saved until they answer
    expect(addRoute).not.toHaveBeenCalled();
    return flow;
  };

  test.each([true, false])('answering a catch with whole area = %s saves both once', async (whole) => {
    const { result } = await askedByCatch();
    await act(() => result.current.resolvePendingRoute(whole));
    expect(addPokemon).toHaveBeenCalledTimes(1);
    expect(addRoute).toHaveBeenCalledTimes(1);
    expect(addRoute).toHaveBeenCalledWith(RUN, SUB, whole);
    expect(result.current.pendingRouteAction).toBeNull();
    expect(result.current.showLogFullAreaModal).toBe(false);
    expect(result.current.showCatchModal).toBe(false);
  });

  test('is not asked when the parent is already logged', async () => {
    logged = [PARENT];
    const { result, submit, open } = await setup();
    await waitFor(() => expect(result.current.encounteredRoutes).toEqual([PARENT]));
    await open(SUB);
    await submit();
    expect(result.current.pendingRouteAction).toBeNull();
    expect(addPokemon).toHaveBeenCalledTimes(1);
    expect(addRoute).toHaveBeenCalledWith(RUN, SUB, false);
  });

  test('is skipped when the parent cannot be looked up', async () => {
    vi.mocked(routeService.getParentRoute).mockRejectedValue(refused('down'));
    const { result, submit, open } = await setup();
    await open(SUB);
    await submit();
    expect(result.current.pendingRouteAction).toBeNull();
    expect(addPokemon).toHaveBeenCalledTimes(1);
    expect(addRoute).toHaveBeenCalledTimes(1);
  });
});

describe('mark as seen', () => {
  test('logs the route once and no Pokémon', async () => {
    const { result } = await setup();
    await act(() => result.current.handleMarkAsSeen(ROUTE));
    expect(addRoute).toHaveBeenCalledTimes(1);
    expect(addRoute).toHaveBeenCalledWith(RUN, ROUTE, false);
    expect(addPokemon).not.toHaveBeenCalled();
  });

  test('reports a failure', async () => {
    addRoute.mockRejectedValue(refused('Route is locked'));
    const { result } = await setup();
    await act(() => result.current.handleMarkAsSeen(ROUTE));
    expect(result.current.seenError).toEqual({ route: ROUTE, message: 'Route is locked' });
  });

  test.each([true, false])('a sub-area asks first, then logs with whole area = %s', async (whole) => {
    const { result } = await setup();
    await act(() => result.current.handleMarkAsSeen(SUB));
    expect(result.current.pendingRouteAction).toMatchObject({ route: SUB, parentRoute: PARENT, action: 'markAsSeen' });
    expect(addRoute).not.toHaveBeenCalled();
    await act(() => result.current.resolvePendingRoute(whole));
    expect(addRoute).toHaveBeenCalledTimes(1);
    expect(addRoute).toHaveBeenCalledWith(RUN, SUB, whole);
    expect(addPokemon).not.toHaveBeenCalled();
  });
});
