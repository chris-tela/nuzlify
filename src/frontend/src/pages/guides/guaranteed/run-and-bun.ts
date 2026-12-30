import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    { pokemon: 'Geodude', spots: [{ how: 'Rock Smash', where: ['Route 114'] }] },
    { pokemon: 'Zorua', spots: [{ how: 'Walking', where: ['Route 130'] }] },
  ],
  chains: [
    {
      pokemon: 'Bergmite',
      where: 'Granite Cave',
      how: 'Rock Smash',
      others: ['Geodude'],
      first: [{ where: 'Route 114', how: 'Rock Smash', pool: ['Geodude'] }],
    },
  ],
};
