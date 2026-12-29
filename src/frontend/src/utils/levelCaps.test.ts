import { describe, expect, it } from 'vitest';
import { RUN_AND_BUN_CAPS, levelCapFor } from '@nuzlify/shared/utils/levelCaps';

interface RawTrainer {
  trainer_name: string;
  location: string;
  battle_order: number;
  is_boss: boolean;
}

// The Run & Bun roster is private data (see private-data.txt). Without it
// (the public sample), only the checks that don't read it run.
const rosterFiles = import.meta.glob<string>('../../../data/rom_hacks/pokemon_run_and_bun/trainers/trainers.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const rosterRaw = Object.values(rosterFiles)[0];
const hasRoster = rosterRaw !== undefined;
const trainers: RawTrainer[] = hasRoster ? JSON.parse(rosterRaw).trainers : [];
const at = (order: number) => trainers.find((t) => t.battle_order === order)!;
const itWithRoster = it.skipIf(!hasRoster);

describe('Run & Bun level caps', () => {
  it('lists the 23 official caps in rising order', () => {
    expect(RUN_AND_BUN_CAPS).toHaveLength(23);
    const caps = RUN_AND_BUN_CAPS.map((c) => c.cap);
    expect(caps).toEqual([...caps].sort((a, b) => a - b));
    expect(caps[0]).toBe(12);
    expect(caps.at(-1)).toBe(99);
  });

  itWithRoster('points every entry at the capped fight in trainers.json', () => {
    for (const c of RUN_AND_BUN_CAPS) {
      const t = at(c.upTo);
      expect([t.trainer_name, t.location], c.boss).toEqual([c.trainerName, c.location]);
      // upTo is the last trainer of that fight, so the next one is someone else.
      const next = at(c.upTo + 1);
      if (next) expect(next.trainer_name === c.trainerName && next.location === c.location, c.boss).toBe(false);
    }
    expect(RUN_AND_BUN_CAPS.at(-1)!.upTo).toBe(trainers.length);
  });

  itWithRoster('shows a cap only on the capped boss fights', () => {
    const capped = trainers
      .filter((t) => t.is_boss && levelCapFor({ ...t, game_names: ['run-and-bun'] }))
      .map((t) => t.battle_order);
    // 23 caps; the rival's three fights have three starter variants each and the Museum has two grunts.
    expect(capped).toHaveLength(23 + 3 * 2 + 1);
    const plain = at(12);
    expect(levelCapFor({ ...plain, is_boss: false, game_names: ['run-and-bun'] })).toBeNull();
  });

  itWithRoster('gives each capped fight its own cap', () => {
    const cap = (order: number) => levelCapFor({ ...at(order), game_names: ['run-and-bun'] })?.cap;
    expect(cap(11)).toBe(12);
    expect(cap(21)).toBe(17); // Museum grunt #1
    expect(cap(77)).toBe(38); // Cycling Road rival, Mudkip variant
    // Maxie & Tabitha are a boss with no cap of their own.
    expect(cap(323)).toBeUndefined();
    expect(cap(436)).toBe(99);
  });

  it('is null for other games', () => {
    expect(levelCapFor({ ...at(11), game_names: ['emerald'] })).toBeNull();
  });
});
