import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, test, expect, vi } from 'vitest';
import { TrainersPage } from './TrainersPage';

// Four trainers spread across two gyms, so a cut is observable.
// Rosters give Pikachu to three trainers and Onix to one, for the Pokemon filter.
const trainers = [
  { id: 1, battle_order: 10, trainer_name: 'Youngster Ben', species: ['Pikachu', 'Rattata'] },
  { id: 2, battle_order: 20, trainer_name: 'Leader Brock', species: ['Geodude', 'Onix'] },
  { id: 3, battle_order: 30, trainer_name: 'Bug Catcher Rick', species: ['Pikachu', 'Pikachu'] },
  { id: 4, battle_order: 40, trainer_name: 'Leader Misty', species: ['Staryu', 'Pikachu'] },
].map(({ species, ...t }) => ({
  ...t,
  generation: 1,
  game_names: ['red'],
  trainer_image: '',
  location: 'Somewhere',
  route_id: null,
  is_important: false,
  importance_reason: null,
  starter_filter: null,
  difficulty: null,
  pokemon: species.map((name) => ({ name, poke_id: null, level: 10, moves: [], stats: null })),
}));

const gyms = [
  { gym_number: '1', trainer_id: 2, trainer_name: 'Brock' },
  { gym_number: '2', trainer_id: 4, trainer_name: 'Misty' },
];

// The game file's beaten gyms and the page URL, set per test.
const page = vi.hoisted(() => ({
  gymProgress: [] as { gym_number: string; location: string; badge_name: string }[],
  params: 'gameName=red',
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(page.params), vi.fn()],
}));

vi.mock('@nuzlify/shared/hooks/useGameFile', () => ({
  useGameFile: () => ({ currentGameFile: { id: 1, game_name: 'red' } }),
}));

vi.mock('../hooks/useDocumentTitle', () => ({ useDocumentTitle: () => {} }));

vi.mock('@nuzlify/shared/hooks/useTrainers', () => ({
  useTrainersByGame: () => ({ data: trainers, isLoading: false, isError: false }),
}));

vi.mock('@nuzlify/shared/hooks/usePokemon', () => ({
  usePartyPokemon: () => ({ data: [], isLoading: false }),
}));

vi.mock('@nuzlify/shared/hooks/useGyms', () => ({
  useVersionGyms: () => ({ data: gyms, isLoading: false }),
  useGymProgress: () => ({ data: page.gymProgress, isSuccess: true }),
}));

// The card pulls in sprite and matchup hooks that are irrelevant here.
vi.mock('../components/TrainerCard', () => ({
  TrainerCard: ({ trainer }: { trainer: { trainer_name: string } }) => (
    <div data-testid="trainer-card">{trainer.trainer_name}</div>
  ),
}));

afterEach(() => {
  cleanup();
  page.gymProgress = [];
  page.params = 'gameName=red';
});

const boulderBadge = { gym_number: '1', location: 'Pewter City', badge_name: 'Boulder Badge' };

const shownTrainers = () =>
  screen.queryAllByTestId('trainer-card').map((el) => el.textContent);

test('shows every trainer until a gym is chosen', () => {
  render(<TrainersPage />);
  expect(shownTrainers()).toHaveLength(4);
});

test('offers one option per gym, in gym order', () => {
  render(<TrainersPage />);
  const select = screen.getByLabelText('Progress') as HTMLSelectElement;
  expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
    'All trainers',
    'After Gym 1 - Brock',
    'After Gym 2 - Misty',
  ]);
});

test('folds away the chosen gym and everything before it', () => {
  render(<TrainersPage />);
  fireEvent.change(screen.getByLabelText('Progress'), { target: { value: '1' } });

  // Brock is the battle just completed, so he goes too.
  expect(shownTrainers()).toEqual(['Bug Catcher Rick', 'Leader Misty']);
});

test('returns to the full list when the filter is cleared', () => {
  render(<TrainersPage />);
  const select = screen.getByLabelText('Progress');
  fireEvent.change(select, { target: { value: '2' } });
  expect(shownTrainers()).toHaveLength(0);

  fireEvent.change(select, { target: { value: '__all__' } });
  expect(shownTrainers()).toHaveLength(4);
});

test('reports the fold in the subtitle', () => {
  render(<TrainersPage />);
  fireEvent.change(screen.getByLabelText('Progress'), { target: { value: '1' } });
  expect(
    screen.getByText(/Showing the 2 trainers after Gym 1 - Brock/)
  ).toBeTruthy();
});

test('narrows to the trainers carrying the chosen Pokemon, in battle order', () => {
  render(<TrainersPage />);
  fireEvent.change(screen.getByLabelText('Pokémon'), { target: { value: 'pikachu' } });

  expect(shownTrainers()).toEqual(['Youngster Ben', 'Bug Catcher Rick', 'Leader Misty']);
  expect(screen.getByText(/3 trainers use Pikachu\./)).toBeTruthy();
});

const suggestions = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('#pokemon-filter-options option')).map((o) => [
    o.getAttribute('value'),
    o.textContent,
  ]);

test('suggests nothing until the name is nearly typed out', () => {
  const { container } = render(<TrainersPage />);
  const input = screen.getByLabelText('Pokémon');
  expect(suggestions(container)).toEqual([]);

  fireEvent.change(input, { target: { value: 'p' } });
  expect(suggestions(container)).toEqual([]);

  fireEvent.change(input, { target: { value: 'pikac' } });
  expect(suggestions(container)).toEqual([['Pikachu', '3 trainers']]);

  fireEvent.change(input, { target: { value: 'oni' } });
  expect(suggestions(container)).toEqual([['Onix', '1 trainer']]);
});

test('combines with the gym filter, counting only what is left', () => {
  const { container } = render(<TrainersPage />);
  fireEvent.change(screen.getByLabelText('Progress'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Pokémon'), { target: { value: 'Pikachu' } });

  expect(shownTrainers()).toEqual(['Bug Catcher Rick', 'Leader Misty']);
  expect(
    screen.getByText(/Showing the 2 trainers after Gym 1 - Brock that use Pikachu\./)
  ).toBeTruthy();
  const pikachu = container.querySelector('#pokemon-filter-options option[value="Pikachu"]');
  expect(pikachu?.textContent).toBe('2 trainers');
});

test('says so when no trainer uses the Pokemon', () => {
  render(<TrainersPage />);
  fireEvent.change(screen.getByLabelText('Pokémon'), { target: { value: 'Mewtwo' } });
  expect(shownTrainers()).toHaveLength(0);
  expect(screen.getByText(/No trainers use Mewtwo/)).toBeTruthy();
});

test('starts after the last gym the game file has the badge for', () => {
  page.gymProgress = [boulderBadge];
  render(<TrainersPage />);
  expect((screen.getByLabelText('Progress') as HTMLSelectElement).value).toBe('1');
  expect(shownTrainers()).toEqual(['Bug Catcher Rick', 'Leader Misty']);
  expect(screen.getByText(/after Gym 1 - Brock\. Picked from your badges\./)).toBeTruthy();
});

test('the user can still show every trainer', () => {
  page.gymProgress = [boulderBadge];
  render(<TrainersPage />);
  fireEvent.change(screen.getByLabelText('Progress'), { target: { value: '__all__' } });
  expect(shownTrainers()).toHaveLength(4);
  expect(screen.queryByText(/Picked from your badges/)).toBeNull();
});

test('a postGym link wins over the badges', () => {
  page.gymProgress = [boulderBadge, { gym_number: '2', location: 'Cerulean City', badge_name: 'Cascade Badge' }];
  page.params = 'gameName=red&postGym=1';
  render(<TrainersPage />);
  expect((screen.getByLabelText('Progress') as HTMLSelectElement).value).toBe('1');
  expect(screen.queryByText(/Picked from your badges/)).toBeNull();
});
