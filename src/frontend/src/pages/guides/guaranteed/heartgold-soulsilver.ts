import type { GuaranteedEncounterData } from '../guaranteedData';

export const guaranteed: GuaranteedEncounterData = {
  direct: [
    {
      pokemon: 'Poliwag',
      spots: [
        {
          how: 'Surfing',
          where: [
            'Route 30',
            'Route 31',
            'Violet City',
            'Ecruteak City',
            'Route 44',
            'Viridian City',
            'Route 22',
            'Route 28',
          ],
        },
        { how: 'Super Rod', where: ['Mt. Moon'] },
      ],
    },
    {
      pokemon: 'Psyduck',
      spots: [{ how: 'Surfing', where: ['Ilex Forest', 'Route 35', 'Route 6'] }],
    },
    { pokemon: 'Slowpoke', spots: [{ how: 'Surfing', where: ['Slowpoke Well'] }] },
    {
      pokemon: 'Tentacool',
      spots: [
        {
          how: 'Surfing',
          where: [
            'New Bark Town',
            'Cherrygrove City',
            'Route 34',
            'Olivine City',
            'Route 40',
            'Cianwood City',
            'Route 27',
            'Route 26',
            'Pallet Town',
            'Route 21',
            'Cinnabar Island',
            'Route 20',
            'Route 19',
          ],
        },
      ],
    },
    {
      pokemon: 'Magikarp',
      spots: [
        {
          how: 'Surfing',
          where: [
            'Route 43',
            'Lake of Rage',
            'Blackthorn City',
            'Route 45',
            'Dark Cave',
            'Fuchsia City',
          ],
        },
        { how: 'Old Rod', where: ["Dragon's Den", 'Mt. Moon'] },
      ],
    },
    { pokemon: 'Grimer', spots: [{ how: 'Surfing', where: ['Celadon City'] }] },
  ],
  chains: [
    {
      pokemon: 'Zubat',
      where: 'Route 33',
      how: 'Walking, night',
      others: ['Rattata'],
      versions: ['HeartGold'],
      first: [{ where: 'Sprout Tower', how: 'Walking, day', pool: ['Rattata'] }],
    },
    {
      pokemon: 'Slowpoke',
      where: 'Slowpoke Well',
      how: 'Walking',
      others: ['Zubat'],
      versions: ['HeartGold'],
      first: [
        { where: 'Sprout Tower', how: 'Walking, day', pool: ['Rattata'] },
        { where: 'Route 33', how: 'Walking, night', pool: ['Rattata', 'Zubat'] },
      ],
    },
    {
      pokemon: 'Magikarp',
      where: 'New Bark Town',
      how: 'Old Rod',
      others: ['Tentacool'],
      first: [{ where: 'Cherrygrove City', how: 'Surfing', pool: ['Tentacool'] }],
    },
    {
      pokemon: 'Staryu',
      where: 'Cherrygrove City',
      how: 'Good Rod, night',
      others: ['Krabby', 'Magikarp'],
      first: [
        { where: 'Route 34', how: 'Old Rod', pool: ['Krabby', 'Magikarp'] },
        { where: 'Olivine City', how: 'Old Rod', pool: ['Krabby', 'Magikarp'] },
      ],
    },
    {
      pokemon: 'Heracross',
      where: 'Route 47',
      how: 'Headbutt',
      others: ['Caterpie', 'Exeggcute', 'Hoothoot', 'Pineco', 'Spinarak'],
      versions: ['HeartGold'],
      first: [
        { where: 'Violet City', how: 'Headbutt', pool: ['Exeggcute', 'Hoothoot', 'Pineco'] },
        { where: 'Route 32', how: 'Headbutt', pool: ['Exeggcute', 'Hoothoot', 'Pineco'] },
        {
          where: 'New Bark Town',
          how: 'Headbutt',
          pool: ['Exeggcute', 'Hoothoot', 'Pineco', 'Spinarak'],
        },
        {
          where: 'Route 29',
          how: 'Headbutt',
          pool: ['Exeggcute', 'Hoothoot', 'Pineco', 'Spinarak'],
        },
        { where: 'Ilex Forest', how: 'Headbutt', pool: ['Caterpie', 'Hoothoot', 'Pineco'] },
      ],
    },
    {
      pokemon: 'Heracross',
      where: 'Route 47',
      how: 'Headbutt',
      others: ['Exeggcute', 'Hoothoot', 'Ledyba', 'Pineco', 'Weedle'],
      versions: ['SoulSilver'],
      first: [
        { where: 'Violet City', how: 'Headbutt', pool: ['Exeggcute', 'Hoothoot', 'Pineco'] },
        { where: 'Route 32', how: 'Headbutt', pool: ['Exeggcute', 'Hoothoot', 'Pineco'] },
        {
          where: 'New Bark Town',
          how: 'Headbutt',
          pool: ['Exeggcute', 'Hoothoot', 'Ledyba', 'Pineco'],
        },
        { where: 'Route 29', how: 'Headbutt', pool: ['Exeggcute', 'Hoothoot', 'Ledyba', 'Pineco'] },
        { where: 'Ilex Forest', how: 'Headbutt', pool: ['Hoothoot', 'Pineco', 'Weedle'] },
      ],
    },
    {
      pokemon: 'Dratini',
      where: "Dragon's Den",
      how: 'Good Rod',
      others: ['Magikarp'],
      first: [{ where: 'Route 43', how: 'Surfing', pool: ['Magikarp'] }],
    },
    {
      pokemon: 'Gastly',
      where: 'Bell Tower',
      how: 'Walking',
      others: ['Rattata'],
      first: [{ where: 'Sprout Tower', how: 'Walking, day', pool: ['Rattata'] }],
    },
    {
      pokemon: 'Zubat',
      where: 'Tohjo Falls',
      how: 'Walking',
      others: ['Rattata', 'Slowpoke'],
      versions: ['SoulSilver'],
      first: [
        { where: 'Sprout Tower', how: 'Walking, day', pool: ['Rattata'] },
        { where: 'Slowpoke Well', how: 'Surfing', pool: ['Slowpoke'] },
      ],
    },
    {
      pokemon: 'Exeggcute',
      where: 'Violet City',
      how: 'Headbutt',
      others: ['Hoothoot', 'Pineco'],
      first: [
        { where: 'Route 6', how: 'Headbutt', pool: ['Combee', 'Hoothoot', 'Pineco'] },
        { where: 'Route 8', how: 'Headbutt', pool: ['Combee', 'Hoothoot', 'Pineco'] },
        { where: 'Cerulean City', how: 'Headbutt', pool: ['Combee', 'Hoothoot', 'Pineco'] },
      ],
    },
    {
      pokemon: 'Growlithe',
      where: 'Route 7',
      how: 'Walking, day',
      others: ['Rattata', 'Spearow'],
      versions: ['HeartGold'],
      first: [
        { where: 'Sprout Tower', how: 'Walking, day', pool: ['Rattata'] },
        { where: 'Ruins of Alph', how: 'Rock Smash', pool: ['Geodude'] },
        { where: 'Route 46', how: 'Walking', pool: ['Geodude', 'Rattata', 'Spearow'] },
      ],
    },
    {
      pokemon: 'Aipom',
      where: 'Route 33',
      how: 'Headbutt',
      others: ['Heracross', 'Spearow'],
      first: [
        { where: 'Vermilion City', how: 'Headbutt', pool: ['Combee', 'Heracross', 'Spearow'] },
        { where: 'Route 7', how: 'Headbutt', pool: ['Combee', 'Heracross', 'Spearow'] },
        { where: 'Route 16', how: 'Headbutt', pool: ['Combee', 'Heracross', 'Spearow'] },
      ],
    },
    {
      pokemon: 'Starly',
      where: 'Pewter City',
      how: 'Headbutt',
      others: ['Hoothoot', 'Pineco', 'Wurmple'],
      first: [
        { where: 'Route 6', how: 'Headbutt', pool: ['Combee', 'Hoothoot', 'Pineco'] },
        { where: 'Route 8', how: 'Headbutt', pool: ['Combee', 'Hoothoot', 'Pineco'] },
        { where: 'Cerulean City', how: 'Headbutt', pool: ['Combee', 'Hoothoot', 'Pineco'] },
        { where: 'Route 3', how: 'Headbutt', pool: ['Hoothoot', 'Pineco', 'Wurmple'] },
      ],
    },
    {
      pokemon: 'Ponyta',
      where: 'Route 22',
      how: 'Walking, night',
      others: ['Rattata'],
      first: [{ where: 'Sprout Tower', how: 'Walking, day', pool: ['Rattata'] }],
    },
  ],
};
