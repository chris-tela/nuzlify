import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, test, expect, vi } from 'vitest';
import { DashboardPage } from './DashboardPage';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('../hooks/useGameFile', () => ({
  useGameFile: () => ({
    currentGameFile: {
      id: 1,
      trainer_name: 'Ash',
      game_name: 'Red',
      notes: null,
    },
  }),
}));

const run = vi.hoisted(() => ({ pokemon: [] as unknown[] }));
vi.mock('../features/hallOfFame/FinishRunModal', () => ({
  FinishRunModal: () => <div role="dialog" aria-label="Share run" />,
}));

vi.mock('../hooks/usePokemon', () => ({
  usePokemon: () => ({ data: run.pokemon, isLoading: false }),
  usePartyPokemon: () => ({ data: [], isLoading: false }),
  useUpdatePokemon: () => ({ mutateAsync: vi.fn() }),
  usePokemonInfo: () => ({ data: null }),
  useAddPokemon: () => ({ mutateAsync: vi.fn() }),
  usePokemonInfoByName: () => ({ data: null }),
  useSearchPokemon: () => ({ data: [], isLoading: false }),
}));

vi.mock('../hooks/useGyms', () => ({
  useUpcomingGyms: () => ({
    data: {
      upcoming_gyms: [
        {
          gym_number: '3',
          trainer_name: 'Lt. Surge',
          badge_type: 'Electric',
        },
      ],
    },
    isLoading: false,
  }),
  useGymProgress: () => ({ data: [], isLoading: false }),
  useVersionGyms: () => ({ data: [], isLoading: false }),
}));

vi.mock('../hooks/useVersions', () => ({
  useVersion: () => ({ data: { generation_id: 1 } }),
}));

vi.mock('../hooks/useUpdateGameFile', () => ({
  useUpdateGameFile: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

afterEach(cleanup);

test('shows next gym trainer, type, and number', () => {
  render(<DashboardPage />);

  expect(screen.getByText('Gym 3 - Lt. Surge (Electric)')).toBeInTheDocument();
});

test('shows a notes section under the run summary', () => {
  render(<DashboardPage />);
  expect(screen.getByText('Notes')).toBeInTheDocument();
});

test('Share run opens the end-of-run window', async () => {
  run.pokemon = [{ id: 1, name: 'zubat', status: 'Party', types: [] }];
  render(<DashboardPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Share run' }));
  expect(await screen.findByRole('dialog', { name: 'Share run' })).toBeInTheDocument();
});

test('an empty run has nothing to finish', () => {
  run.pokemon = [];
  render(<DashboardPage />);
  expect(screen.queryByRole('button', { name: 'Share run' })).toBeNull();
});

test('View Guide says what the guide has for this game', () => {
  render(<DashboardPage />);
  expect(screen.getByText('Find guaranteed encounters and a Nuzlocke walkthrough for Red')).toBeInTheDocument();
});
