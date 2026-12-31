import { describe, expect, it } from 'vitest';
import { GUIDES } from './guideList';
import { isGuaranteed, type GuaranteedEncounterData } from './guaranteedData';

const slugs = GUIDES.map((g) => g.path.replace('/guides/', ''));
const files = import.meta.glob<{ guaranteed: GuaranteedEncounterData }>('./guaranteed/*.ts', {
  eager: true,
});
const pages = import.meta.glob<string>('./*GuidePage.tsx', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const tables = import.meta.glob<string>('./*Data.ts', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const step = (pool: string[]) => ({ where: 'x', how: 'Walking', pool });
const chain = (others: string[], pools: string[][]) => ({
  pokemon: 'Shinx',
  where: 'x',
  how: 'Walking',
  others,
  first: pools.map(step),
});

describe('isGuaranteed', () => {
  it('accepts as many identical pools as there are lines to rule out', () => {
    expect(
      isGuaranteed(
        chain(
          ['Bidoof', 'Starly'],
          [
            ['Bidoof', 'Starly'],
            ['Bidoof', 'Starly'],
          ]
        )
      )
    ).toBe(true);
  });

  it('rejects a setup that only works by luck', () => {
    expect(isGuaranteed(chain(['Bidoof', 'Starly'], [['Bidoof', 'Starly']]))).toBe(false);
    expect(isGuaranteed(chain(['Bidoof'], [['Bidoof', 'Kricketot']]))).toBe(false);
  });

  it('rejects a setup that can use up the target', () => {
    expect(isGuaranteed(chain(['Bidoof'], [['Bidoof', 'Shinx'], ['Bidoof']]))).toBe(false);
  });
});

describe.each(slugs)('guaranteed encounters: %s', (slug) => {
  const data = files[`./guaranteed/${slug}.ts`]?.guaranteed;

  it('has data', () => {
    expect(data, `add guaranteed/${slug}.ts`).toBeDefined();
    expect(data.direct.length).toBeGreaterThan(0);
    expect(data.chains.length).toBeGreaterThan(0);
  });

  it('is shown on the page and in its table of contents', () => {
    const page = Object.values(pages).find((src) => src.includes(`from './guaranteed/${slug}'`));
    expect(page, `render <GuaranteedEncounters> with guaranteed/${slug}.ts`).toContain(
      `<GuaranteedEncounters data={guaranteed} slug="${slug}"`
    );
    const toc = page!.match(/TABLE_OF_CONTENTS.*from '(\.\/\w+)'/)?.[1];
    if (toc) expect(tables[`${toc}.ts`]).toContain("id: 'guaranteed-encounters'");
    // Only a guide with no other section can go without a table of contents.
    else expect(page).not.toContain('<SectionHeading');
  });

  it.each(data.chains.map((c) => [`${c.pokemon}, ${c.where}`, c] as const))(
    '%s holds for every outcome',
    (_, c) => {
      expect(isGuaranteed(c)).toBe(true);
      // One encounter per place, so no place can appear twice.
      const places = [c.where, ...c.first.map((s) => s.where)];
      expect(new Set(places).size).toBe(places.length);
    }
  );
});
