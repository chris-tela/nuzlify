import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Frillish',
      spots: [{ how: 'Surfing', where: ['Virbank City', 'Virbank Complex', 'Route 4'] }],
    },
    { pokemon: 'Grimer', spots: [{ how: 'Surfing', where: ['Castelia Sewers'] }] },
    {
      pokemon: 'Drilbur',
      spots: [
        { how: 'Dust cloud', where: ['Mistralton Cave', 'Chargestone Cave', 'Seaside Cave'] },
      ],
    },
  ],
  chains: [
    {
      pokemon: 'Marill',
      where: 'Route 20',
      how: 'Rippling water (Surf)',
      others: ['Basculin'],
      first: [{ where: 'Aspertia City', how: 'Surfing', pool: ['Basculin'] }],
    },
    {
      pokemon: 'Buizel',
      where: 'Lostlorn Forest',
      how: 'Surfing',
      others: ['Basculin'],
      first: [{ where: 'Aspertia City', how: 'Surfing', pool: ['Basculin'] }],
    },
    {
      pokemon: 'Staryu',
      where: 'Undella Town',
      how: 'Surfing',
      others: ['Basculin', 'Frillish'],
      first: [
        { where: 'Aspertia City', how: 'Surfing', pool: ['Basculin'] },
        { where: 'Virbank City', how: 'Surfing', pool: ['Frillish'] },
      ],
    },
    {
      pokemon: 'Tangela',
      where: 'Route 13',
      how: 'Rustling grass',
      others: ['Audino', 'Emolga'],
      first: [
        { where: 'Virbank Complex', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 16', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
        { where: 'Route 5', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
      ],
    },
    {
      pokemon: 'Lapras',
      where: 'Village Bridge',
      how: 'Rippling water (Surf)',
      others: ['Basculin', 'Marill'],
      first: [
        { where: 'Aspertia City', how: 'Surfing', pool: ['Basculin'] },
        { where: 'Route 20', how: 'Rippling water (Surf)', pool: ['Basculin', 'Marill'] },
      ],
    },
    {
      pokemon: 'Gothita',
      where: 'Route 9',
      how: 'Rustling grass',
      others: ['Audino', 'Emolga', 'Minccino'],
      versions: ['Black 2'],
      first: [
        { where: 'Virbank Complex', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 16', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
        { where: 'Route 5', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
      ],
    },
    {
      pokemon: 'Solosis',
      where: 'Route 9',
      how: 'Rustling grass',
      others: ['Audino', 'Emolga', 'Minccino'],
      versions: ['White 2'],
      first: [
        { where: 'Virbank Complex', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 16', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
        { where: 'Route 5', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
      ],
    },
    {
      pokemon: 'Gligar',
      where: 'Route 11',
      how: 'Rustling grass',
      others: ['Audino', 'Emolga', 'Marill'],
      first: [
        { where: 'Virbank Complex', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Aspertia City', how: 'Surfing', pool: ['Basculin'] },
        { where: 'Route 20', how: 'Rippling water (Surf)', pool: ['Basculin', 'Marill'] },
        { where: 'Route 22', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Marill'] },
      ],
    },
  ],
};
