import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Magikarp',
      spots: [{ how: 'Old Rod', where: ['Route 3', 'Parfum Palace', 'Route 22'] }],
    },
    {
      pokemon: 'Poliwag',
      spots: [
        {
          how: 'Old Rod',
          where: [
            'Route 14',
            'Laverre City',
            'Route 15',
            'Route 16',
            'Frost Cavern',
            'Couriway Town',
            'Route 19',
            'Pokemon Village',
            'Route 21',
            'Victory Road',
          ],
        },
      ],
    },
  ],
  chains: [
    {
      pokemon: 'Binacle',
      where: 'Route 8',
      how: 'Rock Smash',
      others: ['Dwebble'],
      versions: ['X'],
      first: [
        { where: 'Glittering Cave', how: 'Rock Smash', pool: ['Dwebble', 'Onix'] },
        { where: 'Cyllage City', how: 'Rock Smash', pool: ['Dwebble', 'Onix'] },
      ],
    },
    {
      pokemon: 'Lapras',
      where: 'Route 12',
      how: 'Surfing',
      others: ['Mantyke', 'Tentacool'],
      first: [
        { where: 'Route 8', how: 'Surfing', pool: ['Tentacool', 'Wailmer'] },
        { where: 'Ambrette Town', how: 'Surfing', pool: ['Tentacool', 'Wailmer'] },
        { where: 'Shalour City', how: 'Surfing', pool: ['Mantyke', 'Tentacool'] },
      ],
    },
    {
      pokemon: 'Shellder',
      where: 'Route 8',
      how: 'Good Rod',
      others: ['Skrelp'],
      versions: ['Y'],
      first: [
        { where: 'Ambrette Town', how: 'Good Rod', pool: ['Horsea', 'Skrelp'] },
        { where: 'Cyllage City', how: 'Good Rod', pool: ['Horsea', 'Skrelp'] },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Route 8',
      how: 'Good Rod',
      others: ['Clauncher'],
      versions: ['X'],
      first: [
        { where: 'Ambrette Town', how: 'Good Rod', pool: ['Clauncher', 'Horsea'] },
        { where: 'Cyllage City', how: 'Good Rod', pool: ['Clauncher', 'Horsea'] },
      ],
    },
    {
      pokemon: 'Floatzel',
      where: 'Frost Cavern',
      how: 'Surfing',
      others: ['Poliwag'],
      first: [{ where: 'Route 14', how: 'Old Rod', pool: ['Poliwag'] }],
    },
    {
      pokemon: 'Lombre',
      where: 'Route 15',
      how: 'Surfing',
      others: ['Floatzel'],
      first: [
        { where: 'Route 14', how: 'Old Rod', pool: ['Poliwag'] },
        { where: 'Frost Cavern', how: 'Surfing', pool: ['Floatzel', 'Poliwag'] },
      ],
    },
    {
      pokemon: 'Dratini',
      where: 'Route 21',
      how: 'Good Rod',
      others: ['Basculin', 'Poliwag'],
      first: [
        { where: 'Route 14', how: 'Old Rod', pool: ['Poliwag'] },
        { where: 'Laverre City', how: 'Good Rod', pool: ['Basculin', 'Poliwag'] },
      ],
    },
  ],
};
