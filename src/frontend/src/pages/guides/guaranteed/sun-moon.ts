import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Fomantis',
      spots: [{ how: 'Ambush (moving grass, dust or hole)', where: ['Lush Jungle'] }],
    },
    {
      pokemon: 'Tentacool',
      spots: [{ how: 'Splashing water while surfing', where: ['Hano Beach'] }],
    },
  ],
  chains: [
    {
      pokemon: 'Psyduck',
      where: 'Seaward Cave',
      how: 'Surfing on Lapras',
      others: ['Zubat'],
      first: [
        { where: 'Route 5', how: 'Ambush (moving grass, dust or hole)', pool: ['Alolan Diglett'] },
        { where: 'Verdant Cavern', how: 'Walking', pool: ['Alolan Diglett', 'Zubat'] },
      ],
    },
    {
      pokemon: 'Zubat',
      where: "Diglett's Tunnel",
      how: 'Walking',
      others: ['Alolan Diglett'],
      first: [
        { where: 'Route 5', how: 'Ambush (moving grass, dust or hole)', pool: ['Alolan Diglett'] },
      ],
    },
    {
      pokemon: 'Shellder',
      where: "Kala'e Bay",
      how: 'Fishing Rod',
      others: ['Magikarp', 'Wishiwashi'],
      first: [
        {
          where: 'Secluded Shore',
          how: 'Fishing Rod',
          pool: ['Bruxish', 'Magikarp', 'Wishiwashi'],
        },
        { where: 'Route 13', how: 'Fishing Rod', pool: ['Bruxish', 'Magikarp', 'Wishiwashi'] },
        { where: 'Tapu Village', how: 'Fishing Rod', pool: ['Bruxish', 'Magikarp', 'Wishiwashi'] },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Route 7',
      how: 'Fishing Rod',
      others: ['Magikarp', 'Wishiwashi'],
      first: [
        {
          where: 'Secluded Shore',
          how: 'Fishing Rod',
          pool: ['Bruxish', 'Magikarp', 'Wishiwashi'],
        },
        { where: 'Route 13', how: 'Fishing Rod', pool: ['Bruxish', 'Magikarp', 'Wishiwashi'] },
        { where: 'Tapu Village', how: 'Fishing Rod', pool: ['Bruxish', 'Magikarp', 'Wishiwashi'] },
      ],
    },
    {
      pokemon: 'Sandile',
      where: 'Haina Desert',
      how: 'Walking',
      others: ['Alolan Diglett'],
      first: [
        { where: 'Route 5', how: 'Ambush (moving grass, dust or hole)', pool: ['Alolan Diglett'] },
      ],
    },
    {
      pokemon: 'Dratini',
      where: 'Vast Poni Canyon',
      how: 'Fishing Rod',
      others: ['Barboach', 'Magikarp'],
      first: [
        {
          where: 'Seaward Cave',
          how: 'Fishing Rod (bubbling spot)',
          pool: ['Barboach', 'Magikarp'],
        },
        {
          where: 'Paniola Town',
          how: 'Fishing Rod (bubbling spot)',
          pool: ['Barboach', 'Magikarp'],
        },
      ],
    },
  ],
};
