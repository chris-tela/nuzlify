import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { importanceOptions as buildImportanceOptions, importanceSubtitle, matchesImportance } from '../utils/trainerImportance';
import { useUpdatePokemonInGameFile, useAddPokemon, usePartyPokemon, usePokemonInfo } from '../hooks/usePokemon';
import { Link, useSearchParams } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { useGameFile } from '../contexts/GameFileContext';
import { useAuth } from '../hooks/useAuth';
import { useTrainersByGame } from '../hooks/useTrainers';
import { useVersions, useVersion } from '../hooks/useVersions';
import { usePageMeta } from '../hooks/usePageMeta';
import { OneVOnePanel } from '../components/DamageCalculator/OneVOnePanel';
import { MatchupGrid } from '../components/DamageCalculator/MatchupGrid';
import { TrainerPokemonEditModal } from '../components/DamageCalculator/TrainerPokemonEditModal';
import { PokemonTypeBadge } from '../components/PokemonTypeBadge';
import { PencilIcon } from '../components/PencilIcon';
import { AddPokemonModal } from '../components/AddPokemonModal';
import IVCalculatorTab from '../components/IVCalculatorTab';
import EVCalculatorTab from '../components/EVCalculatorTab';
import StatsTab from '../components/StatsTab';
import { MoveSearchInput } from '../components/MoveSearchInput';
import { Nature, Status, type NatureValue, type StatusValue } from '../types/enums';
import { hideMissingSprite, resolvePokemonSpriteUrl, resolveTrainerSpriteUrl } from '../utils/spriteResolvers';
import { handleTrainerSpriteError } from '../utils/trainerSpriteFallback';
import { getGeneration } from '../utils/damageCalc';
import { resolveTypes } from '../utils/typeUtils';
import type { Pokemon } from '../types/pokemon';
import type { Trainer, TrainerPokemon } from '../types/trainer';
import type { GenerationNum } from '@smogon/calc';
import { formatGameName } from '../utils/formatGameName';
import { difficultiesFor } from '../utils/romhackMeta';
import { ScaledLevelSwitch } from '../components/ScaledLevelSwitch';
import { useScaledLevels } from '../hooks/useScaledLevels';
import { hasScaledLevels, scaleTrainer } from '../utils/scaledLevels';
import {
  applyTrainerOverride,
  buildTrainerOverride,
  loadTrainerOverrides,
  overrideKey,
  saveTrainerOverrides,
  type TrainerOverrides,
} from '../utils/trainerOverrides';
import { getErrorDetail } from '../utils/errorHandler';

const MAX_DROPDOWN_RESULTS = 10;

export function DamageCalculatorPage() {
  usePageMeta({
    title: 'Nuzlocke Damage Calculator - Pokemon Battle Planner | Nuzlify',
    description:
      'Pokemon damage calculator for Nuzlocke runs. Calculate damage, survival odds, and plan every battle. Covers all moves, abilities, and items from Gen 1 through Gen 5.',
    canonical: 'https://nuzlify.com/damage-calculator',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Nuzlify Damage Calculator',
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web',
      url: 'https://nuzlify.com/damage-calculator',
      description: 'Pokemon damage calculator built for Nuzlocke runs.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      creator: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
    },
  });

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
  const { isAuthenticated } = useAuth();
  const { currentGameFile } = useGameFile();
  const [searchParams] = useSearchParams();

  // Trainer from URL param
  const trainerIdParam = searchParams.get('trainer');

  // Filters
  const { data: versions } = useVersions();
  const [selectedGame, setSelectedGame] = useState<string>('');
  const [importanceFilter, setImportanceFilter] = useState<string>('__all__');
  const [searchQuery, setSearchQuery] = useState('');
  const [trainerDropdownOpen, setTrainerDropdownOpen] = useState(false);
  const trainerSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!trainerDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (trainerSearchRef.current && !trainerSearchRef.current.contains(e.target as Node)) {
        setTrainerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [trainerDropdownOpen]);

  const [pickedTrainer, setSelectedTrainer] = useState<Trainer | null>(null);
  const [selectedUserIdx, setSelectedUserIdx] = useState(0);
  const [selectedOpponentIdx, setSelectedOpponentIdx] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [showAddPokemonModal, setShowAddPokemonModal] = useState(false);
  const SCRATCH_TEAM_KEY = 'calc-scratch-team';
  const [scratchTeam, setScratchTeam] = useState<Pokemon[]>(() => {
    try {
      const stored = localStorage.getItem('calc-scratch-team');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // User corrections to trainer pokemon, keyed by trainer id + slot
  const [trainerOverrides, setTrainerOverrides] = useState<TrainerOverrides>(() => loadTrainerOverrides());
  const [editingOpponentIdx, setEditingOpponentIdx] = useState<number | null>(null);
  useEffect(() => {
    saveTrainerOverrides(trainerOverrides);
  }, [trainerOverrides]);

  const [editingPokemon, setEditingPokemon] = useState<Pokemon | null>(null);
  const [editTab, setEditTab] = useState<'general' | 'ivs' | 'evs' | 'stats'>('general');
  const [editNickname, setEditNickname] = useState('');
  const [editLevelInput, setEditLevelInput] = useState('1');
  const [editNature, setEditNature] = useState<NatureValue | ''>('');
  const [editAbility, setEditAbility] = useState('');
  const [editMoves, setEditMoves] = useState<string[]>(['', '', '', '']);
  const [editStatus, setEditStatus] = useState<StatusValue | ''>('');
  const [editError, setEditError] = useState<string | null>(null);

  // Data — when a game file is active, lock to its game
  const gameFileId = currentGameFile?.id ?? null;
  const hasGameFile = !!currentGameFile?.game_name;
  const gameName = hasGameFile ? currentGameFile.game_name : (selectedGame || '');
  const { data: versionData } = useVersion(gameName || null);
  const gen: GenerationNum = getGeneration(
    gameName,
    pickedTrainer?.generation ?? versionData?.generation_id,
  );

  const { data: partyPokemon } = usePartyPokemon(gameFileId);
  // Hacks with difficulty modes have a team per mode for the same fight; the picker keeps one.
  const availableDifficulties = difficultiesFor(gameName);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(searchParams.get('difficulty'));
  const activeDifficulty = availableDifficulties
    ? availableDifficulties.find((d) => d === selectedDifficulty) ?? availableDifficulties[0]
    : undefined;
  const { data: trainers, isLoading: trainersLoading } = useTrainersByGame(gameName || null, activeDifficulty);
  const updatePokemonMutation = useUpdatePokemonInGameFile();
  const addPokemonMutation = useAddPokemon(gameFileId);
  const { data: basePokemonInfo } = usePokemonInfo(editingPokemon?.poke_id ?? null);

  const [editIVs, setEditIVs] = useState<Record<string, number>>({});
  const [editEVs, setEditEVs] = useState<Record<string, number>>({});

  const editLevel = parseInt(editLevelInput, 10) || 0;
  const ivSystem: 'iv' | 'dv' = editingPokemon?.ivs?.system === 'dv' ? 'dv' : (gen <= 2 ? 'dv' : 'iv');
  const evSystem: 'ev' | 'stat_exp' = editingPokemon?.evs?.system === 'stat_exp' ? 'stat_exp' : (gen <= 2 ? 'stat_exp' : 'ev');
  const scratchStatKeys = ivSystem === 'dv'
    ? ['hp', 'attack', 'defense', 'special', 'speed']
    : ['hp', 'attack', 'defense', 'special_attack', 'special_defense', 'speed'];
  const scratchStatLabels: Record<string, string> = {
    hp: 'HP', attack: 'Atk', defense: 'Def',
    special: 'Spc', special_attack: 'SpAtk', special_defense: 'SpDef', speed: 'Spd',
  };

  // Persist scratch team to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem(SCRATCH_TEAM_KEY, JSON.stringify(scratchTeam));
  }, [scratchTeam]);

  // Keep editingPokemon in sync with latest query data after IV/EV saves
  if (editingPokemon && gameFileId) {
    const updated = (partyPokemon ?? []).find(p => p.id === editingPokemon.id);
    if (updated && updated !== editingPokemon) setEditingPokemon(updated);
  }

  const openEditModal = (pokemon: Pokemon) => {
    setEditingPokemon(pokemon);
    setEditTab('general');
    setEditNickname(pokemon.nickname || '');
    setEditLevelInput(String(pokemon.level));
    setEditStatus((pokemon.status as StatusValue) || Status.PARTY);
    setEditNature((pokemon.nature as NatureValue) || '');
    setEditAbility(pokemon.ability || '');
    setEditMoves(pokemon.moves ? [...pokemon.moves, '', '', '', ''].slice(0, 4) : ['', '', '', '']);
    setEditError(null);
    const rawIVs = (pokemon.ivs ?? {}) as Record<string, number>;
    const rawEVs = (pokemon.evs ?? {}) as Record<string, number>;
    const useGen = gen;
    const statKeys = useGen <= 2
      ? ['hp', 'attack', 'defense', 'special', 'speed']
      : ['hp', 'attack', 'defense', 'special_attack', 'special_defense', 'speed'];
    const initIVs: Record<string, number> = {};
    const initEVs: Record<string, number> = {};
    for (const k of statKeys) {
      initIVs[k] = typeof rawIVs[k] === 'number' ? rawIVs[k] : (useGen <= 2 ? 15 : 31);
      initEVs[k] = typeof rawEVs[k] === 'number' ? rawEVs[k] : 0;
    }
    setEditIVs(initIVs);
    setEditEVs(initEVs);
  };

  const closeEditModal = useCallback(() => {
    setEditingPokemon(null);
    setEditError(null);
  }, []);

  useEffect(() => {
    if (!editingPokemon) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeEditModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingPokemon, closeEditModal]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPokemon) return;
    if (editLevel < 1 || editLevel > 100) {
      setEditError('Level must be between 1 and 100');
      return;
    }
    try {
      setEditError(null);
      const update = {
        nickname: editNickname.trim() || null,
        level: editLevel,
        status: editStatus || null,
        nature: editNature || null,
        ability: editAbility.trim() || null,
        moves: editMoves.filter(m => m.trim()).length > 0 ? editMoves.filter(m => m.trim()) : null,
      };
      if (gameFileId) {
        await updatePokemonMutation.mutateAsync({ gameFileId, pokemonId: editingPokemon.id, update });
      } else {
        setScratchTeam(prev => prev.map(p => p.id === editingPokemon.id ? { ...p, ...update } as Pokemon : p));
      }
      closeEditModal();
    } catch (err) {
      setEditError(getErrorDetail(err) || 'Failed to update Pokemon');
    }
  };

  const handlePersistUserMoves = useCallback(
    (pokemonId: number, moves: string[], fileId: number) => {
      if (!fileId) return;
      updatePokemonMutation.mutate({ gameFileId: fileId, pokemonId, update: { moves } });
    },
    [updatePokemonMutation],
  );

  // Default the game picker to the open game file's game
  if (currentGameFile?.game_name && !selectedGame) {
    setSelectedGame(currentGameFile.game_name);
  }

  // Auto-select trainer from URL param, again whenever the param or trainer list changes
  const [trainerParamSource, setTrainerParamSource] = useState<{ id: string | null; trainers: Trainer[] | undefined } | null>(null);
  if (trainerParamSource?.id !== trainerIdParam || trainerParamSource.trainers !== trainers) {
    setTrainerParamSource({ id: trainerIdParam, trainers });
    if (trainerIdParam && trainers) {
      const trainer = trainers.find(t => t.id === Number(trainerIdParam));
      if (trainer) {
        setSelectedTrainer(trainer);
        setSelectedUserIdx(0);
        setSelectedOpponentIdx(0);
      }
    }
  }

  // Build dynamic importance filter options from loaded trainers
  const importanceOptions = useMemo(() => (trainers ? buildImportanceOptions(trainers) : []), [trainers]);

  // Filter trainers
  const filteredTrainers = useMemo(() => {
    if (!trainers) return [];
    let filtered = trainers;

    if (importanceFilter === 'important') {
      filtered = filtered.filter(t => t.is_important);
    } else if (importanceFilter !== '__all__') {
      filtered = filtered.filter(t => matchesImportance(t, importanceFilter));
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(t =>
        t.trainer_name.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q)
      );
    }

    return filtered;
  }, [trainers, importanceFilter, searchQuery]);

  // Gen 1-8 versions supported by @smogon/calc in this app
  const supportedVersions = useMemo(() => {
    if (!versions) return [];
    return versions.filter(v => v.generation_id <= 9);
  }, [versions]);

  const party: Pokemon[] = gameFileId ? (partyPokemon ?? []) : scratchTeam;
  const scaled = useMemo(() => hasScaledLevels(trainers ?? []), [trainers]);
  const { basis, setBasis, teamLevel, highest } = useScaledLevels(party);
  const selectedTrainer = useMemo(() => pickedTrainer && scaleTrainer(pickedTrainer, highest), [pickedTrainer, highest]);

  const handleCellClick = useCallback((userIdx: number, opponentIdx: number) => {
    setSelectedUserIdx(userIdx);
    setSelectedOpponentIdx(opponentIdx);
  }, []);

  // Trainer team with the user's corrections applied; unedited slots keep their identity
  const opponentTeam: TrainerPokemon[] = useMemo(() => {
    if (!selectedTrainer) return [];
    return selectedTrainer.pokemon.map((p, i) =>
      applyTrainerOverride(p, trainerOverrides[overrideKey(selectedTrainer.id, i)]));
  }, [selectedTrainer, trainerOverrides]);
  const editedSlotCount = opponentTeam.filter((p, i) => p !== selectedTrainer?.pokemon[i]).length;

  const setOpponentOverride = useCallback((slot: number, edited: TrainerPokemon | null) => {
    if (!selectedTrainer) return;
    const key = overrideKey(selectedTrainer.id, slot);
    const override = edited ? buildTrainerOverride(selectedTrainer.pokemon[slot], edited) : null;
    setTrainerOverrides(prev => {
      const next = { ...prev };
      if (override) next[key] = override;
      else delete next[key];
      return next;
    });
  }, [selectedTrainer]);

  const resetAllOpponentOverrides = useCallback(() => {
    if (!selectedTrainer) return;
    const prefix = `${selectedTrainer.id}:`;
    setTrainerOverrides(prev =>
      Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith(prefix))));
  }, [selectedTrainer]);

  const selectedUserPokemon = party[selectedUserIdx] ?? null;
  const selectedOpponentPokemon = opponentTeam[selectedOpponentIdx] ?? null;

  const sectionStyle = {
    padding: isMobile ? '12px' : 'var(--spacing-lg)',
    borderRadius: 'var(--radius-lg)',
    border: '2px solid var(--color-border)',
    backgroundColor: isLight ? '#FFFFFF' : '#1E1E1E',
    boxShadow: 'var(--shadow-md)',
    marginBottom: isMobile ? 'var(--spacing-md)' : 'var(--spacing-lg)',
  };

  const headingStyle = {
    fontSize: '0.75rem',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    fontWeight: 700,
    color: 'var(--color-pokemon-primary)',
    marginBottom: 'var(--spacing-md)',
  };

  return (
    <main style={{
      maxWidth: '1100px',
      margin: '0 auto',
      padding: isMobile ? 'var(--spacing-md) var(--spacing-sm)' : 'var(--spacing-lg) var(--spacing-md)',
    }}>
      {/* Header */}
      <h1 style={{
        fontSize: '1.4rem',
        fontWeight: 700,
        color: isLight ? '#1A1A1A' : '#F1F5F9',
        marginBottom: 'var(--spacing-sm)',
        fontFamily: 'var(--font-pokemon)',
        textAlign: 'center',
      }}>
        Damage Calculator
      </h1>
      <p style={{
        color: 'var(--color-text-secondary)',
        fontSize: '0.9rem',
        marginBottom: 'var(--spacing-lg)',
        textAlign: 'center',
      }}>
        Calculate exact damage ranges for your team against any trainer.
      </p>
      <p style={{
        color: 'var(--color-text-secondary)',
        fontSize: '0.8rem',
        marginBottom: 'var(--spacing-lg)',
        textAlign: 'center',
      }}>
        Not sure what to plan for? <Link to="/guides" style={{ color: 'var(--color-pokemon-primary)' }}>Browse our Nuzlocke guides</Link> for gym-by-gym team recommendations.
      </p>

      <div style={{
        display: 'flex',
        gap: 'var(--spacing-lg)',
        flexDirection: isMobile ? 'column' : 'row',
        flexWrap: isMobile ? 'nowrap' : 'wrap',
      }}>
        {/* Left: Trainer Picker + Your Team */}
        <div style={{ flex: isMobile ? 'none' : '0 0 280px', minWidth: isMobile ? 0 : '260px', width: isMobile ? '100%' : undefined }}>
          {/* Trainer Search */}
          <div style={sectionStyle}>
            <div style={headingStyle}>Opponent</div>

            {/* Game + Filter selects side by side */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Game</span>
                <select
                  value={hasGameFile ? currentGameFile.game_name : selectedGame}
                  onChange={(e) => {
                    if (hasGameFile) return;
                    setSelectedGame(e.target.value);
                    setSelectedTrainer(null);
                  }}
                  disabled={hasGameFile}
                  className="input"
                  style={{ padding: '6px 8px', fontSize: '0.8rem', opacity: hasGameFile ? 0.6 : 1 }}
                >
                  <option value="">All</option>
                  {supportedVersions.map(v => (
                    <option key={`${v.version_id}-${v.version_name}`} value={v.version_name}>
                      {formatGameName(v.version_name)}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Filter</span>
                <select
                  value={importanceFilter}
                  onChange={(e) => setImportanceFilter(e.target.value)}
                  className="input"
                  style={{ padding: '6px 8px', fontSize: '0.8rem' }}
                >
                  <option value="__all__">All</option>
                  <option value="important">Important</option>
                  {importanceOptions.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {availableDifficulties && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginBottom: '10px' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Difficulty</span>
                <select
                  value={activeDifficulty}
                  onChange={(e) => {
                    setSelectedDifficulty(e.target.value);
                    setSelectedTrainer(null);
                  }}
                  className="input"
                  style={{ padding: '6px 8px', fontSize: '0.8rem' }}
                >
                  {availableDifficulties.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </label>
            )}

            {scaled && (
              <div style={{ marginBottom: '10px' }}>
                <ScaledLevelSwitch basis={basis} teamLevel={teamLevel} onChange={setBasis} />
              </div>
            )}

            {/* Selected trainer chip */}
            {selectedTrainer && (() => {
              const trainerSprite = resolveTrainerSpriteUrl(selectedTrainer.trainer_image);
              return (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  marginBottom: '8px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: isLight ? '#F0EBFF' : '#2D2450',
                  border: `1px solid ${isLight ? '#C4B5FD' : '#5B45A0'}`,
                }}>
                  {trainerSprite && (
                    <img
                      src={trainerSprite}
                      alt={selectedTrainer.trainer_name}
                      onError={handleTrainerSpriteError}
                      style={{ width: 40, height: 40, objectFit: 'contain', imageRendering: 'pixelated', flexShrink: 0 }}
                    />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.82rem', color: isLight ? '#1A1A1A' : '#F1F5F9' }}>
                        {selectedTrainer.trainer_name}
                      </span>
                      {selectedTrainer.is_important && importanceSubtitle(selectedTrainer) && (
                        <span style={{
                          fontSize: '0.52rem',
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--color-pokemon-primary)',
                          color: '#fff',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}>
                          {importanceSubtitle(selectedTrainer)}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                      {selectedTrainer.location}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-icon btn-icon-remove"
                    onClick={() => { setSelectedTrainer(null); setSelectedOpponentIdx(0); }}
                    style={{ color: 'var(--color-text-secondary)', fontSize: '0.75rem', padding: '2px 4px', flexShrink: 0 }}
                  >
                    ✕
                  </button>
                </div>
              );
            })()}

            {/* Search input + dropdown */}
            <div ref={trainerSearchRef} style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder={trainersLoading ? 'Loading...' : (!gameName ? 'Select a game first' : 'Search trainers...')}
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setTrainerDropdownOpen(true); }}
                onFocus={() => setTrainerDropdownOpen(true)}
                disabled={!gameName || trainersLoading}
                className="input"
                style={{ width: '100%', padding: '8px 12px', fontSize: '0.85rem' }}
              />
              {trainerDropdownOpen && gameName && !trainersLoading && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  zIndex: 50,
                  maxHeight: 300,
                  overflowY: 'auto',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${isLight ? '#E2E8F0' : '#374151'}`,
                  backgroundColor: isLight ? '#FFFFFF' : '#1A1A1A',
                  boxShadow: 'var(--shadow-lg)',
                  marginTop: '3px',
                }}>
                  {filteredTrainers.slice(0, MAX_DROPDOWN_RESULTS).map(trainer => (
                    <div
                      key={trainer.id}
                      onClick={() => {
                        setSelectedTrainer(trainer);
                        setSelectedOpponentIdx(0);
                        setTrainerDropdownOpen(false);
                        setSearchQuery('');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '7px 12px',
                        cursor: 'pointer',
                        backgroundColor: selectedTrainer?.id === trainer.id
                          ? (isLight ? '#F0EBFF' : '#2D2450')
                          : 'transparent',
                        borderBottom: `1px solid ${isLight ? '#F1F5F9' : '#242424'}`,
                        gap: '6px',
                      }}
                      onMouseEnter={e => {
                        if (selectedTrainer?.id !== trainer.id)
                          e.currentTarget.style.backgroundColor = isLight ? '#F8FAFC' : '#222222';
                      }}
                      onMouseLeave={e => {
                        if (selectedTrainer?.id !== trainer.id)
                          e.currentTarget.style.backgroundColor = 'transparent';
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.82rem', color: isLight ? '#1A1A1A' : '#F1F5F9' }}>
                            {trainer.trainer_name}
                          </span>
                          {trainer.is_important && importanceSubtitle(trainer) && (
                            <span style={{
                              fontSize: '0.5rem',
                              fontWeight: 700,
                              padding: '1px 4px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--color-pokemon-primary)',
                              color: '#fff',
                              textTransform: 'uppercase',
                              flexShrink: 0,
                            }}>
                              {importanceSubtitle(trainer)}
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                          {trainer.location}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--color-text-secondary)', flexShrink: 0 }}>
                        {trainer.pokemon.length}p
                      </span>
                    </div>
                  ))}
                  {filteredTrainers.length > MAX_DROPDOWN_RESULTS && (
                    <div style={{ padding: '6px 12px', fontSize: '0.7rem', color: 'var(--color-text-secondary)', textAlign: 'center', fontStyle: 'italic' }}>
                      {filteredTrainers.length - MAX_DROPDOWN_RESULTS} more — refine search
                    </div>
                  )}
                  {filteredTrainers.length === 0 && (
                    <div style={{ padding: '14px 12px', fontSize: '0.8rem', color: 'var(--color-text-secondary)', textAlign: 'center' }}>
                      No trainers found
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Your Team */}
          <div style={sectionStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <div style={headingStyle}>Your Team</div>
              {!gameFileId && scratchTeam.length > 0 && (
                <button
                  className="btn-icon btn-icon-remove"
                  style={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)', padding: '2px 4px', lineHeight: 1 }}
                  title="Clear team"
                  onClick={() => { setScratchTeam([]); setSelectedUserIdx(0); }}
                >
                  Clear
                </button>
              )}
            </div>
            {party.length > 0 ? (
              <>
                {party.map((pkmn, idx) => {
                  const spriteUrl = resolvePokemonSpriteUrl(pkmn.name, pkmn.poke_id);
                  return (
                    <div
                      key={pkmn.id}
                      onClick={() => setSelectedUserIdx(idx)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '6px 8px',
                        borderRadius: 'var(--radius-sm)',
                        cursor: 'pointer',
                        backgroundColor: idx === selectedUserIdx
                          ? (isLight ? '#E8E0F5' : '#3A3060')
                          : 'transparent',
                        transition: 'background-color var(--transition-fast) ease',
                        marginBottom: '2px',
                      }}
                    >
                      {spriteUrl && (
                        <img
                          {...hideMissingSprite}
                          src={spriteUrl}
                          alt={pkmn.name}
                          style={{
                            width: 32,
                            height: 32,
                            objectFit: 'contain',
                            imageRendering: 'pixelated',
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{
                            fontWeight: idx === selectedUserIdx ? 700 : 500,
                            fontSize: '0.85rem',
                            color: isLight ? '#1A1A1A' : '#F1F5F9',
                          }}>
                            {pkmn.nickname || pkmn.name.charAt(0).toUpperCase() + pkmn.name.slice(1)}
                          </span>
                          <span style={{
                            fontSize: '0.72rem',
                            color: isLight ? '#1D4ED8' : '#93C5FD',
                            fontWeight: 600,
                          }}>
                            Lv.{pkmn.level}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}>
                          {resolveTypes(pkmn, gen).map(t => (
                            <PokemonTypeBadge
                              key={t}
                              type={t}
                              style={{ fontSize: '0.5rem', padding: '1px 4px', borderRadius: '3px', lineHeight: 1 }}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); openEditModal(pkmn); }}
                        className="btn-icon btn-icon-edit"
                        style={{
                          color: 'var(--color-text-secondary)',
                          fontSize: '0.8rem',
                          padding: '2px 4px',
                          flexShrink: 0,
                          lineHeight: 0,
                        }}
                        title="Edit"
                        aria-label={`Edit ${pkmn.nickname || pkmn.name}`}
                      >
                        <PencilIcon size={13} />
                      </button>
                      {!gameFileId && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setScratchTeam(prev => {
                              const next = prev.filter(p => p.id !== pkmn.id);
                              if (idx <= selectedUserIdx && selectedUserIdx > 0) {
                                setSelectedUserIdx(selectedUserIdx - 1);
                              }
                              return next;
                            });
                          }}
                          className="btn-icon btn-icon-remove"
                          style={{
                            color: 'var(--color-text-secondary)',
                            fontSize: '0.85rem',
                            padding: '2px 4px',
                            flexShrink: 0,
                            lineHeight: 1,
                          }}
                          title="Remove"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}
                {party.length < 6 && (
                  <button
                    className="btn btn-outline"
                    onClick={() => setShowAddPokemonModal(true)}
                    style={{ width: '100%', marginTop: '6px', fontSize: '0.8rem', padding: '5px' }}
                  >
                    + Add Pokemon
                  </button>
                )}
              </>
            ) : (
              <div style={{
                fontSize: '0.85rem',
                color: 'var(--color-text-secondary)',
                textAlign: 'center',
                padding: 'var(--spacing-md)',
              }}>
                {isAuthenticated
                  ? 'No party Pokemon.'
                  : 'No game file loaded.'}
                <br />
                <button
                  className="btn btn-outline"
                  onClick={() => setShowAddPokemonModal(true)}
                  style={{ marginTop: '8px', fontSize: '0.8rem', padding: '5px 10px' }}
                >
                  + Add Pokemon
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: 1v1 Panel + Grid */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Opponent team selector (when trainer is selected) */}
          {selectedTrainer && (
            <div style={{
              ...sectionStyle,
              padding: 'var(--spacing-md)',
              marginBottom: 'var(--spacing-md)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: 'var(--spacing-md)' }}>
                <div style={{ ...headingStyle, marginBottom: 0 }}>
                  {selectedTrainer.trainer_name}'s Team
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {editedSlotCount > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={resetAllOpponentOverrides}
                      style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                      title="Restore the original trainer data for every Pokemon on this team"
                    >
                      Reset edits ({editedSlotCount})
                    </button>
                  )}
                  {selectedOpponentPokemon && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setEditingOpponentIdx(selectedOpponentIdx)}
                      style={{ fontSize: '0.72rem', padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      title="Fix level, ability, moves and more if the trainer data is wrong"
                    >
                      <PencilIcon size={12} /> Edit {selectedOpponentPokemon.name.charAt(0).toUpperCase() + selectedOpponentPokemon.name.slice(1)}
                    </button>
                  )}
                </div>
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(selectedTrainer.pokemon.length, isMobile ? 2 : 3)}, 1fr)`,
                gap: isMobile ? '4px' : '6px',
              }}>
                {opponentTeam.map((pkmn, idx) => {
                  const oppSprite = resolvePokemonSpriteUrl(pkmn.name, pkmn.poke_id);
                  const isEdited = pkmn !== selectedTrainer.pokemon[idx];
                  return (
                    <button
                      key={idx}
                      onClick={() => setSelectedOpponentIdx(idx)}
                      onDoubleClick={() => { setSelectedOpponentIdx(idx); setEditingOpponentIdx(idx); }}
                      title={isEdited ? 'Edited by you — double-click to edit' : 'Double-click to edit'}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: isMobile ? '4px 6px' : '4px 10px',
                        borderRadius: 'var(--radius-sm)',
                        border: idx === selectedOpponentIdx
                          ? '2px solid var(--color-pokemon-primary)'
                          : '1px solid var(--color-border)',
                        backgroundColor: idx === selectedOpponentIdx
                          ? (isLight ? '#E8E0F5' : '#3A3060')
                          : 'transparent',
                        color: isLight ? '#1A1A1A' : '#F1F5F9',
                        cursor: 'pointer',
                        fontSize: isMobile ? '0.75rem' : '0.85rem',
                        fontWeight: idx === selectedOpponentIdx ? 700 : 500,
                        transition: 'all var(--transition-fast) ease',
                        overflow: 'hidden',
                        minWidth: 0,
                      }}
                    >
                      {oppSprite && (
                        <img
                          {...hideMissingSprite}
                          src={oppSprite}
                          alt={pkmn.name}
                          style={{
                            width: isMobile ? 24 : 28,
                            height: isMobile ? 24 : 28,
                            objectFit: 'contain',
                            imageRendering: 'pixelated',
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
                          {pkmn.name.charAt(0).toUpperCase() + pkmn.name.slice(1)} Lv.{pkmn.level}
                          {isEdited && (
                            <span style={{ marginLeft: '4px', fontSize: '0.6rem', fontWeight: 700, color: 'var(--color-pokemon-primary)', display: 'inline-flex', alignItems: 'center', gap: 2, verticalAlign: 'middle' }}>
                              <PencilIcon size={9} /> edited
                            </span>
                          )}
                        </span>
                        <div style={{ display: 'flex', gap: '2px', flexWrap: 'wrap' }}>
                          {(pkmn.types ?? []).map(t => (
                            <PokemonTypeBadge
                              key={t}
                              type={t}
                              style={{ fontSize: '0.45rem', padding: '1px 3px', borderRadius: '2px' }}
                            />
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1v1 Panel */}
          <div style={sectionStyle}>
            <div style={headingStyle}>1v1 Breakdown</div>
            <OneVOnePanel
              userPokemon={selectedUserPokemon}
              trainerPokemon={selectedOpponentPokemon}
              gen={gen}
              gameName={gameName}
              onPersistUserMoves={isAuthenticated ? handlePersistUserMoves : undefined}
              onEditUser={selectedUserPokemon ? () => openEditModal(selectedUserPokemon) : undefined}
              onEditOpponent={selectedOpponentPokemon ? () => setEditingOpponentIdx(selectedOpponentIdx) : undefined}
            />
          </div>

          {/* Matchup Grid (collapsible) */}
          {party.length > 0 && selectedTrainer && (
            <div style={sectionStyle}>
              <div
                onClick={() => setShowGrid(!showGrid)}
                style={{
                  ...headingStyle,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: showGrid ? 'var(--spacing-md)' : 0,
                }}
              >
                <span>Full Team Matchup Grid</span>
                <span style={{ fontSize: '0.9rem' }}>
                  {showGrid ? '▲' : '▼'}
                </span>
              </div>
              {showGrid && (
                <MatchupGrid
                  party={party}
                  opponents={opponentTeam}
                  gen={gen}
                  gameName={gameName}
                  selectedUserIdx={selectedUserIdx}
                  selectedOpponentIdx={selectedOpponentIdx}
                  onCellClick={handleCellClick}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {editingPokemon && (
        <div className="modal-overlay" onClick={closeEditModal}>
          <div className="card" style={{ width: '100%', maxWidth: isMobile ? 'calc(100% - 32px)' : '480px', padding: isMobile ? '16px' : '24px', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, marginBottom: '16px', color: 'var(--color-text-primary)' }}>
              Edit {editingPokemon.nickname || editingPokemon.name}
            </h2>
            <div className="edit-tabs">
              <button className={`edit-tab ${editTab === 'general' ? 'active' : ''}`} onClick={() => setEditTab('general')}>General</button>
              <button className={`edit-tab ${editTab === 'ivs' ? 'active' : ''}`} onClick={() => setEditTab('ivs')}>{ivSystem === 'dv' ? 'DVs' : 'IVs'}</button>
              <button className={`edit-tab ${editTab === 'evs' ? 'active' : ''}`} onClick={() => setEditTab('evs')}>{evSystem === 'stat_exp' ? 'Stat Exp' : 'EVs'}</button>
              {gameFileId && (
                <button className={`edit-tab ${editTab === 'stats' ? 'active' : ''}`} onClick={() => setEditTab('stats')}>Stats</button>
              )}
            </div>
            {editTab === 'ivs' && gameFileId && (
              <IVCalculatorTab pokemon={editingPokemon} gameFileId={gameFileId} system={ivSystem} onClose={closeEditModal} />
            )}
            {editTab === 'evs' && gameFileId && (
              <EVCalculatorTab pokemon={editingPokemon} gameFileId={gameFileId} system={evSystem} onClose={closeEditModal} />
            )}
            {editTab === 'stats' && gameFileId && (
              <StatsTab pokemon={editingPokemon} gameFileId={gameFileId} onClose={closeEditModal} />
            )}
            {editTab === 'ivs' && !gameFileId && (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '16px' }}>
                  {scratchStatKeys.map(stat => (
                    <div key={stat}>
                      <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                        {scratchStatLabels[stat]}
                      </label>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        max={ivSystem === 'dv' ? 15 : 31}
                        value={editIVs[stat] ?? (ivSystem === 'dv' ? 15 : 31)}
                        onChange={e => setEditIVs(prev => ({ ...prev, [stat]: Math.min(ivSystem === 'dv' ? 15 : 31, Math.max(0, Number(e.target.value))) }))}
                        style={{ width: '100%' }}
                      />
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" className="btn btn-outline" onClick={closeEditModal} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ fontSize: '0.85rem', padding: '8px 14px' }}
                    onClick={() => {
                      setScratchTeam(prev => prev.map(p =>
                        p.id === editingPokemon.id ? { ...p, ivs: { system: ivSystem, values: Object.fromEntries(Object.entries(editIVs).map(([k, v]) => [k, { min: v, max: v, pinned: v }])) } } as Pokemon : p
                      ));
                      closeEditModal();
                    }}
                  >
                    Save {ivSystem === 'dv' ? 'DVs' : 'IVs'}
                  </button>
                </div>
              </div>
            )}
            {editTab === 'evs' && !gameFileId && (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '16px' }}>
                  {scratchStatKeys.map(stat => (
                    <div key={stat}>
                      <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                        {scratchStatLabels[stat]}
                      </label>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        max={evSystem === 'stat_exp' ? 65535 : 252}
                        value={editEVs[stat] ?? 0}
                        onChange={e => setEditEVs(prev => ({ ...prev, [stat]: Math.min(evSystem === 'stat_exp' ? 65535 : 252, Math.max(0, Number(e.target.value))) }))}
                        style={{ width: '100%' }}
                      />
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" className="btn btn-outline" onClick={closeEditModal} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ fontSize: '0.85rem', padding: '8px 14px' }}
                    onClick={() => {
                      setScratchTeam(prev => prev.map(p =>
                        p.id === editingPokemon.id ? { ...p, evs: { system: evSystem, values: editEVs } } : p
                      ));
                      closeEditModal();
                    }}
                  >
                    Save {evSystem === 'stat_exp' ? 'Stat Exp' : 'EVs'}
                  </button>
                </div>
              </div>
            )}
            {editTab === 'general' && (
              <form onSubmit={handleSaveEdit}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '16px' }}>
                  <div>
                    <label htmlFor="ep-nickname" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>Nickname</label>
                    <input id="ep-nickname" className="input" type="text" value={editNickname} onChange={e => setEditNickname(e.target.value.slice(0, 15))} maxLength={15} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <label htmlFor="ep-level" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>Level</label>
                    <input id="ep-level" className="input" type="number" value={editLevelInput} onChange={e => setEditLevelInput(e.target.value)}
                      style={{ width: '100%', borderColor: (editLevel < 1 || editLevel > 100) && editLevelInput !== '' ? '#F87171' : undefined }} />
                    {(editLevel < 1 || editLevel > 100) && editLevelInput !== '' && (
                      <p style={{ marginTop: '4px', fontSize: '0.75rem', color: '#F87171' }}>Level must be between 1 and 100</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="ep-status" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>Status</label>
                    <select id="ep-status" className="input" value={editStatus} onChange={e => setEditStatus(e.target.value as StatusValue | '')} style={{ width: '100%' }}>
                      <option value={Status.PARTY}>Party</option>
                      <option value={Status.STORED}>Stored</option>
                      <option value={Status.FAINTED}>Fainted</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ep-nature" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>Nature</label>
                    <select id="ep-nature" className="input" value={editNature} onChange={e => setEditNature(e.target.value as NatureValue | '')} style={{ width: '100%' }}>
                      <option value="">None</option>
                      {Object.values(Nature).map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ep-ability" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>Ability</label>
                    {basePokemonInfo?.abilities && basePokemonInfo.abilities.length > 0 ? (
                      <select id="ep-ability" className="input" value={editAbility} onChange={e => setEditAbility(e.target.value)} style={{ width: '100%' }}>
                        <option value="">None</option>
                        {basePokemonInfo.abilities.map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                    ) : (
                      <input id="ep-ability" className="input" type="text" value={editAbility} onChange={e => setEditAbility(e.target.value)} style={{ width: '100%' }} />
                    )}
                  </div>
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.8rem', fontWeight: 600 }}>Moves</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
                    {[0, 1, 2, 3].map(i => (
                      <MoveSearchInput
                        key={i}
                        value={editMoves[i] ?? ''}
                        onChange={slug => { const u = [...editMoves]; u[i] = slug; setEditMoves(u); }}
                        generation={gen}
                        gameName={gameName}
                        placeholder={`Move ${i + 1}`}
                        excludeNames={editMoves.filter((m, idx) => idx !== i && m)}
                      />
                    ))}
                  </div>
                </div>
                {editError && (
                  <div style={{ marginBottom: '12px', padding: '10px', backgroundColor: '#FEE2E2', border: '1px solid #F87171', borderRadius: '8px', color: '#B91C1C', fontSize: '0.85rem' }}>
                    {editError}
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                  <button type="button" className="btn btn-outline" onClick={closeEditModal} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" style={{ fontSize: '0.85rem', padding: '8px 14px' }}>Save</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {selectedTrainer && editingOpponentIdx != null && opponentTeam[editingOpponentIdx] && (
        <TrainerPokemonEditModal
          key={`${selectedTrainer.id}:${editingOpponentIdx}`}
          original={selectedTrainer.pokemon[editingOpponentIdx]}
          current={opponentTeam[editingOpponentIdx]}
          gen={gen}
          gameName={gameName}
          onSave={(edited) => { setOpponentOverride(editingOpponentIdx, edited); setEditingOpponentIdx(null); }}
          onReset={() => { setOpponentOverride(editingOpponentIdx, null); setEditingOpponentIdx(null); }}
          onClose={() => setEditingOpponentIdx(null)}
        />
      )}

      {showAddPokemonModal && (
        <AddPokemonModal
          onClose={() => setShowAddPokemonModal(false)}
          generation={gen}
          showStatus={false}
          gameFileId={gameFileId}
          onAdd={async (result) => {
            if (gameFileId) {
              return await addPokemonMutation.mutateAsync({
                poke_id: result.pokemonInfo.poke_id,
                nickname: result.nickname,
                nature: result.nature,
                ability: result.ability,
                level: result.level,
                gender: result.gender,
                status: Status.PARTY,
                caught_on: null,
                displayName: result.pokemonInfo.name,
                displayTypes: result.pokemonInfo.types,
              });
            } else {
              const scratch: Pokemon = {
                id: -Date.now(),
                poke_id: result.pokemonInfo.poke_id,
                name: result.pokemonInfo.name,
                nickname: result.nickname,
                level: result.level,
                nature: result.nature,
                ability: result.ability,
                gender: result.gender,
                status: 'party',
                types: result.pokemonInfo.types ?? [],
                moves: [],
                caught_on: null,
                game_file_id: 0,
              };
              setScratchTeam(prev => [...prev, scratch]);
              return null;
            }
          }}
        />
      )}
    </main>
  );
}
