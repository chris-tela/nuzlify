import { expect, test } from 'vitest';
import { getPokemonSpritePath } from './pokemonSprites';
import { resolveItemSpriteUrl, resolvePokemonSpriteUrl } from './spriteResolvers';

// Sprite files drop apostrophes (farfetchd.webp, kings-rock.webp), as getPokemonSpritePath does.
test('drops apostrophes from Pokemon sprite names', () => {
  expect(resolvePokemonSpriteUrl("Farfetch'd")).toMatch(/\/assets\/sprites\/pokemon\/farfetchd\.webp$/);
  expect(resolvePokemonSpriteUrl("Oricorio-Pa'u")).toMatch(/\/oricorio-pau\.webp$/);
  expect(resolvePokemonSpriteUrl('Mr. Mime')).toMatch(/\/mr-mime\.webp$/);
});

test('Silvally memory forms use the base sprite', () => {
  expect(resolvePokemonSpriteUrl('Silvally-Dark')).toMatch(/\/silvally\.webp$/);
});

test.each([
  ['Indeedee-F', 'indeedee-female'], ['Nidoran-F', 'nidoran-f'], ['Flabébé', 'flabebe'],
  ['Ogerpon-Wellspring', 'ogerpon-wellspring-mask'], ['blitzle-sevii', 'blitzle'],
  ['Darmanitan-Galar', 'darmanitan-galar-standard'], ['Arceus-Bug', 'arceus'],
])('%s is drawn with %s', (name, file) => {
  expect(resolvePokemonSpriteUrl(name)).toMatch(new RegExp(`/${file}\\.webp$`));
  expect(getPokemonSpritePath(name)).toBe(`/assets/sprites/pokemon/${file}.webp`);
});

test("drops apostrophes from item sprite names (King's Rock)", () => {
  expect(resolveItemSpriteUrl("King's Rock")).toMatch(/\/assets\/sprites\/items\/kings-rock\.webp$/);
});
