import type { Trainer } from '../types/trainer';

/** Filter value for the importance reason ("gym_leader" -> "gym leader"). */
export function normalizeImportanceReason(reason: string): string {
  return reason.trim().toLowerCase().replace(/[_\s-]+/g, ' ');
}

/** Display label for an importance reason ("gym_leader" -> "Gym Leader"). */
function toImportanceLabel(reason: string): string {
  return reason
    .trim()
    .replace(/^reason:\s*/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .replace(/ (Of|The)(?= )/g, (word) => word.toLowerCase());
}

const BOSS = 'boss';
/** "boss", or a kind of boss ("stratum_boss"): adding "Boss" would repeat it. */
const saysBoss = (reason: string) => /(^| )boss$/.test(normalizeImportanceReason(reason));

/**
 * Every importance filter a trainer belongs to: its importance reason, plus
 * "boss" for a level-cap boss (is_boss). A Run & Bun gym leader is both
 * "gym leader" and "boss".
 */
function importanceKeys(trainer: Pick<Trainer, 'is_important' | 'importance_reason' | 'is_boss'>): string[] {
  const keys: string[] = [];
  if (trainer.is_important && trainer.importance_reason?.trim()) {
    keys.push(normalizeImportanceReason(trainer.importance_reason));
  }
  if (trainer.is_boss && !keys.some(saysBoss)) keys.push(BOSS);
  return keys;
}

/** The importance filter options for these trainers, sorted by label. */
export function importanceOptions(trainers: Trainer[]): { value: string; label: string }[] {
  const byKey = new Map<string, string>();
  for (const trainer of trainers) {
    for (const key of importanceKeys(trainer)) {
      if (!byKey.has(key)) byKey.set(key, toImportanceLabel(key));
    }
  }
  return Array.from(byKey.entries())
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Whether the trainer passes the importance filter `key` (a normalized reason). */
export function matchesImportance(trainer: Trainer, key: string): boolean {
  if (trainer.importance_reason != null && normalizeImportanceReason(trainer.importance_reason) === key) return true;
  return key === BOSS && !!trainer.is_boss;
}

/** The card's subtitle: "Gym Leader", or "Gym Leader · Boss" for a level-cap boss. */
export function importanceSubtitle(trainer: Pick<Trainer, 'importance_reason' | 'is_boss'>): string | null {
  const reason = trainer.importance_reason?.trim() ? toImportanceLabel(trainer.importance_reason) : null;
  if (!trainer.is_boss) return reason;
  if (!reason) return 'Boss';
  return saysBoss(trainer.importance_reason!) ? reason : `${reason} · Boss`;
}
