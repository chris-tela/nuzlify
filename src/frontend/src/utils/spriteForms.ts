/**
 * Forms whose sprite file has another name than the hack's data gives them, or
 * that have no art of their own and are drawn as the species. Names are slugs.
 */
const FORM_SPRITES: [RegExp, string][] = [
  // Radical Red's Sevii forms have no art here
  [/-sevii(-mega|-school)?$/, ''],
  [/^(basculegion|indeedee|oinkologne)-f$/, '$1-female'],
  [/^ogerpon-(cornerstone|hearthflame|wellspring)$/, 'ogerpon-$1-mask'],
  [/^necrozma-dawn-wings$/, 'necrozma-dawn'],
  [/^necrozma-dusk-mane$/, 'necrozma-dusk'],
  [/^darmanitan-galar$/, 'darmanitan-galar-standard'],
  [/^minior-meteor$/, 'minior-red-meteor'],
  [/^squawkabilly-(blue|white|yellow)$/, 'squawkabilly-$1-plumage'],
  [/^screamtail$/, 'scream-tail'],
  [/^pikachu-(flying|surfing)$/, 'pikachu'],
  // Arceus' plates and Silvally's memories only change the type
  [/^(arceus|silvally)-.+$/, '$1'],
];

export function spriteFormName(slug: string): string {
  const match = FORM_SPRITES.find(([form]) => form.test(slug));
  return match ? slug.replace(match[0], match[1]) : slug;
}

/** "Flabébé" -> "Flabebe" */
export const withoutAccents = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
