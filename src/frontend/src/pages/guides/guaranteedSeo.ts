/**
 * The Guaranteed Encounters data as sentences and schema.org lists. The page
 * shows the questions and answers (GuaranteedEncounters.tsx), and the build
 * puts the same text in the structured data, search index and llms.txt
 * (scripts/prerender-guides.mjs), so the two can't disagree.
 */
import { GUIDES } from './guideList';
import type { DirectGuarantee, GuaranteedChain, GuaranteedEncounterData } from './guaranteedData';

/** "Pokemon Emerald", from the guide's slug. */
export function gameName(slug: string): string {
  const guide = GUIDES.find((g) => g.path === `/guides/${slug}`);
  if (!guide) throw new Error(`No guide "${slug}" in guideList.ts`);
  return guide.title.startsWith('Pokemon ') ? guide.title : `Pokemon ${guide.title}`;
}

/** One row per Pokemon and spot. Versions that need different setups share the row. */
export function chainRows(chains: GuaranteedChain[]): GuaranteedChain[][] {
  const rows = new Map<string, GuaranteedChain[]>();
  for (const c of chains) {
    const key = `${c.pokemon}-${c.where}-${c.how}`;
    rows.set(key, [...(rows.get(key) ?? []), c]);
  }
  return [...rows.values()];
}

function joinList(items: string[], word: 'and' | 'or'): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
}

const only = (versions?: string[]) => (versions ? `${versions.join(', ')} only` : '');

function withNote(name: string, ...notes: string[]): string {
  const note = notes.filter(Boolean).join(', ');
  return note ? `${name} (${note})` : name;
}

export const directQuestion = (slug: string) =>
  `Which encounters are guaranteed with no setup in ${gameName(slug)}?`;

export const chainQuestion = (slug: string) =>
  `Which encounters can you guarantee after other catches in ${gameName(slug)}?`;

export function directAnswer({ direct }: GuaranteedEncounterData): string {
  const names = joinList(
    direct.map((d) => withNote(d.pokemon, only(d.versions))),
    'and'
  );
  return `${names}. Each one is the only Pokemon a certain method can find in at least one place.`;
}

export function chainAnswer({ chains }: GuaranteedEncounterData): string {
  const names = joinList(
    chainRows(chains).map((row) =>
      withNote(row[0].pokemon, row[0].where, row.length === 1 ? only(row[0].versions) : '')
    ),
    'and'
  );
  return `${names}. Each one is the last Pokemon left in that place once you own the others it can give you.`;
}

function describeDirect(d: DirectGuarantee): string {
  const spots = d.spots.map((s) => `${s.how}: ${s.where.join(', ')}.`).join(' ');
  return `No setup needed. ${spots}`;
}

function describeChain(row: GuaranteedChain[]): string {
  const setups = row.map((c) => {
    const steps = c.first.map((s, i) => `${i + 1}. ${s.where} (${s.how}): ${joinList(s.pool, 'or')}.`);
    return `${row.length > 1 ? `${c.versions?.join(', ')}: ` : ''}${steps.join(' ')}`;
  });
  return `${row[0].where} (${row[0].how}). Catch these first. ${setups.join(' ')}`;
}

export interface GuideFact {
  name: string;
  description: string;
}

/** Everything the build needs to describe one guide's guaranteed encounters. */
export function guaranteedFacts(slug: string, data: GuaranteedEncounterData) {
  return {
    game: gameName(slug),
    direct: data.direct.map(
      (d): GuideFact => ({
        name: withNote(d.pokemon, only(d.versions)),
        description: describeDirect(d),
      })
    ),
    chains: chainRows(data.chains).map(
      (row): GuideFact => ({
        name: withNote(row[0].pokemon, row.length === 1 ? only(row[0].versions) : ''),
        description: describeChain(row),
      })
    ),
    questions: [
      { question: directQuestion(slug), answer: directAnswer(data) },
      { question: chainQuestion(slug), answer: chainAnswer(data) },
    ],
  };
}
