import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    { pokemon: 'Clamperl', spots: [{ how: 'Old Rod', where: ['Route 107', 'Route 128'] }] },
    { pokemon: 'Magikarp', spots: [{ how: 'Old Rod', where: ['Route 104 (south)'] }] },
    { pokemon: 'Squirtle', spots: [{ how: 'Old Rod', where: ['Route 109'] }] },
    {
      pokemon: 'Geodude',
      spots: [
        { how: 'Rock Smash', where: ['Route 111', 'Route 114', 'Safari Zone', 'Victory Road'] },
      ],
    },
    { pokemon: 'Horsea', spots: [{ how: 'Old Rod', where: ['Route 134'] }] },
    { pokemon: 'Grimer', spots: [{ how: 'Old Rod', where: ['Scorched Slab'] }] },
    { pokemon: 'Spheal', spots: [{ how: 'Old Rod', where: ['Route 125'] }] },
    { pokemon: 'Slowpoke', spots: [{ how: 'Old Rod', where: ['Route 126'] }] },
  ],
  chains: [
    {
      pokemon: 'Spheal',
      where: 'Dewford Town',
      how: 'Good Rod',
      others: ['Clamperl', 'Seel'],
      first: [
        { where: 'Route 106', how: 'Old Rod', pool: ['Seel'] },
        { where: 'Route 107', how: 'Old Rod', pool: ['Clamperl'] },
      ],
    },
    {
      pokemon: 'Marill',
      where: 'Petalburg City',
      how: 'Old Rod',
      others: ['Luvdisc'],
      first: [
        { where: 'Route 104 (south)', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Route 111', how: 'Old Rod', pool: ['Goldeen', 'Magikarp'] },
        { where: 'Littleroot Town', how: 'Old Rod', pool: ['Goldeen', 'Luvdisc'] },
      ],
    },
    {
      pokemon: 'Totodile',
      where: 'Littleroot Town',
      how: 'Surfing',
      others: ['Squirtle'],
      first: [{ where: 'Route 109', how: 'Old Rod', pool: ['Squirtle'] }],
    },
    {
      pokemon: 'Relicanth',
      where: 'Route 105',
      how: 'Good Rod',
      others: ['Magikarp', 'Qwilfish'],
      first: [
        { where: 'Route 104 (south)', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Route 108', how: 'Old Rod', pool: ['Magikarp', 'Tentacool'] },
        { where: 'Route 114', how: 'Old Rod', pool: ['Qwilfish', 'Tentacool'] },
      ],
    },
    {
      pokemon: 'Tentacool',
      where: 'Route 108',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [{ where: 'Route 104 (south)', how: 'Old Rod', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Psyduck',
      where: 'Route 120',
      how: 'Good Rod',
      others: ['Corphish', 'Krabby'],
      first: [
        { where: 'Route 109', how: 'Old Rod', pool: ['Squirtle'] },
        { where: 'Safari Zone', how: 'Old Rod', pool: ['Corphish', 'Squirtle'] },
        { where: 'Route 117', how: 'Old Rod', pool: ['Corphish', 'Krabby'] },
      ],
    },
    {
      pokemon: 'Lotad',
      where: 'Route 123',
      how: 'Old Rod',
      others: ['Qwilfish'],
      first: [
        { where: 'Route 134', how: 'Good Rod', pool: ['Remoraid'] },
        { where: 'Route 110', how: 'Old Rod', pool: ['Qwilfish', 'Remoraid'] },
      ],
    },
    {
      pokemon: 'Gastly',
      where: 'Route 122',
      how: 'Super Rod',
      others: ['Qwilfish', 'Tentacool'],
      first: [
        { where: 'Route 103', how: 'Old Rod', pool: ['Remoraid', 'Tentacool'] },
        { where: 'Route 105', how: 'Old Rod', pool: ['Remoraid', 'Tentacool'] },
        { where: 'Route 110', how: 'Old Rod', pool: ['Qwilfish', 'Remoraid'] },
      ],
    },
    {
      pokemon: 'Poliwag',
      where: 'Route 114',
      how: 'Good Rod',
      others: ['Barboach', 'Carvanha'],
      first: [
        { where: 'Route 111', how: 'Super Rod', pool: ['Barboach'] },
        { where: 'Route 102', how: 'Old Rod', pool: ['Barboach', 'Carvanha'] },
      ],
    },
    {
      pokemon: 'Slowpoke',
      where: 'Mossdeep City',
      how: 'Good Rod',
      others: ['Clamperl'],
      first: [{ where: 'Route 107', how: 'Old Rod', pool: ['Clamperl'] }],
    },
    {
      pokemon: 'Shellder',
      where: 'Dewford Town',
      how: 'Old Rod',
      others: ['Spheal'],
      first: [{ where: 'Route 125', how: 'Old Rod', pool: ['Spheal'] }],
    },
    {
      pokemon: 'Heracross',
      where: 'Sootopolis City',
      how: 'Walking',
      others: ['Lotad'],
      first: [
        { where: 'Route 134', how: 'Good Rod', pool: ['Remoraid'] },
        { where: 'Route 110', how: 'Old Rod', pool: ['Qwilfish', 'Remoraid'] },
        { where: 'Route 123', how: 'Old Rod', pool: ['Lotad', 'Qwilfish'] },
      ],
    },
    {
      pokemon: 'Kabuto',
      where: 'Route 129',
      how: 'Good Rod',
      others: ['Carvanha', 'Tentacool'],
      first: [
        { where: 'Route 103', how: 'Old Rod', pool: ['Remoraid', 'Tentacool'] },
        { where: 'Route 105', how: 'Old Rod', pool: ['Remoraid', 'Tentacool'] },
        { where: 'Route 118', how: 'Old Rod', pool: ['Carvanha', 'Tentacool'] },
      ],
    },
    {
      pokemon: 'Omanyte',
      where: 'Route 129',
      how: 'Old Rod',
      others: ['Mantine'],
      first: [
        { where: 'Route 104 (south)', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Route 126', how: 'Old Rod', pool: ['Slowpoke'] },
        { where: 'Route 130', how: 'Good Rod', pool: ['Magikarp', 'Mantine', 'Slowpoke'] },
      ],
    },
    {
      pokemon: 'Lapras',
      where: 'Route 133',
      how: 'Super Rod',
      others: ['Carvanha', 'Horsea', 'Wailmer'],
      first: [
        { where: 'Route 104 (south)', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Route 134', how: 'Old Rod', pool: ['Horsea'] },
        { where: 'Route 119', how: 'Old Rod', pool: ['Carvanha', 'Magikarp'] },
        { where: 'Route 108', how: 'Super Rod', pool: ['Carvanha', 'Wailmer'] },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Route 132',
      how: 'Good Rod',
      others: ['Mantine', 'Qwilfish'],
      first: [
        { where: 'Route 134', how: 'Good Rod', pool: ['Remoraid'] },
        { where: 'Route 110', how: 'Old Rod', pool: ['Qwilfish', 'Remoraid'] },
        { where: 'Route 133', how: 'Old Rod', pool: ['Mantine', 'Qwilfish'] },
      ],
    },
  ],
};
