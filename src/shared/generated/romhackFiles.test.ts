// @vitest-environment node
import { expect, it } from 'vitest';
import source from './romhackFiles.ts?raw';
// @ts-expect-error plain script without types
import { romhackFilesSource } from '../scripts/bundle-romhacks.mjs';

it('lists every rom hack (if this fails: cd src/shared && npm run romhacks)', () => {
  expect(source.replace(/\r\n/g, '\n')).toBe(romhackFilesSource());
});
