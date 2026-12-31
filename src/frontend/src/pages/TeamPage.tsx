import { useCallback, useEffect, useState } from 'react';
import { useIncrementalList } from '../hooks/useIncrementalList';
import { useNavigate } from 'react-router-dom';
import { useGameFile } from '../hooks/useGameFile';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePartyPokemon, useStoredPokemon, useFaintedPokemon, useUpdatePokemon, useEvolvePokemon, useSwapPokemon, useRemovePokemon, usePokemonInfo, usePokemonInfoByName, useTeamSynergy } from '../hooks/usePokemon';
import { PokemonTypeBadge } from '../components/PokemonTypeBadge';
import { TeamSynergySidebar } from '../components/TeamSynergySidebar';
import IVCalculatorTab from '../components/IVCalculatorTab';
import EVCalculatorTab from '../components/EVCalculatorTab';
import StatsTab from '../components/StatsTab';
import { Nature, Status, type NatureValue, type StatusValue } from '../types/enums';
import type { Pokemon } from '../types/pokemon';
import { getPokemonSpritePath } from '../utils/pokemonSprites';
import { MoveSearchInput } from '../components/MoveSearchInput';
import { ItemSearchInput } from '../components/ItemSearchInput';
import { getGeneration } from '../utils/damageCalc';
import { resolveItemSpriteUrl } from '../utils/spriteResolvers';
import { formatGameName } from '../utils/formatGameName';
import { getErrorDetail } from '../utils/errorHandler';

const EditIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

const EvolveIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

const SwapIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 16V4M3 8l4-4 4 4M17 8v12M13 16l4 4 4-4" />
  </svg>
);

const RemoveIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

const capitalizeName = (name: string): string =>
  name.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');

export const TeamPage = () => {
  useDocumentTitle('Team Manager - Nuzlocke Tracker | Nuzlify');
  const navigate = useNavigate();
  const { currentGameFile } = useGameFile();
  const gameFileId = currentGameFile?.id ?? null;

  const { data: partyPokemon = [], isLoading: isLoadingParty } = usePartyPokemon(gameFileId);
  const { data: storedPokemon = [], isLoading: isLoadingStored } = useStoredPokemon(gameFileId);
  const { data: faintedPokemon = [], isLoading: isLoadingFainted } = useFaintedPokemon(gameFileId);
  const { data: teamSynergy, isLoading: isLoadingSynergy, isError: isErrorSynergy } = useTeamSynergy(gameFileId);
  const updatePokemonMutation = useUpdatePokemon(gameFileId);
  const evolvePokemonMutation = useEvolvePokemon(gameFileId);
  const swapPokemonMutation = useSwapPokemon(gameFileId);
  const removePokemonMutation = useRemovePokemon(gameFileId);

  // Only the party gates the page; storage and fainted fill in when they arrive.
  const isLoading = isLoadingParty;

  const [editingPokemon, setEditingPokemon] = useState<Pokemon | null>(null);
  const [editTab, setEditTab] = useState<'general' | 'ivs' | 'evs' | 'stats'>('general');
  const [evolvingPokemon, setEvolvingPokemon] = useState<Pokemon | null>(null);
  const [selectedEvolution, setSelectedEvolution] = useState<string | null>(null);
  const [faintingPokemon, setFaintingPokemon] = useState<Pokemon | null>(null);
  const [deletingPokemon, setDeletingPokemon] = useState<Pokemon | null>(null);
  const [swappingPokemon, setSwappingPokemon] = useState<Pokemon | null>(null);
  const [selectedPartyPokemonForSwap, setSelectedPartyPokemonForSwap] = useState<number | null>(null);
  const [nickname, setNickname] = useState('');
  const [levelInput, setLevelInput] = useState('1');
  const [status, setStatus] = useState<StatusValue | ''>('');
  const [nature, setNature] = useState<NatureValue | ''>('');
  const [ability, setAbility] = useState('');
  const [gender, setGender] = useState('');
  const [moves, setMoves] = useState<string[]>(['', '', '', '']);
  const [heldItem, setHeldItem] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [storageOpen, setStorageOpen] = useState(false);
  const [faintedOpen, setFaintedOpen] = useState(false);
  // Open sections draw their rows a batch at a time as you scroll.
  const { visible: visibleStorage, hasMore: hasMoreStorage, setSentinel: setStorageSentinel } = useIncrementalList(storedPokemon);
  const { visible: visibleFainted, hasMore: hasMoreFainted, setSentinel: setFaintedSentinel } = useIncrementalList(faintedPokemon);

  const { data: basePokemonInfo } = usePokemonInfo(editingPokemon?.poke_id ?? null);

  // Keep the open edit modal showing the latest copy after a save refetches
  if (editingPokemon) {
    const updated = [...partyPokemon, ...storedPokemon, ...faintedPokemon].find((p) => p.id === editingPokemon.id);
    if (updated && updated !== editingPokemon) {
      setEditingPokemon(updated);
    }
  }

  const closeEditModal = useCallback(() => {
    setEditingPokemon(null);
    setError(null);
  }, []);

  useEffect(() => {
    if (!editingPokemon) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeEditModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingPokemon, closeEditModal]);

  const level = parseInt(levelInput, 10) || 0;

  const canEvolve = (pokemon: Pokemon): boolean => {
    if (!pokemon.evolution_data || pokemon.evolution_data.length === 0) {
      return false;
    }

    for (const evolution of pokemon.evolution_data) {
      const evolutionDetails = evolution.evolves_to?.evolution_details;

      if (!evolutionDetails || evolutionDetails.length === 0) {
        return true;
      }

      for (const detail of evolutionDetails) {
        const minLevel = detail.min_level as number | null | undefined;
        const trigger = detail.trigger as { name?: string } | null | undefined;
        const triggerName = trigger?.name;

        if (minLevel === null || minLevel === undefined) {
          return true;
        }

        if (triggerName === 'level-up' && minLevel !== null && minLevel !== undefined) {
          if (pokemon.level >= minLevel) {
            return true;
          }
        }
      }
    }

    return false;
  };

  if (!currentGameFile || !gameFileId) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--color-bg-light)',
        }}
      >
        <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
          <p style={{ marginBottom: '16px', color: 'var(--color-text-secondary)' }}>
            No game file selected.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/game-files')}
          >
            Back to Game Files
          </button>
        </div>
      </div>
    );
  }

  const openEditModal = (pokemon: Pokemon) => {
    setEditingPokemon(pokemon);
    setEditTab('general');
    setNickname(pokemon.nickname || '');
    setLevelInput(String(pokemon.level));
    setStatus((pokemon.status as StatusValue) || Status.PARTY);
    setNature((pokemon.nature as NatureValue) || '');
    setAbility(pokemon.ability || '');
    setGender(pokemon.gender || '');
    setMoves(pokemon.moves ? [...pokemon.moves, '', '', '', ''].slice(0, 4) : ['', '', '', '']);
    setHeldItem(pokemon.held_item || '');
    setError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPokemon) return;

    if (level < 1 || level > 100) {
      setError('Level must be between 1 and 100');
      return;
    }

    try {
      setError(null);
      await updatePokemonMutation.mutateAsync({
        pokemonId: editingPokemon.id,
        update: {
          nickname: nickname.trim() || null,
          level,
          status: status || null,
          nature: nature || null,
          ability: ability.trim() || null,
          gender: gender || null,
          moves: moves.filter(m => m.trim()).length > 0 ? moves.filter(m => m.trim()) : null,
          held_item: heldItem.trim() || null,
        },
      });
      closeEditModal();
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to update Pokemon');
    }
  };

  const handleSetStatus = async (pokemon: Pokemon, newStatus: StatusValue) => {
    try {
      await updatePokemonMutation.mutateAsync({
        pokemonId: pokemon.id,
        update: { status: newStatus },
      });
    } catch (err) {
      console.error('Failed to update status', err);
    }
  };

  const isPartyFull = partyPokemon.length >= 6;

  const openSwapModal = (pokemon: Pokemon) => {
    setSwappingPokemon(pokemon);
    setSelectedPartyPokemonForSwap(null);
    setError(null);
  };

  const closeSwapModal = () => {
    setSwappingPokemon(null);
    setSelectedPartyPokemonForSwap(null);
    setError(null);
  };

  const handleConfirmSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!swappingPokemon || !selectedPartyPokemonForSwap) {
      setError('Please select a Pokemon to swap with');
      return;
    }

    try {
      setError(null);
      await swapPokemonMutation.mutateAsync({
        pokemonPartyId: selectedPartyPokemonForSwap,
        pokemonSwitchId: swappingPokemon.id,
      });
      closeSwapModal();
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to swap Pokemon');
    }
  };

  const openFaintConfirmation = (pokemon: Pokemon) => {
    setFaintingPokemon(pokemon);
    setError(null);
  };

  const closeFaintConfirmation = () => {
    setFaintingPokemon(null);
    setError(null);
  };

  const handleConfirmFaint = async () => {
    if (!faintingPokemon) return;

    try {
      setError(null);
      await updatePokemonMutation.mutateAsync({
        pokemonId: faintingPokemon.id,
        update: { status: Status.FAINTED },
      });
      closeFaintConfirmation();
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to mark Pokemon as fainted');
    }
  };

  const openDeleteConfirmation = (pokemon: Pokemon) => {
    setDeletingPokemon(pokemon);
    setError(null);
  };

  const closeDeleteConfirmation = () => {
    setDeletingPokemon(null);
    setError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingPokemon) return;

    try {
      setError(null);
      await removePokemonMutation.mutateAsync(deletingPokemon.id);
      closeDeleteConfirmation();
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to delete Pokemon');
    }
  };

  const getEvolutionOptions = (pokemon: Pokemon) => {
    const evoData = pokemon.evolution_data || [];
    const options: Array<{
      species: string;
      minLevel: number | null;
      canEvolve: boolean;
      reason?: string;
    }> = [];

    for (const evolution of evoData) {
      const species = evolution.evolves_to?.species;
      if (!species) continue;

      const details = evolution.evolves_to?.evolution_details || [];
      let minLevel: number | null = null;
      let canEvolveOption = false;
      let reason: string | undefined;

      for (const detail of details) {
        const trigger = detail.trigger as { name?: string } | null | undefined;
        const triggerName = trigger?.name;
        const levelReq = detail.min_level as number | null | undefined;

        if (triggerName === 'level-up' && levelReq !== null && levelReq !== undefined) {
          minLevel = levelReq;
          if (pokemon.level >= levelReq) {
            canEvolveOption = true;
          } else {
            reason = `Requires level ${levelReq}`;
          }
        } else if (levelReq === null || levelReq === undefined) {
          canEvolveOption = true;
        }
      }

      if (minLevel === null && details.length > 0) {
        canEvolveOption = true;
      }

      options.push({ species, minLevel, canEvolve: canEvolveOption, reason });
    }

    return options;
  };

  const openEvolveModal = (pokemon: Pokemon) => {
    setEvolvingPokemon(pokemon);
    setSelectedEvolution(null);
    setError(null);
  };

  const closeEvolveModal = () => {
    setEvolvingPokemon(null);
    setSelectedEvolution(null);
    setError(null);
  };

  const handleConfirmEvolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evolvingPokemon || !selectedEvolution) {
      setError('Please select an evolution option');
      return;
    }

    try {
      setError(null);
      await evolvePokemonMutation.mutateAsync({
        pokemonId: evolvingPokemon.id,
        evolvedPokemonName: selectedEvolution,
      });
      closeEvolveModal();
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to evolve Pokemon');
    }
  };

  const ivSystem: 'iv' | 'dv' = editingPokemon?.ivs?.system
    ?? (teamSynergy?.generation && teamSynergy.generation <= 2 ? 'dv' : 'iv');

  const evSystem: 'ev' | 'stat_exp' = editingPokemon?.evs?.system === 'stat_exp'
    ? 'stat_exp'
    : (teamSynergy?.generation && teamSynergy.generation <= 2 ? 'stat_exp' : 'ev');

  const renderPokemonRow = (pokemon: Pokemon, section: 'party' | 'storage' | 'fainted') => {
    const primaryType = (pokemon.types[0] ?? 'normal').toLowerCase();
    const itemSpriteUrl = pokemon.held_item ? resolveItemSpriteUrl(pokemon.held_item) : null;
    const natureDisplay = pokemon.nature ? String(pokemon.nature).toLowerCase() : null;

    return (
      <div
        key={pokemon.id}
        className="team-pokemon-row"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto auto',
          gap: '16px',
          alignItems: 'center',
          padding: '12px 16px',
          border: '1px solid var(--color-border)',
          borderRadius: '10px',
          borderLeft: `4px solid var(--color-type-${primaryType})`,
          backgroundColor: 'var(--color-bg-card)',
          opacity: section === 'fainted' ? 0.7 : 1,
        }}
      >
        {/* Pokemon info */}
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', minWidth: 0 }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-bg-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            <img
              src={getPokemonSpritePath(pokemon.name)}
              alt={pokemon.nickname || pokemon.name}
              loading={section === 'party' ? undefined : 'lazy'}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                imageRendering: 'pixelated',
                filter: section === 'fainted' ? 'grayscale(100%)' : undefined,
              }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', minWidth: 0 }}>
              <span
                style={{
                  fontWeight: 700,
                  color: 'var(--color-text-primary)',
                  fontSize: '0.9rem',
                  whiteSpace: 'nowrap',
                }}
              >
                {pokemon.nickname || capitalizeName(pokemon.name)}
              </span>
              {pokemon.nickname && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--color-text-secondary)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {capitalizeName(pokemon.name)}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '0.55rem',
                  fontFamily: 'var(--font-pokemon)',
                  color: 'var(--color-text-secondary)',
                  whiteSpace: 'nowrap',
                }}
              >
                Lv. {pokemon.level}
              </span>
              <div
                style={{
                  width: '80px',
                  height: '3px',
                  backgroundColor: 'var(--color-border)',
                  borderRadius: '2px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${pokemon.level}%`,
                    backgroundColor: `var(--color-type-${primaryType})`,
                    borderRadius: '2px',
                    transition: 'width 300ms ease',
                  }}
                />
              </div>
              {(itemSpriteUrl || natureDisplay) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {itemSpriteUrl && (
                    <img
                      src={itemSpriteUrl}
                      alt={pokemon.held_item || ''}
                      title={capitalizeName(pokemon.held_item || '')}
                      width={24}
                      height={24}
                      style={{ imageRendering: 'pixelated', flexShrink: 0, cursor: 'help' }}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  )}
                  {natureDisplay && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>
                      {itemSpriteUrl ? `· ${natureDisplay}` : natureDisplay}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Types */}
        <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
          {pokemon.types.map((type) => (
            <PokemonTypeBadge key={type} type={type} />
          ))}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
          {section === 'fainted' ? (
            <>
              <button
                className="team-action-btn"
                onClick={() => handleSetStatus(pokemon, Status.STORED)}
                title="Revive to Storage"
                style={{ backgroundColor: 'var(--color-pokemon-primary)', color: 'white' }}
              >
                <EvolveIcon />
              </button>
              <button
                className="team-action-btn"
                onClick={() => openDeleteConfirmation(pokemon)}
                title="Delete"
                style={{ backgroundColor: 'var(--color-pokemon-primary)', color: 'white' }}
              >
                <RemoveIcon />
              </button>
            </>
          ) : (
            <>
              <button
                className="team-action-btn"
                onClick={() => openEditModal(pokemon)}
                title="Edit"
                style={{ backgroundColor: 'var(--color-pokemon-primary)', color: 'white' }}
              >
                <EditIcon />
              </button>
              <button
                className="team-action-btn"
                onClick={() => openEvolveModal(pokemon)}
                disabled={!canEvolve(pokemon)}
                title="Evolve"
                style={{ backgroundColor: 'var(--color-pokemon-primary)', color: 'white' }}
              >
                <EvolveIcon />
              </button>
              {section === 'party' ? (
                <button
                  className="team-action-btn"
                  onClick={() => handleSetStatus(pokemon, Status.STORED)}
                  title="Move to Storage"
                  style={{ backgroundColor: 'var(--color-pokemon-primary)', color: 'white' }}
                >
                  <SwapIcon />
                </button>
              ) : (
                <button
                  className="team-action-btn"
                  onClick={() => {
                    if (isPartyFull) {
                      openSwapModal(pokemon);
                    } else {
                      handleSetStatus(pokemon, Status.PARTY);
                    }
                  }}
                  title={isPartyFull ? 'Swap into Party' : 'Move to Party'}
                  style={{ backgroundColor: 'var(--color-pokemon-primary)', color: 'white' }}
                >
                  <SwapIcon />
                </button>
              )}
              <button
                className="team-action-btn"
                onClick={() => openFaintConfirmation(pokemon)}
                title="Mark Fainted"
                style={{ backgroundColor: 'var(--color-pokemon-primary)', color: 'white' }}
              >
                <RemoveIcon />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-light)',
        padding: '40px 20px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '24px',
      }}
    >
      {/* Header */}
      <div
        style={{
          width: '100%',
          maxWidth: '1300px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', flexWrap: 'wrap' }}>
          <h1
            style={{
              fontFamily: 'var(--font-pokemon)',
              fontSize: '1.2rem',
              color: 'var(--color-text-primary)',
              margin: 0,
              textTransform: 'uppercase',
            }}
          >
            Team
          </h1>
          <span
            style={{
              fontSize: '0.55rem',
              color: 'var(--color-text-secondary)',
              fontFamily: 'var(--font-pokemon)',
              letterSpacing: '0.5px',
            }}
          >
            PARTY {partyPokemon.length}/6 &middot; STORAGE {isLoadingStored ? '…' : storedPokemon.length} &middot;{' '}
            {formatGameName(currentGameFile.game_name).toUpperCase()}
          </span>
        </div>
        <button
          className="btn btn-outline"
          onClick={() => navigate(`/dashboard?gameFileId=${gameFileId}`)}
          style={{ fontSize: '0.8rem', padding: '8px 16px' }}
        >
          &larr; Dashboard
        </button>
      </div>

      {/* Main content */}
      <div
        style={{
          width: '100%',
          maxWidth: '1300px',
          display: 'flex',
          gap: '24px',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
        }}
      >
        {/* Left column - Pokemon list */}
        <div style={{ flex: '1 1 620px', minWidth: 0 }}>
          {/* Column headers */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto auto',
              gap: '16px',
              padding: '0 16px 8px',
              borderBottom: '1px solid var(--color-border)',
            }}
          >
            <span
              style={{
                fontSize: '0.5rem',
                fontFamily: 'var(--font-pokemon)',
                color: 'var(--color-text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              Pok&eacute;mon
            </span>
            <span
              style={{
                fontSize: '0.5rem',
                fontFamily: 'var(--font-pokemon)',
                color: 'var(--color-text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              Types
            </span>
            <span
              style={{
                fontSize: '0.5rem',
                fontFamily: 'var(--font-pokemon)',
                color: 'var(--color-text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '1px',
              }}
            >
              Actions
            </span>
          </div>

          {/* Party rows */}
          {isLoading ? (
            <p style={{ color: 'var(--color-text-secondary)', padding: '16px', fontSize: '0.85rem' }}>
              Loading team...
            </p>
          ) : partyPokemon.length === 0 ? (
            <p style={{ color: 'var(--color-text-secondary)', padding: '16px', fontSize: '0.85rem' }}>
              No Pokemon in your party yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
              {partyPokemon.map((pokemon) => renderPokemonRow(pokemon, 'party'))}
            </div>
          )}

          {/* Storage section */}
          <div
            style={{
              marginTop: '24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 0',
              borderTop: '1px solid var(--color-border)',
            }}
          >
            <span
              style={{
                fontSize: '0.55rem',
                fontFamily: 'var(--font-pokemon)',
                color: 'var(--color-text-secondary)',
              }}
            >
              Storage &middot; {isLoadingStored ? '…' : `${storedPokemon.length} available`}
            </span>
            <button
              className="btn btn-outline"
              onClick={() => setStorageOpen(!storageOpen)}
              style={{ fontSize: '0.7rem', padding: '6px 14px' }}
            >
              {storageOpen ? 'Close storage' : 'Open storage'}
            </button>
          </div>
          {storageOpen && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {isLoadingStored ? (
                <p style={{ color: 'var(--color-text-secondary)', padding: '16px', fontSize: '0.85rem' }}>
                  Loading storage...
                </p>
              ) : storedPokemon.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', padding: '16px', fontSize: '0.85rem' }}>
                  No Pokemon in storage.
                </p>
              ) : (
                <>
                  {visibleStorage.map((pokemon) => renderPokemonRow(pokemon, 'storage'))}
                  {hasMoreStorage && <div ref={setStorageSentinel} data-testid="storage-more" style={{ height: 1 }} />}
                </>
              )}
            </div>
          )}

          {/* Fainted section */}
          <div
            style={{
              marginTop: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 0',
              borderTop: '1px solid var(--color-border)',
            }}
          >
            <span
              style={{
                fontSize: '0.55rem',
                fontFamily: 'var(--font-pokemon)',
                color: 'var(--color-text-secondary)',
              }}
            >
              Fainted &middot; {isLoadingFainted ? '…' : faintedPokemon.length}
            </span>
            {(isLoadingFainted || faintedPokemon.length > 0) && (
              <button
                className="btn btn-outline"
                onClick={() => setFaintedOpen(!faintedOpen)}
                style={{ fontSize: '0.7rem', padding: '6px 14px' }}
              >
                {faintedOpen ? 'Close' : 'View fainted'}
              </button>
            )}
          </div>
          {faintedOpen && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {isLoadingFainted ? (
                <p style={{ color: 'var(--color-text-secondary)', padding: '16px', fontSize: '0.85rem' }}>
                  Loading fainted Pokemon...
                </p>
              ) : faintedPokemon.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', padding: '16px', fontSize: '0.85rem' }}>
                  No fainted Pokemon.
                </p>
              ) : (
                <>
                  {visibleFainted.map((pokemon) => renderPokemonRow(pokemon, 'fainted'))}
                  {hasMoreFainted && <div ref={setFaintedSentinel} data-testid="fainted-more" style={{ height: 1 }} />}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right sidebar - Synergy */}
        <div style={{ flex: '0 0 380px', width: '380px', position: 'sticky', top: '24px' }}>
          <TeamSynergySidebar
            isLoading={isLoadingSynergy}
            isError={isErrorSynergy}
            synergy={teamSynergy}
            partyPokemon={partyPokemon}
            gameName={currentGameFile?.game_name}
          />
        </div>
      </div>

      {/* Edit Modal */}
      {editingPokemon && (
        <div className="modal-overlay" onClick={closeEditModal}>
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '480px',
              padding: '24px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              style={{
                marginTop: 0,
                marginBottom: '16px',
                color: 'var(--color-text-primary)',
              }}
            >
              Edit {editingPokemon.nickname || capitalizeName(editingPokemon.name)}
            </h2>
            <div className="edit-tabs">
              <button className={`edit-tab ${editTab === 'general' ? 'active' : ''}`} onClick={() => setEditTab('general')}>General</button>
              <button className={`edit-tab ${editTab === 'ivs' ? 'active' : ''}`} onClick={() => setEditTab('ivs')}>{ivSystem === 'dv' ? 'DVs' : 'IVs'}</button>
              <button className={`edit-tab ${editTab === 'evs' ? 'active' : ''}`} onClick={() => setEditTab('evs')}>{evSystem === 'stat_exp' ? 'Stat Exp' : 'EVs'}</button>
              <button className={`edit-tab ${editTab === 'stats' ? 'active' : ''}`} onClick={() => setEditTab('stats')}>Stats</button>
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
            {editTab === 'general' && <form onSubmit={handleSaveEdit}>
              {editingPokemon.caught_on && (
                <div
                  style={{
                    marginBottom: '16px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--color-bg-light)',
                    fontSize: '0.8rem',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>Caught on: </span>
                  {editingPokemon.caught_on.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </div>
              )}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '16px',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <label
                    htmlFor="nickname"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    Nickname
                  </label>
                  <input
                    id="nickname"
                    className="input"
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value.slice(0, 15))}
                    maxLength={15}
                    style={{ width: '100%' }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="level"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    Level
                  </label>
                  <input
                    id="level"
                    className="input"
                    type="number"
                    value={levelInput}
                    onChange={(e) => setLevelInput(e.target.value)}
                    style={{
                      width: '100%',
                      borderColor:
                        (level < 1 || level > 100) && levelInput !== '' ? '#F87171' : undefined,
                      borderWidth:
                        (level < 1 || level > 100) && levelInput !== '' ? '2px' : undefined,
                    }}
                  />
                  {(level < 1 || level > 100) && levelInput !== '' && (
                    <p style={{ marginTop: '4px', fontSize: '0.75rem', color: '#F87171' }}>
                      Level must be between 1 and 100
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="status"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    Status
                  </label>
                  <select
                    id="status"
                    className="input"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StatusValue | '')}
                    style={{ width: '100%' }}
                  >
                    <option value={Status.PARTY}>Party</option>
                    <option value={Status.STORED}>Stored</option>
                    <option value={Status.FAINTED}>Fainted</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="nature"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    Nature
                  </label>
                  <select
                    id="nature"
                    className="input"
                    value={nature}
                    onChange={(e) => setNature(e.target.value as NatureValue | '')}
                    style={{ width: '100%' }}
                  >
                    <option value="">None</option>
                    {Object.values(Nature).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ability"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    Ability
                  </label>
                  {basePokemonInfo?.abilities && basePokemonInfo.abilities.length > 0 ? (
                    <select
                      id="ability"
                      className="input"
                      value={ability}
                      onChange={(e) => setAbility(e.target.value)}
                      style={{ width: '100%' }}
                    >
                      <option value="">None</option>
                      {basePokemonInfo.abilities.map((abil) => (
                        <option key={abil} value={abil}>
                          {abil}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="ability"
                      className="input"
                      type="text"
                      value={ability}
                      onChange={(e) => setAbility(e.target.value)}
                      placeholder="Enter ability"
                      style={{ width: '100%' }}
                    />
                  )}
                </div>
                {getGeneration(currentGameFile?.game_name ?? '') >= 2 && (
                  <div>
                    <label htmlFor="gender" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                      Gender
                    </label>
                    <select id="gender" className="input" value={gender} onChange={(e) => setGender(e.target.value)} style={{ width: '100%' }}>
                      <option value="">None</option>
                      <option value="m">Male</option>
                      <option value="f">Female</option>
                    </select>
                  </div>
                )}
                <div>
                  <label
                    htmlFor="held-item"
                    style={{
                      display: 'block',
                      marginBottom: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    Held Item
                  </label>
                  <ItemSearchInput
                    value={heldItem}
                    onChange={(slug) => setHeldItem(slug)}
                    placeholder="Search item..."
                    gameName={currentGameFile?.game_name}
                  />
                </div>
              </div>

              {/* Moves */}
              <div style={{ marginBottom: '16px' }}>
                <label
                  style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  Moves
                </label>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '8px',
                  }}
                >
                  {[0, 1, 2, 3].map((i) => (
                    <MoveSearchInput
                      key={i}
                      value={moves[i] ?? ''}
                      onChange={(slug) => {
                        const updated = [...moves];
                        updated[i] = slug;
                        setMoves(updated);
                      }}
                      generation={currentGameFile?.game_name ? getGeneration(currentGameFile.game_name) : 5}
                      gameName={currentGameFile?.game_name}
                      placeholder={`Move ${i + 1}`}
                      excludeNames={moves.filter((m, idx) => idx !== i && m)}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div
                  style={{
                    marginBottom: '12px',
                    padding: '10px',
                    backgroundColor: '#FEE2E2',
                    border: '1px solid #F87171',
                    borderRadius: '8px',
                    color: '#B91C1C',
                    fontSize: '0.85rem',
                  }}
                >
                  {error}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '8px',
                  marginTop: '8px',
                }}
              >
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeEditModal}
                  style={{ fontSize: '0.85rem', padding: '8px 14px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ fontSize: '0.85rem', padding: '8px 14px' }}
                >
                  Save
                </button>
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--color-border)',
                  marginTop: '16px',
                  paddingTop: '12px',
                }}
              >
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={() => {
                    closeEditModal();
                    openDeleteConfirmation(editingPokemon);
                  }}
                  style={{ fontSize: '0.8rem', padding: '6px 12px', width: '100%' }}
                >
                  Delete Pokemon
                </button>
              </div>
            </form>}
          </div>
        </div>
      )}

      {/* Evolve Modal */}
      {evolvingPokemon && (() => {
        const evolutionOptions = getEvolutionOptions(evolvingPokemon);

        return (
          <div className="modal-overlay">
            <div
              className="card"
              style={{
                width: '100%',
                maxWidth: '520px',
                padding: '24px',
              }}
            >
              <h2
                style={{
                  marginTop: 0,
                  marginBottom: '12px',
                  color: 'var(--color-text-primary)',
                }}
              >
                Evolve {evolvingPokemon.nickname || capitalizeName(evolvingPokemon.name)}?
              </h2>

              <p
                style={{
                  marginBottom: '16px',
                  fontSize: '0.9rem',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Select which evolution you want:
              </p>

              {evolutionOptions.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                  No evolution options available.
                </p>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    marginBottom: '16px',
                  }}
                >
                  {evolutionOptions.map((option, index) => {
                    const isSelected = selectedEvolution === option.species;
                    const isDisabled = !option.canEvolve;

                    return (
                      <EvolutionOptionButton
                        key={`${option.species}-${index}`}
                        species={option.species}
                        minLevel={option.minLevel}
                        canEvolve={option.canEvolve}
                        reason={option.reason}
                        isSelected={isSelected}
                        isDisabled={isDisabled}
                        onSelect={() => {
                          if (option.canEvolve) {
                            setSelectedEvolution(option.species);
                            setError(null);
                          }
                        }}
                      />
                    );
                  })}
                </div>
              )}

              {error && (
                <div
                  style={{
                    marginBottom: '12px',
                    padding: '10px',
                    backgroundColor: '#FEE2E2',
                    border: '1px solid #F87171',
                    borderRadius: '8px',
                    color: '#B91C1C',
                    fontSize: '0.85rem',
                  }}
                >
                  {error}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '8px',
                  marginTop: '8px',
                }}
              >
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeEvolveModal}
                  style={{ fontSize: '0.85rem', padding: '8px 14px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConfirmEvolve}
                  disabled={!selectedEvolution}
                  style={{ fontSize: '0.85rem', padding: '8px 14px' }}
                >
                  Evolve
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Swap Modal */}
      {swappingPokemon && (
        <div className="modal-overlay">
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '520px',
              padding: '24px',
            }}
          >
            <h2
              style={{
                marginTop: 0,
                marginBottom: '12px',
                color: 'var(--color-text-primary)',
              }}
            >
              Swap {swappingPokemon.nickname || capitalizeName(swappingPokemon.name)} into Party
            </h2>

            <p
              style={{
                marginBottom: '16px',
                fontSize: '0.9rem',
                color: 'var(--color-text-secondary)',
              }}
            >
              Your party is full. Select which Pokemon to swap out:
            </p>

            {partyPokemon.length === 0 ? (
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                No Pokemon in party to swap with.
              </p>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  marginBottom: '16px',
                  maxHeight: '400px',
                  overflowY: 'auto',
                }}
              >
                {partyPokemon.map((partyPoke) => {
                  const isSelected = selectedPartyPokemonForSwap === partyPoke.id;

                  return (
                    <button
                      key={partyPoke.id}
                      type="button"
                      onClick={() => {
                        setSelectedPartyPokemonForSwap(partyPoke.id);
                        setError(null);
                      }}
                      style={{
                        padding: '12px 16px',
                        borderRadius: '8px',
                        border: isSelected
                          ? '2px solid var(--color-pokemon-primary)'
                          : '1px solid var(--color-border)',
                        backgroundColor: isSelected
                          ? 'var(--color-bg-light)'
                          : 'var(--color-bg-card)',
                        color: 'var(--color-text-primary)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 150ms ease',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.borderColor = 'var(--color-border)';
                        }
                      }}
                    >
                      <div
                        style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '8px',
                          backgroundColor: 'var(--color-bg-light)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                          flexShrink: 0,
                        }}
                      >
                        <img
                          src={getPokemonSpritePath(partyPoke.name)}
                          alt={partyPoke.nickname || partyPoke.name}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                            imageRendering: 'pixelated',
                          }}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>

                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: '0.95rem',
                          }}
                        >
                          {partyPoke.nickname || capitalizeName(partyPoke.name)}
                        </div>
                        <div
                          style={{
                            fontSize: '0.8rem',
                            color: 'var(--color-text-secondary)',
                            marginTop: '2px',
                          }}
                        >
                          Lv. {partyPoke.level}
                        </div>
                      </div>

                      {isSelected && (
                        <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>&#10003;</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {error && (
              <div
                style={{
                  marginBottom: '12px',
                  padding: '10px',
                  backgroundColor: '#FEE2E2',
                  border: '1px solid #F87171',
                  borderRadius: '8px',
                  color: '#B91C1C',
                  fontSize: '0.85rem',
                }}
              >
                {error}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
                marginTop: '8px',
              }}
            >
              <button
                type="button"
                className="btn btn-outline"
                onClick={closeSwapModal}
                style={{ fontSize: '0.85rem', padding: '8px 14px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmSwap}
                disabled={!selectedPartyPokemonForSwap}
                style={{ fontSize: '0.85rem', padding: '8px 14px' }}
              >
                Swap
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mark Fainted Confirmation Modal */}
      {faintingPokemon && (
        <div className="modal-overlay">
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '420px',
              padding: '24px',
            }}
          >
            <h2
              style={{
                marginTop: 0,
                marginBottom: '12px',
                color: 'var(--color-text-primary)',
              }}
            >
              Mark {faintingPokemon.nickname || capitalizeName(faintingPokemon.name)} as Fainted?
            </h2>

            <p
              style={{
                marginBottom: '16px',
                fontSize: '0.9rem',
                color: 'var(--color-text-secondary)',
              }}
            >
              Are you sure? This will mark your Pokemon as fainted and move them out of your party.
            </p>

            {error && (
              <div
                style={{
                  marginBottom: '12px',
                  padding: '10px',
                  backgroundColor: '#FEE2E2',
                  border: '1px solid #F87171',
                  borderRadius: '8px',
                  color: '#B91C1C',
                  fontSize: '0.85rem',
                }}
              >
                {error}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
                marginTop: '8px',
              }}
            >
              <button
                type="button"
                className="btn btn-outline"
                onClick={closeFaintConfirmation}
                style={{ fontSize: '0.85rem', padding: '8px 14px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmFaint}
                style={{ fontSize: '0.85rem', padding: '8px 14px' }}
              >
                Mark Fainted
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingPokemon && (
        <div className="modal-overlay">
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '420px',
              padding: '24px',
            }}
          >
            <h2
              style={{
                marginTop: 0,
                marginBottom: '12px',
                color: 'var(--color-text-primary)',
              }}
            >
              Delete {deletingPokemon.nickname || capitalizeName(deletingPokemon.name)}?
            </h2>

            <p
              style={{
                marginBottom: '16px',
                fontSize: '0.9rem',
                color: 'var(--color-text-secondary)',
              }}
            >
              Are you sure? This will permanently delete this Pokemon from your team. This action cannot be undone.
            </p>

            {error && (
              <div
                style={{
                  marginBottom: '12px',
                  padding: '10px',
                  backgroundColor: '#FEE2E2',
                  border: '1px solid #F87171',
                  borderRadius: '8px',
                  color: '#B91C1C',
                  fontSize: '0.85rem',
                }}
              >
                {error}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
                marginTop: '8px',
              }}
            >
              <button
                type="button"
                className="btn btn-outline"
                onClick={closeDeleteConfirmation}
                style={{ fontSize: '0.85rem', padding: '8px 14px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDelete}
                style={{ fontSize: '0.85rem', padding: '8px 14px' }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const EvolutionOptionButton = ({
  species,
  minLevel,
  canEvolve,
  reason,
  isSelected,
  isDisabled,
  onSelect,
}: {
  species: string;
  minLevel: number | null;
  canEvolve: boolean;
  reason?: string;
  isSelected: boolean;
  isDisabled: boolean;
  onSelect: () => void;
}) => {
  const { data: pokemonInfo, isLoading } = usePokemonInfoByName(species);

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={isDisabled}
      style={{
        padding: '12px 16px',
        borderRadius: '8px',
        border: isSelected
          ? '2px solid var(--color-pokemon-primary)'
          : '1px solid var(--color-border)',
        backgroundColor: isSelected
          ? 'var(--color-bg-light)'
          : isDisabled
          ? 'var(--color-bg-card)'
          : 'var(--color-bg-light)',
        color: isDisabled
          ? 'var(--color-text-secondary)'
          : 'var(--color-text-primary)',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        textAlign: 'left',
        opacity: isDisabled ? 0.5 : 1,
        transition: 'all 150ms ease',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
      }}
      onMouseEnter={(e) => {
        if (!isDisabled) {
          e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
        }
      }}
      onMouseLeave={(e) => {
        if (!isDisabled && !isSelected) {
          e.currentTarget.style.borderColor = 'var(--color-border)';
        }
      }}
    >
      <div
        style={{
          width: '48px',
          height: '48px',
          borderRadius: '8px',
          backgroundColor: 'var(--color-bg-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {isLoading ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.7rem',
              color: 'var(--color-text-secondary)',
            }}
          >
            ...
          </div>
        ) : pokemonInfo?.name ? (
          <img
            src={getPokemonSpritePath(pokemonInfo.name)}
            alt={species}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              imageRendering: 'pixelated',
            }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : null}
      </div>

      <div style={{ flex: 1 }}>
        <div
          style={{
            fontWeight: 600,
            fontSize: '0.95rem',
            textTransform: 'capitalize',
          }}
        >
          {species.split('-').map(word =>
            word.charAt(0).toUpperCase() + word.slice(1)
          ).join('-')}
        </div>
        {minLevel !== null && (
          <div
            style={{
              fontSize: '0.8rem',
              color: 'var(--color-text-secondary)',
              marginTop: '2px',
            }}
          >
            {canEvolve
              ? `Level ${minLevel} required`
              : reason || `Requires level ${minLevel}`}
          </div>
        )}
      </div>

      {isSelected && (
        <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>&#10003;</span>
      )}
    </button>
  );
};
