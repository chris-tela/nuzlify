import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    { pokemon: 'Whismur', spots: [{ how: 'Walking', where: ['Rusturf Tunnel'] }] },
    {
      pokemon: 'Magikarp',
      spots: [
        { how: 'Old Rod', where: ['Route 104'] },
        { how: 'Good Rod', where: ['Sootopolis City'] },
      ],
    },
    { pokemon: 'Marill', spots: [{ how: 'Surfing', where: ['Petalburg City'] }] },
    { pokemon: 'Tentacool', spots: [{ how: 'Surfing', where: ['Abandoned Ship'] }] },
    {
      pokemon: 'Zubat',
      spots: [
        { how: 'Walking', where: ['Seafloor Cavern'] },
        { how: 'Surfing', where: ['Victory Road'] },
      ],
    },
  ],
  chains: [
    {
      pokemon: 'Tentacool',
      where: 'Route 103',
      how: 'Old Rod',
      others: ['Magikarp'],
      first: [{ where: 'Route 104', how: 'Old Rod', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Staryu',
      where: 'Lilycove City',
      how: 'Super Rod',
      others: ['Wailmer'],
      first: [{ where: 'Route 105', how: 'Super Rod', pool: ['Wailmer'] }],
    },
    {
      pokemon: 'Spheal',
      where: 'Shoal Cave',
      how: 'Surfing',
      others: ['Tentacool', 'Zubat'],
      first: [
        { where: 'Abandoned Ship', how: 'Surfing', pool: ['Tentacool'] },
        { where: 'Seafloor Cavern', how: 'Walking', pool: ['Zubat'] },
      ],
    },
    {
      pokemon: 'Sableye',
      where: 'Cave of Origin',
      how: 'Walking',
      others: ['Zubat'],
      first: [{ where: 'Seafloor Cavern', how: 'Walking', pool: ['Zubat'] }],
    },
  ],
};
