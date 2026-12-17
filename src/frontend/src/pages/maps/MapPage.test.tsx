import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MapPage } from './MapPage';
import { fixtureFetch } from '../../features/publicMaps/testMapFile';

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/maps/:mapId" element={<MapPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(fixtureFetch));
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const openPlace = async (name: RegExp, panel = name) => {
  // the map shape and the list both name the place; click the list's button
  const buttons = await screen.findAllByRole('button', { name });
  fireEvent.click(buttons.find((b) => b.tagName === 'BUTTON')!);
  return screen.getByRole('complementary', { name: panel });
};

describe('MapPage', () => {
  test('renders the places from the snapshot, with no status chips', async () => {
    renderAt('/maps/heartgold-soulsilver');
    expect(await screen.findByRole('heading', { level: 1, name: /HeartGold & SoulSilver/ })).toBeInTheDocument();
    const routes = await screen.findByRole('list', { name: 'Routes' });
    expect(within(routes).getByRole('button', { name: 'Route 29' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Show only' })).toBeNull();
    expect(document.title).toBe("Pokémon HeartGold & SoulSilver Map – Every Route's Encounters | Nuzlify");
  });

  test('the version switch changes the rows and the exclusive tags', async () => {
    renderAt('/maps/heartgold-soulsilver');
    let panel = await openPlace(/^Route 29$/);
    expect(within(panel).getByText('pidgeotto')).toBeInTheDocument();
    expect(within(panel).getByText('HeartGold only')).toBeInTheDocument();
    expect(within(panel).queryByText('hoothoot')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'SoulSilver' }));
    panel = screen.getByRole('complementary', { name: 'Route 29' });
    expect(within(panel).getByText('hoothoot')).toBeInTheDocument();
    expect(within(panel).getByText('SoulSilver only')).toBeInTheDocument();
    expect(within(panel).queryByText('pidgeotto')).toBeNull();
  });

  test('logging asks about making an account instead of jumping to sign-in', async () => {
    renderAt('/maps/heartgold-soulsilver');
    const panel = await openPlace(/^Route 29$/);
    expect(within(panel).queryByRole('link', { name: /^Log/ })).toBeNull();
    expect(within(panel).getByRole('link', { name: 'Open full page' })).toHaveAttribute(
      'href',
      '/maps/heartgold-soulsilver/johto-route-29',
    );

    const row = within(panel).getByRole('button', { name: 'Log pidgey' });
    row.focus();
    fireEvent.click(row);
    const dialog = screen.getByRole('dialog', { name: /Log pidgey/i });
    expect(within(dialog).getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/login?mode=register&from=%2Fgame-files%3Fgame%3Dheartgold',
    );
    // signing in starts a run for the version on screen
    expect(dialog).toHaveTextContent(/start a HeartGold run/);
    expect(within(dialog).getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/login?from=%2Fgame-files%3Fgame%3Dheartgold',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(row).toHaveFocus();

    fireEvent.click(within(panel).getByRole('button', { name: 'Log Pokémon' }));
    expect(screen.getByRole('dialog', { name: /Log Pokémon/i })).toBeInTheDocument();
  });

  test('a place with no wild Pokémon has no page link', async () => {
    renderAt('/maps/heartgold-soulsilver');
    const panel = await openPlace(/Cherrygrove City$/, /^Cherrygrove City$/);
    expect(within(panel).getByText('cyndaquil')).toBeInTheDocument();
    expect(within(panel).queryByRole('link', { name: 'Open full page' })).toBeNull();
    // the map page no longer lists every place page under the map
    expect(screen.queryByRole('navigation', { name: 'Place pages' })).toBeNull();
  });

  test('a place without any recorded Pokémon says so', async () => {
    renderAt('/maps/heartgold-soulsilver');
    const panel = await openPlace(/New Bark Town$/, /^New Bark Town$/);
    expect(within(panel).getByText('No Pokémon recorded here.')).toBeInTheDocument();
  });

  test('a place with floors picks one from the Area dropdown', async () => {
    renderAt('/maps/heartgold-soulsilver');
    const panel = await openPlace(/^Dark Cave$/);
    fireEvent.change(within(panel).getByRole('combobox', { name: 'Area' }), { target: { value: 'dark-cave-b1f' } });
    expect(within(panel).getByText('wobbuffet')).toBeInTheDocument();
  });

  test('the CTA leads to sign-up', async () => {
    renderAt('/maps/heartgold-soulsilver');
    const cta = await screen.findByRole('link', { name: 'Track your run' });
    expect(cta.getAttribute('href')).toMatch(/^\/login/);
  });

  test('an unknown map shows the 404 page', async () => {
    renderAt('/maps/not-a-map');
    expect(await screen.findByRole('heading', { name: '404' })).toBeInTheDocument();
  });

  test('Escape closes the panel', async () => {
    renderAt('/maps/heartgold-soulsilver');
    await openPlace(/^Route 29$/);
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Route 29' })).toBeNull());
  });
});
