/**
 * One data file per guide lives in ./guaranteed. Pokemon names stand for the
 * whole evolution line, because the dupes clause covers the line.
 * guaranteedData.test.ts proves every chain, so a wrong pool or a setup
 * that can fail breaks the tests.
 */

/** A place where one method can only produce one evolution line. */
export interface DirectGuarantee {
  pokemon: string;
  spots: { how: string; where: string[] }[];
  /** Only set when the guarantee isn't in every version the guide covers. */
  versions?: string[];
}

export interface SetupStep {
  where: string;
  how: string;
  /** Every line this method can produce here. */
  pool: string[];
}

/** A target that becomes the only line left once the setup is done in order. */
export interface GuaranteedChain {
  pokemon: string;
  where: string;
  how: string;
  /** The other lines this method can produce here. The setup rules them out. */
  others: string[];
  versions?: string[];
  first: SetupStep[];
}

export interface GuaranteedEncounterData {
  direct: DirectGuarantee[];
  chains: GuaranteedChain[];
}

/**
 * True when every possible run of the setup leaves the target as the only line
 * left, whichever of the other lines the player owned beforehand.
 */
export function isGuaranteed({ pokemon, others, first }: GuaranteedChain): boolean {
  const lines = [...new Set([...others, ...first.flatMap((s) => s.pool)])];
  if (lines.includes(pokemon)) return false;
  const bit = new Map(lines.map((line, i) => [line, 1 << i]));
  const needed = others.reduce((mask, line) => mask | bit.get(line)!, 0);

  for (let owned = 0; owned < 1 << lines.length; owned++) {
    let outcomes = new Set([owned]);
    for (const step of first) {
      const next = new Set<number>();
      for (const have of outcomes) {
        const catchable = step.pool.filter((line) => !(have & bit.get(line)!));
        if (catchable.length === 0) next.add(have);
        for (const line of catchable) next.add(have | bit.get(line)!);
      }
      outcomes = next;
    }
    for (const have of outcomes) if ((have & needed) !== needed) return false;
  }
  return true;
}
