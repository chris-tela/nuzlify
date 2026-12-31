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
    { pokemon: 'Psyduck', spots: [{ how: 'Surfing', where: ['Safari Zone'] }] },
    {
      pokemon: 'Zubat',
      spots: [
        { how: 'Walking', where: ['Seafloor Cavern'] },
        { how: 'Surfing', where: ['Victory Road'] },
      ],
    },
    { pokemon: 'Tentacool', spots: [{ how: 'Super Rod', where: ['Abandoned Ship'] }] },
  ],
  chains: [
    {
      pokemon: 'Tentacool',
      where: 'Route 103 (West)',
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
      pokemon: 'Sableye',
      where: 'Cave of Origin',
      how: 'Walking',
      others: ['Zubat'],
      versions: ['Sapphire'],
      first: [{ where: 'Seafloor Cavern', how: 'Walking', pool: ['Zubat'] }],
    },
    {
      pokemon: 'Spheal',
      where: 'Shoal Cave',
      how: 'Surfing',
      others: ['Tentacool', 'Zubat'],
      first: [
        { where: 'Seafloor Cavern', how: 'Walking', pool: ['Zubat'] },
        { where: 'Abandoned Ship', how: 'Super Rod', pool: ['Tentacool'] },
      ],
    },
  ],
};
