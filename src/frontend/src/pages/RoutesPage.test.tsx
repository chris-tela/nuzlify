import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RoutesPage } from './RoutesPage';

type Owned = { id: number; name: string; caught_on: string };

const enc = (name: string, min: number, max: number) => [
  { name },
  { min_level: min },
  { max_level: max },
  { game_name: 'platinum' },
  { region_name: 'sinnoh' },
  [{ method: 'walk', rates: { morning: 30 }, special: false }],
];
const ENCOUNTERS: Record<string, unknown[]> = {
  'sinnoh-route-201': [enc('starly', 2, 4), enc('bidoof', 2, 3)],
  'mt-coronet-1f': [enc('zubat', 18, 20)],
};
const INFO: Record<string, { poke_id: number; name: string; abilities: string[]; types: string[] }> = {
  starly: { poke_id: 396, name: 'starly', abilities: ['keen-eye'], types: ['normal', 'flying'] },
  bidoof: { poke_id: 399, name: 'bidoof', abilities: ['simple'], types: ['normal'] },
  zubat: { poke_id: 41, name: 'zubat', abilities: ['inner-focus'], types: ['poison', 'flying'] },
  pikachu: { poke_id: 25, name: 'pikachu', abilities: ['static'], types: ['electric'] },
};

const page = vi.hoisted(() => ({
  gameFile: { id: 1, game_name: 'platinum' } as { id: number; game_name: string } | null,
  upcoming: ['sinnoh-route-201'] as string[],
  progress: [] as string[],
  owned: [] as Owned[],
  families: [] as string[],
  derived: {} as Record<string, string[]>,
  addPokemon: vi.fn(),
  addProgress: vi.fn(),
  getParentRoute: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@nuzlify/shared/hooks/useGameFile', () => ({ useGameFile: () => ({ currentGameFile: page.gameFile }) }));
vi.mock('@nuzlify/shared/hooks/useVersions', () => ({ useVersion: () => ({ data: { version_id: 9, generation_id: 4 } }) }));
vi.mock('@nuzlify/shared/services/routeService', () => ({ getParentRoute: page.getParentRoute }));
vi.mock('@nuzlify/shared/hooks/useRoutes', () => ({
  useUpcomingRoutes: () => ({ data: page.upcoming, isLoading: false }),
  useRouteProgress: () => ({ data: page.progress, isLoading: false }),
  useRouteEncounters: (route: string | null) =>
    route
      ? { data: { route, data: ENCOUNTERS[route] ?? [] }, isLoading: false, fetchStatus: 'idle' }
      : { data: undefined, isLoading: false, fetchStatus: 'idle' },
  useAddRouteProgress: () => ({ mutateAsync: page.addProgress, isPending: false }),
  useAddPokemonFromRoute: () => ({ mutateAsync: page.addPokemon, isPending: false }),
  useDerivedRoutes: (_id: number | null, route: string | null) => ({ data: (route && page.derived[route]) || [] }),
  usePokemonRouteIndex: () => ({ data: undefined, isLoading: false, isError: false }),
}));
vi.mock('@nuzlify/shared/hooks/usePokemon', () => ({
  usePokemon: () => ({ data: page.owned }),
  useOwnedEvolutionFamilies: () => ({ data: page.families }),
  useOwnedFamilyMap: () => ({ data: undefined }),
  usePokemonInfoByName: (name: string | null) => ({ data: name ? INFO[name.toLowerCase()] : undefined }),
  useSearchPokemon: (q: string | null) => ({
    data: q ? Object.values(INFO).filter((p) => p.name.startsWith(q.toLowerCase())) : [],
    isLoading: false,
  }),
}));
vi.mock('../features/routeMap/RouteMapView', () => ({
  default: () => <div data-testid="route-map-view">map</div>,
}));

beforeEach(() => {
  page.gameFile = { id: 1, game_name: 'platinum' };
  page.upcoming = ['sinnoh-route-201'];
  page.progress = [];
  page.owned = [];
  page.families = [];
  page.derived = {};
  page.addPokemon.mockReset().mockResolvedValue({});
  page.addProgress.mockReset().mockResolvedValue({});
  page.getParentRoute.mockReset().mockResolvedValue({ parent_route: null, is_derived: false });
  localStorage.clear();
  // cards fetch once they scroll into view: report every card as visible
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private cb: (e: { isIntersecting: boolean }[]) => void;
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
        this.cb = cb;
      }
      observe() {
        this.cb([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const catchModal = () => screen.getByRole('button', { name: 'Add Pokemon' }).closest('form')!;
const submitCatch = () => fireEvent.click(screen.getByRole('button', { name: 'Add Pokemon' }));

describe('Routes page view switch', () => {
  test('games without a map get no Map control', () => {
    page.gameFile = { id: 1, game_name: 'brilliant-diamond' };
    render(<RoutesPage />);
    expect(screen.queryByRole('button', { name: 'Map' })).toBeNull();
    expect(screen.getByPlaceholderText('Search routes...')).toBeTruthy();
  });

  test('Map shows the map and the choice is remembered', async () => {
    render(<RoutesPage />);
    expect(screen.getByRole('button', { name: 'List' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Map' }));
    expect(await screen.findByTestId('route-map-view')).toBeTruthy();
    expect(screen.queryByPlaceholderText('Search routes...')).toBeNull();
    expect(localStorage.getItem('nuzlify.routes.view')).toBe('map');
    cleanup();
    render(<RoutesPage />);
    expect(await screen.findByTestId('route-map-view')).toBeTruthy();
  });

  test('the title sits between Back to Dashboard and Icon Legend', () => {
    render(<RoutesPage />);
    const bar = screen.getByRole('heading', { level: 1, name: 'Routes' }).parentElement!;
    expect(bar.className).toContain('routes-header-bar');
    const kids = [...bar.children].map((c) => c.textContent);
    expect(kids[0]).toMatch(/Back to\s+Dashboard/);
    expect(kids[1]).toBe('Routes');
    expect(kids[2]).toMatch(/Icon Legend/);
  });

  test('Map carries a New tag until the map has been opened once', () => {
    render(<RoutesPage />);
    const map = screen.getByRole('button', { name: 'Map' });
    expect(map.textContent).toMatch(/New/);
    fireEvent.click(map);
    fireEvent.click(screen.getByRole('button', { name: 'List' }));
    expect(screen.getByRole('button', { name: 'Map' }).textContent).not.toMatch(/New/);
    cleanup();
    render(<RoutesPage />);
    expect(screen.getByRole('button', { name: 'Map' }).textContent).not.toMatch(/New/);
  });

  test('a stored map choice falls back to the list for a game without a map', () => {
    localStorage.setItem('nuzlify.routes.view', 'map');
    page.gameFile = { id: 1, game_name: 'brilliant-diamond' };
    render(<RoutesPage />);
    expect(screen.queryByTestId('route-map-view')).toBeNull();
    expect(screen.getByPlaceholderText('Search routes...')).toBeTruthy();
  });
});

// Characterization: these pin the list's current catch flow so the shared catch flow (Task 7) can't drift from it.
describe('Routes list catch flow', () => {
  test('catching on a normal route adds the Pokémon, then logs the route', async () => {
    render(<RoutesPage />);
    fireEvent.click(screen.getByText('starly'));
    fireEvent.change(within(catchModal()).getByLabelText(/Nickname/), { target: { value: 'Bob' } });
    submitCatch();
    await waitFor(() => expect(page.addProgress).toHaveBeenCalled());
    expect(page.addPokemon).toHaveBeenCalledWith({
      routeName: 'sinnoh-route-201',
      pokemon: expect.objectContaining({ poke_id: 396, nickname: 'Bob', level: 2, status: 'Party' }),
      allowOffRoute: false,
      pokemonName: 'starly',
    });
    expect(page.addProgress).toHaveBeenCalledWith({ route: 'sinnoh-route-201', includeParent: false });
    expect(page.addPokemon.mock.invocationCallOrder[0]).toBeLessThan(page.addProgress.mock.invocationCallOrder[0]);
  });

  test('a revisited route with a catch on it is blocked', () => {
    page.progress = ['sinnoh-route-201'];
    page.owned = [{ id: 1, name: 'starly', caught_on: 'sinnoh-route-201' }];
    render(<RoutesPage />);
    expect(screen.getByText('Already Caught')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Log Encounter' })).toBeNull();
  });

  test('dupes clause: a species from an owned family shows Owned and does nothing on click', () => {
    page.families = ['starly', 'staravia'];
    render(<RoutesPage />);
    expect(screen.getByText('Owned')).toBeTruthy();
    fireEvent.click(screen.getByText('starly'));
    expect(screen.queryByRole('heading', { name: /^Log Encounter - / })).toBeNull();
  });

  test('a Pokémon caught off the route table goes through with allowOffRoute', async () => {
    render(<RoutesPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Log Encounter' }));
    fireEvent.click(screen.getByRole('button', { name: /Catch a Pokémon not on this route/ }));
    const search = screen.getByPlaceholderText('Search any Pokémon, e.g. Pikachu');
    fireEvent.change(search, { target: { value: 'pika' } });
    fireEvent.focus(search);
    fireEvent.click(await within(catchModal()).findByText('pikachu'));
    submitCatch();
    await waitFor(() => expect(page.addProgress).toHaveBeenCalled());
    expect(page.addPokemon).toHaveBeenCalledWith(
      expect.objectContaining({ routeName: 'sinnoh-route-201', allowOffRoute: true, pokemonName: 'pikachu' }),
    );
    expect(page.addPokemon.mock.calls[0][0].pokemon).toEqual(expect.objectContaining({ poke_id: 25 }));
  });

  test('Mark as Seen on a normal route logs just that route', async () => {
    render(<RoutesPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Seen' }));
    await waitFor(() => expect(page.addProgress).toHaveBeenCalledWith({ route: 'sinnoh-route-201', includeParent: false }));
    expect(page.addPokemon).not.toHaveBeenCalled();
  });

  describe('a sub-area whose parent isn’t logged asks whether to log the full area', () => {
    const catchOnFloor = async () => {
      page.upcoming = ['mt-coronet'];
      page.derived = { 'mt-coronet': ['mt-coronet-1f'] };
      page.getParentRoute.mockResolvedValue({ parent_route: 'mt-coronet', is_derived: true });
      render(<RoutesPage />);
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'mt-coronet-1f' } });
      fireEvent.click(screen.getByRole('button', { name: 'Log Encounter' }));
      fireEvent.change(within(catchModal()).getByLabelText(/Pokemon \*/), { target: { value: 'zubat' } });
      submitCatch();
      await screen.findByRole('button', { name: 'Log Full Area' });
      expect(page.getParentRoute).toHaveBeenCalledWith(1, 'mt-coronet-1f');
      expect(page.addPokemon).not.toHaveBeenCalled();
    };
    const zubatCall = {
      routeName: 'mt-coronet-1f',
      pokemon: expect.objectContaining({ poke_id: 41, level: 18 }),
      allowOffRoute: false,
      pokemonName: 'zubat',
    };

    test('Log Full Area adds the Pokémon, then logs the floor with its parent', async () => {
      await catchOnFloor();
      fireEvent.click(screen.getByRole('button', { name: 'Log Full Area' }));
      await waitFor(() => expect(page.addProgress).toHaveBeenCalled());
      expect(page.addPokemon).toHaveBeenCalledWith(zubatCall);
      expect(page.addProgress).toHaveBeenCalledWith({ route: 'mt-coronet-1f', includeParent: true });
      expect(page.addPokemon.mock.invocationCallOrder[0]).toBeLessThan(page.addProgress.mock.invocationCallOrder[0]);
    });

    test('Log Derived Route Only adds the Pokémon, then logs just the floor', async () => {
      await catchOnFloor();
      fireEvent.click(screen.getByRole('button', { name: 'Log Derived Route Only' }));
      await waitFor(() => expect(page.addProgress).toHaveBeenCalled());
      expect(page.addPokemon).toHaveBeenCalledWith(zubatCall);
      expect(page.addProgress).toHaveBeenCalledWith({ route: 'mt-coronet-1f', includeParent: false });
    });
  });
});

describe('review follow-ups', () => {
  test('a failed Mark as Seen shows the reason under that card', async () => {
    page.addProgress.mockRejectedValue({ response: { data: { detail: 'Route not in upcoming routes' } } });
    render(<RoutesPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Seen' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Route not in upcoming routes');
    expect(alert.closest('.card')!.textContent).toMatch(/Route 201/);
  });

  test('catching on a floor whose area is already logged keeps the Pokémon name (offline sprite)', async () => {
    page.upcoming = ['mt-coronet'];
    page.progress = ['mt-coronet'];
    page.upcoming = ['mt-coronet', 'mt-coronet'];
    page.derived = { 'mt-coronet': ['mt-coronet-1f'] };
    page.getParentRoute.mockResolvedValue({ parent_route: 'mt-coronet', is_derived: true });
    render(<RoutesPage />);
    const combo = screen.getAllByRole('combobox')[0];
    fireEvent.change(combo, { target: { value: 'mt-coronet-1f' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Log Encounter' })[0]);
    fireEvent.change(within(catchModal()).getByLabelText(/Pokemon \*/), { target: { value: 'zubat' } });
    submitCatch();
    await waitFor(() => expect(page.addPokemon).toHaveBeenCalled());
    expect(page.addPokemon).toHaveBeenCalledWith(expect.objectContaining({ routeName: 'mt-coronet-1f', pokemonName: 'zubat' }));
  });
});

describe('second review: the New tag', () => {
  test('someone who already used the map never sees New again, even after switching to List', () => {
    localStorage.setItem('nuzlify.routes.view', 'map');
    render(<RoutesPage />);
    fireEvent.click(screen.getByRole('button', { name: 'List' }));
    cleanup();
    render(<RoutesPage />);
    expect(screen.getByRole('button', { name: 'Map' }).textContent).not.toMatch(/New/);
  });

  test('screen readers hear that the map is new', () => {
    render(<RoutesPage />);
    const map = screen.getByRole('button', { name: 'Map' });
    const desc = map.getAttribute('aria-describedby');
    expect(desc && document.getElementById(desc)?.textContent).toMatch(/new/i);
  });
});

describe('phone header', () => {
  test('Back keeps its full name but can drop "Back to" on narrow phones so it fits its button', () => {
    render(<RoutesPage />);
    const back = screen.getByRole('button', { name: 'Back to Dashboard' });
    expect(back.querySelector('.routes-back-long')?.textContent).toBe('Back to ');
  });
});
