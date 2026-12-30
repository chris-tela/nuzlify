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
    { pokemon: 'Psyduck', spots: [{ how: 'Surfing', where: ['Route 6'] }] },
    {
      pokemon: 'Poliwag',
      spots: [{ how: 'Super Rod', where: ['Viridian City', 'Route 22', 'Route 23'] }],
    },
    { pokemon: 'Slowpoke', spots: [{ how: 'Surfing', where: ['Route 12', 'Route 13'] }] },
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
      others: ['Magikarp'],
      first: [{ where: 'Pallet Town', how: 'Old Rod', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Shellder',
      where: 'Vermilion City',
      how: 'Super Rod',
      others: ['Horsea', 'Staryu', 'Tentacool'],
      first: [
        { where: 'Route 12', how: 'Super Rod', pool: ['Horsea'] },
        { where: 'Route 11', how: 'Super Rod', pool: ['Horsea', 'Tentacool'] },
        { where: 'Pallet Town', how: 'Super Rod', pool: ['Staryu', 'Tentacool'] },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Vermilion City',
      how: 'Super Rod',
      others: ['Horsea', 'Shellder', 'Tentacool'],
      first: [
        { where: 'Route 12', how: 'Super Rod', pool: ['Horsea'] },
        { where: 'Route 11', how: 'Super Rod', pool: ['Horsea', 'Tentacool'] },
        { where: 'Route 17', how: 'Super Rod', pool: ['Shellder', 'Tentacool'] },
      ],
    },
    {
      pokemon: 'Tentacool',
      where: 'Route 11',
      how: 'Super Rod',
      others: ['Horsea'],
      first: [{ where: 'Route 12', how: 'Super Rod', pool: ['Horsea'] }],
    },
  ],
};
