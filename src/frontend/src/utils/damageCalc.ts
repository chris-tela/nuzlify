/**
 * Damage Calculator Adapter Layer
 *
 * Converts nuzlocke-tracker data models to @smogon/calc types
 * and provides simplified damage calculation results.
 * All functions are pure and stateless — no UI, no network, no state.
 */
import {
  calculate,
  Pokemon as SmogonPokemon,
  Move as SmogonMove,
  Field as SmogonField,
  Generations,
  toID,
  type GenerationNum,
  type StatsTable,
} from '@smogon/calc';
import type { TypeName } from '@smogon/calc/dist/data/interface';
import type { Pokemon } from '../types/pokemon';
import { normalizeEVs, normalizeIVs } from './ivEvFormat';
import { ROMHACKS } from './romhackMeta';
import type { TrainerPokemon } from '../types/trainer';

const gens = Generations;
type SmogonPokemonOptions = NonNullable<ConstructorParameters<typeof SmogonPokemon>[2]>;

// Result Types

export interface DamageResult {
  moveName: string;
  minPercent: number;
  maxPercent: number;
  minDamage: number;
  maxDamage: number;
  hitsToKO: number | null;
  koChance: number | undefined;
  isStatus: boolean;
  defenderMaxHP: number;
  description: string;
  typeEffectiveness: number;
}

export interface MatchupResult {
  attackerMoves: DamageResult[];
  defenderMoves: DamageResult[];
  attackerSpeed: number;
  defenderSpeed: number;
  attackerOutspeeds: boolean;
}

export interface MatchupGridCell {
  bestMove: DamageResult | null;
  bestDefensiveMove: DamageResult | null;
}

// Field State

export interface SideState {
  spikes: number;
  steelsurge: boolean;
  vinelash: boolean;
  wildfire: boolean;
  cannonade: boolean;
  volcalith: boolean;
  isSR: boolean;
  isReflect: boolean;
  isLightScreen: boolean;
  isAuroraVeil: boolean;
  isProtected: boolean;
  isSeeded: boolean;
  isSaltCured: boolean;
  isForesight: boolean;
  isTailwind: boolean;
  isHelpingHand: boolean;
  isFlowerGift: boolean;
  isFriendGuard: boolean;
  isBattery: boolean;
  isPowerSpot: boolean;
  isSteelySpirit: boolean;
  isSwitching: '' | 'out' | 'in';
}

export interface FieldState {
  weather: '' | 'Sun' | 'Rain' | 'Sand' | 'Hail' | 'Snow' | 'Harsh Sunshine' | 'Heavy Rain' | 'Strong Winds';
  terrain: '' | 'Electric' | 'Grassy' | 'Psychic' | 'Misty';
  isGravity: boolean;
  isMagicRoom: boolean;
  isWonderRoom: boolean;
  isAuraBreak: boolean;
  isFairyAura: boolean;
  isDarkAura: boolean;
  isBeadsOfRuin: boolean;
  isSwordOfRuin: boolean;
  isTabletsOfRuin: boolean;
  isVesselOfRuin: boolean;
  attackerSide: SideState;
  defenderSide: SideState;
}

export const DEFAULT_SIDE: SideState = {
  spikes: 0,
  steelsurge: false,
  vinelash: false,
  wildfire: false,
  cannonade: false,
  volcalith: false,
  isSR: false,
  isReflect: false,
  isLightScreen: false,
  isAuroraVeil: false,
  isProtected: false,
  isSeeded: false,
  isSaltCured: false,
  isForesight: false,
  isTailwind: false,
  isHelpingHand: false,
  isFlowerGift: false,
  isFriendGuard: false,
  isBattery: false,
  isPowerSpot: false,
  isSteelySpirit: false,
  isSwitching: '',
};

export const DEFAULT_FIELD: FieldState = {
  weather: '',
  terrain: '',
  isGravity: false,
  isMagicRoom: false,
  isWonderRoom: false,
  isAuraBreak: false,
  isFairyAura: false,
  isDarkAura: false,
  isBeadsOfRuin: false,
  isSwordOfRuin: false,
  isTabletsOfRuin: false,
  isVesselOfRuin: false,
  attackerSide: { ...DEFAULT_SIDE },
  defenderSide: { ...DEFAULT_SIDE },
};

// Stat Boosts

export interface BoostsState {
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export const DEFAULT_BOOSTS: BoostsState = {
  atk: 0, def: 0, spa: 0, spd: 0, spe: 0,
};

// Status

export type StatusName = 'brn' | 'par' | 'psn' | 'tox' | 'slp' | 'frz' | '';

export const STATUS_OPTIONS: { value: StatusName; label: string }[] = [
  { value: '', label: 'None' },
  { value: 'brn', label: 'Burned' },
  { value: 'par', label: 'Paralyzed' },
  { value: 'psn', label: 'Poisoned' },
  { value: 'tox', label: 'Badly Poisoned' },
  { value: 'slp', label: 'Asleep' },
  { value: 'frz', label: 'Frozen' },
];

function applyStatus(pokemon: SmogonPokemon, status?: StatusName): SmogonPokemon {
  if (!status) return pokemon;
  const clone = pokemon.clone();
  clone.status = status;
  return clone;
}

function applyBoosts(pokemon: SmogonPokemon, boosts?: BoostsState): SmogonPokemon {
  if (!boosts || (boosts.atk === 0 && boosts.def === 0 && boosts.spa === 0 && boosts.spd === 0 && boosts.spe === 0)) {
    return pokemon;
  }
  const clone = pokemon.clone();
  clone.boosts.atk = boosts.atk;
  clone.boosts.def = boosts.def;
  clone.boosts.spa = boosts.spa;
  clone.boosts.spd = boosts.spd;
  clone.boosts.spe = boosts.spe;
  return clone;
}

// Field Conversion

function toSmogonField(field?: FieldState): SmogonField | undefined {
  if (!field) return undefined;
  const toSide = (s: SideState) => ({
    ...s,
    isSwitching: s.isSwitching || undefined,
  });
  return new SmogonField({
    weather: field.weather || undefined,
    terrain: field.terrain || undefined,
    isGravity: field.isGravity,
    isMagicRoom: field.isMagicRoom,
    isWonderRoom: field.isWonderRoom,
    isAuraBreak: field.isAuraBreak,
    isFairyAura: field.isFairyAura,
    isDarkAura: field.isDarkAura,
    isBeadsOfRuin: field.isBeadsOfRuin,
    isSwordOfRuin: field.isSwordOfRuin,
    isTabletsOfRuin: field.isTabletsOfRuin,
    isVesselOfRuin: field.isVesselOfRuin,
    attackerSide: toSide(field.attackerSide),
    defenderSide: toSide(field.defenderSide),
  });
}

// Conversion Helpers

/**
 * Map game version name to Showdown GenerationNum.
 * Falls back to the provided generation number if available.
 */
const VERSION_TO_GEN: Record<string, GenerationNum> = {
  red: 1, blue: 1, yellow: 1,
  gold: 2, silver: 2, crystal: 2,
  ruby: 3, sapphire: 3, emerald: 3, firered: 3, leafgreen: 3,
  diamond: 4, pearl: 4, platinum: 4, heartgold: 4, soulsilver: 4,
  black: 5, white: 5, 'black-2': 5, 'white-2': 5,
  x: 6, y: 6, 'omega-ruby': 6, 'alpha-sapphire': 6,
  'omega ruby': 6, 'alpha sapphire': 6,
  sun: 7, moon: 7, 'ultra-sun': 7, 'ultra-moon': 7,
  'ultra sun': 7, 'ultra moon': 7,
  sword: 8, shield: 8,
  'brilliant-diamond': 8, 'shining-pearl': 8,
  'brilliant diamond': 8, 'shining pearl': 8,
  scarlet: 9, violet: 9,
  'legends-arceus': 8, 'legends arceus': 8,
  // Rom hacks map to the generation whose battle mechanics they use, not their
  // base ROM: "species_generation" in each hack's meta.json (Unbound 8, Heart &
  // Soul 9, Emerald Kaizo 3, Run & Bun 8, ...). Moves newer than that
  // generation are borrowed (see buildMove).
  ...Object.fromEntries(
    [...ROMHACKS.values()]
      .filter((hack) => hack.speciesGeneration != null)
      .flatMap((hack) => [
        [hack.slug, hack.speciesGeneration as GenerationNum],
        [hack.slug.replace(/-/g, ' '), hack.speciesGeneration as GenerationNum],
      ]),
  ),
};

const SWSH_GAMES = new Set(['sword', 'shield']);

export function isSwSh(gameName: string): boolean {
  return SWSH_GAMES.has(normalizeGameName(gameName));
}

const SV_GAMES = new Set(['scarlet', 'violet']);

export function isScarletViolet(gameName: string): boolean {
  return SV_GAMES.has(normalizeGameName(gameName));
}

export function isZCrystal(item: string | null | undefined): boolean {
  if (!item) return false;
  const lower = item.trim().toLowerCase();
  return lower.endsWith('ium-z') || lower.endsWith('ium z');
}

export const POKEMON_TYPES = [
  'Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice',
  'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug',
  'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy',
] as const;

export type PokemonType = typeof POKEMON_TYPES[number];

function normalizeGameName(gameName: string): string {
  return gameName.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getGeneration(gameName: string, generationId?: number): GenerationNum {
  if (generationId != null && generationId >= 1 && generationId <= 9) {
    return generationId as GenerationNum;
  }
  const normalized = normalizeGameName(gameName);
  return (
    VERSION_TO_GEN[normalized]
    ?? VERSION_TO_GEN[normalized.replace(/ /g, '-')]
    ?? 3
  );
}

/**
 * Capitalize first letter of each word for Showdown species name format.
 * e.g. "ampharos" -> "Ampharos", "mr-mime" -> "Mr. Mime"
 */
function toShowdownName(name: string): string {
  // Gender symbols ("Nidoran ♀", "Nidoran♂") → the -f / -m suffix
  const lower = name.toLowerCase().replace(/\s*♀/g, '-f').replace(/\s*♂/g, '-m');

  const specialNames: Record<string, string> = {
    // Punctuation in names
    'mr-mime': 'Mr. Mime',
    'mr-mime-galar': 'Mr. Mime-Galar',
    'mime-jr': 'Mime Jr.',
    'mr-rime': 'Mr. Rime',
    'type-null': 'Type: Null',
    'ho-oh': 'Ho-Oh',
    'porygon-z': 'Porygon-Z',
    'porygon2': 'Porygon2',
    'nidoran-f': 'Nidoran-F',
    'nidoran-m': 'Nidoran-M',
    'farfetchd': "Farfetch'd",
    "farfetch'd": "Farfetch'd",
    'farfetchd-galar': "Farfetch'd-Galar",

    // Default forms (Showdown uses the base name, our DB has an explicit suffix)
    'deoxys-normal': 'Deoxys',
    'wormadam-plant': 'Wormadam',
    'giratina-altered': 'Giratina',
    'shaymin-land': 'Shaymin',
    'darmanitan-standard': 'Darmanitan',
    'darmanitan-galar-standard': 'Darmanitan-Galar',
    'basculin-red-striped': 'Basculin',
    'keldeo-ordinary': 'Keldeo',
    'meloetta-aria': 'Meloetta',
    'gourgeist-average': 'Gourgeist',
    'pumpkaboo-average': 'Pumpkaboo',
    'oricorio-baile': 'Oricorio',
    'lycanroc-midday': 'Lycanroc',
    'wishiwashi-solo': 'Wishiwashi',
    'mimikyu-disguised': 'Mimikyu',
    'toxtricity-amped': 'Toxtricity',
    'eiscue-ice': 'Eiscue',
    'morpeko-full-belly': 'Morpeko',
    'urshifu-single-strike': 'Urshifu',
    'palafin-zero': 'Palafin',
    'dudunsparce-two-segment': 'Dudunsparce',
    'pyroar-male': 'Pyroar',
    'zygarde-50': 'Zygarde',
    'zygarde-50-power-construct': 'Zygarde',

    // Incarnate = base form for genies
    'landorus-incarnate': 'Landorus',
    'thundurus-incarnate': 'Thundurus',
    'tornadus-incarnate': 'Tornadus',
    'enamorus-incarnate': 'Enamorus',

    // Female forms use -F
    'basculegion-female': 'Basculegion-F',
    'basculegion-male': 'Basculegion',
    'indeedee-female': 'Indeedee-F',
    'indeedee-male': 'Indeedee',
    'meowstic-female': 'Meowstic-F',
    'meowstic-male': 'Meowstic',
    'oinkologne-female': 'Oinkologne-F',
    'oinkologne-male': 'Oinkologne',

    // Different naming convention
    'greninja-battle-bond': 'Greninja-Bond',
    'necrozma-dawn': 'Necrozma-Dawn-Wings',
    'necrozma-dusk': 'Necrozma-Dusk-Mane',
    'ogerpon-cornerstone-mask': 'Ogerpon-Cornerstone',
    'ogerpon-hearthflame-mask': 'Ogerpon-Hearthflame',
    'ogerpon-wellspring-mask': 'Ogerpon-Wellspring',
    'tauros-paldea-aqua-breed': 'Tauros-Paldea-Aqua',
    'tauros-paldea-blaze-breed': 'Tauros-Paldea-Blaze',
    'tauros-paldea-combat-breed': 'Tauros-Paldea-Combat',
    'squawkabilly-green-plumage': 'Squawkabilly',
    'squawkabilly-blue-plumage': 'Squawkabilly-Blue',
    'squawkabilly-white-plumage': 'Squawkabilly-White',
    'squawkabilly-yellow-plumage': 'Squawkabilly-Yellow',

    // Special characters
    'zygarde-10': 'Zygarde-10%',
    'zygarde-10-power-construct': 'Zygarde-10%',

    // Explicit form names
    'deoxys-attack': 'Deoxys-Attack',
    'deoxys-defense': 'Deoxys-Defense',
    'deoxys-speed': 'Deoxys-Speed',
    'wormadam-sandy': 'Wormadam-Sandy',
    'wormadam-trash': 'Wormadam-Trash',
    // Rom hack docs abbreviate the cloak: (P)lant, (S)andy, (T)rash
    'wormadam (p)': 'Wormadam',
    'wormadam (s)': 'Wormadam-Sandy',
    'wormadam (t)': 'Wormadam-Trash',
    // Showdown has no bare "Aegislash"; Shield is the form it starts battle in
    'aegislash': 'Aegislash-Shield',
    'giratina-origin': 'Giratina-Origin',
    'shaymin-sky': 'Shaymin-Sky',
    'rotom-heat': 'Rotom-Heat',
    'rotom-wash': 'Rotom-Wash',
    'rotom-frost': 'Rotom-Frost',
    'rotom-fan': 'Rotom-Fan',
    'rotom-mow': 'Rotom-Mow',
  };

  if (specialNames[lower]) return specialNames[lower];

  // Koraidon/Miraidon modes all collapse to base name
  if (lower.startsWith('koraidon-')) return 'Koraidon';
  if (lower.startsWith('miraidon-')) return 'Miraidon';

  // Minior: color variants → Minior (core) or Minior-Meteor
  if (lower.startsWith('minior-')) {
    return lower.endsWith('-meteor') ? 'Minior-Meteor' : 'Minior';
  }

  return lower
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join('-');
}

/**
 * Capitalize move name for Showdown format.
 * e.g. "thunder-wave" -> "Thunder Wave"
 */
/** DB slug (e.g. swords-dance) → display / Showdown move name (Swords Dance). */
export function moveSlugToDisplayName(name: string): string {
  return name
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** Old spellings still used by rom hack docs → the name @smogon/calc knows (all gens). */
const RENAMED_MOVES: Record<string, string> = {
  faintattack: 'Feint Attack',
  vicegrip: 'Vise Grip',
  hijumpkick: 'High Jump Kick',
  smellingsalt: 'Smelling Salts',
};

function toShowdownMoveName(name: string): string {
  const display = moveSlugToDisplayName(name);
  return RENAMED_MOVES[toID(display)] ?? display;
}

/**
 * Convert ability slug (e.g. "flash-fire") to Showdown format ("Flash Fire").
 * The smogon calc uses case-sensitive hasAbility() checks.
 */
function toShowdownAbility(slug: string): string {
  return slug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Pick the active ability from a rom-hack "base → mega" string
 * (e.g. "Flash Fire → Solar Power"). Plain abilities pass through unchanged.
 */
export function resolveTrainerAbility(
  ability: string | null | undefined,
  isMega: boolean,
): string | null {
  if (!ability) return null;
  const [base, mega] = ability.split('→').map(part => part.trim());
  if (mega === undefined) return ability;
  return isMega ? mega : base;
}

/**
 * Convert item slug (e.g. "choice-band") to Showdown format ("Choice Band").
 * The smogon calc uses case-sensitive item name matching.
 */
function toShowdownItem(slug: string): string {
  return slug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * The item name this generation's dex knows, or undefined when it has none.
 * @smogon/calc throws on an item it can't find, and save import stores items
 * missing from its tables as "item-#<id>", so unknown items are dropped.
 */
function resolveItem(gen: GenerationNum, slug: string | null | undefined): string | undefined {
  if (!slug) return undefined;
  return gens.get(gen).items.get(toID(toShowdownItem(slug)))?.name;
}

/**
 * Check if an item is a mega stone for a given Pokemon.
 * Returns the Showdown mega form name (e.g. "Charizard-Mega-X") or null.
 */
export function getMegaForm(
  pokemonName: string,
  itemSlug: string | null | undefined,
  gen: GenerationNum,
): string | null {
  if (!itemSlug || gen < 6) return null;
  const showdownItem = toShowdownItem(itemSlug);
  const smogonGen = Generations.get(gen);
  const item = smogonGen.items.get(toID(showdownItem));
  if (!item?.megaStone) return null;
  const megaMap: Readonly<Record<string, string>> = item.megaStone;
  const showdownName = toShowdownName(pokemonName);
  return megaMap[showdownName] ?? null;
}

/**
 * Extract IVs from owned pokemon's IV data structure.
 * Returns IVs for min or max range based on the `useMax` parameter.
 *
 * Gen 1-2: @smogon/calc takes DVs on the IV scale (IV = DV * 2, read back as
 * floor(IV / 2)) and derives the HP DV itself. Special goes in spa and spd: the
 * calc's `spc` shorthand is skipped when it is 0, which turns a 0 into the max.
 * The calc ignores EVs there, assuming max stat experience.
 */
function gen12IVs(dv: { atk: number; def: number; spc: number; spe: number }): Partial<StatsTable> {
  const spc = dv.spc * 2;
  return { atk: dv.atk * 2, def: dv.def * 2, spa: spc, spd: spc, spe: dv.spe * 2 };
}

function extractIVs(
  pokemon: Pokemon,
  gen: GenerationNum,
  useMax: boolean,
): Partial<StatsTable> {
  const ivs = normalizeIVs(pokemon.ivs, gen <= 2 ? 'dv' : 'iv');
  if (!ivs) {
    // Default: 31 IVs for Gen 3+, 15 DVs for Gen 1-2
    const defaultVal = gen <= 2 ? 15 : 31;
    return gen <= 2
      ? gen12IVs({ atk: defaultVal, def: defaultVal, spc: defaultVal, spe: defaultVal })
      : { hp: defaultVal, atk: defaultVal, def: defaultVal, spa: defaultVal, spd: defaultVal, spe: defaultVal };
  }

  const vals = ivs.values;
  const pick = (v: { min: number | null; max: number | null; pinned: number | null }) => {
    if (v.pinned != null) return v.pinned;
    if (useMax) return v.max ?? (gen <= 2 ? 15 : 31);
    return v.min ?? 0;
  };

  if (gen <= 2) {
    return gen12IVs({
      atk: vals.attack ? pick(vals.attack) : 15,
      def: vals.defense ? pick(vals.defense) : 15,
      spc: vals.special ? pick(vals.special) : 15,
      spe: vals.speed ? pick(vals.speed) : 15,
    });
  }

  return {
    hp: vals.hp ? pick(vals.hp) : 31,
    atk: vals.attack ? pick(vals.attack) : 31,
    def: vals.defense ? pick(vals.defense) : 31,
    spa: vals.special_attack ? pick(vals.special_attack) : 31,
    spd: vals.special_defense ? pick(vals.special_defense) : 31,
    spe: vals.speed ? pick(vals.speed) : 31,
  };
}

/**
 * Extract EVs from owned pokemon's EV data structure.
 */
function extractEVs(
  pokemon: Pokemon,
  gen: GenerationNum,
): Partial<StatsTable> {
  const evs = normalizeEVs(pokemon.evs, gen <= 2 ? 'stat_exp' : 'ev');
  if (!evs) {
    // Default: 0 EVs
    return gen <= 2
      ? { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
      : { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  }

  const vals = evs.values;

  if (gen <= 2) {
    return {
      hp: vals.hp ?? 0,
      atk: vals.attack ?? 0,
      def: vals.defense ?? 0,
      spa: vals.special ?? 0,
      spd: vals.special ?? 0,
      spe: vals.speed ?? 0,
    };
  }

  return {
    hp: vals.hp ?? 0,
    atk: vals.attack ?? 0,
    def: vals.defense ?? 0,
    spa: vals.special_attack ?? 0,
    spd: vals.special_defense ?? 0,
    spe: vals.speed ?? 0,
  };
}

/**
 * Build a SmogonPokemon even when the species is newer than `gen` (Incineroar
 * in a randomized Emerald, Pichu in Red). The calc's dex for an older gen
 * doesn't have it and throws, so borrow the species from the nearest later
 * generation, dropping types and abilities that gen doesn't have. Pure Fairy
 * becomes Normal, as Fairy Pokemon were before Gen 6. Unknown form suffixes
 * ("Frillish-Male") fall back to the base species first.
 */
function buildPokemon(gen: GenerationNum, name: string, options: SmogonPokemonOptions): SmogonPokemon {
  const has = (g: number, n: string) => gens.get(g as GenerationNum).species.get(toID(n));
  // A regional form keeps its own typing (Zigzagoon-Galar is Dark/Normal), so
  // look for the exact name in later gens before falling back to the base.
  const base = name.split('-')[0];
  const found = [name, base].map((n) => {
    for (let g = gen; g <= 9; g++) if (has(g, n)) return { g, data: has(g, n)! };
    return null;
  }).find(Boolean);
  if (!found) return new SmogonPokemon(gen, name, options);
  const { g, data } = found;
  if (g === gen) return new SmogonPokemon(gen, data.name, options);

  const { abilities, ...rest } = data;
  const generation = gens.get(gen);
  const types = data.types.filter((t) => generation.types.get(toID(t)));
  const overrides = {
    ...rest,
    types: (types.length ? types : ['Normal']) as typeof data.types,
    ...(gen >= 3 ? { abilities } : {}),
  };
  return new SmogonPokemon(gen, data.name, {
    ...options,
    ability: gen >= 3 ? options.ability : undefined,
    overrides,
  });
}

// Pokemon Conversion

/**
 * Convert an OwnedPokemon to a @smogon/calc Pokemon.
 */
export function ownedToSmogon(
  pokemon: Pokemon,
  gen: GenerationNum,
  useMaxIVs: boolean = true,
  itemOverride?: string | null,
  megaFormName?: string | null,
  options?: { isDynamaxed?: boolean; teraType?: string },
): SmogonPokemon {
  const name = megaFormName ?? toShowdownName(pokemon.name);
  const nature = pokemon.nature ?? undefined;
  const ability = pokemon.ability ? toShowdownAbility(pokemon.ability) : undefined;
  const moves = pokemon.moves?.map(toShowdownMoveName) ?? [];
  const item = itemOverride !== undefined ? itemOverride : pokemon.held_item;

  return buildPokemon(gen, name, {
    level: pokemon.level,
    nature: nature as string | undefined,
    ability,
    item: resolveItem(gen, item),
    moves,
    ivs: extractIVs(pokemon, gen, useMaxIVs),
    evs: extractEVs(pokemon, gen),
    isDynamaxed: options?.isDynamaxed,
    teraType: options?.teraType as TypeName | undefined,
  });
}

/** Docs that drop Nidoran's gender symbol leave poke_id as the only clue. */
const NIDORAN_BY_POKE_ID: Record<number, string> = { 29: 'Nidoran-F', 32: 'Nidoran-M' };

/**
 * Resolve a trainer Pokemon's species to a name this generation's dex knows.
 * Unknown form suffixes from rom hack docs ("Rotom-Base", "Deoxys-F",
 * "Pikachu-Starter") fall back to the base species.
 */
function resolveTrainerSpecies(gen: GenerationNum, pokemon: TrainerPokemon): string {
  if (pokemon.name.trim().toLowerCase() === 'nidoran' && pokemon.poke_id != null) {
    const nidoran = NIDORAN_BY_POKE_ID[pokemon.poke_id];
    if (nidoran) return nidoran;
  }
  const species = gens.get(gen).species;
  const name = toShowdownName(pokemon.name);
  if (species.get(toID(name))) return name;
  const base = name.split('-')[0];
  return species.get(toID(base)) ? base : name;
}

export type TrainerStatKey = 'hp' | 'attack' | 'defense' | 'sp_attack' | 'sp_defense' | 'speed';

/**
 * Trainer data keys IV/DV/EV tables with short names (at, df, sa, sd, sp;
 * Gen 1 uses sl for Special), while user edits use the long names.
 */
const TRAINER_STAT_ALIASES: Record<TrainerStatKey, string[]> = {
  hp: ['hp'],
  attack: ['attack', 'at'],
  defense: ['defense', 'df'],
  sp_attack: ['sp_attack', 'special_attack', 'special', 'sa', 'sl'],
  sp_defense: ['sp_defense', 'special_defense', 'sd'],
  speed: ['speed', 'sp'],
};

export function readTrainerStat(
  table: Record<string, number> | null | undefined,
  key: TrainerStatKey,
): number | undefined {
  if (!table) return undefined;
  for (const alias of TRAINER_STAT_ALIASES[key]) {
    if (typeof table[alias] === 'number') return table[alias];
  }
  return undefined;
}

/**
 * Convert a TrainerPokemon to a @smogon/calc Pokemon.
 */
export function trainerToSmogon(
  pokemon: TrainerPokemon,
  gen: GenerationNum,
  options?: { isDynamaxed?: boolean; teraType?: string },
  megaFormName?: string | null,
): SmogonPokemon {
  const name = megaFormName ?? resolveTrainerSpecies(gen, pokemon);
  const moves = pokemon.moves?.map(toShowdownMoveName) ?? [];
  const ability = resolveTrainerAbility(pokemon.ability, !!megaFormName);
  // Docs sometimes leave a placeholder ("Nature"); an unknown nature crashes the calc
  const nature = pokemon.nature && gens.get(gen).natures.get(toID(pokemon.nature))
    ? pokemon.nature
    : undefined;

  // Default IVs to 0 when not provided — in-game NPC trainers have 0 IVs.
  // @smogon/calc defaults to 31 which inflates trainer stats incorrectly.
  const defaultIV = gen <= 2 ? 15 : 0;
  // Gen 1-2 trainer data stores DVs (0-15); @smogon/calc takes IVs and halves
  // them into DVs, so double the value on the way in.
  const toCalcIV = (v: number) => (gen <= 2 ? v * 2 : v);
  const ivTable = pokemon.ivs ?? (gen <= 2 ? pokemon.dvs : null);
  const iv = (key: TrainerStatKey) => toCalcIV(readTrainerStat(ivTable, key) ?? defaultIV);
  const ivs: Partial<StatsTable> = gen <= 2
    ? { hp: iv('hp'), atk: iv('attack'), def: iv('defense'), spa: iv('sp_attack'), spd: iv('sp_attack'), spe: iv('speed') }
    : { hp: iv('hp'), atk: iv('attack'), def: iv('defense'), spa: iv('sp_attack'), spd: iv('sp_defense'), spe: iv('speed') };

  // Always explicitly set EVs to 0 when not provided — @smogon/calc defaults
  // Gen 1-2 EVs to 252 (max stat exp) which inflates stats incorrectly.
  const ev = (key: TrainerStatKey) => readTrainerStat(pokemon.evs, key) ?? 0;
  const evs: Partial<StatsTable> = gen <= 2
    ? { hp: ev('hp'), atk: ev('attack'), def: ev('defense'), spa: ev('sp_attack'), spd: ev('sp_attack'), spe: ev('speed') }
    : { hp: ev('hp'), atk: ev('attack'), def: ev('defense'), spa: ev('sp_attack'), spd: ev('sp_defense'), spe: ev('speed') };

  return buildPokemon(gen, name, {
    level: pokemon.level,
    nature,
    ability: ability ? toShowdownAbility(ability) : undefined,
    item: resolveItem(gen, pokemon.item),
    moves,
    ivs,
    evs,
    isDynamaxed: options?.isDynamaxed,
    teraType: options?.teraType as TypeName | undefined,
  });
}

// Type Effectiveness

function calcTypeEffectiveness(
  gen: GenerationNum,
  moveType: string,
  defenderTypes: readonly string[],
): number {
  const generation = gens.get(gen);
  const typeData = generation.types.get(toID(moveType));
  if (!typeData) return 1;
  let multiplier = 1;
  for (const defType of defenderTypes) {
    const eff = typeData.effectiveness[defType as keyof typeof typeData.effectiveness];
    if (eff !== undefined) multiplier *= eff;
  }
  return multiplier;
}

// Damage Calculation

/**
 * Clone a SmogonPokemon with a specific current HP value.
 * This lets @smogon/calc's kochance() calculate against remaining health.
 */
function withCurrentHP(pokemon: SmogonPokemon, curHP: number): SmogonPokemon {
  const clone = pokemon.clone();
  clone.originalCurHP = curHP;
  return clone;
}

type SmogonMoveOptions = NonNullable<ConstructorParameters<typeof SmogonMove>[2]>;
type SmogonMoveData = NonNullable<ReturnType<ReturnType<typeof gens.get>['moves']['get']>>;
type MoveOverrides = NonNullable<SmogonMoveOptions['overrides']>;

/** Rom hack moves no generation's dex has. Unbound's are from unboundwiki.com. */
const CUSTOM_MOVES: Record<string, MoveOverrides> = {
  leechfang: { type: 'Bug', category: 'Physical', basePower: 80, drain: [1, 2], flags: {} },
  metalbash: { type: 'Steel', category: 'Physical', basePower: 40, flags: {} },
};

/**
 * Look up a move in this generation's dex, falling back to the nearest later
 * generation that has it, then to CUSTOM_MOVES. Rom hacks keep an older
 * generation's mechanics but hand out newer moves (Emerald Kaizo: Gen 3 with
 * Drill Run).
 */
function findMoveData(
  gen: GenerationNum,
  moveName: string,
): { data: SmogonMoveData | MoveOverrides; borrowed: boolean } | null {
  const id = toID(moveName);
  for (let g = gen; g <= 9; g++) {
    const data = gens.get(g as GenerationNum).moves.get(id);
    if (data) return { data, borrowed: g !== gen };
  }
  const custom = CUSTOM_MOVES[id];
  return custom ? { data: custom, borrowed: true } : null;
}

/**
 * Build a SmogonMove, borrowing a later generation's data when the move is
 * missing from `gen`. Without this the move has no type and the calc throws.
 */
function buildMove(gen: GenerationNum, moveName: string, options: SmogonMoveOptions): SmogonMove {
  const found = findMoveData(gen, moveName);
  if (!found?.borrowed) return new SmogonMove(gen, moveName, options);

  const { category, ...rest } = found.data;
  // Before Gen 4, damaging moves are physical or special by type, so the
  // borrowed (post-split) category must not override that.
  const overrides = gen < 4 && category !== 'Status' ? rest : { ...rest, category };
  return new SmogonMove(gen, moveName, { ...options, overrides });
}

/**
 * Calculate damage for a single move from attacker to defender.
 * When defenderCurrentHP is provided, KO chance is calculated against remaining health.
 */
export function calcDamage(
  gen: GenerationNum,
  attacker: SmogonPokemon,
  defender: SmogonPokemon,
  moveName: string,
  defenderCurrentHP?: number,
  isCrit?: boolean,
  field?: FieldState,
  attackerBoosts?: BoostsState,
  defenderBoosts?: BoostsState,
  attackerStatus?: StatusName,
  defenderStatus?: StatusName,
  attackerCurrentHP?: number,
  moveOptions?: { useZ?: boolean; useMax?: boolean },
): DamageResult {
  const move = buildMove(gen, toShowdownMoveName(moveName), {
    isCrit,
    useZ: moveOptions?.useZ,
    useMax: moveOptions?.useMax,
  });
  attacker = applyBoosts(attacker, attackerBoosts);
  defender = applyBoosts(defender, defenderBoosts);
  attacker = applyStatus(attacker, attackerStatus);
  defender = applyStatus(defender, defenderStatus);

  // Typos and placeholders ("Heatt Wave", "default moveset") match no move in
  // any generation; the calc treats them as typeless 0 damage, not an immunity.
  const moveData = findMoveData(gen, move.name)?.data;
  if (!moveData) {
    return {
      moveName,
      minPercent: 0,
      maxPercent: 0,
      minDamage: 0,
      maxDamage: 0,
      hitsToKO: null,
      koChance: undefined,
      isStatus: false,
      defenderMaxHP: defender.maxHP(),
      description: 'Unknown move',
      typeEffectiveness: 1,
    };
  }

  if (moveData.category === 'Status') {
    return {
      moveName,
      minPercent: 0,
      maxPercent: 0,
      minDamage: 0,
      maxDamage: 0,
      hitsToKO: null,
      koChance: undefined,
      isStatus: true,
      defenderMaxHP: defender.maxHP(),
      description: `${move.name} is a status move`,
      typeEffectiveness: 1,
    };
  }

  // Apply current HP to both attacker and defender so ability triggers
  // (e.g. Blaze at ≤1/3 HP) and KO chance calculations work correctly.
  const effectiveAttacker = attackerCurrentHP != null
    ? withCurrentHP(attacker, attackerCurrentHP)
    : attacker;
  const effectiveDefender = defenderCurrentHP != null
    ? withCurrentHP(defender, defenderCurrentHP)
    : defender;

  const result = calculate(gen, effectiveAttacker, effectiveDefender, move, toSmogonField(field));
  const [minDmg, maxDmg] = result.range();
  const maxHP = defender.maxHP();

  // Percentages are always relative to max HP (standard convention).
  // KO chance from kochance() already accounts for current HP via effectiveDefender.
  const minPercent = maxHP > 0 ? (minDmg / maxHP) * 100 : 0;
  const maxPercent = maxHP > 0 ? (maxDmg / maxHP) * 100 : 0;

  // A move that deals nothing (type or ability immunity) makes kochance() and
  // desc() throw, so report it as having no effect instead.
  if (maxDmg === 0) {
    return {
      moveName,
      minPercent: 0,
      maxPercent: 0,
      minDamage: 0,
      maxDamage: 0,
      hitsToKO: null,
      koChance: undefined,
      isStatus: false,
      defenderMaxHP: maxHP,
      description: `${result.move.name} has no effect on ${effectiveDefender.name}`,
      typeEffectiveness: 0,
    };
  }

  const ko = result.kochance();
  const typeEff = calcTypeEffectiveness(gen, result.move.type, effectiveDefender.types);

  return {
    moveName,
    minPercent: Math.round(minPercent * 10) / 10,
    maxPercent: Math.round(maxPercent * 10) / 10,
    minDamage: minDmg,
    maxDamage: maxDmg,
    hitsToKO: ko.n || null,
    koChance: ko.chance,
    isStatus: false,
    defenderMaxHP: maxHP,
    description: result.desc(),
    typeEffectiveness: typeEff,
  };
}

/**
 * Calculate all of attacker's moves against defender.
 * Returns results sorted by max damage descending.
 */
export function calcMatchup(
  gen: GenerationNum,
  attacker: SmogonPokemon,
  defender: SmogonPokemon,
  attackerMoves: string[],
  defenderCurrentHP?: number,
  isCrit?: boolean,
  field?: FieldState,
  attackerBoosts?: BoostsState,
  defenderBoosts?: BoostsState,
  options?: { preserveMoveOrder?: boolean },
  attackerStatus?: StatusName,
  defenderStatus?: StatusName,
  attackerCurrentHP?: number,
  moveOptions?: { useZ?: boolean; useMax?: boolean },
): DamageResult[] {
  if (!attackerMoves.length) return [];

  const mapped = attackerMoves
    .map(move => {
      try {
        return calcDamage(gen, attacker, defender, move, defenderCurrentHP, isCrit, field, attackerBoosts, defenderBoosts, attackerStatus, defenderStatus, attackerCurrentHP, moveOptions);
      } catch (e) {
        console.warn(`[damageCalc] Failed to calc ${move} (${attacker.name} → ${defender.name}):`, e);
        return {
          moveName: move,
          minPercent: 0,
          maxPercent: 0,
          minDamage: 0,
          maxDamage: 0,
          hitsToKO: null,
          koChance: undefined,
          isStatus: false,
          defenderMaxHP: defender.maxHP(),
          description: 'Calculation error',
          typeEffectiveness: 1,
        } satisfies DamageResult;
      }
    });

  if (options?.preserveMoveOrder) return mapped;

  return mapped.sort((a, b) => {
    if (a.isStatus && !b.isStatus) return 1;
    if (!a.isStatus && b.isStatus) return -1;
    return b.maxPercent - a.maxPercent;
  });
}

/**
 * Calculate full 1v1 matchup between two Pokemon.
 * attackerHP/defenderHP are optional current HP values for KO calculations.
 */
export function calcFullMatchup(
  gen: GenerationNum,
  attacker: SmogonPokemon,
  defender: SmogonPokemon,
  attackerMoves: string[],
  defenderMoves: string[],
  attackerCurrentHP?: number,
  defenderCurrentHP?: number,
  isCrit?: boolean,
  field?: FieldState,
  attackerBoosts?: BoostsState,
  defenderBoosts?: BoostsState,
  options?: { preserveAttackerMoveOrder?: boolean },
  attackerStatus?: StatusName,
  defenderStatus?: StatusName,
  attackerMoveOptions?: { useZ?: boolean; useMax?: boolean },
  defenderMoveOptions?: { useZ?: boolean; useMax?: boolean },
): MatchupResult {
  // For attacker's moves → defender: field as-is, pass attacker's current HP for ability triggers
  const attackerResults = calcMatchup(gen, attacker, defender, attackerMoves, defenderCurrentHP, isCrit, field, attackerBoosts, defenderBoosts, {
    preserveMoveOrder: options?.preserveAttackerMoveOrder,
  }, attackerStatus, defenderStatus, attackerCurrentHP, attackerMoveOptions);
  // For defender's moves → attacker: swap sides, boosts, statuses, and current HPs
  const swappedField = field ? {
    ...field,
    attackerSide: field.defenderSide,
    defenderSide: field.attackerSide,
  } : undefined;
  const defenderResults = calcMatchup(gen, defender, attacker, defenderMoves, attackerCurrentHP, isCrit, swappedField, defenderBoosts, attackerBoosts, undefined, defenderStatus, attackerStatus, defenderCurrentHP, defenderMoveOptions);

  const attackerSpeed = attacker.stats.spe;
  const defenderSpeed = defender.stats.spe;

  return {
    attackerMoves: attackerResults,
    defenderMoves: defenderResults,
    attackerSpeed,
    defenderSpeed,
    attackerOutspeeds: attackerSpeed > defenderSpeed,
  };
}

/**
 * Get the KO label for a damage result.
 * KO data comes from @smogon/calc's kochance() which already factors in current HP
 * when defenderCurrentHP was passed to calcDamage.
 */
export function getKOLabel(result: DamageResult): string {
  if (result.isStatus) return '--';
  if (result.typeEffectiveness === 0) return 'No effect';
  if (!result.hitsToKO) return 'N/A';
  if (result.hitsToKO === 1) return 'OHKO';
  if (result.hitsToKO === 2) return '2HKO';
  if (result.hitsToKO === 3) return '3HKO';
  return `${result.hitsToKO}HKO`;
}

/**
 * Get color based on type effectiveness.
 * Green = super effective, Red = not very effective / immune, Gray = status, default = neutral.
 * Same logic for both offensive and defensive perspectives.
 */
export function getOffensiveColor(result: DamageResult): 'green' | 'yellow' | 'red' | 'gray' {
  if (result.isStatus) return 'gray';
  if (result.typeEffectiveness > 1) return 'green';
  if (result.typeEffectiveness < 1) return 'red';
  return 'gray';
}

export function getDefensiveColor(result: DamageResult): 'green' | 'yellow' | 'red' | 'gray' {
  return getOffensiveColor(result);
}

/**
 * Format a damage range as a readable string.
 * Percentages are already relative to current HP from calcDamage.
 */
export function formatDamageRange(result: DamageResult): string {
  if (result.isStatus) return '--';
  if (result.minPercent === result.maxPercent) {
    return `${result.minPercent}%`;
  }
  return `${result.minPercent}-${result.maxPercent}%`;
}
