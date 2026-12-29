import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GameFilesPage } from './GameFilesPage';
import type { GameFile } from '@nuzlify/shared/types';

const getGameFiles = vi.fn();

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams()],
}));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock('@nuzlify/shared/hooks/useAuth', () => ({ useAuth: () => ({ logout: vi.fn(), isGuest: true }) }));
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
vi.mock('@nuzlify/shared/hooks/useVersions', () => ({ useVersions: () => ({ data: [], isLoading: false }) }));
vi.mock('@nuzlify/shared/services/gameFileService', () => ({
  getGameFiles: () => getGameFiles(),
  deleteGameFile: vi.fn(),
  accessGameFile: vi.fn(),
}));

const run = { id: 7, trainer_name: 'MAY', game_name: 'emerald', gym_progress: [], route_progress: [] } as unknown as GameFile;

beforeEach(() => { getGameFiles.mockReset(); });
afterEach(cleanup);

test('a failed load says so and can be retried, instead of claiming there are no runs', async () => {
  getGameFiles.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce([run]);
  render(<GameFilesPage />);

  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load your runs");
  expect(screen.queryByText(/No game files found/)).not.toBeInTheDocument();
  // A failed load must not open "new game" as if the user had no runs.
  expect(screen.queryByText(/Choose your game|Select a game/i)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.getByText('MAY')).toBeInTheDocument());
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('no empty-state message while runs are still loading', () => {
  getGameFiles.mockReturnValue(new Promise(() => {}));
  render(<GameFilesPage />);
  expect(screen.queryByText(/No game files found/)).not.toBeInTheDocument();
});

test('a stale failed load cannot bring back the error after a newer one succeeded', async () => {
  let failFirst!: (e: Error) => void;
  getGameFiles
    .mockReturnValueOnce(new Promise((_, reject) => { failFirst = reject; }))
    .mockResolvedValueOnce([run]);
  // StrictMode runs the load effect twice in development, as in the browser.
  render(<StrictMode><GameFilesPage /></StrictMode>);
  expect(await screen.findByText('MAY')).toBeInTheDocument();
  failFirst(new Error('Network Error'));  // the older request fails last
  await new Promise(r => setTimeout(r, 20));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('MAY')).toBeInTheDocument();
});
