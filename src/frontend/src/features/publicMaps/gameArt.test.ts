import { expect, test } from 'vitest';
import { mapRegion, versionArt } from './gameArt';

test('versionArt names the saved box art', () => {
  expect(versionArt('heartgold')).toBe('/images/games/heartgold.webp');
  expect(versionArt('black-2')).toBe('/images/games/black2.webp');
  expect(versionArt('blaze-black-2-redux')).toBe('/images/games/blaze-black-2-redux.webp');
});

test('mapRegion reads the guide card', () => {
  expect(mapRegion('heartgold-soulsilver')).toBe('Johto');
  expect(mapRegion('bb2-vw2-redux')).toBe('Unova');
  expect(mapRegion('nowhere')).toBeNull();
});
