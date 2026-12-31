import { Nature, Status, type NatureValue, type StatusValue } from '../../types/enums';
import { getPokemonSpritePath } from '../../utils/pokemonSprites';
import { resolveTypes } from '../../utils/typeUtils';
import type { CatchFlowState } from './useCatchFlow';

/** The Log Encounter form. Internal to useCatchFlow. */
export function CatchModal({ s }: { s: CatchFlowState }) {
  const { ability, catchMode, effectiveCatchMode, encounters, error, gender, getMinLevelForPokemon, handleCloseCatchModal, handleSearchKeyDown, handleSubmitCatch, submitting, hasRouteEncounters, isClickingSuggestionRef, isSearching, level, levelInput, nature, nickname, pokemonInfo, pokemonSearchInput, pokemonSearchQuery, routeEncounters, searchResults, selectSearchPokemon, selectedPokemonName, selectedRoute, selectedSuggestionIndex, setAbility, setError, setGender, setLevelInput, setNature, setNickname, setPokemonSearchInput, setSelectedPokemonName, setSelectedSuggestionIndex, setShowSuggestions, setStatus, showCatchModal, showSuggestions, status, switchCatchMode, ownedPokemonNames, generation } = s;
  return (
    <>
    {/* Log Encounter Modal */}
    {showCatchModal && selectedRoute && (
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
          <h2
            style={{
              marginTop: 0,
              marginBottom: '16px',
              color: 'var(--color-text-primary)',
            }}
          >
            Log Encounter - {selectedRoute}
          </h2>
          <form onSubmit={handleSubmitCatch}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                marginBottom: '16px',
              }}
            >
              {/* Pokemon Selection */}
              <div style={{ position: 'relative' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '8px',
                    marginBottom: '4px',
                    flexWrap: 'wrap',
                  }}
                >
                  <label
                    htmlFor="pokemon"
                    style={{ fontSize: '0.8rem', fontWeight: 600 }}
                  >
                    Pokemon *
                  </label>
                  {hasRouteEncounters && (
                    <button
                      type="button"
                      onClick={() => switchCatchMode(catchMode === 'route' ? 'any' : 'route')}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: 'var(--color-pokemon-primary)',
                        cursor: 'pointer',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                      }}
                    >
                      {catchMode === 'route'
                        ? 'Catch a Pokémon not on this route →'
                        : '← Back to route encounters'}
                    </button>
                  )}
                </div>

                {effectiveCatchMode === 'route' ? (
                  <select
                    id="pokemon"
                    className="input"
                    value={selectedPokemonName}
                    onChange={(e) => {
                      const pokemonName = e.target.value;
                      setSelectedPokemonName(pokemonName);
                      setError(null);

                      // Set level to min level when Pokemon is selected
                      if (pokemonName && routeEncounters?.data) {
                        const minLevel = getMinLevelForPokemon(pokemonName);
                        if (minLevel !== null) {
                          setLevelInput(String(minLevel || 1));
                        }
                      }
                    }}
                    style={{ width: '100%' }}
                    required
                  >
                    <option value="">Select a Pokemon</option>
                    {encounters.map((encounter) => {
                      const isOwned = ownedPokemonNames.has(encounter.pokemon.toLowerCase());
                      const isSpecial = encounter.methods?.every((m) => m.special);
                      return (
                        <option
                          key={encounter.pokemon}
                          value={encounter.pokemon}
                          disabled={isOwned}
                          style={isOwned ? { color: '#999', fontStyle: 'italic' } : {}}
                        >
                          {encounter.pokemon.charAt(0).toUpperCase() + encounter.pokemon.slice(1)}
                          {/* Raid dens list no level */}
                          {encounter.minLevel > 0
                            ? ` (Lv. ${encounter.minLevel}${encounter.maxLevel !== encounter.minLevel ? `-${encounter.maxLevel}` : ''})`
                            : ''}
                          {isSpecial ? ' [Special]' : ''}
                          {isOwned ? ' - Already Owned' : ''}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <>
                    <input
                      id="pokemon"
                      className="input"
                      type="text"
                      value={pokemonSearchInput}
                      onChange={(e) => {
                        setPokemonSearchInput(e.target.value);
                        setSelectedPokemonName('');
                        setShowSuggestions(true);
                        setSelectedSuggestionIndex(-1);
                        setError(null);
                      }}
                      onFocus={() => {
                        if (pokemonSearchQuery) setShowSuggestions(true);
                      }}
                      onBlur={() => {
                        setTimeout(() => {
                          if (!isClickingSuggestionRef.current) setShowSuggestions(false);
                        }, 200);
                      }}
                      onKeyDown={handleSearchKeyDown}
                      style={{ width: '100%' }}
                      placeholder="Search any Pokémon, e.g. Pikachu"
                      autoComplete="off"
                    />

                    {showSuggestions && pokemonSearchQuery && (
                      <div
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
                        onMouseDown={() => {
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
                                selectSearchPokemon(pokemon);
                              }}
                              onMouseDown={() => {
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
                                style={{ width: '48px', height: '48px', objectFit: 'contain', imageRendering: 'pixelated' }}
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
                            No Pokémon found
                          </div>
                        )}
                      </div>
                    )}

                    <p style={{ marginTop: '6px', fontSize: '0.72rem', color: 'var(--color-text-secondary)' }}>
                      This Pokémon will be logged as caught on {selectedRoute}.
                    </p>
                  </>
                )}
              </div>

              {/* Nickname */}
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
                  onChange={(e) => setNickname(e.target.value)}
                  style={{ width: '100%' }}
                  placeholder="Optional"
                />
              </div>

              {/* Level */}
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
                  Level *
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

              {/* Ability */}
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
                {pokemonInfo?.abilities && pokemonInfo.abilities.length > 0 ? (
                  <select
                    id="ability"
                    className="input"
                    value={ability}
                    onChange={(e) => setAbility(e.target.value)}
                    style={{ width: '100%' }}
                  >
                    <option value="">None</option>
                    {pokemonInfo.abilities.map((abil) => (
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

              {/* Gender */}
              <div>
                <label
                  htmlFor="gender"
                  style={{
                    display: 'block',
                    marginBottom: '4px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  Gender
                </label>
                <select
                  id="gender"
                  className="input"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="">None</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>

              {/* Status */}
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
                justifyContent: 'flex-end',
                gap: '8px',
                marginTop: '8px',
              }}
            >
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleCloseCatchModal}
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
                Add Pokemon
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

    </>
  );
}
