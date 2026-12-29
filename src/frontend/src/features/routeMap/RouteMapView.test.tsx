import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { RouteMapFile } from './types';
import RouteMapView from './RouteMapView';
import { withDerived } from './status';

const fixture: RouteMapFile = {
  mapId: 'platinum',
  name: 'Platinum',
  norates: false,
  regions: [
    {
      id: 'sinnoh',
      label: 'Sinnoh',
      viewBox: { x: 0, y: 0, w: 20, h: 10 },
      static: { base: [], casing: [], routes: [], joins: [], towns: [], spots: [] },
      nodes: [
        { key: 'Twinleaf Town', type: 'town', label: 'Twinleaf Town', x: 1, y: 1, w: 2, h: 2 },
        { key: 'Route 201', type: 'route', label: 'Route 201', lines: [[[3, 2], [8, 2]]] },
        { key: 'Lake Verity', type: 'spot', label: 'Lake Verity', x: 5, y: 5, spotKind: 'lake' },
        { key: 'Mt. Coronet', type: 'spot', label: 'Mt. Coronet', x: 9, y: 5, spotKind: 'cave' },
      ],
      match: {
        'twinleaf town': { nodes: ['Twinleaf Town'], sub: false },
        'sinnoh route 201': { nodes: ['Route 201'], sub: false },
        'lake verity': { nodes: ['Lake Verity'], sub: false },
        'mt coronet': { nodes: ['Mt. Coronet'], sub: false },
        'twinleaf pond': { nodes: ['Twinleaf Town'], sub: true },
      },
      unplaced: [],
    },
  ],
};

const state = vi.hoisted(() => ({
  progress: [] as string[],
  owned: [] as { id: number; name: string; caught_on: string }[],
  families: [] as string[],
  upcoming: [] as string[],
  routes: [] as string[],
  index: undefined as Record<string, string[]> | undefined,
  indexFetching: false,
  parentLookupFails: false,
}));

vi.mock('@nuzlify/shared/hooks/useRoutes', () => ({
  useRoutes: () => ({ data: state.routes }),
  useRouteProgress: () => ({ data: state.progress }),
  useUpcomingRoutes: () => ({ data: state.upcoming }),
  usePokemonRouteIndex: () =>
    state.indexFetching
      ? { data: undefined, isPending: true, fetchStatus: 'fetching' }
      : { data: state.index, isPending: false, fetchStatus: 'idle' },
  useRouteEncounters: (route: string | null) => ({
    data: { data: route === 'sinnoh-route-201' ? [[{ name: 'starly' }, { min_level: 2 }, { max_level: 4 }, {}, {}, [{ method: 'walk', rates: { default: 50 }, special: false }]], [{ name: 'bidoof' }, { min_level: 2 }, { max_level: 3 }, {}, {}, [{ method: 'walk', rates: { default: 50 }, special: false }]]] : [] },
    isLoading: false,
    fetchStatus: 'idle',
  }),
  useDerivedRoutes: (_id: number, route: string) => ({ data: route === 'mt-coronet' ? ['mt-coronet-1f', 'mt-coronet-2f'] : [] }),
}));
vi.mock('@nuzlify/shared/hooks/usePokemon', () => ({
  usePokemon: () => ({ data: state.owned }),
  useOwnedEvolutionFamilies: () => ({ data: state.families }),
}));
vi.mock('@nuzlify/shared/services/routeService', () => ({
  getParentRoute: async (_id: number, name: string) => {
    if (state.parentLookupFails) throw new Error('Network Error');
    return name.startsWith('mt-coronet-') ? { parent_route: 'mt-coronet', is_derived: true } : { parent_route: null, is_derived: false };
  },
}));

const wrap = (ui: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

// jsdom has no scrollIntoView
const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
  state.progress = ['twinleaf-town', 'sinnoh-route-201', 'lake-verity'];
  state.owned = [{ id: 1, name: 'starly', caught_on: 'sinnoh-route-201' }];
  state.families = ['starly', 'staravia'];
  state.upcoming = ['twinleaf-town', 'sinnoh-route-201', 'lake-verity', 'mt-coronet'];
  state.routes = ['twinleaf-town', 'sinnoh-route-201', 'lake-verity', 'mt-coronet'];
  state.index = { 'sinnoh-route-201': ['starly'], 'lake-verity': ['psyduck'], 'mt-coronet': ['zubat'] };
  state.indexFetching = false;
  state.parentLookupFails = false;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/route-maps/platinum.json'
        ? new Response(JSON.stringify(fixture), { status: 200 })
        : new Response('not found', { status: 404 }),
    ),
  );
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
  vi.unstubAllGlobals();
});


// places with floors or sub-areas show one at a time, picked from a dropdown
const pickArea = (scope: HTMLElement, value: string) =>
  fireEvent.change(within(scope).getByRole('combobox', { name: 'Area' }), { target: { value } });
const areaOptions = (scope: HTMLElement) =>
  within(within(scope).getByRole('combobox', { name: 'Area' }))
    .getAllByRole('option')
    .map((o) => o.textContent);

const place = (c: HTMLElement, key: string) => c.querySelector(`g.loc[role="button"][data-key="${key}"]`)!;

describe('RouteMapView', () => {
  test('places are coloured from progress: caught, missed, seen, unlogged', async () => {
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Route 201')).toBeTruthy());
    expect(place(container, 'Route 201').getAttribute('data-status')).toBe('caught');
    expect(place(container, 'Lake Verity').getAttribute('data-status')).toBe('missed');
    expect(place(container, 'Twinleaf Town').getAttribute('data-status')).toBe('seen');
    expect(place(container, 'Mt. Coronet').getAttribute('data-status')).toBe('unlogged');
  });

  test('a catch on a derived route (cave floor) lights its parent place', async () => {
    state.owned = [{ id: 2, name: 'zubat', caught_on: 'mt-coronet-1f' }];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Mt. Coronet')?.getAttribute('data-status')).toBe('caught'));
  });

  test('floors list in the server order, even the one caught on', async () => {
    state.owned = [{ id: 2, name: 'zubat', caught_on: 'mt-coronet-1f' }];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Mt. Coronet')?.getAttribute('data-status')).toBe('caught'));
    const list = screen.getByRole('list', { name: 'Other places' });
    fireEvent.click(within(list).getByRole('button', { name: /Mt\. Coronet/ }));
    const panel = screen.getByRole('complementary', { name: 'Mt. Coronet' });
    expect(areaOptions(panel)).toEqual(['Mt Coronet · Not logged', 'Mt Coronet 1F · Caught', 'Mt Coronet 2F · Not logged']);
  });

  test('towns are numbered in story order', async () => {
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Twinleaf Town')).toBeTruthy());
    expect(place(container, 'Twinleaf Town').querySelector('.town-num')!.textContent).toBe('1');
  });

  test('clicking a list row selects the place and opens the panel', async () => {
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    const list = await screen.findByRole('list', { name: 'Other places' });
    fireEvent.click(within(list).getByRole('button', { name: /Lake Verity/ }));
    expect(place(container, 'Lake Verity').classList.contains('is-selected')).toBe(true);
    const panel = screen.getByRole('complementary', { name: 'Lake Verity' });
    expect(within(panel).getByRole('heading', { level: 3, name: 'Lake Verity' })).toBeTruthy();
  });

  test('picking from the list brings an off-screen map back into view', async () => {
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    const list = await screen.findByRole('list', { name: 'Other places' });
    fireEvent.click(within(list).getByRole('button', { name: /Lake Verity/ }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  test('status filter chips show counts and dim other places', async () => {
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    const chip = await screen.findByRole('button', { name: /Missed 1/ });
    fireEvent.click(chip);
    expect(container.querySelector('svg.route-map-svg')!.getAttribute('data-focus')).toBe('missed');
    expect(chip.getAttribute('aria-pressed')).toBe('true');
  });

  test('a missing map file shows an error, not a blank page', async () => {
    wrap(<RouteMapView gameFileId={1} gameName="emerald" versionId={9} />);
    expect(await screen.findByText(/couldn’t load the map/i)).toBeTruthy();
  });
});

describe('withDerived', () => {
  test('adds logged derived routes to their parent place', () => {
    const parents = new Map([['mt-coronet-1f', 'mt-coronet']]);
    expect(withDerived({ slugs: ['mt-coronet'], subSlugs: [], first: 3 }, parents)).toEqual({
      slugs: ['mt-coronet'],
      subSlugs: ['mt-coronet-1f'],
      first: 3,
    });
  });
});

describe('catching from the map', () => {
  const flow = () => ({ openCatch: vi.fn(), markAsSeen: vi.fn(async () => {}) });
  const openRoute201 = async () => {
    const list = await screen.findByRole('list', { name: 'Routes' });
    fireEvent.click(within(list).getByRole('button', { name: /Route 201/ }));
    return screen.getByRole('complementary', { name: 'Route 201' });
  };

  test('tapping a catchable row opens the shared catch form for that route', async () => {
    state.progress = [];
    state.owned = [];
    state.families = [];
    const catchFlow = flow();
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} catchFlow={catchFlow} />);
    const panel = await openRoute201();
    fireEvent.click(within(panel).getByRole('button', { name: 'Catch starly' }));
    expect(catchFlow.openCatch).toHaveBeenCalledWith('sinnoh-route-201', 'starly');
    fireEvent.click(within(panel).getByRole('button', { name: 'Mark as Seen' }));
    expect(catchFlow.markAsSeen).toHaveBeenCalledWith('sinnoh-route-201');
  });

  test('the dupes clause greys owned families, as on the list', async () => {
    state.progress = [];
    state.owned = [{ id: 1, name: 'staravia', caught_on: 'sinnoh-route-204' }];
    const panel = await (async () => {
      wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} catchFlow={flow()} />);
      return openRoute201();
    })();
    expect(within(panel).getByText('starly').closest('li')!.getAttribute('aria-disabled')).toBe('true');
    expect(within(panel).getByRole('button', { name: 'Catch bidoof' })).toBeTruthy();
  });

  test('an offline (optimistic) catch recolours the place straight away', async () => {
    state.progress = [];
    state.owned = [];
    const client = new QueryClient();
    const ui = (
      <QueryClientProvider client={client}>
        <RouteMapView gameFileId={1} gameName="platinum" versionId={9} catchFlow={flow()} />
      </QueryClientProvider>
    );
    const { container, rerender } = render(ui);
    await waitFor(() => expect(place(container, 'Route 201')?.getAttribute('data-status')).toBe('unlogged'));
    state.owned = [{ id: -1, name: 'starly', caught_on: 'sinnoh-route-201' }];
    rerender(
      <QueryClientProvider client={client}>
        <RouteMapView gameFileId={1} gameName="platinum" versionId={9} catchFlow={flow()} />
      </QueryClientProvider>,
    );
    expect(place(container, 'Route 201').getAttribute('data-status')).toBe('caught');
  });
});

describe('only places the list still offers can be logged', () => {
  const flow = () => ({ openCatch: vi.fn(), markAsSeen: vi.fn(async () => {}) });
  const open = async (name: RegExp, label: string) => {
    const lists = await screen.findAllByRole('list');
    const btn = lists.flatMap((l) => within(l).queryAllByRole('button', { name })).at(0)!;
    fireEvent.click(btn);
    return screen.getByRole('complementary', { name: label });
  };

  test('a route already marked as seen (Missed) has no Catch or Mark as Seen, like an Encountered card', async () => {
    state.progress = ['sinnoh-route-201'];
    state.upcoming = ['twinleaf-town', 'lake-verity', 'mt-coronet'];
    state.owned = [];
    state.families = [];
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} catchFlow={flow()} />);
    const panel = await open(/Route 201/, 'Route 201');
    expect(within(panel).queryByRole('button', { name: /^Catch / })).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Mark as Seen' })).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Log Pokémon' })).toBeNull();
  });

  test('a revisit (still upcoming though logged once) stays catchable', async () => {
    state.progress = ['sinnoh-route-201'];
    state.upcoming = ['sinnoh-route-201', 'mt-coronet'];
    state.owned = [];
    state.families = [];
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} catchFlow={flow()} />);
    const panel = await open(/Route 201/, 'Route 201');
    expect(within(panel).getByRole('button', { name: 'Catch starly' })).toBeTruthy();
    expect(within(panel).getByRole('button', { name: 'Mark as Seen' })).toBeTruthy();
  });

  test('a logged floor is closed while an unlogged floor stays open', async () => {
    state.progress = ['mt-coronet-1f'];
    state.owned = [];
    state.families = [];
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} catchFlow={flow()} />);
    const panel = await open(/Coronet/, 'Mt. Coronet');
    pickArea(panel, 'mt-coronet-1f');
    const floor1 = within(panel).getByRole('region', { name: 'Mt Coronet 1F' });
    expect(within(floor1).queryByRole('button', { name: 'Mark as Seen' })).toBeNull();
    pickArea(panel, 'mt-coronet-2f');
    const floor2 = within(panel).getByRole('region', { name: 'Mt Coronet 2F' });
    expect(within(floor2).getByRole('button', { name: 'Mark as Seen' })).toBeTruthy();
  });
});

describe('offline', () => {
  afterEach(() => onlineManager.setOnline(true));

  test('a map file that cannot be fetched offline shows the fallback message, not an endless spinner', async () => {
    onlineManager.setOnline(false);
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    expect(await screen.findByText(/Couldn.t load the map/)).toBeTruthy();
  });
});

describe('review follow-ups', () => {
  const flow = () => ({ openCatch: vi.fn(), markAsSeen: vi.fn(async () => {}) });
  const openFromList = async (name: RegExp, label: string) => {
    const lists = await screen.findAllByRole('list');
    const btn = lists.flatMap((l) => within(l).queryAllByRole('button', { name })).at(0)!;
    btn.focus();
    fireEvent.click(btn);
    return { btn, panel: screen.getByRole('complementary', { name: label }) };
  };

  test('hack games: display-name locations match lowercased caught_on at the map level', async () => {
    state.routes = ['Twinleaf Town', 'Sinnoh Route 201', 'Lake Verity', 'Mt Coronet'];
    state.progress = ['twinleaf town', 'sinnoh route 201'];
    state.owned = [{ id: 1, name: 'starly', caught_on: 'sinnoh route 201' }];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Route 201')?.getAttribute('data-status')).toBe('caught'));
    expect(place(container, 'Twinleaf Town').getAttribute('data-status')).toBe('seen');
  });

  test('statuses wait for the encounter data instead of flashing Seen first', async () => {
    state.indexFetching = true;
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/route-maps/platinum.json'));
    await new Promise((r) => setTimeout(r, 50)); // the map file has arrived; only the encounter data is pending
    expect(screen.getByText('Loading map…')).toBeTruthy();
    expect(container.querySelector('g.loc[data-key="Lake Verity"]')).toBeNull();
  });

  test('offline, a floor catch still lights its parent when the floors were loaded before', async () => {
    state.parentLookupFails = true;
    state.progress = [];
    state.owned = [{ id: -1, name: 'zubat', caught_on: 'mt-coronet-1f' }];
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['derivedRoutes', 1, 'mt-coronet'], ['mt-coronet-1f', 'mt-coronet-2f']);
    const { container } = render(
      <QueryClientProvider client={client}>
        <RouteMapView gameFileId={1} gameName="platinum" versionId={9} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(place(container, 'Mt. Coronet')?.getAttribute('data-status')).toBe('caught'));
  });

  test("a logged area's own section reads Missed when its floors have wild Pokémon, matching the map", async () => {
    state.progress = ['mt-coronet'];
    state.owned = [];
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} catchFlow={flow()} />);
    const { panel } = await openFromList(/Coronet/, 'Mt. Coronet');
    const own = within(panel).getByRole('region', { name: 'Mt Coronet' });
    expect(own.querySelector('.place-status-pill')!.getAttribute('data-status')).toBe('missed');
  });

  test('opening a place moves focus into the panel; Escape closes it and returns focus', async () => {
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    const { btn, panel } = await openFromList(/Route 201/, 'Route 201');
    await waitFor(() => expect(panel.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('complementary', { name: 'Route 201' })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(btn));
  });

  test('Escape with the catch form open leaves the place panel alone', async () => {
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await openFromList(/Route 201/, 'Route 201');
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
    fireEvent.keyDown(window, { key: 'Escape' });
    overlay.remove();
    expect(screen.getByRole('complementary', { name: 'Route 201' })).toBeTruthy();
  });

  test('a failed Mark as Seen shows its message under that section only', async () => {
    state.owned = [];
    state.progress = [];
    wrap(
      <RouteMapView
        gameFileId={1}
        gameName="platinum"
        versionId={9}
        catchFlow={{ ...flow(), seenError: { route: 'mt-coronet-1f', message: 'Route not in upcoming routes' } }}
      />,
    );
    const { panel } = await openFromList(/Coronet/, 'Mt. Coronet');
    pickArea(panel, 'mt-coronet-1f');
    const floor = within(panel).getByRole('region', { name: 'Mt Coronet 1F' });
    expect(within(floor).getByRole('alert').textContent).toBe('Route not in upcoming routes');
    expect(within(panel).getAllByRole('alert')).toHaveLength(1);
  });
});

describe('towns and cities', () => {
  test('a town marked as seen is yellow (Seen) even when it has wild Pokémon, on the map and in its panel', async () => {
    state.index = { ...state.index, 'twinleaf-town': ['magikarp'] };
    state.progress = ['twinleaf-town'];
    state.owned = [];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Twinleaf Town')?.getAttribute('data-status')).toBe('seen'));
    const list = await screen.findByRole('list', { name: 'Towns & cities' });
    fireEvent.click(within(list).getByRole('button', { name: /Twinleaf Town/ }));
    const panel = screen.getByRole('complementary', { name: 'Twinleaf Town' });
    expect(panel.querySelector('.place-status-pill')!.getAttribute('data-status')).toBe('seen');
  });

  test('a route marked as seen with wild Pokémon is still Missed', async () => {
    state.progress = ['lake-verity'];
    state.owned = [];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Lake Verity')?.getAttribute('data-status')).toBe('missed'));
  });
});

describe('panel space', () => {
  test('before a place is picked, the panel space holds a hint (so the map keeps its size when one opens)', async () => {
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    expect(await screen.findByText(/Pick a place on the map or from the list below/)).toBeTruthy();
    const list = await screen.findByRole('list', { name: 'Routes' });
    fireEvent.click(within(list).getByRole('button', { name: /Route 201/ }));
    expect(screen.queryByText(/Pick a place on the map or from the list below/)).toBeNull();
  });
});

describe('next stop', () => {
  test('the first upcoming place on the map gets a NEXT pin, skipping names the map lacks', async () => {
    state.routes = ['twinleaf-town', 'oreburgh-gate-b1f-nowhere', 'sinnoh-route-201', 'lake-verity', 'mt-coronet'];
    state.progress = ['twinleaf-town'];
    state.upcoming = ['oreburgh-gate-b1f-nowhere', 'lake-verity', 'mt-coronet'];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(container.querySelector('.next-pin')).toBeTruthy());
    const pins = container.querySelectorAll('.next-pin');
    expect(pins).toHaveLength(1);
    expect(pins[0].getAttribute('data-key')).toBe('Lake Verity');
    expect(pins[0].textContent).toBe('NEXT');
  });

  test('no pin when nothing upcoming is on the map', async () => {
    state.upcoming = [];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Route 201')).toBeTruthy());
    expect(container.querySelector('.next-pin')).toBeNull();
  });

  test('the key explains the pin; zoom buttons draw their signs as icons', async () => {
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    expect(await screen.findByText('Next in story')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Zoom in' }).querySelector('svg')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Zoom out' }).querySelector('svg')).toBeTruthy();
  });
});

describe('second review', () => {
  const openFromList = (name: RegExp) => {
    const btn = screen.getAllByRole('button', { name }).find((b) => b.closest('.loc-list'))!;
    btn.focus();
    fireEvent.click(btn);
    return btn;
  };

  test('a sub-area inside a town with wild Pokémon still reads Missed; the town itself stays Seen', async () => {
    state.routes = ['twinleaf-town', 'twinleaf-pond', 'sinnoh-route-201', 'lake-verity', 'mt-coronet'];
    state.progress = ['twinleaf-town', 'twinleaf-pond'];
    state.owned = [];
    state.index = { ...state.index, 'twinleaf-town': ['magikarp'], 'twinleaf-pond': ['magikarp'] };
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(place(container, 'Twinleaf Town')?.getAttribute('data-status')).toBe('missed'));
    openFromList(/Twinleaf Town/);
    const panel = screen.getByRole('complementary', { name: 'Twinleaf Town' });
    const pill = (name: string) =>
      within(panel).getByRole('region', { name }).querySelector('.place-status-pill')!.getAttribute('data-status');
    expect(pill('Twinleaf Town')).toBe('seen');
    expect(pill('Twinleaf Pond')).toBe('missed');
  });

  test('NEXT goes after the furthest logged place, skipping towns left behind', async () => {
    state.progress = ['sinnoh-route-201'];
    state.upcoming = ['twinleaf-town', 'lake-verity', 'mt-coronet'];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(container.querySelector('.next-pin')?.getAttribute('data-key')).toBe('Lake Verity'));
  });

  test('NEXT falls back to the first upcoming place when nothing ahead is left', async () => {
    state.progress = ['mt-coronet'];
    state.upcoming = ['twinleaf-town', 'sinnoh-route-201', 'lake-verity'];
    const { container } = wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await waitFor(() => expect(container.querySelector('.next-pin')?.getAttribute('data-key')).toBe('Twinleaf Town'));
  });

  test('the next stop is named in the list for everyone, screen readers included', async () => {
    state.progress = ['twinleaf-town'];
    state.upcoming = ['sinnoh-route-201', 'lake-verity'];
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    const btn = await screen.findByRole('button', { name: /Route 201.*next stop/i });
    expect(btn.querySelector('.loc-next')!.textContent).toBe('Next');
  });

  // the pan itself is checked in a real browser: jsdom has no layout, so the map never zooms here
  test('the next-stop chip switches region and opens the place', async () => {
    const twoRegions: RouteMapFile = {
      ...fixture,
      regions: [
        fixture.regions[0],
        {
          ...fixture.regions[0],
          id: 'north',
          label: 'North',
          nodes: [{ key: 'Snowpoint City', type: 'town', label: 'Snowpoint City', x: 15, y: 2, w: 2, h: 2 }],
          match: { 'snowpoint city': { nodes: ['Snowpoint City'], sub: false } },
        },
      ],
    };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(twoRegions), { status: 200 })));
    state.routes = ['twinleaf-town', 'snowpoint-city'];
    state.progress = ['twinleaf-town'];
    state.upcoming = ['snowpoint-city'];
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    fireEvent.click(await screen.findByRole('button', { name: /Next stop is in North/ }));
    expect(await screen.findByRole('complementary', { name: 'Snowpoint City' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'North' }).getAttribute('aria-pressed')).toBe('true');
  });

  test('closing a panel opened after another returns focus to the place that opened it', async () => {
    wrap(<RouteMapView gameFileId={1} gameName="platinum" versionId={9} />);
    await screen.findByRole('list', { name: 'Routes' });
    openFromList(/Route 201/);
    const lake = openFromList(/Lake Verity/);
    await waitFor(() => expect(screen.getByRole('complementary', { name: 'Lake Verity' }).contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(lake));
  });
});
