import { expect, test } from 'vitest';
import { resolveItemSpriteUrl, resolvePokemonSpriteUrl } from '@nuzlify/shared/utils/spriteResolvers';

// Sprite files drop apostrophes (farfetchd.webp, kings-rock.webp), as getPokemonSpritePath does.
test('drops apostrophes from Pokemon sprite names', () => {
  expect(resolvePokemonSpriteUrl("Farfetch'd")).toMatch(/\/assets\/sprites\/pokemon\/farfetchd\.webp$/);
  expect(resolvePokemonSpriteUrl("Oricorio-Pa'u")).toMatch(/\/oricorio-pau\.webp$/);
  expect(resolvePokemonSpriteUrl('Mr. Mime')).toMatch(/\/mr-mime\.webp$/);
});

test('Silvally memory forms use the base sprite', () => {
  expect(resolvePokemonSpriteUrl('Silvally-Dark')).toMatch(/\/silvally\.webp$/);
});

test("drops apostrophes from item sprite names (King's Rock)", () => {
  expect(resolveItemSpriteUrl("King's Rock")).toMatch(/\/assets\/sprites\/items\/kings-rock\.webp$/);
});
