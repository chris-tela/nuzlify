import { describe, expect, it } from 'vitest';
import { normalize, prepareIndex, queryTerms, renderResults, search, type SearchEntry } from './search';

const entries: SearchEntry[] = [
  {
    url: 'https://nuzlify.com/guides/emerald',
    title: 'Pokemon Emerald Nuzlocke Guide | Nuzlify',
    description: 'Complete Nuzlocke guide for Pokemon Emerald with gym leaders and level caps.',
    text: 'Emerald Nuzlocke Guide. Gym leaders, level caps and starter analysis.',
  },
  {
    url: 'https://nuzlify.com/maps/emerald-hoenn/route-102',
    title: 'Route 102 – Pokémon Emerald Map | Nuzlify',
    description: 'Wild Pokémon on Route 102 in Emerald.',
    text: 'Route 102 Pokémon Ralts Grass 4% Lv. 4 Zigzagoon Grass 30% Lv. 3',
  },
  {
    url: 'https://nuzlify.com/guides/platinum',
    title: 'Pokemon Platinum Nuzlocke Guide | Nuzlify',
    description: 'Complete Nuzlocke guide for Pokemon Platinum.',
    text: 'Platinum gym leaders and level caps.',
  },
];
const index = prepareIndex(entries);

describe('normalize / queryTerms', () => {
  it('folds accents and drops stopwords', () => {
    expect(normalize('Pokémon Heart & Soul')).toBe('pokemon heart and soul');
    expect(queryTerms('Where do I catch Ralts in Emerald?')).toEqual(['catch', 'ralts', 'emerald']);
    expect(queryTerms('the')).toEqual(['the']);
  });
});

describe('search', () => {
  it('ranks the page matching every term first', () => {
    expect(search(index, 'ralts emerald')[0].entry.url).toBe('https://nuzlify.com/maps/emerald-hoenn/route-102');
    expect(search(index, 'emerald nuzlocke guide')[0].entry.url).toBe('https://nuzlify.com/guides/emerald');
    expect(search(index, 'platinum level caps')[0].entry.url).toBe('https://nuzlify.com/guides/platinum');
  });

  it('returns nothing for unmatched or empty queries', () => {
    expect(search(index, 'zzzz')).toEqual([]);
    expect(search(index, '   ')).toEqual([]);
  });
});

describe('renderResults', () => {
  it('starts with the heading the scanner looks for', () => {
    const body = renderResults('ralts emerald', search(index, 'ralts emerald'));
    expect(body.startsWith('# Search results for: "ralts emerald"')).toBe(true);
    expect(body).toContain('[Route 102 – Pokémon Emerald Map | Nuzlify](https://nuzlify.com/maps/emerald-hoenn/route-102)');
  });

  it('says so when nothing matched', () => {
    const body = renderResults('zzzz', []);
    expect(body.startsWith('# Search results for: "zzzz"')).toBe(true);
    expect(body).toContain('No pages matched');
  });
});
