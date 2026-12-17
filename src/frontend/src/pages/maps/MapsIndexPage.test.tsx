import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { MapsIndexPage } from './MapsIndexPage';
import { fixtureFetch } from '../../features/publicMaps/testMapFile';

beforeEach(() => vi.stubGlobal('fetch', vi.fn(fixtureFetch)));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <MapsIndexPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

test('one card per map, in index order', async () => {
  renderPage();
  expect(await screen.findByRole('heading', { level: 1, name: 'Pokémon Region Maps' })).toBeInTheDocument();
  expect(document.title).toBe('Pokémon Region Maps with Encounters | Nuzlify');
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'Red & Blue',
    'HeartGold & SoulSilver',
    'Unbound',
  ]);
});

test('a card links to the map and shows its box art, generation and region', async () => {
  const { container } = renderPage();
  const link = await screen.findByRole('link', { name: /HeartGold & SoulSilver/ });
  expect(link).toHaveAttribute('href', '/maps/heartgold-soulsilver');
  expect(within(link).getByText('Gen IV')).toBeInTheDocument();
  expect(within(link).getByText('Johto')).toBeInTheDocument();
  expect(within(link).queryByText(/places/)).toBeNull();
  const art = [...link.querySelectorAll('img')].map((i) => i.getAttribute('src'));
  expect(art).toEqual(['/images/games/heartgold.webp', '/images/games/soulsilver.webp']);
  // the map preview draws the region once its file loads
  await vi.waitFor(() => expect(container.querySelector('.public-map-preview svg g.loc')).not.toBeNull());
});

test('the CTA leads to sign-up', async () => {
  renderPage();
  expect(await screen.findByRole('link', { name: 'Track your run' })).toHaveAttribute('href', '/login');
});
