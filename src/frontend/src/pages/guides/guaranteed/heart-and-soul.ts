import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Magikarp',
      spots: [
        {
          how: 'Surfing',
          where: [
            'Dark Cave',
            'Route 43',
            'Lake of Rage',
            'Blackthorn City',
            'Route 45',
            'Fuchsia City',
          ],
        },
        { how: 'Old Rod', where: ['Route 47', 'Safari Zone', "Dragon's Den", 'Cerulean Cave'] },
      ],
    },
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
            'Route 2',
            'Viridian City',
            'Route 1',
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
            'Cianwood City',
            'Route 27',
            'Route 26',
            'Vermilion City',
            'Route 21',
          ],
        },
        { how: 'Surfing, night', where: ['Route 20'] },
      ],
    },
    { pokemon: 'Grimer', spots: [{ how: 'Surfing', where: ['Celadon City'] }] },
    { pokemon: 'Geodude', spots: [{ how: 'Rock Smash or Headbutt', where: ['Cerulean Cave'] }] },
  ],
  chains: [
    {
      pokemon: 'Tentacool',
      where: 'Union Cave',
      how: 'Old Rod',
      others: ['Goldeen', 'Magikarp'],
      first: [
        { where: 'Dark Cave', how: 'Old Rod', pool: ['Goldeen', 'Magikarp'] },
        { where: 'Slowpoke Well', how: 'Old Rod', pool: ['Goldeen', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Cherrygrove City',
      how: 'Good Rod, night',
      others: ['Krabby', 'Magikarp'],
      first: [
        { where: 'Dark Cave', how: 'Surfing', pool: ['Magikarp'] },
        { where: 'Route 34', how: 'Old Rod', pool: ['Krabby', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Shellder',
      where: 'Route 40',
      how: 'Surfing',
      others: ['Tentacool'],
      first: [{ where: 'New Bark Town', how: 'Surfing', pool: ['Tentacool'] }],
    },
    {
      pokemon: 'Exeggcute',
      where: 'Route 32',
      how: 'Rock Smash or Headbutt',
      others: ['Ekans', 'Pineco'],
      first: [
        {
          where: 'Route 46',
          how: 'Rock Smash or Headbutt',
          pool: ['Aipom', 'Heracross', 'Pineco'],
        },
        {
          where: 'Route 47',
          how: 'Rock Smash or Headbutt',
          pool: ['Aipom', 'Heracross', 'Pineco'],
        },
        {
          where: 'Route 48',
          how: 'Rock Smash or Headbutt',
          pool: ['Aipom', 'Heracross', 'Pineco'],
        },
        { where: 'Route 33', how: 'Rock Smash or Headbutt', pool: ['Aipom', 'Ekans', 'Pineco'] },
      ],
    },
    {
      pokemon: 'Dratini',
      where: "Dragon's Den",
      how: 'Good Rod',
      others: ['Magikarp'],
      first: [{ where: 'Dark Cave', how: 'Surfing', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Horsea',
      where: "Dragon's Den",
      how: 'Surfing',
      others: ['Dratini', 'Magikarp'],
      first: [
        { where: 'Dark Cave', how: 'Surfing', pool: ['Magikarp'] },
        { where: 'Route 45', how: 'Old Rod', pool: ['Dratini', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Seedot',
      where: 'Route 13',
      how: 'Rock Smash or Headbutt',
      others: ['Exeggcute', 'Ledyba', 'Pineco'],
      first: [
        {
          where: 'New Bark Town',
          how: 'Rock Smash or Headbutt',
          pool: ['Exeggcute', 'Ledyba', 'Pineco', 'Spinarak'],
        },
        {
          where: 'Route 29',
          how: 'Rock Smash or Headbutt',
          pool: ['Exeggcute', 'Ledyba', 'Pineco', 'Spinarak'],
        },
        {
          where: 'Cherrygrove City',
          how: 'Rock Smash or Headbutt',
          pool: ['Exeggcute', 'Ledyba', 'Pineco', 'Spinarak'],
        },
        {
          where: 'Route 30',
          how: 'Rock Smash or Headbutt',
          pool: ['Exeggcute', 'Ledyba', 'Pineco', 'Spinarak'],
        },
      ],
    },
    {
      pokemon: 'Marill',
      where: 'Mt. Mortar',
      how: 'Surfing',
      others: ['Goldeen'],
      first: [{ where: 'Route 10', how: 'Surfing', pool: ['Goldeen'] }],
    },
    {
      pokemon: 'Tangela',
      where: 'Route 21',
      how: 'Walking, night',
      others: ['Rattata'],
      first: [
        { where: 'Cianwood City', how: 'Rock Smash or Headbutt', pool: ['Geodude', 'Shuckle'] },
        { where: 'Vermilion City', how: 'Rock Smash or Headbutt', pool: ['Geodude', 'Shuckle'] },
        { where: 'Route 46', how: 'Walking, night', pool: ['Geodude', 'Rattata'] },
      ],
    },
    {
      pokemon: 'Clamperl',
      where: 'Route 20',
      how: 'Super Rod',
      others: ['Tentacool', 'Wooper'],
      first: [
        { where: 'New Bark Town', how: 'Surfing', pool: ['Tentacool'] },
        { where: 'Ruins of Alph', how: 'Surfing', pool: ['Wooper'] },
      ],
    },
    {
      pokemon: 'Scyther',
      where: 'Route 28',
      how: 'Rock Smash or Headbutt',
      others: ['Aipom', 'Heracross', 'Pineco'],
      first: [
        {
          where: 'Route 46',
          how: 'Rock Smash or Headbutt',
          pool: ['Aipom', 'Heracross', 'Pineco'],
        },
        {
          where: 'Route 47',
          how: 'Rock Smash or Headbutt',
          pool: ['Aipom', 'Heracross', 'Pineco'],
        },
        {
          where: 'Route 48',
          how: 'Rock Smash or Headbutt',
          pool: ['Aipom', 'Heracross', 'Pineco'],
        },
      ],
    },
    {
      pokemon: 'Zubat',
      where: 'Route 28',
      how: 'Walking, night',
      others: ['Poliwag', 'Tangela'],
      first: [
        { where: 'Route 30', how: 'Surfing', pool: ['Poliwag'] },
        { where: 'Cerulean Cave', how: 'Rock Smash or Headbutt', pool: ['Geodude'] },
        { where: 'Route 46', how: 'Walking, night', pool: ['Geodude', 'Rattata'] },
        { where: 'Route 21', how: 'Walking, night', pool: ['Rattata', 'Tangela'] },
      ],
    },
    {
      pokemon: 'Lapras',
      where: 'Mt. Silver',
      how: 'Surfing',
      others: ['Goldeen', 'Poliwag', 'Psyduck', 'Wooper'],
      first: [
        { where: 'Route 30', how: 'Surfing', pool: ['Poliwag'] },
        { where: 'Ruins of Alph', how: 'Surfing', pool: ['Wooper'] },
        { where: 'Ilex Forest', how: 'Surfing', pool: ['Psyduck'] },
        { where: 'Route 10', how: 'Surfing', pool: ['Goldeen'] },
      ],
    },
  ],
};
