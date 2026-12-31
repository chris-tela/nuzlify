import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type {
  Trainer,
  TrainerMoveDetail,
  TrainerPokemon,
  TrainerPokemonStats,
} from '../types/trainer';
import {
  resolvePokemonSpriteUrl,
  resolveTrainerSpriteUrl,
  resolveItemSpriteUrl, hideBrokenImage,
} from '../utils/spriteResolvers';
import { PokemonTypeBadge } from './PokemonTypeBadge';
import { getTrainerMatchupSynergy, getAbilityDescriptions, getItemDescriptions } from '../services/trainerService';
import { useQueryClient } from '@tanstack/react-query';
import { fetchMoveDetailsCached } from '../utils/moveDetailsCache';
import { resolveTrainerSpriteFallbackUrl } from '../utils/trainerSpriteFallback';
import { useTheme } from '../contexts/ThemeContext';
import { importanceSubtitle } from '../utils/trainerImportance';
import { levelCapFor } from '../utils/levelCaps';
import { isStarterFight } from '../utils/romhackMeta';
import { fightEffectFor } from '../utils/romhackBattle';
import { levelRule } from '../utils/scaledLevels';
const STAT_BAR_DISPLAY_MAX = 170;

const IMPORTANCE_BADGES: Record<string, { color: string; label: string }> = {
  rival: { color: '#E74C3C', label: 'Rival' },
  gym_leader: { color: '#3498DB', label: 'Gym Leader' },
  elite_four: { color: '#9B59B6', label: 'Elite Four' },
  champion: { color: '#F39C12', label: 'Champion' },
  evil_team_leader: { color: '#8B0000', label: 'Evil Leader' },
  evil_team_admin: { color: '#2C3E50', label: 'Evil Admin' },
  evil_team_grunt: { color: '#4A5568', label: 'Evil Team' },
  team_shadow: { color: '#5B21B6', label: 'Team Shadow' },
  team_shadow_grunt: { color: '#4A5568', label: 'Shadow Grunt' },
  team_light: { color: '#DAA520', label: 'Team Light' },
  team_light_grunt: { color: '#B8860B', label: 'Light Grunt' },
  mega_trainer: { color: '#FF6B6B', label: 'Mega Trainer' },
  team_boss: { color: '#8B0000', label: 'Team Boss' },
  island_kahuna: { color: '#D97706', label: 'Island Kahuna' },
  trial_captain: { color: '#0D9488', label: 'Trial Captain' },
  minas_trial: { color: '#EC4899', label: "Mina's Trial" },
  totem_pokemon: { color: '#7C3AED', label: 'Totem Pokemon' },
  level_outlier: { color: '#E67E22', label: 'Level Spike' },
  // Run & Bun's docs tag every level-cap fight [Boss]; this covers the ones that hold no other role.
  boss: { color: '#C0392B', label: 'Boss' },
  // Odyssey: the kinds of fight its boss workbook lists.
  stratum_boss: { color: '#2563EB', label: 'Stratum Boss' },
  story_boss: { color: '#C0392B', label: 'Story Boss' },
  sea_boss: { color: '#0E7490', label: 'Sea Boss' },
  lord_of_the_sea: { color: '#4338CA', label: 'Lord of the Sea' },
  sidequest: { color: '#15803D', label: 'Sidequest' },
  post_game: { color: '#7C3AED', label: 'Post-Game' },
  final_boss: { color: '#8B0000', label: 'Final Boss' },
};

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

const KNOWN_POKEMON_FIELDS = new Set([
  'name',
  'poke_id',
  'index',
  'types',
  'level',
  'ability',
  'item',
  'nature',
  'moves',
  'stats',
  'ivs',
  'dvs',
  'evs',
  'base_stats', 'level_offset', // for the damage calculator; the card shows the final stats
]);

interface TrainerCardProps {
  trainer: Trainer;
  highlight?: boolean;
  gameFileId?: number | null;
  canEvaluateMatchup?: boolean;
  selectedStarter?: string;
  /** The game file's version (e.g. "black"), for version-exclusive fights. */
  selectedVersion?: string | null;
  /** Start expanded (e.g. when used in gym context) */
  defaultExpanded?: boolean;
  /** Moves layout: 'row' = 4x1, '2x2' = 2x2 grid */
  movesLayout?: 'row' | '2x2';
  /** Hide action buttons (damage calc, matchup) for read-only contexts like guides */
  hideActions?: boolean;
}

function getStatBarColor(value: number): string {
  if (value >= 140) return '#22C55E';
  if (value >= 100) return '#84CC16';
  if (value >= 70) return '#FACC15';
  if (value >= 40) return '#F59E0B';
  return '#EF4444';
}

function getStatBarPercent(value: number): number {
  return Math.min((value / STAT_BAR_DISPLAY_MAX) * 100, 100);
}

/** "black-2" -> "Black 2", "omega-ruby" -> "Omega Ruby". */
function formatVersion(slug: string): string {
  return slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function formatLabel(raw: string): string {
  return raw
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatValue(value: unknown): string {
  if (value == null) return 'N/A';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function TrainerCard({
  trainer,
  highlight,
  gameFileId = null,
  canEvaluateMatchup = false,
  selectedStarter,
  selectedVersion,
  defaultExpanded = false,
  movesLayout = 'row',
  hideActions = false,
}: TrainerCardProps) {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isLightTheme = theme === 'light';
  const levelCap = levelCapFor(trainer);
  const subtitle = [importanceSubtitle(trainer), levelCap && `Level cap ${levelCap.cap}`, fightEffectFor(trainer)]
    .filter(Boolean)
    .join(' · ');
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [matchupScore, setMatchupScore] = useState<number | null>(null);
  const [isLoadingMatchup, setIsLoadingMatchup] = useState(false);
  const [matchupError, setMatchupError] = useState<string | null>(null);
  const [moveDetailsByName, setMoveDetailsByName] = useState<Record<string, TrainerMoveDetail>>({});
  const [isLoadingMoves, setIsLoadingMoves] = useState(false);
  const [movesError, setMovesError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const badge = trainer.importance_reason ? IMPORTANCE_BADGES[trainer.importance_reason] : null;
  const highlightColor = highlight && badge ? badge.color : null;
  const trainerSpriteUrl = resolveTrainerSpriteUrl(trainer.trainer_image);
  const starterMatch = isStarterFight(trainer.game_names, trainer.starter_filter, selectedStarter);
  // A fight that only happens in the player's version.
  const versionOnly = trainer.version_filter?.toLowerCase() ?? null;
  const versionMatch = !!versionOnly && !!selectedVersion && versionOnly === selectedVersion.toLowerCase();

  const metaRows = useMemo(
    () => [
      // Filters only show when they apply to this trainer.
      ...(trainer.starter_filter ? [{ label: 'Starter Filter', value: trainer.starter_filter }] : []),
      ...(trainer.version_filter ? [{ label: 'Version Filter', value: formatVersion(trainer.version_filter) }] : []),
      { label: 'Important', value: trainer.is_important ? 'Yes' : 'No' },
      { label: 'Game(s)', value: trainer.game_names.join(', ') },
    ],
    [trainer]
  );

  const allMoveNames = useMemo(() => {
    return Array.from(
      new Set(
        trainer.pokemon.flatMap((pokemon) => pokemon.moves ?? []).map((move) => move?.trim()).filter(Boolean) as string[]
      )
    );
  }, [trainer.pokemon]);

  const loadMoveDetails = async () => {
    if (isLoadingMoves || allMoveNames.length === 0) return;

    const missing = allMoveNames.filter((name) => !moveDetailsByName[name]);
    if (missing.length === 0) return;

    setIsLoadingMoves(true);
    setMovesError(null);
    try {
      const details = await fetchMoveDetailsCached(queryClient, missing, trainer.game_names[0]);
      setMoveDetailsByName((prev) => {
        const next = { ...prev };
        for (const detail of details) {
          next[detail.requested_name] = detail;
        }
        return next;
      });
    } catch {
      setMovesError('Could not load move details.');
    } finally {
      setIsLoadingMoves(false);
    }
  };

  // Ability descriptions
  const [abilityDescs, setAbilityDescs] = useState<Record<string, string | null>>({});

  const allAbilityNames = useMemo(() => {
    return Array.from(
      new Set(
        trainer.pokemon
          .map(p => p.ability?.trim().toLowerCase().replace(/\s+/g, '-'))
          .filter(Boolean) as string[]
      )
    );
  }, [trainer.pokemon]);

  // Item descriptions
  const [itemDescs, setItemDescs] = useState<Record<string, { description: string | null; sprite: string | null }>>({});

  const allItemNames = useMemo(() => {
    return Array.from(
      new Set(
        trainer.pokemon
          .map(p => p.item?.trim().toLowerCase().replace(/\s+/g, '-'))
          .filter(Boolean) as string[]
      )
    );
  }, [trainer.pokemon]);

  // Load move details and ability/item descriptions when expanded
  useEffect(() => {
    if (isExpanded && allMoveNames.length > 0) {
      void loadMoveDetails();
    }
    if (isExpanded && allAbilityNames.length > 0) {
      const missing = allAbilityNames.filter(n => !(n in abilityDescs));
      if (missing.length > 0) {
        getAbilityDescriptions(missing, trainer.game_names[0]).then(results => {
          setAbilityDescs(prev => {
            const next = { ...prev };
            for (const r of results) next[r.name] = r.description;
            return next;
          });
        }).catch(() => {});
      }
    }
    if (isExpanded && allItemNames.length > 0) {
      const missing = allItemNames.filter(n => !(n in itemDescs));
      if (missing.length > 0) {
        getItemDescriptions(missing, trainer.game_names[0]).then(results => {
          setItemDescs(prev => {
            const next = { ...prev };
            for (const r of results) next[r.name] = { description: r.description, sprite: r.sprite };
            return next;
          });
        }).catch(() => {});
      }
    }
  }, [isExpanded, allMoveNames.join(','), allAbilityNames.join(','), allItemNames.join(',')]);

  const handleMatchupClick = async () => {
    if (gameFileId == null || !canEvaluateMatchup || isLoadingMatchup) return;

    setIsLoadingMatchup(true);
    setMatchupError(null);
    try {
      const response = await getTrainerMatchupSynergy(trainer.id, gameFileId);
      setMatchupScore(response.score_percent);
    } catch {
      setMatchupError('Could not calculate matchup right now.');
    } finally {
      setIsLoadingMatchup(false);
    }
  };

  const handleToggleExpanded = () => {
    const next = !isExpanded;
    setIsExpanded(next);
    if (next) {
      void loadMoveDetails();
    }
  };

  return (
    <div
      style={{
        backgroundColor: isLightTheme ? '#F8FAFC' : '#111827',
        border: highlightColor ? `2px solid ${highlightColor}` : '2px solid #374151',
        borderRadius: 'var(--radius-lg)',
        boxShadow: highlightColor
          ? `0 10px 24px ${highlightColor}59`
          : isLightTheme
            ? '0 8px 20px rgba(15,23,42,0.12)'
            : '0 8px 20px rgba(0,0,0,0.2)',
        overflow: 'visible',
        boxSizing: 'border-box',
        maxWidth: '100%',
      }}
    >
      <button
        type="button"
        onClick={handleToggleExpanded}
        aria-expanded={isExpanded}
        style={{
          width: '100%',
          padding: '14px 16px',
          border: 'none',
          background: 'transparent',
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          cursor: 'pointer',
        }}
      >
        <SpriteFrame
          src={trainerSpriteUrl}
          alt={trainer.trainer_name}
          width={56}
          height={56}
          fallbackLabel="?"
          rounded
          isLightTheme={isLightTheme}
        />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '1rem', fontWeight: 700, color: isLightTheme ? '#0F172A' : '#F9FAFB' }}>
              {trainer.trainer_name}
            </span>
            {badge && (
              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.4px',
                  color: '#FFF',
                  backgroundColor: badge.color,
                }}
              >
                {badge.label}
              </span>
            )}
            {versionMatch && !starterMatch && (
              <span
                title={`Only in ${formatVersion(versionOnly!)}, your version`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: '#FFF',
                  backgroundColor: '#16A34A',
                }}
              >
                YOUR FIGHT
              </span>
            )}
            {starterMatch && (
              <span
                title={`Your starter: ${selectedStarter}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: '#FFF',
                  backgroundColor: '#16A34A',
                }}
              >
                YOUR FIGHT
              </span>
            )}
          </div>
          {trainer.location && (
            <div style={{ fontSize: '0.85rem', color: isLightTheme ? '#475569' : '#CBD5E1' }}>
              {trainer.location}
            </div>
          )}
          {subtitle && (
            <div style={{ fontSize: '0.8rem', color: isLightTheme ? '#64748B' : '#94A3B8', marginTop: 2 }}>
              {subtitle}
            </div>
          )}
        </div>

        <span style={{ color: isLightTheme ? '#64748B' : '#94A3B8', fontWeight: 700 }}>
          {isExpanded ? '▲' : '▼'}
        </span>
      </button>

      {isExpanded && (
        <div
          style={{
            borderTop: '1px solid #334155',
            padding: '14px 16px 16px 16px',
            background: isLightTheme
              ? 'radial-gradient(circle at top left, rgba(79,70,229,0.12), rgba(241,245,249,1) 62%)'
              : 'radial-gradient(circle at top left, rgba(79,70,229,0.18), rgba(17,24,39,1) 55%)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            minWidth: 0,
          }}
        >
          <div
            style={{
              border: '1px solid #334155',
              borderRadius: 'var(--radius-md)',
              backgroundColor: isLightTheme ? 'rgba(255,255,255,0.9)' : 'rgba(15,23,42,0.85)',
              padding: '10px 12px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(160px, 100%), 1fr))',
              gap: '8px 12px',
            }}
          >
            {metaRows.map((row) => (
              <div key={row.label} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: '0.7rem', color: isLightTheme ? '#64748B' : '#94A3B8', fontWeight: 700 }}>
                  {row.label}
                </span>
                <span style={{ fontSize: '0.82rem', color: isLightTheme ? '#0F172A' : '#F8FAFC' }}>
                  {String(row.value)}
                </span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {trainer.pokemon.map((pokemon, index) => (
              <PokemonBattlePanel
                key={`${pokemon.name}-${index}`}
                pokemon={pokemon}
                generation={trainer.generation}
                moveDetailsByName={moveDetailsByName}
                isLightTheme={isLightTheme}
                movesLayout={movesLayout}
                abilityDescs={abilityDescs}
                itemDescs={itemDescs}
              />
            ))}
          </div>

          {movesError && (
            <div style={{ marginTop: 4, fontSize: '0.75rem', color: '#FCA5A5' }}>{movesError}</div>
          )}

          {!hideActions && (
            <div style={{ marginTop: 6, borderTop: '1px solid #334155', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate(`/damage-calculator?trainer=${trainer.id}${trainer.difficulty ? `&difficulty=${encodeURIComponent(trainer.difficulty)}` : ''}`)}
                style={{
                  width: '100%',
                  fontSize: '0.8rem',
                  padding: '8px 12px',
                }}
              >
                DAMAGE CALCULATOR
              </button>
              <button
                type="button"
                className={canEvaluateMatchup ? 'btn btn-outline' : 'btn'}
                onClick={handleMatchupClick}
                disabled={!canEvaluateMatchup || isLoadingMatchup}
                style={{
                  width: '100%',
                  fontSize: '0.8rem',
                  padding: '8px 12px',
                  borderColor: '#60A5FA',
                  color: canEvaluateMatchup ? '#60A5FA' : '#64748B',
                }}
              >
                {isLoadingMatchup ? 'CALCULATING...' : 'SEE MATCHUP SYNERGY'}
              </button>

              {!canEvaluateMatchup && (
                <div style={{ marginTop: 6, fontSize: '0.72rem', color: '#94A3B8' }}>
                  Add PARTY Pokemon to evaluate synergy.
                </div>
              )}

              {matchupError && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#FCA5A5' }}>{matchupError}</div>
              )}

              {matchupScore != null && !matchupError && (
                <div style={{ marginTop: 8, fontSize: '0.8rem', color: '#E2E8F0' }}>
                  Matchup score: <strong style={{ color: '#F8FAFC' }}>{matchupScore}%</strong>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PokemonBattlePanel({
  pokemon,
  generation,
  moveDetailsByName,
  isLightTheme,
  movesLayout = 'row',
  abilityDescs = {},
  itemDescs = {},
}: {
  pokemon: TrainerPokemon;
  generation: number;
  moveDetailsByName: Record<string, TrainerMoveDetail>;
  isLightTheme: boolean;
  movesLayout?: 'row' | '2x2';
  abilityDescs?: Record<string, string | null>;
  itemDescs?: Record<string, { description: string | null; sprite: string | null }>;
}) {
  const spriteUrl = resolvePokemonSpriteUrl(pokemon.name, pokemon.poke_id);
  const moveGridTemplateColumns =
    movesLayout === '2x2' && pokemon.moves.length >= 2
      ? 'repeat(2, 1fr)'
      : pokemon.moves.length === 1
        ? 'minmax(0, 1fr)'
        : 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))';
  const extraFields = Object.entries(pokemon).filter(([key, value]) => {
    if (KNOWN_POKEMON_FIELDS.has(key)) return false;
    if (value == null) return false;
    if (Array.isArray(value)) return value.length > 0;
    return true;
  });

  return (
    <div
      data-testid="pokemon-battle-panel"
      style={{
        border: '1px solid #374151',
        borderRadius: 'var(--radius-md)',
        backgroundColor: isLightTheme ? 'rgba(248,250,252,0.96)' : 'rgba(3,7,18,0.88)',
        padding: '12px',
        overflow: 'visible',
        boxSizing: 'border-box',
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            movesLayout === '2x2'
              ? 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))'
              : 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))',
          gap: '12px',
          alignItems: 'stretch',
          minWidth: 0,
        }}
      >
        <div
          style={{
            border: '1px solid #334155',
            borderRadius: 'var(--radius-sm)',
            padding: '10px',
            backgroundColor: isLightTheme ? 'rgba(255,255,255,0.96)' : 'rgba(17,24,39,0.9)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <SpriteFrame
              src={spriteUrl}
              alt={pokemon.name}
              width={52}
              height={52}
              fallbackLabel="?"
              isLightTheme={isLightTheme}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ color: isLightTheme ? '#0F172A' : '#F8FAFC', fontWeight: 700, fontSize: '1rem' }}>{pokemon.name}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {(pokemon.types ?? []).map((type) => (
                    <PokemonTypeBadge
                      key={`${pokemon.name}-${type}`}
                      type={type}
                      style={{ fontSize: '0.65rem', padding: '3px 8px', borderRadius: '5px' }}
                    />
                  ))}
                </div>
              </div>
              <div style={{ color: isLightTheme ? '#1D4ED8' : '#93C5FD', fontSize: '0.8rem', fontWeight: 600 }}>Lv. {pokemon.level}
                {levelRule(pokemon) && (
                  <span style={{ fontWeight: 500, fontSize: '0.72rem', color: isLightTheme ? '#64748B' : '#94A3B8' }}> ({levelRule(pokemon)})</span>
                )}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(120px, 100%), 1fr))',
              gap: '6px 10px',
              marginBottom: 10,
            }}
          >
            <InfoItem
              label="Ability"
              value={pokemon.ability}
              isLightTheme={isLightTheme}
              tooltip={pokemon.ability ? abilityDescs[pokemon.ability.trim().toLowerCase().replace(/\s+/g, '-')] : undefined}
            />
            <InfoItem
              label="Item"
              value={pokemon.item}
              blankWhenNull
              isLightTheme={isLightTheme}
              tooltip={pokemon.item ? itemDescs[pokemon.item.trim().toLowerCase().replace(/\s+/g, '-')]?.description : undefined}
              spriteUrl={pokemon.item ? resolveItemSpriteUrl(pokemon.item.trim().toLowerCase().replace(/\s+/g, '-')) : undefined}
            />
            <InfoItem label="Nature" value={pokemon.nature} isLightTheme={isLightTheme} />
          </div>

          {pokemon.moves.length > 0 && (
            <div>
              <div
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: isLightTheme ? '#64748B' : '#94A3B8',
                  marginBottom: 6,
                }}
              >
                Moves
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: moveGridTemplateColumns,
                  gap: 8,
                  width: '100%',
                  minWidth: 0,
                }}
              >
                {pokemon.moves.map((move) => (
                  <MoveCard
                    key={move}
                    moveName={move}
                    detail={moveDetailsByName[move]}
                    isLightTheme={isLightTheme}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            border: '1px solid #334155',
            borderRadius: 'var(--radius-sm)',
            padding: '10px',
            backgroundColor: isLightTheme ? 'rgba(255,255,255,0.92)' : 'rgba(2,6,23,0.95)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          {pokemon.stats && (
            <div>
              <div
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: isLightTheme ? '#64748B' : '#94A3B8',
                  marginBottom: 6,
                }}
              >
                Battle Stats
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {(generation <= 2 ? STAT_LABELS_GEN12 : STAT_LABELS_MODERN).map(({ key, label }) => {
                  const value = pokemon.stats![key];
                  return (
                    <div
                      key={key}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '34px 1fr 34px',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ fontSize: '0.72rem', color: isLightTheme ? '#64748B' : '#94A3B8', textAlign: 'right' }}>
                        {label}
                      </span>
                      <div
                        style={{
                          height: 9,
                          borderRadius: 999,
                          overflow: 'hidden',
                          backgroundColor: isLightTheme ? '#E2E8F0' : '#1E293B',
                        }}
                      >
                        <div
                          style={{
                            width: `${getStatBarPercent(value)}%`,
                            height: '100%',
                            backgroundColor: getStatBarColor(value),
                          }}
                        />
                      </div>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          color: isLightTheme ? '#0F172A' : '#F8FAFC',
                          textAlign: 'right',
                          fontWeight: 700,
                        }}
                      >
                        {value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <StatDictRow label="IVs" stats={pokemon.ivs} isLightTheme={isLightTheme} />
          <StatDictRow label="DVs" stats={pokemon.dvs} isLightTheme={isLightTheme} />
          <StatDictRow label="EVs" stats={pokemon.evs} isLightTheme={isLightTheme} />
        </div>
      </div>

      {extraFields.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: isLightTheme ? '#64748B' : '#94A3B8', marginBottom: 6 }}>
            Other Stored Data
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
            {extraFields.map(([key, value]) => (
              <InfoItem key={key} label={formatLabel(key)} value={formatValue(value)} isLightTheme={isLightTheme} />
            ))}
          </div>
        </div>
      )}

    </div>
  );
}

function MoveCard({
  moveName,
  detail,
  isLightTheme,
}: {
  moveName: string;
  detail?: TrainerMoveDetail;
  isLightTheme: boolean;
}) {
  const [showDescription, setShowDescription] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const typeName = detail?.type_name ?? 'unknown';
  const typeBorderColor = `var(--color-type-${typeName})`;
  const powerLabel = detail?.power != null ? String(detail.power) : '-';
  const ppLabel = detail?.pp != null ? String(detail.pp) : '-';
  const damageClassLabel = detail?.damage_class?.trim().toLowerCase() || '-';
  const description = detail?.effect || 'No description available.';
  const showTooltip = isHovered || showDescription;

  return (
    <button
      type="button"
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onPointerUp={(event) => {
        if (event.pointerType === 'touch') {
          setShowDescription((prev) => !prev);
        }
      }}
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        textAlign: 'left',
        border: `2px solid ${typeBorderColor}`,
        borderRadius: '8px',
        backgroundColor: isLightTheme ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.9)',
        padding: '8px',
        color: isLightTheme ? '#0F172A' : '#E2E8F0',
        cursor: 'pointer',
        overflow: 'visible',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <span
          style={{
            fontSize: '0.78rem',
            fontWeight: 700,
            color: isLightTheme ? '#0F172A' : '#F8FAFC',
            minWidth: 0,
            overflowWrap: 'anywhere',
          }}
        >
          {moveName}
        </span>
        <PokemonTypeBadge
          type={typeName}
          style={{
            fontSize: '0.52rem',
            padding: '2px 6px',
            borderRadius: '4px',
            flexShrink: 0,
            maxWidth: '100%',
          }}
        />
      </div>

      <div
        style={{
          marginTop: 6,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr auto',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <span style={{ fontSize: '0.68rem', color: isLightTheme ? '#1D4ED8' : '#93C5FD' }}>PP {ppLabel}</span>
        <span style={{ fontSize: '0.68rem', color: isLightTheme ? '#B45309' : '#FCD34D' }}>PWR {powerLabel}</span>
        <span style={{ fontSize: '0.62rem', color: '#94A3B8', textTransform: 'lowercase' }}>
          {damageClassLabel}
        </span>
      </div>

      {showTooltip && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 'calc(100% + 6px)',
            zIndex: 50,
            padding: '8px 10px',
            border: '1px solid #64748B',
            borderRadius: '8px',
            backgroundColor: isLightTheme ? '#FFFFFF' : '#0B1220',
            boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
            fontSize: '0.7rem',
            lineHeight: 1.4,
            color: isLightTheme ? '#334155' : '#CBD5E1',
            pointerEvents: 'none',
          }}
        >
          {description}
        </div>
      )}
    </button>
  );
}

const STAT_KEY_LABELS: Record<string, string> = {
  hp: 'HP',
  attack: 'Atk',
  defense: 'Def',
  special_attack: 'SpA',
  special_defense: 'SpD',
  speed: 'Spe',
};

function StatDictRow({
  label,
  stats,
  isLightTheme,
}: {
  label: string;
  stats?: Record<string, number> | null;
  isLightTheme: boolean;
}) {
  if (!stats || Object.keys(stats).length === 0) return null;
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: isLightTheme ? '#64748B' : '#94A3B8', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {Object.entries(stats).map(([key, value]) => (
          <span
            key={key}
            style={{
              padding: '3px 8px',
              border: '1px solid #475569',
              borderRadius: '999px',
              fontSize: '0.72rem',
              color: isLightTheme ? '#0F172A' : '#E2E8F0',
              backgroundColor: isLightTheme ? 'rgba(226,232,240,0.9)' : 'rgba(30,41,59,0.8)',
            }}
          >
            {STAT_KEY_LABELS[key] || key.toUpperCase()}: {value}
          </span>
        ))}
      </div>
    </div>
  );
}

function InfoItem({
  label,
  value,
  blankWhenNull = false,
  isLightTheme = false,
  tooltip,
  spriteUrl,
}: {
  label: string;
  value: unknown;
  blankWhenNull?: boolean;
  isLightTheme?: boolean;
  tooltip?: string | null;
  spriteUrl?: string | null;
}) {
  const displayValue =
    blankWhenNull && (value == null || value === '') ? '' : formatValue(value);

  const hasTooltip = !!(tooltip || spriteUrl);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, position: 'relative' }} className="ability-tooltip-wrap">
      <span style={{ fontSize: '0.7rem', color: isLightTheme ? '#64748B' : '#94A3B8', fontWeight: 700 }}>{label}</span>
      <span style={{
        fontSize: '0.8rem',
        color: isLightTheme ? '#0F172A' : '#F1F5F9',
        cursor: hasTooltip ? 'help' : 'default',
        borderBottom: hasTooltip ? `1px dotted ${isLightTheme ? '#94A3B8' : '#64748B'}` : 'none',
        alignSelf: 'flex-start',
        display: 'flex',
        alignItems: 'center',
        gap: 4,
      }}>
        {spriteUrl && displayValue && (
          <img src={spriteUrl} alt="" onError={hideBrokenImage} width={16} height={16} style={{ imageRendering: 'pixelated', flexShrink: 0 }} />
        )}
        {displayValue}
      </span>
      {hasTooltip && (
        <div className="ability-tooltip" style={{
          display: 'none',
          position: 'absolute',
          bottom: '100%',
          left: 0,
          marginBottom: 4,
          padding: '6px 10px',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: isLightTheme ? '#1E293B' : '#F8FAFC',
          color: isLightTheme ? '#F8FAFC' : '#0F172A',
          fontSize: '0.72rem',
          lineHeight: 1.4,
          maxWidth: 240,
          zIndex: 100,
          boxShadow: 'var(--shadow-md)',
          whiteSpace: 'normal',
          pointerEvents: 'none',
        }}>
          {spriteUrl && (
            <img src={spriteUrl} alt="" onError={hideBrokenImage} width={24} height={24} style={{ imageRendering: 'pixelated', display: 'block', marginBottom: 4 }} />
          )}
          {tooltip}
        </div>
      )}
    </div>
  );
}

function SpriteFrame({
  src,
  alt,
  width,
  height,
  fallbackLabel,
  rounded,
  isLightTheme = false,
}: {
  src: string | null;
  alt: string;
  width: number;
  height: number;
  fallbackLabel: string;
  rounded?: boolean;
  isLightTheme?: boolean;
}) {
  // Sprites are tried in order: the game's own art first, then the stand-in
  // for that trainer class, then the text placeholder.
  const candidates = useMemo(() => {
    if (!src) return [];
    const fallback = resolveTrainerSpriteFallbackUrl(src);
    return fallback && fallback !== src ? [src, fallback] : [src];
  }, [src]);
  // Tracked against the src it belongs to, so a new sprite starts over
  // without an effect that would re-render the card a second time.
  const [tried, setTried] = useState({ src, attempt: 0 });
  const attempt = tried.src === src ? tried.attempt : 0;
  const showImage = attempt < candidates.length;

  if (showImage) {
    return (
      <img
        src={candidates[attempt]}
        alt={alt}
        onError={() => setTried({ src, attempt: attempt + 1 })}
        style={{
          width,
          height,
          objectFit: 'contain',
          imageRendering: 'pixelated',
          borderRadius: rounded ? 8 : 'var(--radius-sm)',
          border: '1px solid #475569',
          backgroundColor: isLightTheme ? 'rgba(226,232,240,0.9)' : 'rgba(15,23,42,0.75)',
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div
      style={{
        width,
        height,
        borderRadius: rounded ? 8 : 'var(--radius-sm)',
        backgroundColor: isLightTheme ? '#E2E8F0' : '#1E293B',
        color: isLightTheme ? '#64748B' : '#94A3B8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        border: '1px solid #475569',
        flexShrink: 0,
      }}
    >
      {fallbackLabel}
    </div>
  );
}
