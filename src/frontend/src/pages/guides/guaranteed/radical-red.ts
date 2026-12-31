import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    { pokemon: 'Magikarp', spots: [{ how: 'Old Rod', where: ['Fuchsia City', 'Route 23'] }] },
    { pokemon: 'Chinchou', spots: [{ how: 'Surfing', where: ['Viridian City'] }] },
    { pokemon: 'Poliwag', spots: [{ how: 'Surfing', where: ['Celadon City'] }] },
    { pokemon: 'Psyduck', spots: [{ how: 'Surfing', where: ['Route 6', 'Route 24', 'Route 25', 'Fuchsia City', 'Route 23'] }] },
    { pokemon: 'Tentacool', spots: [{ how: 'Surfing', where: ['Pallet Town', 'Route 11'] }] },
  ],
  chains: [
    {
      pokemon: 'Arrokuda',
      where: 'Celadon City',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [
        { where: 'Route 21 (north)', how: 'Old Rod', pool: ['Magikarp', 'Shellder'] },
        { where: 'Route 6', how: 'Old Rod', pool: ['Chinchou', 'Shellder'] },
        { where: 'Route 25', how: 'Old Rod', pool: ['Chinchou', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Horsea',
      where: 'Safari Zone (west)',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [{ where: 'Fuchsia City', how: 'Old Rod', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Dondozo',
      where: 'Cerulean City',
      how: 'Surfing',
      others: ['Psyduck'],
      first: [{ where: 'Route 24', how: 'Surfing', pool: ['Psyduck'] }],
    },
    {
      pokemon: 'Frillish',
      where: 'Safari Zone (center)',
      how: 'Surfing',
      others: ['Psyduck'],
      first: [{ where: 'Route 24', how: 'Surfing', pool: ['Psyduck'] }],
    },
    {
      pokemon: 'Shellder',
      where: 'Route 21 (south)',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [{ where: 'Fuchsia City', how: 'Old Rod', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Slowpoke',
      where: 'Route 22',
      how: 'Surfing',
      others: ['Poliwag', 'Psyduck'],
      first: [
        { where: 'Celadon City', how: 'Surfing', pool: ['Poliwag'] },
        { where: 'Route 24', how: 'Surfing', pool: ['Psyduck'] },
      ],
    },
    {
      pokemon: 'Mantyke',
      where: 'Cinnabar Island',
      how: 'Surfing',
      others: ['Cramorant', 'Tentacool'],
      first: [
        { where: 'Pallet Town', how: 'Surfing', pool: ['Tentacool'] },
        { where: 'Route 10', how: 'Surfing', pool: ['Tentacool', 'Wingull'] },
        { where: 'Vermilion City', how: 'Surfing', pool: ['Cramorant', 'Tentacool', 'Wingull'] },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Cerulean Cave 1F',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [{ where: 'Fuchsia City', how: 'Old Rod', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Tympole',
      where: 'Cerulean Cave 1F',
      how: 'Super Rod',
      others: ['Corphish', 'Poliwag'],
      first: [
        { where: 'Celadon City', how: 'Surfing', pool: ['Poliwag'] },
        { where: 'Fuchsia City', how: 'Surfing', pool: ['Psyduck'] },
        { where: 'Route 22', how: 'Old Rod', pool: ['Corphish', 'Psyduck'] },
      ],
    },
  ],
};
