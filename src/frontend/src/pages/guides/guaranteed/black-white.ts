import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Drilbur',
      spots: [
        {
          how: 'Dust cloud',
          where: [
            'Wellspring Cave',
            'Chargestone Cave',
            'Mistralton Cave',
            'Twist Mountain',
            'Victory Road',
          ],
        },
      ],
    },
    {
      pokemon: 'Frillish',
      spots: [{ how: 'Surfing', where: ['Route 4', 'Driftveil City', 'Route 17', 'Route 18'] }],
    },
  ],
  chains: [
    {
      pokemon: 'Munna',
      where: 'The Dreamyard',
      how: 'Rustling grass',
      others: ['Audino'],
      first: [{ where: 'Route 1', how: 'Rustling grass', pool: ['Audino'] }],
    },
    {
      pokemon: 'Lillipup',
      where: 'Cold Storage',
      how: 'Rustling grass',
      others: ['Audino', 'Minccino'],
      first: [
        { where: 'Route 1', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 16', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
        { where: 'Route 5', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
      ],
    },
    {
      pokemon: 'Sewaddle',
      where: 'Route 6',
      how: 'Rustling grass',
      others: ['Audino', 'Emolga', 'Pidove'],
      first: [
        { where: 'Route 1', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 7', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Pidove'] },
        {
          where: 'Dragonspiral Tower',
          how: 'Rustling grass',
          pool: ['Audino', 'Emolga', 'Pidove'],
        },
      ],
    },
    {
      pokemon: 'Tympole',
      where: 'Icirrus City',
      how: 'Rippling water (Surf)',
      others: ['Stunfisk'],
      first: [{ where: 'Route 8', how: 'Surfing', pool: ['Stunfisk'] }],
    },
    {
      pokemon: 'Gothita',
      where: 'Route 9',
      how: 'Rustling grass',
      others: ['Audino', 'Emolga', 'Minccino'],
      versions: ['Black'],
      first: [
        { where: 'Route 1', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 16', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
        { where: 'Route 5', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
      ],
    },
    {
      pokemon: 'Solosis',
      where: 'Route 9',
      how: 'Rustling grass',
      others: ['Audino', 'Emolga', 'Minccino'],
      versions: ['White'],
      first: [
        { where: 'Route 1', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 16', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
        { where: 'Route 5', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Minccino'] },
      ],
    },
  ],
};
