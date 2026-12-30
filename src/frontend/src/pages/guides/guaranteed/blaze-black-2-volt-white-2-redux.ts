import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    { pokemon: 'Barboach', spots: [{ how: 'Super Rod', where: ['Relic Passage'] }] },
    { pokemon: 'Psyduck', spots: [{ how: 'Super Rod', where: ['Route 14'] }] },
  ],
  chains: [
    {
      pokemon: 'Buizel',
      where: 'Lostlorn Forest',
      how: 'Surfing',
      others: ['Basculin'],
      first: [
        { where: 'Route 4', how: 'Surfing', pool: ['Frillish', 'Tentacool'] },
        { where: 'Virbank City', how: 'Surfing', pool: ['Basculin', 'Frillish', 'Tentacool'] },
        {
          where: 'Virbank Complex Outside',
          how: 'Surfing',
          pool: ['Basculin', 'Frillish', 'Tentacool'],
        },
      ],
    },
    {
      pokemon: 'Staryu',
      where: 'Undella Town',
      how: 'Surfing',
      others: ['Basculin', 'Frillish'],
      first: [
        { where: 'Route 4', how: 'Surfing', pool: ['Frillish', 'Tentacool'] },
        { where: 'Virbank City', how: 'Surfing', pool: ['Basculin', 'Frillish', 'Tentacool'] },
        {
          where: 'Virbank Complex Outside',
          how: 'Surfing',
          pool: ['Basculin', 'Frillish', 'Tentacool'],
        },
      ],
    },
    {
      pokemon: 'Dratini',
      where: 'Route 20',
      how: 'Super Rod',
      others: ['Basculin'],
      first: [
        { where: 'Route 14', how: 'Super Rod', pool: ['Psyduck'] },
        { where: 'Lostlorn Forest', how: 'Super Rod', pool: ['Basculin', 'Psyduck'] },
      ],
    },
    {
      pokemon: 'Feebas',
      where: 'Clay Tunnel',
      how: 'Surfing',
      others: ['Seel'],
      first: [
        { where: 'Route 14', how: 'Super Rod', pool: ['Psyduck'] },
        { where: 'Lostlorn Forest', how: 'Super Rod', pool: ['Basculin', 'Psyduck'] },
        { where: 'Route 6', how: 'Surfing', pool: ['Basculin', 'Seel'] },
      ],
    },
    {
      pokemon: 'Magikarp',
      where: 'Floccesy Ranch',
      how: 'Surfing',
      others: ['Basculin'],
      first: [
        { where: 'Route 14', how: 'Super Rod', pool: ['Psyduck'] },
        { where: 'Lostlorn Forest', how: 'Super Rod', pool: ['Basculin', 'Psyduck'] },
      ],
    },
    {
      pokemon: 'Shellos',
      where: 'Relic Passage',
      how: 'Surfing',
      others: ['Basculin'],
      first: [
        { where: 'Route 14', how: 'Super Rod', pool: ['Psyduck'] },
        { where: 'Lostlorn Forest', how: 'Super Rod', pool: ['Basculin', 'Psyduck'] },
      ],
    },
    {
      pokemon: 'Frillish',
      where: 'Seaside Cave',
      how: 'Surfing',
      others: ['Seel'],
      first: [
        { where: 'Relic Passage', how: 'Super Rod', pool: ['Barboach'] },
        { where: 'Clay Tunnel', how: 'Super Rod', pool: ['Barboach', 'Seel'] },
      ],
    },
    {
      pokemon: 'Tentacool',
      where: 'Route 4',
      how: 'Surfing',
      others: ['Frillish'],
      first: [
        { where: 'Relic Passage', how: 'Super Rod', pool: ['Barboach'] },
        { where: 'Clay Tunnel', how: 'Super Rod', pool: ['Barboach', 'Seel'] },
        { where: 'Seaside Cave', how: 'Surfing', pool: ['Frillish', 'Seel'] },
      ],
    },
    {
      pokemon: 'Shellder',
      where: 'Route 21',
      how: 'Rippling water (Surf)',
      others: ['Basculin'],
      first: [
        { where: 'Route 14', how: 'Super Rod', pool: ['Psyduck'] },
        { where: 'Lostlorn Forest', how: 'Super Rod', pool: ['Basculin', 'Psyduck'] },
      ],
    },
    {
      pokemon: 'Chinchou',
      where: 'Route 6',
      how: 'Super Rod',
      others: ['Barboach', 'Tentacool'],
      first: [
        { where: 'Relic Passage', how: 'Super Rod', pool: ['Barboach'] },
        { where: 'Route 4', how: 'Rippling water (Surf)', pool: ['Alomomola', 'Tentacool'] },
        { where: 'Humilau City', how: 'Rippling water (Surf)', pool: ['Alomomola', 'Tentacool'] },
      ],
    },
    {
      pokemon: 'Clamperl',
      where: 'Humilau City',
      how: 'Surfing',
      others: ['Tentacool'],
      first: [
        { where: 'Route 4', how: 'Surfing', pool: ['Frillish', 'Tentacool'] },
        {
          where: 'Virbank City',
          how: 'Rippling water (Surf)',
          pool: ['Alomomola', 'Frillish', 'Tentacool'],
        },
        {
          where: 'Virbank Complex Outside',
          how: 'Rippling water (Surf)',
          pool: ['Alomomola', 'Frillish', 'Tentacool'],
        },
      ],
    },
    {
      pokemon: 'Lotad',
      where: 'Route 22',
      how: 'Surfing',
      others: ['Surskit'],
      first: [
        { where: 'Route 14', how: 'Super Rod', pool: ['Psyduck'] },
        { where: 'Lostlorn Forest', how: 'Super Rod', pool: ['Basculin', 'Psyduck'] },
        { where: 'Route 19', how: 'Rippling water (Super Rod)', pool: ['Basculin', 'Surskit'] },
      ],
    },
    {
      pokemon: 'Poliwag',
      where: 'Floccesy Ranch',
      how: 'Super Rod',
      others: ['Goldeen'],
      first: [
        { where: 'Route 14', how: 'Super Rod', pool: ['Psyduck'] },
        { where: 'Lostlorn Forest', how: 'Super Rod', pool: ['Basculin', 'Psyduck'] },
        { where: 'Route 22', how: 'Super Rod', pool: ['Basculin', 'Goldeen'] },
      ],
    },
    {
      pokemon: 'Marill',
      where: 'Route 11',
      how: 'Rustling grass',
      others: ['Audino', 'Emolga'],
      first: [
        { where: 'Route 19', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 23', how: 'Rustling grass', pool: ['Audino', 'Emolga'] },
      ],
    },
    {
      pokemon: 'Exeggcute',
      where: 'Village Bridge',
      how: 'Rustling grass',
      others: ['Audino', 'Dunsparce', 'Emolga', 'Marill'],
      first: [
        { where: 'Route 19', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 20', how: 'Rustling grass', pool: ['Audino', 'Dunsparce'] },
        { where: 'Route 23', how: 'Rustling grass', pool: ['Audino', 'Emolga'] },
        { where: 'Route 11', how: 'Rustling grass', pool: ['Audino', 'Emolga', 'Marill'] },
      ],
    },
    {
      pokemon: 'Starly',
      where: 'Route 12',
      how: 'Rustling grass',
      others: ['Audino', 'Dunsparce', 'Emolga'],
      first: [
        { where: 'Route 19', how: 'Rustling grass', pool: ['Audino'] },
        { where: 'Route 20', how: 'Rustling grass', pool: ['Audino', 'Dunsparce'] },
        { where: 'Route 23', how: 'Rustling grass', pool: ['Audino', 'Emolga'] },
      ],
    },
    {
      pokemon: 'Lapras',
      where: 'Village Bridge',
      how: 'Surfing',
      others: ['Basculin', 'Marill'],
      first: [
        { where: 'Lostlorn Forest', how: 'Surfing', pool: ['Basculin', 'Buizel'] },
        { where: 'Route 14', how: 'Surfing', pool: ['Basculin', 'Buizel'] },
        { where: 'Victory Road', how: 'Surfing', pool: ['Basculin', 'Buizel', 'Marill'] },
      ],
    },
  ],
};
