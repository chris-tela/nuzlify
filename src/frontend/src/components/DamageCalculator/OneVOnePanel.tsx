import { useEffect, useMemo, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { useKeyChange } from '../../hooks/useKeyChange';
import { MoveResultRow } from './MoveResultRow';
import { MovePickerModal } from './MovePickerModal';
import { FieldSettingsModal, getActiveFieldTags } from './FieldSettingsModal';
import { StatStagesModal, getActiveBoostTags } from './StatStagesModal';
import { PencilIcon } from '../PencilIcon';
import { PokemonTypeBadge } from '../PokemonTypeBadge';
import { hideMissingSprite, resolvePokemonSpriteUrl, resolveItemSpriteUrl, hideBrokenImage } from '../../utils/spriteResolvers';
import { getTrainerMoveDetails, getAbilityDescriptions, getItemDescriptions } from '../../services/trainerService';
import type { Pokemon } from '../../types/pokemon';
import type { TrainerPokemon, TrainerPokemonStats, TrainerMoveDetail } from '../../types/trainer';
import type { GenerationNum } from '@smogon/calc';
import { resolveTypes } from '../../utils/typeUtils';
import {
  ownedToSmogon,
  trainerToSmogon,
  calcFullMatchup,
  getMegaForm,
  isSwSh,
  isScarletViolet,
  isZCrystal,
  resolveTrainerAbility,
  POKEMON_TYPES,
  type DamageResult,
  type MatchupResult,
  type FieldState,
  type BoostsState,
  type StatusName,
  type PokemonType,
  STATUS_OPTIONS,
  DEFAULT_FIELD,
  DEFAULT_BOOSTS,
} from '../../utils/damageCalc';

interface OneVOnePanelProps {
  userPokemon: Pokemon | null;
  trainerPokemon: TrainerPokemon | null;
  gen: GenerationNum;
  gameName: string;
  /** When set, adding a move also PATCHes this owned pokemon (game file id from the row). */
  onPersistUserMoves?: (pokemonId: number, moves: string[], gameFileId: number) => void;
  /** Opens the editor for the selected user pokemon. */
  onEditUser?: () => void;
  /** Opens the override editor for the selected trainer pokemon. */
  onEditOpponent?: () => void;
}

const STAT_BAR_MAX = 170;

const STAT_LABELS_MODERN: { key: keyof TrainerPokemonStats; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'Atk' },
  { key: 'defense', label: 'Def' },
  { key: 'special_attack', label: 'SpA' },
  { key: 'special_defense', label: 'SpD' },
  { key: 'speed', label: 'Spe' },
];

const STAT_LABELS_GEN12: { key: keyof TrainerPokemonStats; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'Atk' },
  { key: 'defense', label: 'Def' },
  { key: 'special_attack', label: 'Spc' },
  { key: 'speed', label: 'Spe' },
];

function getStatBarColor(value: number): string {
  if (value >= 140) return '#22C55E';
  if (value >= 100) return '#84CC16';
  if (value >= 70) return '#FACC15';
  if (value >= 40) return '#F59E0B';
  return '#EF4444';
}

function getStatBarPercent(value: number): number {
  return Math.min((value / STAT_BAR_MAX) * 100, 100);
}

/** Map TrainerPokemonStats keys → BoostsState keys (HP has no boost) */
const STAT_TO_BOOST: Partial<Record<keyof TrainerPokemonStats, keyof BoostsState>> = {
  attack: 'atk',
  defense: 'def',
  special_attack: 'spa',
  special_defense: 'spd',
  speed: 'spe',
};

/** Stat stage multiplier: +N → (2+N)/2, -N → 2/(2+|N|) */
function boostMultiplier(stage: number): number {
  if (stage >= 0) return (2 + stage) / 2;
  return 2 / (2 + Math.abs(stage));
}

/** Convert SmogonPokemon rawStats to TrainerPokemonStats shape */
function smogonStatsToDisplay(rawStats: { hp: number; atk: number; def: number; spa: number; spd: number; spe: number }): TrainerPokemonStats {
  return {
    hp: rawStats.hp,
    attack: rawStats.atk,
    defense: rawStats.def,
    special_attack: rawStats.spa,
    special_defense: rawStats.spd,
    speed: rawStats.spe,
  };
}

export function OneVOnePanel({
  userPokemon,
  trainerPokemon,
  gen,
  gameName,
  onPersistUserMoves,
  onEditUser,
  onEditOpponent,
}: OneVOnePanelProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const [workingMoves, setWorkingMoves] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Current HP state (editable by user)
  const [userCurrentHP, setUserCurrentHP] = useState<number | null>(null);
  const [oppCurrentHP, setOppCurrentHP] = useState<number | null>(null);

  // Critical hit toggle
  const [isCrit, setIsCrit] = useState(false);

  // Field effects
  const [field, setField] = useState<FieldState>(DEFAULT_FIELD);
  const [fieldModalOpen, setFieldModalOpen] = useState(false);

  // Stat stages (boosts)
  const [attackerBoosts, setAttackerBoosts] = useState<BoostsState>(DEFAULT_BOOSTS);
  const [defenderBoosts, setDefenderBoosts] = useState<BoostsState>(DEFAULT_BOOSTS);
  const [stagesModalOpen, setStagesModalOpen] = useState(false);

  // Status conditions
  const [attackerStatus, setAttackerStatus] = useState<StatusName>('');
  const [defenderStatus, setDefenderStatus] = useState<StatusName>('');

  // Mega evolution
  const [megaEvolve, setMegaEvolve] = useState(false);
  const [oppMegaEvolve, setOppMegaEvolve] = useState(false);
  const userMegaForm = useMemo(
    () => getMegaForm(userPokemon?.name ?? '', userPokemon?.held_item, gen, gameName),
    [userPokemon?.name, userPokemon?.held_item, gen, gameName],
  );
  const oppMegaForm = useMemo(
    () => getMegaForm(trainerPokemon?.name ?? '', trainerPokemon?.item, gen, gameName),
    [trainerPokemon?.name, trainerPokemon?.item, gen, gameName],
  );
  if (useKeyChange(userPokemon?.id)) setMegaEvolve(false);
  if (useKeyChange(trainerPokemon?.name)) setOppMegaEvolve(false);

  // Gen-specific mechanics
  const [useUserZMove, setUseUserZMove] = useState(false);
  const [useOppZMove, setUseOppZMove] = useState(false);
  const [userDynamaxed, setUserDynamaxed] = useState(false);
  const [oppDynamaxed, setOppDynamaxed] = useState(false);
  const [userTeraType, setUserTeraType] = useState<PokemonType | ''>('');
  const showDynamax = gen === 8 && isSwSh(gameName);
  const showUserZMove = gen >= 7 && isZCrystal(userPokemon?.held_item);
  const showOppZMove = gen >= 7 && isZCrystal(trainerPokemon?.item);
  const showTera = gen === 9 && isScarletViolet(gameName);
  if (useKeyChange(JSON.stringify([userPokemon?.id, userPokemon?.held_item, gen]))) setUseUserZMove(false);
  if (useKeyChange(JSON.stringify([trainerPokemon?.name, trainerPokemon?.item, gen]))) setUseOppZMove(false);
  if (useKeyChange(JSON.stringify([userPokemon?.id, trainerPokemon?.name, gen]))) {
    setUserDynamaxed(false);
    setOppDynamaxed(false);
  }
  if (useKeyChange(JSON.stringify([userPokemon?.id, gen]))) setUserTeraType('');

  const [moveDetailsByName, setMoveDetailsByName] = useState<Record<string, TrainerMoveDetail>>({});

  // Ability descriptions cache
  const [abilityDescs, setAbilityDescs] = useState<Record<string, string | null>>({});

  // Item descriptions cache
  const [itemDescs, setItemDescs] = useState<Record<string, { description: string | null; sprite: string | null }>>({});

  if (useKeyChange(JSON.stringify([userPokemon?.id, userPokemon?.moves ?? []]), { onMount: true })) {
    setWorkingMoves((userPokemon?.moves ?? []).filter(m => m.trim()).slice(0, 4));
  }

  const effectiveUserPokemon = useMemo((): Pokemon | null => {
    if (!userPokemon) return null;
    const moves = workingMoves.filter(m => m.trim());
    return { ...userPokemon, moves: moves.length ? moves : null };
  }, [userPokemon, workingMoves]);

  const allMoveNames = useMemo(() => {
    const moves: string[] = [];
    if (effectiveUserPokemon?.moves) moves.push(...effectiveUserPokemon.moves);
    if (trainerPokemon?.moves) moves.push(...trainerPokemon.moves);
    return Array.from(new Set(moves.map(m => m.trim()).filter(Boolean)));
  }, [effectiveUserPokemon?.moves, trainerPokemon?.moves]);

  useEffect(() => {
    if (allMoveNames.length === 0) return;
    const missing = allMoveNames.filter(name => !moveDetailsByName[name]);
    if (missing.length === 0) return;

    let cancelled = false;
    getTrainerMoveDetails(missing, gameName).then(details => {
      if (cancelled) return;
      setMoveDetailsByName(prev => {
        const next = { ...prev };
        for (const d of details) next[d.requested_name] = d;
        return next;
      });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [allMoveNames.join(','), gameName]);

  // Rom hacks list mega abilities as "base → mega"; show whichever is active
  const oppAbility = resolveTrainerAbility(trainerPokemon?.ability, oppMegaEvolve && !!oppMegaForm);

  const abilityNames = useMemo(() => {
    const names: string[] = [];
    if (userPokemon?.ability) names.push(userPokemon.ability);
    if (oppAbility) names.push(oppAbility);
    return Array.from(new Set(names.map(n => n.trim().toLowerCase().replace(/\s+/g, '-')).filter(Boolean)));
  }, [userPokemon?.ability, oppAbility]);

  useEffect(() => {
    if (abilityNames.length === 0) return;
    const missing = abilityNames.filter(n => !(n in abilityDescs));
    if (missing.length === 0) return;

    let cancelled = false;
    getAbilityDescriptions(missing, gameName).then(results => {
      if (cancelled) return;
      setAbilityDescs(prev => {
        const next = { ...prev };
        for (const r of results) next[r.name] = r.description;
        return next;
      });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [abilityNames.join(','), gameName]);

  const itemNames = useMemo(() => {
    const names: string[] = [];
    if (trainerPokemon?.item) names.push(trainerPokemon.item);
    if (userPokemon?.held_item) names.push(userPokemon.held_item);
    return Array.from(new Set(names.map(n => n.trim().toLowerCase().replace(/\s+/g, '-')).filter(Boolean)));
  }, [trainerPokemon?.item, userPokemon?.held_item]);

  useEffect(() => {
    if (itemNames.length === 0) return;
    const missing = itemNames.filter(n => !(n in itemDescs));
    if (missing.length === 0) return;

    let cancelled = false;
    getItemDescriptions(missing, gameName).then(results => {
      if (cancelled) return;
      setItemDescs(prev => {
        const next = { ...prev };
        for (const r of results) next[r.name] = { description: r.description, sprite: r.sprite };
        return next;
      });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [itemNames.join(',')]);

  const computed = useMemo(() => {
    if (!userPokemon || !trainerPokemon || !effectiveUserPokemon) return null;

    try {
      const attacker = ownedToSmogon(effectiveUserPokemon, gen, true, undefined, megaEvolve ? userMegaForm : null, {
        isDynamaxed: showDynamax && userDynamaxed ? true : undefined,
        teraType: showTera && userTeraType ? userTeraType : undefined,
        gameName,
      });
      const defender = trainerToSmogon(trainerPokemon, gen, {
        isDynamaxed: showDynamax && oppDynamaxed ? true : undefined,
        gameName,
      }, oppMegaEvolve ? oppMegaForm : null);

      const userStats = smogonStatsToDisplay(attacker.stats);
      // Use smogon stats when mega-evolved (pre-computed stats don't reflect the mega);
      // otherwise prefer the trainer's pre-computed stats (ground truth from game data)
      const oppStats = (oppMegaEvolve && oppMegaForm)
        ? smogonStatsToDisplay(defender.stats)
        : (trainerPokemon.stats ?? smogonStatsToDisplay(defender.stats));

      const userMoveList = workingMoves.filter(m => m.trim());
      let matchup: MatchupResult | null = null;
      if (userMoveList.length || (trainerPokemon.moves?.length ?? 0) > 0) {
        const atkMoveOpts = (showUserZMove && useUserZMove) ? { useZ: true }
          : (showDynamax && userDynamaxed) ? { useMax: true }
          : undefined;
        const defMoveOpts = (showOppZMove && useOppZMove) ? { useZ: true }
          : (showDynamax && oppDynamaxed) ? { useMax: true }
          : undefined;
        matchup = calcFullMatchup(
          gen,
          attacker,
          defender,
          userMoveList,
          trainerPokemon.moves ?? [],
          userCurrentHP ?? undefined,
          oppCurrentHP ?? undefined,
          isCrit,
          field,
          attackerBoosts,
          defenderBoosts,
          { preserveAttackerMoveOrder: true },
          attackerStatus,
          defenderStatus,
          atkMoveOpts,
          defMoveOpts,
        );
      }

      const attackerTypes = [...attacker.types] as string[];
      const defenderTypes = [...defender.types] as string[];

      return { userStats, oppStats, matchup, attackerTypes, defenderTypes };
    } catch {
      return null;
    }
  }, [userPokemon, trainerPokemon, effectiveUserPokemon, gen, gameName, userCurrentHP, oppCurrentHP, isCrit, field, attackerBoosts, defenderBoosts, attackerStatus, defenderStatus, workingMoves, megaEvolve, userMegaForm, oppMegaEvolve, oppMegaForm, useUserZMove, useOppZMove, userDynamaxed, oppDynamaxed, userTeraType, showUserZMove, showOppZMove, showDynamax, showTera]);

  // Reset HP to max when pokemon change
  if (useKeyChange(JSON.stringify([userPokemon?.id, userPokemon?.name, computed?.userStats?.hp]), { onMount: true })) {
    setUserCurrentHP(computed?.userStats ? computed.userStats.hp : null);
  }
  if (useKeyChange(JSON.stringify([trainerPokemon?.name, trainerPokemon?.level, computed?.oppStats?.hp]), { onMount: true })) {
    setOppCurrentHP(computed?.oppStats ? computed.oppStats.hp : null);
  }

  const matchup = computed?.matchup ?? null;
  const userStatsFromComputed = computed?.userStats ?? null;
  const oppStatsFromComputed = computed?.oppStats ?? null;

  const attackerResultByMove = useMemo(() => {
    const m = new Map<string, DamageResult>();
    if (!matchup) return m;
    for (const r of matchup.attackerMoves) {
      if (!m.has(r.moveName)) m.set(r.moveName, r);
    }
    return m;
  }, [matchup]);

  if (!userPokemon || !trainerPokemon) {
    return (
      <div style={{
        padding: 'var(--spacing-xl)',
        textAlign: 'center',
        color: 'var(--color-text-secondary)',
      }}>
        Select a Pokemon from each team to see damage calculations
      </div>
    );
  }

  const userStats = userStatsFromComputed;
  const oppStats = oppStatsFromComputed;

  const displayName = (p: { nickname?: string | null; name: string }) =>
    p.nickname || p.name.charAt(0).toUpperCase() + p.name.slice(1);

  const userSpriteUrl = resolvePokemonSpriteUrl(
    megaEvolve && userMegaForm ? userMegaForm : userPokemon.name,
    megaEvolve && userMegaForm ? undefined : userPokemon.poke_id,
  );
  const opponentSpriteUrl = resolvePokemonSpriteUrl(
    oppMegaEvolve && oppMegaForm ? oppMegaForm : trainerPokemon.name,
    oppMegaEvolve && oppMegaForm ? undefined : trainerPokemon.poke_id,
  );

  const textPrimary = isLight ? '#0F172A' : '#F8FAFC';
  const textSecondary = isLight ? '#64748B' : '#94A3B8';
  const lvColor = isLight ? '#1D4ED8' : '#93C5FD';
  const panelBorder = isLight ? '#E2E8F0' : '#374151';
  const panelBg = isLight ? 'rgba(248,250,252,0.96)' : 'rgba(3,7,18,0.88)';
  const statBg = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(2,6,23,0.95)';
  const barTrack = isLight ? '#E2E8F0' : '#1E293B';

  const statLabels = gen <= 2 ? STAT_LABELS_GEN12 : STAT_LABELS_MODERN;

  const cardStyle = {
    flex: 1,
    padding: '12px',
    borderRadius: 'var(--radius-md)',
    border: `1px solid ${panelBorder}`,
    backgroundColor: panelBg,
    minWidth: 0,
  };

  const labelStyle = {
    fontSize: '0.75rem',
    color: textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    fontWeight: 700,
    marginBottom: '8px',
  };

  const infoItemStyle = {
    fontSize: '0.8rem',
    color: textSecondary,
    marginTop: '2px',
  };

  const handleAddMove = (slug: string) => {
    if (!userPokemon || workingMoves.length >= 4) return;
    const next = [...workingMoves, slug];
    setWorkingMoves(next);
    onPersistUserMoves?.(userPokemon.id, next, userPokemon.game_file_id);
  };

  const renderStatBars = (stats: TrainerPokemonStats | null, boosts?: BoostsState) => {
    if (!stats) return null;
    return (
      <div style={{
        padding: '10px',
        borderRadius: 'var(--radius-sm)',
        border: `1px solid ${panelBorder}`,
        backgroundColor: statBg,
      }}>
        <div style={{
          fontSize: '0.75rem',
          fontWeight: 700,
          color: textSecondary,
          marginBottom: 6,
        }}>
          Battle Stats
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {statLabels.map(({ key, label }) => {
            const base = stats[key];
            const boostKey = STAT_TO_BOOST[key];
            const stage = boosts && boostKey ? (boosts[boostKey] ?? 0) : 0;
            const mult = boostMultiplier(stage);
            const effective = stage !== 0 ? Math.floor(base * mult) : base;
            const basePct = getStatBarPercent(base);
            const effectivePct = getStatBarPercent(effective);

            return (
              <div
                key={key}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '34px 1fr 44px',
                  gap: 8,
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '0.72rem', color: textSecondary, textAlign: 'right' }}>
                  {label}
                </span>
                <div style={{
                  height: 9,
                  borderRadius: 999,
                  overflow: 'hidden',
                  backgroundColor: barTrack,
                  position: 'relative',
                }}>
                  {stage > 0 ? (
                    <div style={{
                      width: `${effectivePct}%`,
                      height: '100%',
                      backgroundColor: getStatBarColor(effective),
                    }} />
                  ) : stage < 0 ? (
                    <>
                      {/* Reduced stat in normal color */}
                      <div style={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        width: `${effectivePct}%`,
                        height: '100%',
                        backgroundColor: getStatBarColor(effective),
                      }} />
                      {/* Red lost portion */}
                      <div style={{
                        position: 'absolute',
                        left: `${effectivePct}%`,
                        top: 0,
                        width: `${Math.max(basePct - effectivePct, 0)}%`,
                        height: '100%',
                        backgroundColor: '#EF4444',
                        opacity: 0.5,
                      }} />
                    </>
                  ) : (
                    /* No boost — normal bar */
                    <div style={{
                      width: `${basePct}%`,
                      height: '100%',
                      backgroundColor: getStatBarColor(base),
                    }} />
                  )}
                </div>
                <span style={{
                  fontSize: '0.72rem',
                  textAlign: 'right',
                  fontWeight: 700,
                  color: stage > 0 ? '#3B82F6' : stage < 0 ? '#EF4444' : textPrimary,
                }}>
                  {stage !== 0 ? (
                    <>
                      {effective}
                      <span style={{ fontSize: '0.58rem', color: textSecondary, fontWeight: 500 }}>
                        /{base}
                      </span>
                    </>
                  ) : (
                    base
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const getHPBarColor = (current: number, max: number) => {
    const pct = max > 0 ? (current / max) * 100 : 0;
    if (pct > 50) return 'var(--color-hp-green)';
    if (pct > 20) return 'var(--color-hp-yellow)';
    return 'var(--color-hp-red)';
  };

  const renderPokemonCard = (
    name: string,
    displayLabel: string,
    level: number,
    types: string[] | null | undefined,
    spriteUrl: string | null,
    stats: TrainerPokemonStats | null,
    currentHP: number | null,
    onHPChange: (hp: number) => void,
    nature?: string | null,
    ability?: string | null,
    item?: string | null,
    noMovesWarning?: boolean,
    boosts?: BoostsState,
    onEdit?: () => void,
  ) => (
    <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column' }}>
      {/* Top: sprite + name + info — this section flexes */}
      <div style={{ flex: '0 0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          {spriteUrl ? (
            <img
              {...hideMissingSprite}
              src={spriteUrl}
              alt={name}
              style={{
                width: 52,
                height: 52,
                objectFit: 'contain',
                imageRendering: 'pixelated',
                borderRadius: 'var(--radius-sm)',
                border: `1px solid ${panelBorder}`,
                backgroundColor: isLight ? 'rgba(226,232,240,0.9)' : 'rgba(15,23,42,0.75)',
                flexShrink: 0,
              }}
            />
          ) : (
            <div style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: isLight ? '#E2E8F0' : '#1E293B',
              color: textSecondary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              border: `1px solid ${panelBorder}`,
              flexShrink: 0,
            }}>
              ?
            </div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span style={{ color: textPrimary, fontWeight: 700, fontSize: '1rem' }}>
                  {displayLabel}
                </span>
                {onEdit && (
                  <button
                    type="button"
                    onClick={onEdit}
                    className="btn-icon btn-icon-edit"
                    style={{ color: textSecondary, padding: 2, lineHeight: 0, flexShrink: 0 }}
                    title={`Edit ${displayLabel}`}
                    aria-label={`Edit ${displayLabel}`}
                  >
                    <PencilIcon />
                  </button>
                )}
              </span>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {(types ?? []).map(type => (
                  <PokemonTypeBadge
                    key={type}
                    type={type}
                    style={{ fontSize: '0.6rem', padding: '2px 6px', borderRadius: '4px' }}
                  />
                ))}
              </div>
            </div>
            <div style={{ color: lvColor, fontSize: '0.8rem', fontWeight: 600 }}>
              Lv. {level}
            </div>
          </div>
        </div>

        {/* HP Bar */}
        {stats && currentHP != null && (
          <div style={{ marginBottom: 10 }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginBottom: 4,
            }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: textSecondary }}>HP</span>
              <div style={{
                flex: 1,
                height: 10,
                borderRadius: 999,
                overflow: 'hidden',
                backgroundColor: barTrack,
              }}>
                <div style={{
                  width: `${stats.hp > 0 ? Math.max(0, Math.min((currentHP / stats.hp) * 100, 100)) : 0}%`,
                  height: '100%',
                  backgroundColor: getHPBarColor(currentHP, stats.hp),
                  transition: 'width 0.2s ease, background-color 0.2s ease',
                }} />
              </div>
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              fontSize: '0.78rem',
              fontWeight: 600,
              color: textPrimary,
            }}>
              <input
                type="text"
                inputMode="numeric"
                value={currentHP === 0 ? '0' : (currentHP ?? '')}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '') {
                    onHPChange(0);
                    return;
                  }
                  const val = parseInt(raw);
                  if (!isNaN(val)) onHPChange(Math.max(0, Math.min(val, stats.hp)));
                }}
                onFocus={(e) => e.target.select()}
                style={{
                  width: '42px',
                  textAlign: 'right',
                  border: 'none',
                  borderBottom: `1px solid ${panelBorder}`,
                  backgroundColor: 'transparent',
                  color: textPrimary,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  padding: '0 2px',
                  outline: 'none',
                }}
              />
              <span style={{ color: textSecondary }}>/</span>
              <span>{stats.hp}</span>
            </div>
          </div>
        )}

        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(min(120px, 100%), 1fr))',
          gap: '4px 10px',
        }}>
          {ability && (() => {
            const abilityKey = ability.trim().toLowerCase().replace(/\s+/g, '-');
            const desc = abilityDescs[abilityKey];
            return (
              <div style={{ ...infoItemStyle, position: 'relative', display: 'flex', alignItems: 'center', gap: 4 }} className="ability-tooltip-wrap">
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: textSecondary }}>Ability </span>
                <span style={{
                  cursor: desc ? 'help' : 'default',
                  borderBottom: desc ? `1px dotted ${textSecondary}` : 'none',
                }}>
                  {ability}
                </span>
                {desc && (
                  <div className="ability-tooltip" style={{
                    display: 'none',
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    marginBottom: 4,
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: isLight ? '#1E293B' : '#F8FAFC',
                    color: isLight ? '#F8FAFC' : '#0F172A',
                    fontSize: '0.72rem',
                    lineHeight: 1.4,
                    maxWidth: 240,
                    zIndex: 100,
                    boxShadow: 'var(--shadow-md)',
                    whiteSpace: 'normal',
                    pointerEvents: 'none',
                  }}>
                    {desc}
                  </div>
                )}
              </div>
            );
          })()}
          {nature && (
            <div style={infoItemStyle}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: textSecondary }}>Nature </span>
              {nature}
            </div>
          )}
          {item && (() => {
            const itemKey = item.trim().toLowerCase().replace(/\s+/g, '-');
            const itemEntry = itemDescs[itemKey];
            const itemDesc = itemEntry?.description;
            const itemSprite = resolveItemSpriteUrl(itemKey);
            return (
              <div
                style={{
                  ...infoItemStyle,
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
                className="ability-tooltip-wrap"
              >
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: textSecondary }}>Item </span>
                {itemSprite && (
                  <img src={itemSprite} alt="" onError={hideBrokenImage} width={14} height={14} style={{ imageRendering: 'pixelated', flexShrink: 0 }} />
                )}
                <span style={{
                  cursor: itemDesc ? 'help' : 'default',
                  borderBottom: itemDesc ? `1px dotted ${textSecondary}` : 'none',
                }}>
                  {item}
                </span>
                {itemDesc && (
                  <div className="ability-tooltip" style={{
                    display: 'none',
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    marginBottom: 4,
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: isLight ? '#1E293B' : '#F8FAFC',
                    color: isLight ? '#F8FAFC' : '#0F172A',
                    fontSize: '0.72rem',
                    lineHeight: 1.4,
                    maxWidth: 240,
                    zIndex: 100,
                    boxShadow: 'var(--shadow-md)',
                    whiteSpace: 'normal',
                    pointerEvents: 'none',
                  }}>
                    {itemSprite && (
                      <img src={itemSprite} alt="" onError={hideBrokenImage} width={24} height={24} style={{ imageRendering: 'pixelated', display: 'block', marginBottom: 4 }} />
                    )}
                    {itemDesc}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {noMovesWarning && (
          <div style={{
            fontSize: '0.8rem',
            color: 'var(--color-hp-yellow)',
            marginTop: '8px',
            fontStyle: 'italic',
          }}>
            No moves set — add moves for damage calcs
          </div>
        )}
      </div>

      {/* Spacer pushes stat bars to the bottom */}
      <div style={{ flex: '1 1 auto' }} />

      {/* Bottom: stat bars — always at the same vertical position */}
      {stats && <div style={{ marginTop: 10 }}>{renderStatBars(stats, boosts)}</div>}
    </div>
  );

  const checkboxStyle = (active: boolean, activeColor: string, inactiveColor: string = textSecondary) => ({
    display: 'flex' as const,
    alignItems: 'center' as const,
    gap: 6,
    cursor: 'pointer' as const,
    fontSize: '0.82rem',
    fontWeight: 600,
    color: active ? activeColor : inactiveColor,
    userSelect: 'none' as const,
  });

  const userSideOptions = (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: isMobile ? '6px' : '10px',
      flexWrap: 'wrap',
      flex: isMobile ? undefined : 1,
      minWidth: 0,
    }}>
      {userMegaForm && (
        <label style={checkboxStyle(megaEvolve, isLight ? '#7C3AED' : '#C4B5FD')}>
          <input type="checkbox" checked={megaEvolve} onChange={(e) => setMegaEvolve(e.target.checked)} style={{ accentColor: '#8B5CF6', cursor: 'pointer' }} />
          Mega Evolve
        </label>
      )}
      {showUserZMove && (
        <label style={checkboxStyle(useUserZMove, isLight ? '#D97706' : '#FCD34D')}>
          <input type="checkbox" checked={useUserZMove} onChange={(e) => setUseUserZMove(e.target.checked)} style={{ accentColor: '#F59E0B', cursor: 'pointer' }} />
          Z-Move
        </label>
      )}
      {showDynamax && (
        <label style={checkboxStyle(userDynamaxed, isLight ? '#DC2626' : '#FCA5A5')}>
          <input type="checkbox" checked={userDynamaxed} onChange={(e) => setUserDynamaxed(e.target.checked)} style={{ accentColor: '#EF4444', cursor: 'pointer' }} />
          Dynamax
        </label>
      )}
      {showTera && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: '0.72rem', color: userTeraType ? (isLight ? '#0D9488' : '#5EEAD4') : textSecondary, fontWeight: 600, flexShrink: 0 }}>Tera:</span>
          <select
            value={userTeraType}
            onChange={e => setUserTeraType(e.target.value as PokemonType | '')}
            style={{
              padding: '3px 6px', borderRadius: 'var(--radius-sm)',
              border: `1px solid ${userTeraType ? '#14B8A6' : panelBorder}`,
              backgroundColor: userTeraType ? (isLight ? '#CCFBF1' : '#134E4A') : (isLight ? '#fff' : '#1E293B'),
              color: userTeraType ? (isLight ? '#0D9488' : '#5EEAD4') : textSecondary,
              fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
            }}
          >
            <option value="">None</option>
            {POKEMON_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      )}
      <select
        value={attackerStatus}
        onChange={e => setAttackerStatus(e.target.value as StatusName)}
        style={{
          padding: '3px 6px', borderRadius: 'var(--radius-sm)',
          border: `1px solid ${attackerStatus ? '#3B82F6' : panelBorder}`,
          backgroundColor: attackerStatus ? (isLight ? '#DBEAFE' : '#1E3A5F') : (isLight ? '#fff' : '#1E293B'),
          color: attackerStatus ? (isLight ? '#1D4ED8' : '#93C5FD') : textSecondary,
          fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', outline: 'none', minWidth: 0,
        }}
      >
        {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.value ? `You: ${o.label}` : 'You: None'}</option>)}
      </select>
    </div>
  );

  const oppSideOptions = (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: isMobile ? '6px' : '10px',
      flexWrap: 'wrap',
      flex: isMobile ? undefined : 1,
      minWidth: 0,
      justifyContent: isMobile ? undefined : 'flex-end',
    }}>
      {oppMegaForm && (
        <label style={checkboxStyle(oppMegaEvolve, isLight ? '#7C3AED' : '#C4B5FD')}>
          <input type="checkbox" checked={oppMegaEvolve} onChange={(e) => setOppMegaEvolve(e.target.checked)} style={{ accentColor: '#8B5CF6', cursor: 'pointer' }} />
          Opp. Mega
        </label>
      )}
      {showOppZMove && (
        <label style={checkboxStyle(useOppZMove, isLight ? '#D97706' : '#FCD34D')}>
          <input type="checkbox" checked={useOppZMove} onChange={(e) => setUseOppZMove(e.target.checked)} style={{ accentColor: '#F59E0B', cursor: 'pointer' }} />
          Opp. Z-Move
        </label>
      )}
      {showDynamax && (
        <label style={checkboxStyle(oppDynamaxed, isLight ? '#DC2626' : '#FCA5A5')}>
          <input type="checkbox" checked={oppDynamaxed} onChange={(e) => setOppDynamaxed(e.target.checked)} style={{ accentColor: '#EF4444', cursor: 'pointer' }} />
          Opp. Dynamax
        </label>
      )}
      <select
        value={defenderStatus}
        onChange={e => setDefenderStatus(e.target.value as StatusName)}
        style={{
          padding: '3px 6px', borderRadius: 'var(--radius-sm)',
          border: `1px solid ${defenderStatus ? '#EF4444' : panelBorder}`,
          backgroundColor: defenderStatus ? (isLight ? '#FEE2E2' : '#5F1E1E') : (isLight ? '#fff' : '#1E293B'),
          color: defenderStatus ? (isLight ? '#B91C1C' : '#FCA5A5') : textSecondary,
          fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', outline: 'none', minWidth: 0,
        }}
      >
        {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.value ? `Opp: ${o.label}` : 'Opp: None'}</option>)}
      </select>
    </div>
  );

  const universalOptions = (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: isMobile ? '6px' : '10px',
      flexWrap: 'wrap',
      justifyContent: 'center',
      flexShrink: 0,
    }}>
      <label style={checkboxStyle(isCrit, isLight ? '#B91C1C' : '#FCA5A5')}>
        <input type="checkbox" checked={isCrit} onChange={(e) => setIsCrit(e.target.checked)} style={{ accentColor: '#EF4444', cursor: 'pointer' }} />
        Critical Hit
      </label>
      <button
        type="button"
        onClick={() => setFieldModalOpen(true)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px',
          borderRadius: 'var(--radius-sm)', border: `1px solid ${panelBorder}`,
          backgroundColor: 'transparent', color: textSecondary, fontSize: '0.82rem',
          fontWeight: 600, cursor: 'pointer', flexShrink: 0,
        }}
      >
        Field Effects
      </button>
      <button
        type="button"
        onClick={() => setStagesModalOpen(true)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px',
          borderRadius: 'var(--radius-sm)', border: `1px solid ${panelBorder}`,
          backgroundColor: 'transparent', color: textSecondary, fontSize: '0.82rem',
          fontWeight: 600, cursor: 'pointer', flexShrink: 0,
        }}
      >
        Stat Stages
      </button>
    </div>
  );

  const activeTags = (() => {
    const tags = [
      ...getActiveFieldTags(field).map((tag, i) => ({ ...tag, key: `f-${tag.side}-${tag.label}-${i}` })),
      ...getActiveBoostTags(attackerBoosts, defenderBoosts).map((tag, i) => ({ ...tag, key: `b-${tag.side}-${tag.label}-${i}` })),
    ];
    if (tags.length === 0) return null;
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: 'var(--spacing-sm)' }}>
        {tags.map(tag => {
          const colors = tag.side === 'attacker'
            ? { bg: isLight ? '#DBEAFE' : '#1E3A5F', border: '#3B82F6', text: isLight ? '#1D4ED8' : '#93C5FD' }
            : tag.side === 'defender'
              ? { bg: isLight ? '#FEE2E2' : '#5F1E1E', border: '#EF4444', text: isLight ? '#B91C1C' : '#FCA5A5' }
              : { bg: isLight ? '#F3E8FF' : '#3B1F5E', border: '#8B5CF6', text: isLight ? '#6D28D9' : '#C4B5FD' };
          return (
            <span key={tag.key} style={{
              padding: '3px 8px', borderRadius: 'var(--radius-sm)', border: `1px solid ${colors.border}`,
              backgroundColor: colors.bg, color: colors.text, fontSize: '0.72rem', fontWeight: 600, whiteSpace: 'nowrap',
            }}>
              {tag.label}
            </span>
          );
        })}
      </div>
    );
  })();

  const userMovesSection = (
    <div style={{ ...cardStyle, flex: 1 }}>
      <div style={labelStyle}>Your Moves → Them</div>
      {Array.from({ length: 4 }, (_, i) => {
        const mv = workingMoves[i];
        if (mv) {
          const result = computed ? attackerResultByMove.get(mv) : undefined;
          if (result) {
            return <MoveResultRow key={`${mv}-${i}`} result={result} perspective="offensive" detail={moveDetailsByName[result.moveName]} />;
          }
          const detail = moveDetailsByName[mv];
          const typeName = detail?.type_name ?? 'unknown';
          const moveName = mv.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
          return (
            <div key={`pending-${i}`} style={{
              border: detail ? `2px solid var(--color-type-${typeName})` : `1px solid ${panelBorder}`,
              borderRadius: '8px', backgroundColor: isLight ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.9)',
              padding: '8px', marginBottom: '6px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: textPrimary, flex: 1 }}>{moveName}</span>
                {detail?.type_name && <PokemonTypeBadge type={detail.type_name} style={{ fontSize: '0.52rem', padding: '2px 6px', borderRadius: '4px', flexShrink: 0 }} />}
                <span style={{ fontSize: '0.72rem', color: textSecondary, flexShrink: 0 }}>No calc</span>
              </div>
            </div>
          );
        }
        if (i === workingMoves.length && workingMoves.length < 4) {
          return (
            <button key="add-move" type="button" onClick={() => setPickerOpen(true)} style={{
              display: 'block', width: '100%', marginBottom: 8, padding: '10px 12px',
              borderRadius: 'var(--radius-sm)', border: `1px dashed ${panelBorder}`,
              background: isLight ? 'rgba(248,250,252,0.9)' : 'rgba(15,23,42,0.5)',
              color: textPrimary, fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
            }}>
              + Add move
            </button>
          );
        }
        return null;
      })}
    </div>
  );

  const oppMovesSection = (
    <div style={{ ...cardStyle, flex: 1 }}>
      <div style={labelStyle}>Their Moves → You</div>
      {computed && matchup && matchup.defenderMoves.length > 0 ? (
        matchup.defenderMoves.map((result, i) => (
          <MoveResultRow key={i} result={result} perspective="defensive" detail={moveDetailsByName[result.moveName]} />
        ))
      ) : (
        <div style={{ fontSize: '0.85rem', color: textSecondary, fontStyle: 'italic' }}>
          No moves to calculate
        </div>
      )}
    </div>
  );

  const userCard = renderPokemonCard(
    userPokemon.name,
    megaEvolve && userMegaForm
      ? userMegaForm.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      : displayName(userPokemon),
    userPokemon.level,
    computed?.attackerTypes ?? resolveTypes(userPokemon, gen),
    userSpriteUrl,
    userStats,
    userCurrentHP,
    setUserCurrentHP,
    userPokemon.nature,
    userPokemon.ability,
    userPokemon.held_item ? userPokemon.held_item.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : undefined,
    workingMoves.filter(m => m.trim()).length === 0,
    attackerBoosts,
    onEditUser,
  );

  const oppCard = renderPokemonCard(
    trainerPokemon.name,
    oppMegaEvolve && oppMegaForm
      ? oppMegaForm.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      : trainerPokemon.name.charAt(0).toUpperCase() + trainerPokemon.name.slice(1),
    trainerPokemon.level,
    computed?.defenderTypes ?? trainerPokemon.types,
    opponentSpriteUrl,
    oppStats,
    oppCurrentHP,
    setOppCurrentHP,
    trainerPokemon.nature,
    oppAbility,
    // Item may be a display name from trainer data or a slug from a user edit
    trainerPokemon.item ? trainerPokemon.item.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : undefined,
    undefined,
    defenderBoosts,
    onEditOpponent,
  );

  const vsLabel = (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: isMobile ? '0.9rem' : '1.2rem',
      color: textSecondary, padding: isMobile ? '2px 0' : '0 4px', flexShrink: 0,
    }}>
      VS
    </div>
  );

  const modals = (
    <>
      <MovePickerModal open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={handleAddMove} generation={gen} gameName={gameName} excludeNames={workingMoves} />
      <FieldSettingsModal open={fieldModalOpen} onClose={() => setFieldModalOpen(false)} field={field} onApply={setField} gen={gen} />
      <StatStagesModal open={stagesModalOpen} onClose={() => setStagesModalOpen(false)} attackerBoosts={attackerBoosts} defenderBoosts={defenderBoosts} onApply={(a, d) => { setAttackerBoosts(a); setDefenderBoosts(d); }} />
    </>
  );

  if (isMobile) {
    return (
      <div>
        {userCard}
        <div style={{ marginTop: 'var(--spacing-sm)', marginBottom: 'var(--spacing-sm)' }}>{userSideOptions}</div>
        {userMovesSection}

        <div style={{ margin: 'var(--spacing-md) 0' }}>
          {vsLabel}
          <div style={{ marginTop: 'var(--spacing-sm)' }}>{universalOptions}</div>
          {activeTags && <div style={{ marginTop: 'var(--spacing-sm)' }}>{activeTags}</div>}
        </div>

        {oppCard}
        <div style={{ marginTop: 'var(--spacing-sm)', marginBottom: 'var(--spacing-sm)' }}>{oppSideOptions}</div>
        {oppMovesSection}

        {modals}
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 'var(--spacing-md)', marginBottom: 'var(--spacing-md)', alignItems: 'stretch' }}>
        {userCard}
        {vsLabel}
        {oppCard}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)', marginBottom: 'var(--spacing-sm)' }}>
        {userSideOptions}
        {universalOptions}
        {oppSideOptions}
      </div>

      {activeTags}

      <div style={{ display: 'flex', gap: 'var(--spacing-md)' }}>
        {userMovesSection}
        {oppMovesSection}
      </div>

      {modals}
    </div>
  );
}
