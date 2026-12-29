import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../contexts/ThemeContext';
import { getAbilityDescriptions } from '@nuzlify/shared/services/trainerService';
import { TrainerCard } from './TrainerCard';

vi.mock('@nuzlify/shared/services/trainerService', () => ({
  getTrainerMatchupSynergy: vi.fn(),
  getTrainerMoveDetails: vi.fn().mockResolvedValue([]),
  getAbilityDescriptions: vi.fn().mockResolvedValue([]),
  getItemDescriptions: vi.fn().mockResolvedValue([]),
}));

const trainer = {
  id: 1,
  generation: 1,
  game_names: ['Red'],
  trainer_name: 'Brock',
  trainer_image: 'brock.png',
  location: 'Pewter Gym',
  route_id: null,
  is_important: false,
  importance_reason: null,
  starter_filter: null,
  difficulty: null,
  battle_order: 1,
  pokemon: [
    {
      name: 'Geodude',
      poke_id: 74,
      index: null,
      level: 12,
      types: ['rock', 'ground'],
      ability: 'Rock Head',
      item: null,
      nature: null,
      ivs: null,
      dvs: null,
      evs: null,
      moves: ['Tackle'],
      stats: {
        hp: 30,
        attack: 40,
        defense: 45,
        special_attack: 30,
        special_defense: 35,
        speed: 20,
      },
    },
  ],
};

test('allows move tooltip to overflow trainer card', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ThemeProvider>
          <TrainerCard trainer={trainer} />
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );

  const toggle = screen.getByRole('button', { name: /brock/i });
  fireEvent.click(toggle);

  const card = toggle.parentElement;
  expect(card).not.toBeNull();
  expect(card).toHaveStyle({ overflow: 'visible' });

  const panels = screen.getAllByTestId('pokemon-battle-panel');
  expect(panels[0]).toHaveStyle({ overflow: 'visible' });

  // Expanding kicks off an async ability lookup. Wait for it so the resulting
  // setState lands inside act() instead of after the test and its cleanup.
  await waitFor(() => expect(getAbilityDescriptions).toHaveBeenCalled());
});

afterEach(cleanup);

const renderCard = (props: Partial<Parameters<typeof TrainerCard>[0]>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ThemeProvider>
          <TrainerCard trainer={trainer} {...props} />
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );

const drayden = { ...trainer, trainer_name: 'Leader Drayden', game_names: ['black', 'white'], version_filter: 'black' };

test('marks a version-exclusive fight in your version as your fight', () => {
  renderCard({ trainer: drayden, selectedVersion: 'black' });
  expect(screen.getByText('YOUR FIGHT')).toBeInTheDocument();
});

test('a fight from the other version is not marked', () => {
  renderCard({ trainer: drayden, selectedVersion: 'white' });
  expect(screen.queryByText('YOUR FIGHT')).toBeNull();
});

test('a fight in every version gets no version label', () => {
  renderCard({ trainer: { ...trainer, version_filter: null }, selectedVersion: 'black' });
  expect(screen.queryByText('YOUR FIGHT')).toBeNull();
});

test('details list a filter only when it applies', async () => {
  renderCard({ trainer: drayden, selectedVersion: 'black' });
  fireEvent.click(screen.getByRole('button', { name: /drayden/i }));
  expect(screen.getByText('Version Filter')).toBeInTheDocument();
  expect(screen.queryByText('Starter Filter')).toBeNull();
  await waitFor(() => expect(getAbilityDescriptions).toHaveBeenCalled());
});

test("a hack's base stats are not dumped as raw data", () => {
  const base_stats = { hp: 150, attack: 85, defense: 60, special_attack: 85, special_defense: 60, speed: 45 };
  renderCard({ trainer: { ...trainer, pokemon: [{ ...trainer.pokemon[0], base_stats }] } });
  fireEvent.click(screen.getByText('Brock'));
  expect(screen.getAllByText('Geodude').length).toBeGreaterThan(0);
  expect(screen.queryByText('Other Stored Data')).toBeNull();
});
