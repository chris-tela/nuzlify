import { render, screen } from '@testing-library/react';
import { test, expect } from 'vitest';
import { TeamSynergySidebar } from './TeamSynergySidebar';
import type { Pokemon } from '@nuzlify/shared/types/pokemon';

const mockSynergy = {
  generation: 4,
  team_types: ['fire', 'water'],
  offense: {
    strengths: [{ type: 'grass', multiplier: 2, contributors: ['Torch'] }],
    weaknesses: [],
    immunities: [],
  },
  defense: {
    strengths: [],
    weaknesses: [{ type: 'electric', multiplier: 2, contributors: ['Splash'] }],
    immunities: [],
  },
};

const mockParty: Pokemon[] = [
  {
    id: 1, poke_id: 6, name: 'charizard', nickname: 'Torch',
    types: ['fire', 'flying'], level: 50, status: 'party',
    game_file_id: 1, caught_on: null, nickname_pokemon: null,
    nature: null, ability: null, moves: null, held_item: null,
    ivs: null, evs: null, evolution_data: null,
  } as Pokemon,
  {
    id: 2, poke_id: 130, name: 'gyarados', nickname: 'Splash',
    types: ['water', 'flying'], level: 50, status: 'party',
    game_file_id: 1, caught_on: null, nickname_pokemon: null,
    nature: null, ability: null, moves: null, held_item: null,
    ivs: null, evs: null, evolution_data: null,
  } as Pokemon,
];

test('renders synergy grid with party pokemon', () => {
  render(
    <TeamSynergySidebar
      isLoading={false}
      isError={false}
      synergy={mockSynergy}
      partyPokemon={mockParty}
    />
  );

  expect(screen.getByText(/synergy/i)).toBeInTheDocument();
  expect(screen.getByText('weak')).toBeInTheDocument();
  expect(screen.getByText('resist')).toBeInTheDocument();
  expect(screen.getByText('immune')).toBeInTheDocument();
});

test('shows empty message when no party pokemon', () => {
  render(
    <TeamSynergySidebar
      isLoading={false}
      isError={false}
      synergy={mockSynergy}
      partyPokemon={[]}
    />
  );

  expect(screen.getByText(/add pokemon to your party/i)).toBeInTheDocument();
});

test('shows loading state', () => {
  render(
    <TeamSynergySidebar isLoading={true} isError={false} partyPokemon={[]} />
  );

  expect(screen.getByText(/loading synergy/i)).toBeInTheDocument();
});
