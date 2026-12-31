import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Poliwag',
      spots: [
        {
          how: 'Surfing',
          where: [
            'Route 30',
            'Route 31',
            'Violet City',
            'Ecruteak City',
            'Route 44',
            'Viridian City',
            'Route 22',
            'Route 28',
          ],
        },
      ],
    },
    {
      pokemon: 'Psyduck',
      spots: [{ how: 'Surfing', where: ['Ilex Forest', 'Route 35', 'Route 6'] }],
    },
    { pokemon: 'Slowpoke', spots: [{ how: 'Surfing', where: ['Slowpoke Well'] }] },
    {
      pokemon: 'Tentacool',
      spots: [
        {
          how: 'Surfing',
          where: [
            'New Bark Town',
            'Cherrygrove City',
            'Route 34',
            'Olivine City',
            'Route 40',
            'Cianwood City',
            'Route 27',
            'Route 26',
            'Vermilion City',
            'Pallet Town',
            'Route 21',
            'Cinnabar Island',
            'Route 20',
            'Route 19',
          ],
        },
      ],
    },
    {
      pokemon: 'Magikarp',
      spots: [
        {
          how: 'Surfing',
          where: [
            'Route 43',
            'Lake of Rage',
            'Blackthorn City',
            'Route 45',
            'Dark Cave',
            'Fuchsia City',
          ],
        },
        { how: 'Old Rod', where: ["Dragon's Den"] },
      ],
    },
    {
      pokemon: 'Grimer',
      spots: [
        { how: 'Surfing', where: ['Celadon City'] },
        { how: 'Walking, night', where: ['Route 17'] },
      ],
    },
  ],
  chains: [
    {
      pokemon: 'Magikarp',
      where: 'New Bark Town',
      how: 'Old Rod',
      others: ['Tentacool'],
      first: [{ where: 'Cherrygrove City', how: 'Surfing', pool: ['Tentacool'] }],
    },
    {
      pokemon: 'Staryu',
      where: 'Union Cave',
      how: 'Good Rod, night',
      others: ['Goldeen', 'Krabby', 'Magikarp'],
      first: [
        { where: 'Cherrygrove City', how: 'Old Rod', pool: ['Krabby', 'Magikarp'] },
        { where: 'Route 34', how: 'Old Rod', pool: ['Krabby', 'Magikarp'] },
        { where: 'Slowpoke Well', how: 'Old Rod', pool: ['Goldeen', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Gastly',
      where: 'Tin Tower',
      how: 'Walking',
      others: ['Rattata'],
      first: [{ where: 'Sprout Tower', how: 'Walking, day', pool: ['Rattata'] }],
    },
    {
      pokemon: 'Dratini',
      where: "Dragon's Den",
      how: 'Good Rod',
      others: ['Magikarp'],
      first: [{ where: 'Route 43', how: 'Surfing', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Zubat',
      where: 'Route 9',
      how: 'Walking, night',
      others: ['Rattata', 'Venonat'],
      first: [
        { where: 'Sprout Tower', how: 'Walking, day', pool: ['Rattata'] },
        { where: 'Route 29', how: 'Walking, night', pool: ['Hoothoot', 'Rattata'] },
        { where: 'Route 43', how: 'Walking, night', pool: ['Hoothoot', 'Rattata', 'Venonat'] },
      ],
    },
  ],
};
