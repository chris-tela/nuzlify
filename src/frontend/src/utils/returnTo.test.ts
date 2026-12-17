import { describe, expect, test } from 'vitest';
import { safeReturnPath } from './returnTo';

describe('safeReturnPath', () => {
  test('keeps a path on this site', () => {
    expect(safeReturnPath('/maps/heartgold-soulsilver')).toBe('/maps/heartgold-soulsilver');
    expect(safeReturnPath('/maps/heartgold-soulsilver/johto-route-29?v=1')).toBe(
      '/maps/heartgold-soulsilver/johto-route-29?v=1',
    );
  });

  test('refuses other sites, the login page and nothing at all', () => {
    for (const bad of [null, '', 'maps', 'https://evil.com', '//evil.com', '/\\evil.com', '/login', '/login?mode=register']) {
      expect(safeReturnPath(bad)).toBeNull();
    }
  });
});
