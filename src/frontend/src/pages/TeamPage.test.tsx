import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PokemonEditModal } from '../components/PokemonEditModal';
import EVCalculatorTab from '../components/EVCalculatorTab';
import type { Pokemon } from '../types/pokemon';
import { TeamPage } from './TeamPage';

const state = vi.hoisted(() => ({ game: 'platinum', update: vi.fn(), calculate: vi.fn(), calcError: null as unknown }));
const PIPLUP = { id: 4, game_file_id: 1, poke_id: 393, name: 'piplup', types: ['water'], level: 7, status: 'Party', gender: 'm' } as Pokemon;

vi.mock('../contexts/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
vi.mock('../components/MoveSearchInput', () => ({ MoveSearchInput: () => null }));
vi.mock('../components/ItemSearchInput', () => ({ ItemSearchInput: () => null }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('../hooks/useGameFile', () => ({ useGameFile: () => ({ currentGameFile: { id: 1, trainer_name: 'Dawn', game_name: state.game } }) }));
vi.mock('../hooks/usePokemon', () => {
  const change = () => ({ mutateAsync: vi.fn(), isPending: false });
  return {
    usePartyPokemon: () => ({ data: [PIPLUP], isLoading: false }),
    useStoredPokemon: () => ({ data: [], isLoading: false }),
    useFaintedPokemon: () => ({ data: [], isLoading: false }),
    useTeamSynergy: () => ({ data: undefined, isLoading: false, isError: false }),
    useUpdatePokemon: () => ({ mutateAsync: state.update, isPending: false }),
    useEvolvePokemon: change,
    useSwapPokemon: change,
    useRemovePokemon: change,
    usePokemonInfo: () => ({ data: null }),
    usePokemonInfoByName: () => ({ data: null }),
  };
});
vi.mock('../hooks/useEVCalculator', () => ({
  useCalculateEVs: () => ({ mutate: state.calculate, isPending: false, isError: !!state.calcError, error: state.calcError }),
  useSaveEVs: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }),
}));

beforeEach(() => {
  state.game = 'platinum';
  state.update.mockReset().mockResolvedValue({});
  state.calculate.mockReset();
  state.calcError = null;
});
afterEach(cleanup);

const saved = () => state.update.mock.calls[0][0];

test('the Team page shows the gender, and saves a change', async () => {
  render(<TeamPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  expect(screen.getByLabelText('Gender')).toHaveValue('m');
  fireEvent.change(screen.getByLabelText('Gender'), { target: { value: 'f' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(saved()).toMatchObject({ pokemonId: 4, update: { gender: 'f' } }));
});

test('the Dashboard editor shows the gender, and saves a change', async () => {
  render(<PokemonEditModal pokemon={PIPLUP} gameFileId={1} gameName="platinum" onClose={() => {}} />);
  expect(screen.getByLabelText('Gender')).toHaveValue('m');
  fireEvent.change(screen.getByLabelText('Gender'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(saved()).toMatchObject({ pokemonId: 4, update: { gender: null } }));
});

test('Gen 1 has no genders to pick', () => {
  state.game = 'red';
  render(<TeamPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  expect(screen.getByLabelText('Nickname')).toBeInTheDocument();
  expect(screen.queryByLabelText('Gender')).toBeNull();
});

test('the EV calculator names the stats the server refuses', () => {
  state.calcError = { response: { status: 422, data: { detail: 'No EVs can give these stats: Attack.' } } };
  render(<EVCalculatorTab pokemon={PIPLUP} gameFileId={1} system="ev" onClose={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Calculator' }));
  expect(screen.getByRole('alert')).toHaveTextContent('No EVs can give these stats: Attack.');
});
