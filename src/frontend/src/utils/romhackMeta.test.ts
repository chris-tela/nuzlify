import { describe, expect, it } from 'vitest';
import { ROMHACKS, buildRomhackRegistry, romhackFor, type RomhackMeta } from './romhackMeta';

const base = { version: '1', base_game: 'x', region: 'y' };

describe('buildRomhackRegistry', () => {
  const registry = buildRomhackRegistry({
    '../../../data/rom_hacks/pokemon_new_hack/meta.json': {
      ...base, game: 'Pokemon New Hack', slug: 'new-hack', display_name: 'New Hack!',
      species_generation: 6, starters: ['eevee'], cover_art: 'new-hack.webp',
      level_caps: [
        ['Old style', 10],
        { boss: 'Leader A', trainer_name: 'Leader A', location: 'Gym A', battle_order: 4, cap: 12 },
      ],
    },
    '../../../data/rom_hacks/pokemon_two/meta.json': {
      ...base, game: 'Pokemon Two', slugs: ['two-a', 'two-b'], species_generation: 5,
      display_names: { 'two-a': 'Two A' }, cover_art: { 'two-b': 'two-b.webp' },
    },
    '../../../data/rom_hacks/_template/meta.json': { ...base, game: 'Template', slug: 'example-hack' },
    '../../../data/rom_hacks/pokemon_no_slug/meta.json': { ...base, game: 'No slug' },
  } as Record<string, RomhackMeta>);

  it('registers each slug and skips the template and slugless files', () => {
    expect([...registry.keys()].sort()).toEqual(['new-hack', 'two-a', 'two-b']);
  });

  it('reads the display name, generation, starters and cover art', () => {
    const hack = registry.get('new-hack')!;
    expect(hack).toMatchObject({
      folder: 'pokemon_new_hack', displayName: 'New Hack!', speciesGeneration: 6,
      starters: ['eevee'], coverArt: 'new-hack.webp',
    });
    expect(registry.get('two-a')!.displayName).toBe('Two A');
    expect(registry.get('two-b')!.displayName).toBeUndefined();
    expect(registry.get('two-a')!.coverArt).toBeUndefined();
    expect(registry.get('two-b')!.coverArt).toBe('two-b.webp');
  });

  it('keeps only the level caps that name a fight', () => {
    expect(registry.get('new-hack')!.levelCaps).toEqual([
      { boss: 'Leader A', trainer_name: 'Leader A', location: 'Gym A', battle_order: 4, cap: 12 },
    ]);
  });
});

describe('the bundled meta.json files', () => {
  it('register every existing hack with its mechanics generation', () => {
    const generations = Object.fromEntries([...ROMHACKS.values()].map((h) => [h.slug, h.speciesGeneration]));
    expect(generations).toEqual({
      unbound: 8, 'heart-and-soul': 9, 'emerald-kaizo': 3, 'radical-red': 9, 'run-and-bun': 8,
      'renegade-platinum': 7, 'blaze-black-2-redux': 8, 'volt-white-2-redux': 8,
      odyssey: 9, 'sacred-gold': 4, 'storm-silver': 4,
    });
  });

  it('leave out the template', () => {
    expect(romhackFor('example-hack')).toBeUndefined();
    expect(romhackFor(' Run-And-Bun ')?.folder).toBe('pokemon_run_and_bun');
  });
});
