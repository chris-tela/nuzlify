import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    { pokemon: 'Whismur', spots: [{ how: 'Walking', where: ['Rusturf Tunnel'] }] },
    { pokemon: 'Magikarp', spots: [{ how: 'Old Rod', where: ['Route 104', 'Sootopolis City'] }] },
    { pokemon: 'Psyduck', spots: [{ how: 'Surfing', where: ['Safari Zone'] }] },
    { pokemon: 'Zubat', spots: [{ how: 'Walking', where: ['Seafloor Cavern', 'Scorched Slab'] }] },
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
      pokemon: 'Feebas',
      where: 'Route 119',
      how: 'Old Rod',
      others: ['Magikarp', 'Tentacool'],
      first: [
        { where: 'Route 104', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Route 103', how: 'Old Rod', pool: ['Magikarp', 'Tentacool'] },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Lilycove City',
      how: 'Super Rod',
      others: ['Wailmer'],
      first: [{ where: 'Route 103', how: 'Super Rod', pool: ['Wailmer'] }],
    },
    {
      pokemon: 'Zubat',
      where: 'Shoal Cave',
      how: 'Surfing',
      others: ['Tentacool'],
      first: [
        { where: 'Route 104', how: 'Old Rod', pool: ['Magikarp'] },
        { where: 'Route 103', how: 'Old Rod', pool: ['Magikarp', 'Tentacool'] },
      ],
    },
    {
      pokemon: 'Sableye',
      where: 'Cave of Origin',
      how: 'Walking',
      others: ['Zubat'],
      versions: ['Alpha Sapphire'],
      first: [{ where: 'Seafloor Cavern', how: 'Walking', pool: ['Zubat'] }],
    },
  ],
};
