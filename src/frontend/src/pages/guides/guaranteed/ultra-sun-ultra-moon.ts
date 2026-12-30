import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Tentacool',
      spots: [{ how: 'Splashing water while surfing', where: ['Hano Beach'] }],
    },
  ],
  chains: [
    {
      pokemon: 'Frillish',
      where: 'Route 14',
      how: 'Surfing on Lapras',
      others: ['Finneon', 'Tentacool', 'Wingull'],
      first: [
        { where: 'Hano Beach', how: 'Splashing water while surfing', pool: ['Tentacool'] },
        {
          where: "Hau'oli City",
          how: 'Surfing on Lapras',
          pool: ['Finneon', 'Mantyke', 'Tentacool', 'Wingull'],
        },
        {
          where: "Kala'e Bay",
          how: 'Surfing on Lapras',
          pool: ['Finneon', 'Mantyke', 'Tentacool', 'Wingull'],
        },
        {
          where: 'Melemele Sea',
          how: 'Surfing on Lapras',
          pool: ['Finneon', 'Mantyke', 'Tentacool', 'Wingull'],
        },
      ],
    },
    {
      pokemon: 'Shellder',
      where: "Kala'e Bay",
      how: 'Fishing Rod (bubbling spot)',
      others: ['Magikarp', 'Remoraid', 'Wishiwashi'],
      first: [
        { where: 'Route 13', how: 'Fishing Rod', pool: ['Bruxish', 'Magikarp', 'Wishiwashi'] },
        {
          where: 'Tapu Village',
          how: 'Fishing Rod (bubbling spot)',
          pool: ['Bruxish', 'Magikarp', 'Wishiwashi'],
        },
        {
          where: 'Route 14',
          how: 'Fishing Rod (bubbling spot)',
          pool: ['Bruxish', 'Magikarp', 'Wishiwashi'],
        },
        {
          where: 'Akala Outskirts',
          how: 'Fishing Rod (bubbling spot)',
          pool: ['Chinchou', 'Magikarp', 'Wishiwashi'],
        },
        {
          where: 'Route 8',
          how: 'Fishing Rod (bubbling spot)',
          pool: ['Chinchou', 'Magikarp', 'Remoraid', 'Wishiwashi'],
        },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Route 7',
      how: 'Fishing Rod',
      others: ['Magikarp', 'Wishiwashi'],
      first: [
        { where: 'Route 13', how: 'Fishing Rod', pool: ['Bruxish', 'Magikarp', 'Wishiwashi'] },
        {
          where: 'Tapu Village',
          how: 'Fishing Rod (bubbling spot)',
          pool: ['Bruxish', 'Magikarp', 'Wishiwashi'],
        },
        {
          where: 'Route 14',
          how: 'Fishing Rod (bubbling spot)',
          pool: ['Bruxish', 'Magikarp', 'Wishiwashi'],
        },
      ],
    },
    {
      pokemon: 'Krokorok',
      where: 'Haina Desert',
      how: 'Walking',
      others: ['Alolan Diglett'],
      first: [
        { where: 'Route 5', how: 'Ambush (moving grass, dust or hole)', pool: ['Alolan Diglett'] },
      ],
    },
  ],
};
