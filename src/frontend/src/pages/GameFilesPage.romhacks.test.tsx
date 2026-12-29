import { cleanup, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import type { GameFile } from '@nuzlify/shared/types';

// The game list comes from the API's versions; a hack loaded with
// populate_romhack.py is one more version. Its name and art come from meta.json.
vi.mock('@nuzlify/shared/utils/romhackMeta', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@nuzlify/shared/utils/romhackMeta')>();
  const extra = actual.buildRomhackRegistry({
    '../../../data/rom_hacks/pokemon_local_hack/meta.json': {
      game: 'Pokemon Local Hack', slug: 'local-hack', display_name: 'Local & Hack', species_generation: 6,
    },
  });
  const registry = new Map([...actual.ROMHACKS, ...extra]);
  return {
    ...actual,
    ROMHACKS: registry,
    romhackFor: (name: string | null | undefined) => (name ? registry.get(name.trim().toLowerCase()) : undefined),
  };
});
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams()],
}));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock('@nuzlify/shared/hooks/useAuth', () => ({ useAuth: () => ({ logout: vi.fn(), isGuest: false }) }));
vi.mock('../hooks/useDocumentTitle', () => ({ useDocumentTitle: () => undefined }));
vi.mock('@nuzlify/shared/hooks/useGameFile', () => ({
  useGameFile: () => {
    const [gameFiles, setGameFiles] = useState<GameFile[]>([]);
    return { gameFiles, setGameFiles, currentGameFile: null, setCurrentGameFile: vi.fn() };
  },
}));
vi.mock('@nuzlify/shared/hooks/usePokemon', () => ({
  usePokemon: () => ({ data: [], isLoading: false }),
  usePartyPokemon: () => ({ data: [], isLoading: false }),
}));
vi.mock('@nuzlify/shared/hooks/useGyms', () => ({ useGymProgress: () => ({ data: [], isLoading: false }) }));
vi.mock('@nuzlify/shared/hooks/useVersions', () => ({
  useVersions: () => ({
    data: [
      { version_id: 106, version_name: 'run-and-bun', generation_id: 15 },
      { version_id: 9000, version_name: 'local-hack', generation_id: 9000 },
      { version_id: 3, version_name: 'emerald', generation_id: 3 },
    ],
    isLoading: false,
  }),
}));
vi.mock('@nuzlify/shared/services/gameFileService', () => ({
  getGameFiles: () => Promise.resolve([]),
  deleteGameFile: vi.fn(),
  accessGameFile: vi.fn(),
}));

const { GameFilesPage } = await import('./GameFilesPage');

afterEach(cleanup);

const tile = (slug: string) => document.querySelector(`[data-version="${slug}"]`) as HTMLElement;

test('the game picker lists a meta.json hack after the mainline games, with a placeholder cover', async () => {
  render(<GameFilesPage />);
  await screen.findByText('Create New Game File');

  const order = [...document.querySelectorAll('[data-version]')].map((el) => el.getAttribute('data-version'));
  expect(order).toEqual(['emerald', 'run-and-bun', 'local-hack']);

  const local = tile('local-hack');
  expect(within(local).getByText('Local & Hack')).toBeInTheDocument();
  expect(within(local).getByText('No Image')).toBeInTheDocument();
  expect(within(local).queryByRole('img')).toBeNull();

  const rnb = tile('run-and-bun');
  expect(within(rnb).getByText('Run & Bun')).toBeInTheDocument();
  expect(within(rnb).getByRole('img')).toHaveAttribute('src', '/images/games/run-and-bun.webp');
});
