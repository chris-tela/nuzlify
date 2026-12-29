import { useState, useRef, useEffect } from 'react';
import { useSearchPokemon, usePokemonInfoByName } from '@nuzlify/shared/hooks/usePokemon';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { resolveTypes } from '@nuzlify/shared/utils/typeUtils';
import { Nature, Status, type NatureValue, type StatusValue } from '@nuzlify/shared/types/enums';
import type { BasePokemon } from '@nuzlify/shared/types';
import type { Pokemon } from '@nuzlify/shared/types/pokemon';
import IVCalculatorTab from './IVCalculatorTab';
import EVCalculatorTab from './EVCalculatorTab';
import { getErrorDetail } from '@nuzlify/shared/utils/errorHandler';

interface AddPokemonResult {
  pokemonInfo: BasePokemon;
  nickname: string | null;
  level: number;
  nature: string | null;
  ability: string | null;
  gender: string | null;
  status: string;
}

interface AddPokemonModalProps {
  onClose: () => void;
  onAdd: (result: AddPokemonResult) => Promise<Pokemon | null | void>;
  generation?: number | null;
  showStatus?: boolean;
  gameFileId?: number | null;
}

export function AddPokemonModal({
  onClose,
  onAdd,
  generation = null,
  showStatus = true,
  gameFileId = null,
}: AddPokemonModalProps) {
  const [pokemonNameInput, setPokemonNameInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const [nickname, setNickname] = useState('');
  const [levelInput, setLevelInput] = useState('5');
  const [nature, setNature] = useState<NatureValue | ''>('');
  const [ability, setAbility] = useState('');
  const [gender, setGender] = useState('');
  const [status, setStatus] = useState<StatusValue | ''>(Status.PARTY);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Phase 2: after pokemon is created, stay open for IV/EV entry
  const [createdPokemon, setCreatedPokemon] = useState<Pokemon | null>(null);
  const [ivEvTab, setIvEvTab] = useState<'ivs' | 'evs'>('ivs');

  const pokemonInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const isClickingSuggestionRef = useRef(false);

  const level = parseInt(levelInput, 10) || 0;
  const searchQuery = pokemonNameInput.trim().length >= 1 ? pokemonNameInput.trim() : null;
  const { data: searchResults = [], isLoading: isSearching } = useSearchPokemon(searchQuery, 10);

  const exactPokemonName = pokemonNameInput.trim().toLowerCase();
  const hasExactMatch = searchResults.some(p => p.name.toLowerCase() === exactPokemonName);
  const { data: pokemonInfo } = usePokemonInfoByName(
    exactPokemonName && (hasExactMatch || exactPokemonName.length > 3) ? exactPokemonName : null
  );

  const ivSystem: 'iv' | 'dv' = (generation ?? 3) <= 2 ? 'dv' : 'iv';
  const evSystem: 'ev' | 'stat_exp' = (generation ?? 3) <= 2 ? 'stat_exp' : 'ev';

  const selectPokemon = (pokemon: BasePokemon) => {
    isClickingSuggestionRef.current = true;
    setPokemonNameInput(pokemon.name);
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
    setError(null);
    if (pokemon.abilities?.length > 0) {
      setAbility(pokemon.abilities[0]);
    }
    setTimeout(() => { isClickingSuggestionRef.current = false; }, 300);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => Math.min(prev + 1, searchResults.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => prev > 0 ? prev - 1 : -1);
    } else if (e.key === 'Enter' && selectedSuggestionIndex >= 0) {
      e.preventDefault();
      selectPokemon(searchResults[selectedSuggestionIndex]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setSelectedSuggestionIndex(-1);
    }
  };

  // Escape closes the IV/EV step. Phase 1 is left alone on purpose — a stray
  // Escape there would discard a half-typed add form.
  useEffect(() => {
    if (!createdPokemon) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [createdPokemon, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pokemonNameInput.trim()) {
      setError('Please enter a Pokemon name');
      return;
    }
    if (!pokemonInfo?.poke_id) {
      setError('Pokemon not found. Please check the name and try again.');
      return;
    }
    if (level < 1 || level > 100) {
      setError('Level must be between 1 and 100');
      return;
    }
    try {
      setError(null);
      setSubmitting(true);
      const result = await onAdd({
        pokemonInfo,
        nickname: nickname.trim() || null,
        level,
        nature: nature || null,
        ability: ability.trim() || null,
        gender: gender || null,
        status: status || Status.PARTY,
      });
      // If we got back a real DB pokemon and have a gameFileId, stay open for IV/EV entry
      if (result && (result as Pokemon).id > 0 && gameFileId) {
        setCreatedPokemon(result as Pokemon);
        setIvEvTab('ivs');
        setSubmitting(false);
      } else {
        onClose();
      }
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to add Pokemon');
      setSubmitting(false);
    }
  };

  // Phase 2: IV/EV entry after pokemon has been created
  if (createdPokemon && gameFileId) {
    const displayName = createdPokemon.nickname || createdPokemon.name;
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="card" style={{ width: '100%', maxWidth: '480px', padding: '24px', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
          <h2 style={{ marginTop: 0, marginBottom: '16px', color: 'var(--color-text-primary)' }}>
            {displayName.charAt(0).toUpperCase() + displayName.slice(1)}
          </h2>
          <div className="edit-tabs">
            <button className={`edit-tab ${ivEvTab === 'ivs' ? 'active' : ''}`} onClick={() => setIvEvTab('ivs')}>
              {ivSystem === 'dv' ? 'DVs' : 'IVs'}
            </button>
            <button className={`edit-tab ${ivEvTab === 'evs' ? 'active' : ''}`} onClick={() => setIvEvTab('evs')}>
              {evSystem === 'stat_exp' ? 'Stat Exp' : 'EVs'}
            </button>
          </div>
          {ivEvTab === 'ivs' && (
            <IVCalculatorTab pokemon={createdPokemon} gameFileId={gameFileId} system={ivSystem} onClose={onClose} />
          )}
          {ivEvTab === 'evs' && (
            <EVCalculatorTab pokemon={createdPokemon} gameFileId={gameFileId} system={evSystem} onClose={onClose} />
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
            <button className="btn btn-outline" onClick={onClose} style={{ fontSize: '0.85rem', padding: '8px 14px' }}>
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Phase 1: Normal add form
  return (
    <div className="modal-overlay">
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '520px',
          padding: '24px',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        <h2 style={{ marginTop: 0, marginBottom: '16px', color: 'var(--color-text-primary)' }}>
          Add Pokemon
        </h2>
        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '16px' }}>

            {/* Pokemon Name */}
            <div style={{ position: 'relative' }}>
              <label htmlFor="ap-name" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                Pokemon Name *
              </label>
              <input
                ref={pokemonInputRef}
                id="ap-name"
                className="input"
                type="text"
                value={pokemonNameInput}
                onChange={(e) => {
                  setPokemonNameInput(e.target.value);
                  setShowSuggestions(true);
                  setSelectedSuggestionIndex(-1);
                  setError(null);
                }}
                onFocus={() => {
                  if (searchQuery && searchQuery.length >= 1) setShowSuggestions(true);
                }}
                onBlur={() => {
                  setTimeout(() => {
                    if (!isClickingSuggestionRef.current) setShowSuggestions(false);
                  }, 200);
                }}
                onKeyDown={handleKeyDown}
                style={{ width: '100%' }}
                placeholder="e.g., Pikachu"
                required
                autoComplete="off"
              />

              {showSuggestions && searchQuery && searchQuery.length >= 1 && (
                <div
                  ref={suggestionsRef}
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    marginTop: '4px',
                    backgroundColor: 'var(--color-bg-card)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    maxHeight: '200px',
                    overflowY: 'auto',
                    zIndex: 1000,
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    isClickingSuggestionRef.current = true;
                  }}
                >
                  {isSearching ? (
                    <div style={{ padding: '12px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>
                      Searching...
                    </div>
                  ) : searchResults.length > 0 ? (
                    searchResults.map((pokemon, index) => (
                      <div
                        key={pokemon.poke_id}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          selectPokemon(pokemon);
                        }}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          isClickingSuggestionRef.current = true;
                        }}
                        style={{
                          padding: '10px 12px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          backgroundColor: selectedSuggestionIndex === index ? 'var(--color-pokemon-primary)' : 'transparent',
                          color: selectedSuggestionIndex === index ? 'white' : 'var(--color-text-primary)',
                          transition: 'background-color 150ms ease',
                        }}
                        onMouseEnter={() => setSelectedSuggestionIndex(index)}
                      >
                        <img
                          src={getPokemonSpritePath(pokemon.name)}
                          alt={pokemon.name}
                          style={{ width: '56px', height: '56px', objectFit: 'contain', imageRendering: 'pixelated' }}
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                        <div>
                          <div style={{ fontWeight: 600, textTransform: 'capitalize', fontSize: '0.9rem' }}>
                            {pokemon.name}
                          </div>
                          {resolveTypes(pokemon, generation).length > 0 && (
                            <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>
                              {resolveTypes(pokemon, generation).join(', ')}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ padding: '12px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>
                      No Pokemon found
                    </div>
                  )}
                </div>
              )}

              {pokemonInfo && !showSuggestions && (
                <div style={{
                  marginTop: '8px',
                  padding: '8px',
                  backgroundColor: 'var(--color-bg-light)',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                }}>
                  <img
                    src={getPokemonSpritePath(pokemonInfo.name)}
                    alt={pokemonInfo.name}
                    style={{ width: '64px', height: '64px', objectFit: 'contain', imageRendering: 'pixelated' }}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                  <div>
                    <div style={{ fontWeight: 600, textTransform: 'capitalize' }}>{pokemonInfo.name}</div>
                    {resolveTypes(pokemonInfo, generation).length > 0 && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                        {resolveTypes(pokemonInfo, generation).join(', ')}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Nickname */}
            <div>
              <label htmlFor="ap-nickname" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                Nickname
              </label>
              <input
                id="ap-nickname"
                className="input"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                style={{ width: '100%' }}
                placeholder="Optional"
              />
            </div>

            {/* Level */}
            <div>
              <label htmlFor="ap-level" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                Level *
              </label>
              <input
                id="ap-level"
                className="input"
                type="number"
                value={levelInput}
                onChange={(e) => setLevelInput(e.target.value)}
                style={{
                  width: '100%',
                  borderColor: (level < 1 || level > 100) && levelInput !== '' ? '#F87171' : undefined,
                  borderWidth: (level < 1 || level > 100) && levelInput !== '' ? '2px' : undefined,
                }}
                min="1"
                max="100"
                required
              />
              {(level < 1 || level > 100) && levelInput !== '' && (
                <p style={{ marginTop: '4px', fontSize: '0.75rem', color: '#F87171' }}>
                  Level must be between 1 and 100
                </p>
              )}
            </div>

            {/* Nature */}
            <div>
              <label htmlFor="ap-nature" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                Nature
              </label>
              <select
                id="ap-nature"
                className="input"
                value={nature}
                onChange={(e) => setNature(e.target.value as NatureValue | '')}
                style={{ width: '100%' }}
              >
                <option value="">None</option>
                {Object.values(Nature).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            {/* Ability */}
            <div>
              <label htmlFor="ap-ability" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                Ability
              </label>
              {pokemonInfo?.abilities && pokemonInfo.abilities.length > 0 ? (
                <select
                  id="ap-ability"
                  className="input"
                  value={ability}
                  onChange={(e) => setAbility(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="">None</option>
                  {pokemonInfo.abilities.map((abil) => (
                    <option key={abil} value={abil}>{abil}</option>
                  ))}
                </select>
              ) : (
                <input
                  id="ap-ability"
                  className="input"
                  type="text"
                  value={ability}
                  onChange={(e) => setAbility(e.target.value)}
                  placeholder="Enter ability"
                  style={{ width: '100%' }}
                />
              )}
            </div>

            {/* Gender */}
            <div>
              <label htmlFor="ap-gender" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                Gender
              </label>
              <select
                id="ap-gender"
                className="input"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                style={{ width: '100%' }}
              >
                <option value="">None</option>
                <option value="m">Male</option>
                <option value="f">Female</option>
              </select>
            </div>

            {/* Status (optional) */}
            {showStatus && (
              <div>
                <label htmlFor="ap-status" style={{ display: 'block', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                  Status
                </label>
                <select
                  id="ap-status"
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
            )}
          </div>

          {error && (
            <div style={{
              marginBottom: '12px',
              padding: '10px',
              backgroundColor: '#FEE2E2',
              border: '1px solid #F87171',
              borderRadius: '8px',
              color: '#B91C1C',
              fontSize: '0.85rem',
            }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
              style={{ fontSize: '0.85rem', padding: '8px 14px' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ fontSize: '0.85rem', padding: '8px 14px' }}
            >
              {submitting ? 'Adding...' : 'Add Pokemon'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
