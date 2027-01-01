import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Tentacool',
      spots: [
        { how: 'Surfing', where: ['New Bark Town', 'Route 34'] },
        { how: 'Old Rod', where: ['Vermilion City', 'Route 21', 'Cinnabar Island'] },
        { how: 'Good Rod', where: ['Pallet Town'] },
      ],
    },
    {
      pokemon: 'Poliwag',
      spots: [
        { how: 'Surfing', where: ['Violet City', 'Ecruteak City', 'Viridian City', 'Route 28'] },
        { how: 'Old Rod', where: ['Viridian City', 'Route 22'] },
      ],
    },
    {
      pokemon: 'Slowpoke',
      spots: [
        { how: 'Surfing', where: ['Slowpoke Well', 'Route 43', 'Route 12', 'Route 13'] },
      ],
    },
    {
      pokemon: 'Psyduck',
      spots: [
        { how: 'Surfing', where: ['Ilex Forest', 'Route 35', 'Route 6'] },
        { how: 'Good Rod', where: ['Viridian City'] },
      ],
    },
    {
      pokemon: 'Magikarp',
      spots: [
        { how: 'Old Rod', where: ['Ecruteak City', 'Route 43', 'Route 12', 'Route 13', 'Fuchsia City', 'Cerulean Cave 1F'] },
        { how: 'Surfing', where: ['Lake of Rage', 'Blackthorn City', 'Route 45', 'Fuchsia City'] },
      ],
    },
    {
      pokemon: 'Goldeen',
      spots: [
        { how: 'Surfing', where: ['Route 42', 'Route 4', 'Route 9'] },
        { how: 'Old Rod', where: ['Route 42', 'Mt. Mortar 1F'] },
        { how: 'Good Rod', where: ['Cerulean City', 'Route 24', 'Route 25', 'Route 9'] },
      ],
    },
    {
      pokemon: 'Horsea',
      spots: [
        { how: 'Surfing', where: ['Whirl Islands 1F', 'Whirl Islands B2F'] },
        { how: 'Old Rod', where: ['Whirl Islands 1F', 'Whirl Islands B2F'] },
        { how: 'Good Rod', where: ['Whirl Islands 1F', 'Whirl Islands B2F'] },
      ],
    },
    {
      pokemon: 'Buizel',
      spots: [
        { how: 'Surfing', where: ['Route 27', 'Route 26'] },
      ],
    },
    {
      pokemon: 'Chinchou',
      spots: [
        { how: 'Old Rod', where: ['Route 10'] },
        { how: 'Good Rod', where: ['Route 10'] },
      ],
    },
    {
      pokemon: 'Nosepass',
      spots: [
        { how: 'Rock Smash', where: ['Rock Tunnel B1F', 'Cerulean Cave 1F', 'Cerulean Cave B1F'] },
      ],
    },
    {
      pokemon: 'Grimer',
      spots: [
        { how: 'Surfing', where: ['Celadon City'] },
      ],
    },
    {
      pokemon: 'Staryu',
      spots: [
        { how: 'Super Rod', where: ['Pallet Town'] },
      ],
    },
    {
      pokemon: 'Finneon',
      spots: [
        { how: 'Old Rod', where: ['Pallet Town'] },
      ],
    },
  ],
  chains: [
    {
      pokemon: 'Staryu',
      where: 'Olivine City',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [
        { where: 'Ecruteak City', how: 'Old Rod', pool: ['Magikarp'] },
      ],
    },
    {
      pokemon: 'Lotad',
      where: 'Route 30',
      how: 'Surfing',
      others: ['Poliwag'],
      first: [
        { where: 'Violet City', how: 'Surfing', pool: ['Poliwag'] },
      ],
    },
    {
      pokemon: 'Surskit',
      where: 'Route 31',
      how: 'Surfing',
      others: ['Marill'],
      first: [
        { where: 'Cherrygrove City', how: 'Surfing', pool: ['Marill'] },
      ],
    },
    {
      pokemon: 'Phione',
      where: 'Route 40',
      how: 'Surfing',
      others: ['Tentacool', 'Wingull'],
      first: [
        { where: 'New Bark Town', how: 'Surfing', pool: ['Tentacool'] },
        { where: 'Olivine City', how: 'Surfing', pool: ['Tentacool', 'Wingull'] },
      ],
    },
    {
      pokemon: 'Feebas',
      where: 'Lake of Rage',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [
        { where: 'Ecruteak City', how: 'Old Rod', pool: ['Magikarp'] },
      ],
    },
    {
      pokemon: 'Remoraid',
      where: 'Route 44',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [
        { where: 'Ecruteak City', how: 'Old Rod', pool: ['Magikarp'] },
      ],
    },
    {
      pokemon: 'Dratini',
      where: 'Blackthorn City',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [
        { where: 'Ecruteak City', how: 'Old Rod', pool: ['Magikarp'] },
      ],
    },
    {
      pokemon: 'Relicanth',
      where: 'Cinnabar Island',
      how: 'Surfing',
      others: ['Tentacool'],
      first: [
        { where: 'New Bark Town', how: 'Surfing', pool: ['Tentacool'] },
      ],
    },
    {
      pokemon: 'Wailmer',
      where: 'Route 20',
      how: 'Surfing',
      others: ['Tentacool', 'Wingull'],
      first: [
        { where: 'New Bark Town', how: 'Surfing', pool: ['Tentacool'] },
        { where: 'Olivine City', how: 'Surfing', pool: ['Tentacool', 'Wingull'] },
      ],
    },
    {
      pokemon: 'Clamperl',
      where: 'Route 20',
      how: 'Good Rod',
      others: ['Finneon', 'Goldeen'],
      first: [
        { where: 'Route 42', how: 'Surfing', pool: ['Goldeen'] },
        { where: 'Pallet Town', how: 'Old Rod', pool: ['Finneon'] },
      ],
    },
    {
      pokemon: 'Shellder',
      where: 'Vermilion City',
      how: 'Super Rod',
      others: ['Chinchou', 'Tentacool'],
      first: [
        { where: 'New Bark Town', how: 'Surfing', pool: ['Tentacool'] },
        { where: 'Route 10', how: 'Old Rod', pool: ['Chinchou'] },
      ],
    },
    {
      pokemon: 'Zubat',
      where: 'Seafoam Islands 1F',
      how: 'Walking, day',
      others: ['Psyduck', 'Slowpoke'],
      first: [
        { where: 'Slowpoke Well', how: 'Surfing', pool: ['Slowpoke'] },
        { where: 'Ilex Forest', how: 'Surfing', pool: ['Psyduck'] },
      ],
    },
  ],
};
