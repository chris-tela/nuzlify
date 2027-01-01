/**
 * Static level caps for ROM hacks whose docs give one per boss. Each hack lists
 * them in its meta.json "level_caps" (see src/data/rom_hacks/schema/).
 *
 * Each entry is a capped boss fight: `upTo` is that boss's battle_order (for
 * the rival, the last of its three starter variants; for the Museum, the second
 * grunt). Only the capped fights show a cap: the number is the highest level
 * allowed for that fight, and beating it raises the cap to the next entry's.
 * A test checks every entry against the committed trainers.json.
 */
import type { Trainer } from '../types/trainer';
import { ROMHACKS, type RomhackLevelCap } from './romhackMeta';

interface BossCap {
  /** Label used in the guide's cap table. */
  boss: string;
  /** trainer_name and location of the capped fight, as stored. */
  trainerName: string;
  location: string;
  upTo: number;
  cap: number;
  capByDifficulty?: Record<string, number>;
}

/** A hack's caps from its meta.json "level_caps" (the object form), in story order. */
function capsFromMeta(caps: RomhackLevelCap[]): BossCap[] {
  return caps.map((c) => ({
    boss: c.boss,
    trainerName: c.trainer_name,
    location: c.location,
    upTo: c.battle_order,
    cap: c.cap,
    ...(c.cap_by_difficulty ? { capByDifficulty: c.cap_by_difficulty } : {}),
  }));
}

const CAPS_BY_GAME: Record<string, BossCap[]> = Object.fromEntries(
  [...ROMHACKS.values()]
    .filter((hack) => hack.levelCaps.length > 0)
    .map((hack) => [hack.slug, capsFromMeta(hack.levelCaps)]),
);

/** Run & Bun's 23 official caps (Mechanic Changes doc), in story order. */
export const RUN_AND_BUN_CAPS: BossCap[] = CAPS_BY_GAME['run-and-bun'] ?? [];

/**
 * The cap for this trainer if it is one of the capped boss fights, else null.
 * A capped fight is a boss at the entry's location fought after the previous
 * entry, which covers the rival's three starter variants and both Museum grunts
 * and leaves out bosses with no cap of their own (Maxie & Tabitha).
 */
export function levelCapFor(
  trainer: Pick<Trainer, 'game_names' | 'battle_order' | 'location'> & { is_boss?: boolean; difficulty?: string | null },
): BossCap | null {
  if (!trainer.is_boss || trainer.battle_order == null) return null;
  for (const game of trainer.game_names ?? []) {
    const caps = CAPS_BY_GAME[game];
    if (!caps) continue;
    const entry = caps.find((c) => trainer.battle_order <= c.upTo);
    if (!entry || entry.location !== trainer.location) return null;
    const own = entry.capByDifficulty?.[trainer.difficulty ?? ''];
    return own ? { ...entry, cap: own } : entry;
  }
  return null;
}
