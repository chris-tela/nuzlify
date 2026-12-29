/**
 * Progress checkpoints for Sun/Moon and Ultra Sun/Ultra Moon: the island
 * challenge's trials and grand trials rather than gyms.
 *
 * Built from the trainer list itself (the Totem and Island Kahuna battles), so
 * the filter needs no gym rows. Names and order follow the Bulbapedia
 * walkthrough's section headings ("Captain Ilima's Trial", "Melemele Grand
 * Trial", "The Captainless Trial", "Mina's trial").
 */
import type { Trainer } from '../types/trainer';
import { keepUsableCutPoints } from './postGymFilter';
import type { GymCheckpoint } from './postGymFilter';

interface TrialStep {
  /** Trainer.trainer_name of the battle that completes the step. */
  trainer: string;
  label: string;
  subtype: 'trial' | 'kahuna';
}

const trial = (captain: string): TrialStep => ({
  trainer: `Totem ${captain}`,
  // The walkthrough writes "Captain Sophocles' Trial".
  label: `${captain}${captain.endsWith('s') ? "'" : "'s"} Trial`,
  subtype: 'trial',
});

const grandTrial = (island: string, kahuna: string): TrialStep => ({
  trainer: `Island Kahuna ${kahuna}`,
  label: `${island} Grand Trial (${kahuna})`,
  subtype: 'kahuna',
});

const CAPTAINLESS_TRIAL: TrialStep = {
  trainer: 'Totem Kommo-o',
  label: 'Captainless Trial (Kommo-o)',
  subtype: 'trial',
};

const SHARED_OPENING: TrialStep[] = [
  trial('Ilima'),
  grandTrial('Melemele', 'Hala'),
  trial('Lana'),
  trial('Kiawe'),
  trial('Mallow'),
  grandTrial('Akala', 'Olivia'),
  trial('Sophocles'),
  trial('Acerola'),
  grandTrial("Ula'ula", 'Nanu'),
];

const SM_STEPS: TrialStep[] = [
  ...SHARED_OPENING,
  // SM meets Hapu before clearing Vast Poni Canyon.
  grandTrial('Poni', 'Hapu'),
  CAPTAINLESS_TRIAL,
];

const USUM_STEPS: TrialStep[] = [
  ...SHARED_OPENING,
  // USUM clears the canyon and Mina's trial first, and ends on Hapu.
  CAPTAINLESS_TRIAL,
  trial('Mina'),
  grandTrial('Poni', 'Hapu'),
];

const STEPS_BY_GAME: Record<string, TrialStep[]> = {
  sun: SM_STEPS,
  moon: SM_STEPS,
  'ultra-sun': USUM_STEPS,
  'ultra-moon': USUM_STEPS,
};

export function isAlolaGame(gameName: string | null | undefined): boolean {
  return gameName != null && gameName in STEPS_BY_GAME;
}

/**
 * The trials and grand trials that work as cut points, in island-challenge
 * order. `trainers` must be sorted by battle_order.
 *
 * A step's cut is the last row of its battle, since Ilima's trial is stored
 * as two adjacent rows (one Totem per version). Steps with no matching row are
 * skipped, and so is any whose cut would hide a later step, which is what
 * happens while the Totems still sit at the end of the list.
 */
export function buildTrialCheckpoints(
  gameName: string,
  trainers: Trainer[]
): GymCheckpoint[] {
  const steps = STEPS_BY_GAME[gameName];
  if (!steps) return [];

  const checkpoints: GymCheckpoint[] = [];
  steps.forEach((step, index) => {
    const first = trainers.findIndex((t) => t.trainer_name === step.trainer);
    if (first === -1) return;
    let last = first;
    while (trainers[last + 1]?.trainer_name === step.trainer) last += 1;

    checkpoints.push({
      gymNumber: index + 1,
      battleOrder: trainers[last].battle_order,
      label: step.label,
      subtype: step.subtype,
    });
  });

  return keepUsableCutPoints(checkpoints);
}
