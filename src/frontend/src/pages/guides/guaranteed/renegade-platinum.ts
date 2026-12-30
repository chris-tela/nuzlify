import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Magikarp',
      spots: [
        {
          how: 'Old Rod',
          where: [
            'Lake Verity',
            'Fuego Ironworks',
            'Lake Acuity',
            'Sendoff Spring',
            'Lake Valor',
            'Victory Road',
          ],
        },
      ],
    },
    { pokemon: 'Marill', spots: [{ how: 'Surfing', where: ['Route 204'] }] },
    {
      pokemon: 'Psyduck',
      spots: [
        {
          how: 'Surfing',
          where: [
            'Twinleaf Town',
            'Route 203',
            'Eterna City',
            'Route 208',
            'Route 209',
            'Route 210',
            'Route 214',
            'Celestic Town',
            'Sendoff Spring',
          ],
        },
      ],
    },
    { pokemon: 'Zubat', spots: [{ how: 'Surfing', where: ['Oreburgh Gate'] }] },
  ],
  chains: [
    {
      pokemon: 'Poliwag',
      where: 'Twinleaf Town',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [{ where: 'Lake Verity', how: 'Old Rod', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Dratini',
      where: 'Eterna City',
      how: 'Old Rod',
      others: ['Magikarp', 'Poliwag'],
      first: [
        { where: 'Lake Verity', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Twinleaf Town', how: 'Old Rod', pool: ['Magikarp', 'Poliwag'] },
      ],
    },
    {
      pokemon: 'Feebas',
      where: 'Mt. Coronet',
      how: 'Old Rod',
      others: ['Barboach', 'Dratini', 'Horsea', 'Magikarp'],
      first: [
        { where: 'Lake Verity', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Twinleaf Town', how: 'Old Rod', pool: ['Magikarp', 'Poliwag'] },
        { where: 'Ravaged Path', how: 'Old Rod', pool: ['Barboach', 'Magikarp'] },
        { where: 'Eterna City', how: 'Old Rod', pool: ['Dratini', 'Magikarp', 'Poliwag'] },
        { where: 'Route 210', how: 'Old Rod', pool: ['Dratini', 'Horsea', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Horsea',
      where: 'Route 210',
      how: 'Old Rod',
      others: ['Dratini', 'Magikarp'],
      first: [
        { where: 'Lake Verity', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Twinleaf Town', how: 'Old Rod', pool: ['Magikarp', 'Poliwag'] },
        { where: 'Eterna City', how: 'Old Rod', pool: ['Dratini', 'Magikarp', 'Poliwag'] },
      ],
    },
    {
      pokemon: 'Relicanth',
      where: 'Celestic Town',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [{ where: 'Lake Verity', how: 'Old Rod', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Shellos',
      where: 'Route 212',
      how: 'Surfing',
      others: ['Marill', 'Wooper'],
      first: [
        { where: 'Route 204', how: 'Surfing', pool: ['Marill'] },
        { where: 'Ravaged Path', how: 'Surfing', pool: ['Wooper'] },
      ],
    },
    {
      pokemon: 'Tentacool',
      where: 'Valley Windworks',
      how: 'Surfing',
      others: ['Shellos'],
      first: [
        { where: 'Route 204', how: 'Surfing', pool: ['Marill'] },
        { where: 'Ravaged Path', how: 'Surfing', pool: ['Wooper'] },
        { where: 'Route 212', how: 'Surfing', pool: ['Marill', 'Shellos', 'Wooper'] },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Route 218',
      how: 'Old Rod',
      others: ['Finneon', 'Magikarp'],
      first: [
        { where: 'Lake Verity', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Fuego Ironworks', how: 'Good Rod', pool: ['Finneon', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Shellder',
      where: 'Fuego Ironworks',
      how: 'Super Rod',
      others: ['Finneon', 'Magikarp'],
      first: [
        { where: 'Lake Verity', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Route 218', how: 'Old Rod', pool: ['Finneon', 'Magikarp', 'Staryu'] },
        { where: 'Canalave City', how: 'Old Rod', pool: ['Finneon', 'Magikarp', 'Staryu'] },
      ],
    },
  ],
};
