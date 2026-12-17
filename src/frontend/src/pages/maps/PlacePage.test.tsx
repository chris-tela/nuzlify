import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PlacePage } from './PlacePage';
import { fixtureFetch, fixtureMapFile } from '../../features/publicMaps/testMapFile';
import { fixtureSnapshot } from '../../features/publicMaps/fixture';

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/maps/:mapId/:placeSlug" element={<PlacePage />} />
          <Route path="/maps/:mapId" element={<p>map page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(fixtureFetch));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const table = async (name: RegExp | string) => screen.findByRole('table', { name });

describe('PlacePage', () => {
  test('heading, title and a row with its levels and rate', async () => {
    renderAt('/maps/heartgold-soulsilver/johto-route-29');
    expect(await screen.findByRole('heading', { level: 1, name: 'Route 29' })).toBeInTheDocument();
    expect(document.title).toBe('Route 29 – HeartGold & SoulSilver Nuzlocke Encounters | Nuzlify');
    const t = await table(/Route 29/);
    const pidgeotto = within(t).getAllByRole('row').find((r) => within(r).queryByText('pidgeotto'))!;
    expect(within(pidgeotto).getByText('Lv. 7-9')).toBeInTheDocument();
    expect(within(pidgeotto).getByText('85%')).toBeInTheDocument();
    expect(within(pidgeotto).getByText('HeartGold only')).toBeInTheDocument();
  });

  test('the version switch swaps the rows', async () => {
    renderAt('/maps/heartgold-soulsilver/johto-route-29');
    await table(/Route 29/);
    fireEvent.click(screen.getByRole('button', { name: 'SoulSilver' }));
    const t = await table(/Route 29/);
    expect(within(t).queryByText('pidgeotto')).toBeNull();
    expect(within(t).getByText('hoothoot')).toBeInTheDocument();
  });

  test('a norates game hides the rate column', async () => {
    const snap = { ...fixtureSnapshot, norates: true };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => (url === '/map-data/heartgold-soulsilver.json' ? json(snap) : fixtureFetch(url))),
    );
    renderAt('/maps/heartgold-soulsilver/johto-route-29');
    const t = await table(/Route 29/);
    expect(within(t).queryByRole('columnheader', { name: 'Rate' })).toBeNull();
    expect(within(t).queryByText('85%')).toBeNull();
  });

  test('no Nuzlocke rules or first-encounter odds on a public page', async () => {
    renderAt('/maps/heartgold-soulsilver/johto-route-29');
    await table(/Route 29/);
    expect(screen.queryByText(/dupes/i)).toBeNull();
    expect(screen.queryByText(/first encounter/i)).toBeNull();
  });

  test('the way back to the map sits above the heading', async () => {
    renderAt('/maps/heartgold-soulsilver/johto-route-29');
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Route 29' });
    const back = screen.getAllByRole('link', { name: 'Back to the HeartGold & SoulSilver map' })[0];
    expect(back).toHaveAttribute('href', '/maps/heartgold-soulsilver');
    expect(back.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('previous and next places with pages, and the way back to the map', async () => {
    renderAt('/maps/heartgold-soulsilver/johto-route-29');
    const story = await screen.findByRole('navigation', { name: 'Story order' });
    // New Bark Town and Cherrygrove City have no page; Dark Cave is the next place that does
    expect(within(story).queryByRole('link', { name: /Previous/ })).toBeNull();
    expect(within(story).getByRole('link', { name: /Next: Dark Cave/ })).toHaveAttribute('href', '/maps/heartgold-soulsilver/dark-cave');
    expect(within(story).getByRole('link', { name: 'Back to the HeartGold & SoulSilver map' })).toHaveAttribute(
      'href',
      '/maps/heartgold-soulsilver',
    );
  });

  test('a place with floors shows a table per area', async () => {
    renderAt('/maps/heartgold-soulsilver/dark-cave');
    expect(await table('Dark Cave B1F')).toBeInTheDocument();
    const story = screen.getByRole('navigation', { name: 'Story order' });
    expect(within(story).getByRole('link', { name: /Previous: Route 29/ })).toBeInTheDocument();
  });

  test('logging asks about making an account; the CTA still goes to sign-in', async () => {
    renderAt('/maps/heartgold-soulsilver/johto-route-29');
    const t = await table(/Route 29/);
    expect(within(t).queryByRole('columnheader', { name: 'Log' })).toBeNull();
    fireEvent.click(within(t).getAllByRole('button', { name: 'Log pidgey' })[0]);
    const dialog = screen.getByRole('dialog', { name: /Log pidgey/i });
    expect(within(dialog).getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe(
      '/login?mode=register&from=%2Fgame-files%3Fgame%3Dheartgold',
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: 'Log Pokémon' })[0]);
    expect(screen.getByRole('dialog', { name: /Log Pokémon/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Track your run' }).getAttribute('href')).toBe('/login');
  });

  test('the small map highlights the place', async () => {
    const { container } = renderAt('/maps/heartgold-soulsilver/johto-route-29');
    await table(/Route 29/);
    await screen.findByRole('region', { name: 'On the map' });
    expect(container.querySelector('g.loc[data-key="Route 29"]')?.getAttribute('aria-pressed')).toBe('true');
  });

  test('scrolling over the small map scrolls the page, even zoomed in', async () => {
    const { container } = renderAt('/maps/heartgold-soulsilver/johto-route-29');
    await screen.findByRole('region', { name: 'On the map' });
    const svg = container.querySelector('.public-place-minimap svg') as SVGSVGElement;
    fireEvent.wheel(svg, { deltaY: -200, ctrlKey: true });
    expect(svg.style.touchAction).toBe('pan-y');
    const e = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
    svg.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });

  test.each(['nowhere', 'cherrygrove-city'])('%s (unknown, or no wild Pokémon) is a 404', async (slug) => {
    renderAt(`/maps/heartgold-soulsilver/${slug}`);
    expect(await screen.findByRole('heading', { name: '404' })).toBeInTheDocument();
  });

  test('an unknown map is a 404', async () => {
    renderAt('/maps/not-a-map/johto-route-29');
    expect(await screen.findByRole('heading', { name: '404' })).toBeInTheDocument();
  });
});

// keep the fixture honest: the map file draws the places the tests click
test('fixture map draws Route 29', () => {
  expect(fixtureMapFile.regions[0].nodes.some((n) => n.key === 'Route 29')).toBe(true);
});
