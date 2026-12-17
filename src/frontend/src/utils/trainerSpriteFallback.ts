/**
 * Fallback trainer sprites for Pokemon Heart & Soul.
 *
 * Every Heart & Soul trainer ships with the rom hack's own front pic
 * (`hns_*.webp`). This table names the closest sprite the tracker already
 * had, so a card still shows the right kind of trainer if its file is
 * missing -- most often when a deployment is serving assets from a build
 * that predates the game being added.
 *
 * Preference order when the table was built: HeartGold/SoulSilver first
 * (same region and remake era, and the source of the badge art), then Gold
 * and Silver, then the closest art from another game for classes Johto
 * never drew. Named characters map to themselves (Falkner to Falkner);
 * generic classes map class to class (Hiker to Hiker).
 *
 * Six of the seven Battle Frontier Brains are absent on purpose: no other
 * game in the sprite set draws them, so those cards fall through to the
 * placeholder rather than to a misleading stand-in.
 */
import type { SyntheticEvent } from 'react';
import { resolveTrainerSpriteUrl } from './spriteResolvers';

const TRAINER_SPRITE_FALLBACKS: Record<string, string> = {
  hns_archer_hns: 'hgss_rocket_grunt_m',
  hns_ariana_hns: 'hgss_rocket_grunt_m',
  hns_battle_girl: 'rs_battle_girl',
  hns_beauty: 'hgss_beauty',
  hns_biker_hns: 'hgss_biker',
  hns_bird_keeper: 'hgss_bird_keeper',
  hns_black_belt: 'hgss_black_belt',
  hns_bug_catcher: 'hgss_bug_catcher',
  hns_burglar_hns: 'hgss_burglar',
  hns_camper: 'hgss_camper',
  hns_champion_lance_hns: 'hgss_lance',
  hns_collector: 'rs_collector',
  hns_cooltrainer_f: 'hgss_ace_trainer_m',
  hns_cooltrainer_m: 'hgss_ace_trainer_m',
  hns_dragon_tamer: 'rs_dragon_tamer',
  hns_elite_four_bruno_hns: 'hgss_bruno',
  hns_elite_four_karen_hns: 'hgss_karen',
  hns_elite_four_koga_hns: 'hgss_koga',
  hns_elite_four_will_hns: 'hgss_will',
  hns_eusine_hns: 'hgss_eusine',
  hns_expert_f: 'oras_expert_f',
  hns_firebreather_hns: 'hgss_firebreather',
  hns_fisherman: 'hgss_fisherman',
  hns_gentleman: 'hgss_gentleman',
  hns_giovanni_hns: 'frlg_giovanni',
  hns_guitarist: 'hgss_guitarist',
  hns_hex_maniac: 'rs_hex_maniac',
  hns_hiker: 'hgss_hiker',
  hns_juggler_hns: 'hgss_juggler',
  hns_kimono_girl_hns: 'gs_kimono_girl',
  hns_lass: 'hgss_lass',
  hns_leader_blaine_hns: 'hgss_blaine',
  hns_leader_blue_hns: 'hgss_blue',
  hns_leader_brock_hns: 'hgss_brock',
  hns_leader_bugsy_hns: 'hgss_bugsy',
  hns_leader_chuck_hns: 'hgss_chuck',
  hns_leader_clair_hns: 'hgss_clair',
  hns_leader_erika_hns: 'hgss_erika',
  hns_leader_falkner_hns: 'hgss_falkner',
  hns_leader_janine_hns: 'hgss_janine',
  hns_leader_jasmine_hns: 'hgss_jasmine',
  hns_leader_misty_hns: 'hgss_misty',
  hns_leader_morty_hns: 'hgss_morty',
  hns_leader_pryce_hns: 'hgss_pryce',
  hns_leader_sabrina_hns: 'hgss_sabrina',
  hns_leader_surge_hns: 'hgss_lt_surge',
  hns_leader_whitney_hns: 'hgss_whitney',
  hns_officer_hns: 'hgss_officer',
  hns_parasol_lady: 'rs_parasol_lady',
  hns_petrel_hns: 'hgss_petrel',
  hns_picnicker: 'hgss_picnicker',
  hns_pokefan_m: 'hgss_pok_fan_m',
  hns_pokemaniac: 'hgss_pok_maniac',
  hns_proton_hns: 'hgss_rocket_grunt_m',
  hns_psychic_f: 'bdsp_psychic_f',
  hns_psychic_m_hns: 'hgss_psychic',
  hns_red_hns: 'hgss_red',
  hns_rocket_grunt_f_hns: 'usum_team_rainbow_rocket_grunt_f',
  hns_rocket_grunt_m_hns: 'hgss_rocket_grunt_m',
  hns_sage_hns: 'hgss_sage',
  hns_sage_leader_hns: 'hgss_sage',
  hns_sailor: 'hgss_sailor',
  hns_salon_maiden_anabel: 'sm_anabel',
  hns_samson_oak_hns: 'hgss_scientist',
  hns_school_kid_m: 'hgss_school_kid_m',
  hns_silver_hns: 'hgss_silver',
  hns_skier_f_hns: 'bdsp_skier_f',
  hns_skier_m_hns: 'hgss_skier',
  hns_steven: 'rs_steven',
  hns_super_nerd_hns: 'hgss_super_nerd',
  hns_swimmer_f: 'xy_swimmer_f',
  hns_swimmer_m: 'hgss_swimmer_m',
  hns_tuber_m: 'frlg_tuber_m',
  hns_twins_hns: 'hgss_twins',
  hns_young_couple: 'frlg_young_couple',
  hns_youngster_hns: 'hgss_youngster',
};

/** Basename of a sprite path or URL, without the extension. */
function spriteKey(source: string): string | null {
  const match = source.replace(/\\/g, '/').match(/([^/]+)\.webp(?:[?#].*)?$/i);
  return match ? match[1] : null;
}

/**
 * The stand-in sprite URL for a trainer image, or null when there is no
 * sensible substitute. Safe to call with any sprite path: anything without
 * an entry in the table returns null.
 */
export function resolveTrainerSpriteFallbackUrl(source?: string | null): string | null {
  if (!source) return null;
  const key = spriteKey(source);
  if (!key) return null;
  const fallback = TRAINER_SPRITE_FALLBACKS[key];
  return fallback ? resolveTrainerSpriteUrl(`data/sprites/${fallback}.webp`) : null;
}

/**
 * `onError` handler for a plain trainer <img>: swap in the stand-in sprite
 * once, and hide the image only if that is missing too.
 */
export function handleTrainerSpriteError(event: SyntheticEvent<HTMLImageElement>): void {
  const img = event.currentTarget;
  const fallback = img.dataset.spriteFallbackTried ? null : resolveTrainerSpriteFallbackUrl(img.src);
  img.dataset.spriteFallbackTried = 'true';
  if (fallback && fallback !== img.src) {
    img.src = fallback;
    return;
  }
  img.style.display = 'none';
}
