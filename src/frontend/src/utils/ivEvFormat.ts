import type { EVData, IVData, IVRangeValue } from '../types/pokemon';

/**
 * Owned Pokémon store IVs/EVs in one of two shapes:
 *  - structured `{system, values}` with app stat keys, written by the IV/EV tabs;
 *  - flat `{hp, attack, defense, speed, sp_attack, sp_defense}` numbers,
 *    written by save import (the IV tab uses this shape to tell imported
 *    values from hand-entered ones, so the stored format stays as is).
 * These turn either shape into the structured one.
 */

const SAVE_KEY_MAP: Record<string, string> = {
  sp_attack: 'special_attack',
  sp_defense: 'special_defense',
};

function flatToValues<T>(raw: Record<string, unknown>, gen12: boolean, wrap: (v: number) => T) {
  const values: Record<string, T> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'number') values[SAVE_KEY_MAP[k] ?? k] = wrap(v);
  }
  // Gen 1-2 have a single Special; save import writes it to both sp_ keys.
  if (gen12 && !('special' in values) && 'special_attack' in values) {
    values.special = values.special_attack;
  }
  return values;
}

function isStructured(raw: unknown): raw is { system: string; values: Record<string, unknown> } {
  return !!raw && typeof raw === 'object' && 'system' in raw && 'values' in raw
    && !!(raw as { values: unknown }).values;
}

export function normalizeIVs(raw: unknown, system: 'iv' | 'dv'): IVData | null {
  if (!raw || typeof raw !== 'object') return null;
  if (isStructured(raw)) return raw as unknown as IVData;
  const values = flatToValues<IVRangeValue>(raw as Record<string, unknown>, system === 'dv',
    (v) => ({ min: v, max: v, pinned: v }));
  return Object.keys(values).length ? { system, values } : null;
}

export function normalizeEVs(raw: unknown, system: 'ev' | 'stat_exp'): EVData | null {
  if (!raw || typeof raw !== 'object') return null;
  if (isStructured(raw)) return raw as unknown as EVData;
  const values = flatToValues<number>(raw as Record<string, unknown>, system === 'stat_exp', (v) => v);
  return Object.keys(values).length ? { system, values } : null;
}
