import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Magikarp',
      spots: [
        {
          how: 'Old Rod',
          where: [
            'Pallet Town',
            'Viridian City',
            'Route 22',
            'Cerulean City',
            'Route 24',
            'Route 25',
            'Route 6',
            'Vermilion City',
            'Route 11',
            'Route 10',
            'Celadon City',
            'Route 17',
            'Route 18',
            'Fuchsia City',
            'Safari Zone',
            'Route 12',
            'Route 13',
            'Route 19',
            'Route 20',
            'Seafoam Islands',
            'Cinnabar Island',
            'Pokemon Lab',
            'Route 21',
            'Route 23',
          ],
        },
      ],
    },
    {
      pokemon: 'Tentacool',
      spots: [{ how: 'Surfing', where: ['Route 19', 'Route 20', 'Route 21'] }],
    },
  ],
  chains: [
    {
      pokemon: 'Dratini',
      where: 'Safari Zone',
      how: 'Super Rod',
      others: ['Krabby', 'Psyduck', 'Slowpoke'],
      first: [
        { where: 'Pallet Town', how: 'Good Rod', pool: ['Goldeen', 'Poliwag'] },
        { where: 'Viridian City', how: 'Good Rod', pool: ['Goldeen', 'Poliwag'] },
        { where: 'Route 10', how: 'Super Rod', pool: ['Poliwag', 'Slowpoke'] },
        { where: 'Cerulean City', how: 'Super Rod', pool: ['Goldeen', 'Krabby', 'Psyduck'] },
        { where: 'Route 24', how: 'Super Rod', pool: ['Goldeen', 'Krabby', 'Psyduck'] },
      ],
    },
    {
      pokemon: 'Psyduck',
      where: 'Route 24',
      how: 'Super Rod',
      others: ['Goldeen', 'Krabby'],
      first: [
        { where: 'Pallet Town', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Viridian City', how: 'Good Rod', pool: ['Goldeen', 'Poliwag'] },
        { where: 'Route 22', how: 'Good Rod', pool: ['Goldeen', 'Poliwag'] },
        { where: 'Fuchsia City', how: 'Super Rod', pool: ['Goldeen', 'Krabby', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Slowpoke',
      where: 'Route 10',
      how: 'Super Rod',
      others: ['Poliwag'],
      first: [
        { where: 'Pallet Town', how: 'Good Rod', pool: ['Goldeen', 'Poliwag'] },
        { where: 'Viridian City', how: 'Good Rod', pool: ['Goldeen', 'Poliwag'] },
      ],
    },
    {
      pokemon: 'Tentacool',
      where: 'Pallet Town',
      how: 'Super Rod',
      others: ['Poliwag'],
      first: [
        { where: 'Viridian City', how: 'Good Rod', pool: ['Goldeen', 'Poliwag'] },
        { where: 'Route 22', how: 'Good Rod', pool: ['Goldeen', 'Poliwag'] },
      ],
    },
    {
      pokemon: 'Poliwag',
      where: 'Pallet Town',
      how: 'Super Rod',
      others: ['Tentacool'],
      first: [{ where: 'Route 19', how: 'Surfing', pool: ['Tentacool'] }],
    },
  ],
};
