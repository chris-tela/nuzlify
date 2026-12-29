import { describe, it, expect } from 'vitest';
import { resolveTrainerSpriteFallbackUrl } from './trainerSpriteFallback';

describe('resolveTrainerSpriteFallbackUrl', () => {
  it('maps a named Heart & Soul leader to the same leader in HeartGold', () => {
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hns_leader_falkner_hns.webp'))
      .toBe('/data-sprites/hgss_falkner.webp');
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hns_leader_surge_hns.webp'))
      .toBe('/data-sprites/hgss_lt_surge.webp');
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hns_champion_lance_hns.webp'))
      .toBe('/data-sprites/hgss_lance.webp');
  });

  it('maps a generic class to the same class', () => {
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hns_hiker.webp'))
      .toBe('/data-sprites/hgss_hiker.webp');
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hns_rocket_grunt_m_hns.webp'))
      .toBe('/data-sprites/hgss_rocket_grunt_m.webp');
  });

  it('falls back to Gold and Silver for a class HeartGold does not draw', () => {
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hns_kimono_girl_hns.webp'))
      .toBe('/data-sprites/gs_kimono_girl.webp');
  });

  it('accepts a resolved URL as well as a stored path', () => {
    expect(resolveTrainerSpriteFallbackUrl('/data-sprites/hns_hiker.webp'))
      .toBe('/data-sprites/hgss_hiker.webp');
    expect(resolveTrainerSpriteFallbackUrl('http://localhost:5173/data-sprites/hns_hiker.webp'))
      .toBe('/data-sprites/hgss_hiker.webp');
  });

  it('returns null for sprites with no sensible stand-in', () => {
    // Frontier Brains are drawn by no other game in the sprite set.
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hns_pike_queen_lucy.webp')).toBeNull();
    // Other games already ship every sprite they reference.
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hgss_falkner.webp')).toBeNull();
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/unbound_alice.webp')).toBeNull();
  });

  it('returns null for empty or non-sprite input', () => {
    expect(resolveTrainerSpriteFallbackUrl('')).toBeNull();
    expect(resolveTrainerSpriteFallbackUrl(null)).toBeNull();
    expect(resolveTrainerSpriteFallbackUrl(undefined)).toBeNull();
    expect(resolveTrainerSpriteFallbackUrl('data/sprites/hns_hiker.png')).toBeNull();
  });
});
