import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { importanceOptions as buildImportanceOptions, matchesImportance, normalizeImportanceReason } from '../utils/trainerImportance';
import type { CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGameFile } from '../hooks/useGameFile';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useTrainersByGame } from '../hooks/useTrainers';
import { dataErrorMessage } from '../services/rateLimit';
import { usePartyPokemon } from '../hooks/usePokemon';
import { useGymProgress, useVersionGyms } from '../hooks/useGyms';
import { TrainerCard } from '../components/TrainerCard';
import { buildGymCheckpoints, checkpointForBadges, trainersAfterGym } from '../utils/postGymFilter';
import { buildTrialCheckpoints, isAlolaGame } from '../utils/alolaTrials';
import {
  buildPokemonOptions,
  findPokemonOption,
  suggestPokemonOptions,
  trainersWithPokemon,
} from '../utils/pokemonFilter';
import type { Trainer } from '../types/trainer';
import { useKeyChange } from '../hooks/useKeyChange';
import { difficultiesFor, romhackFor } from '../utils/romhackMeta';
import { ScaledLevelSwitch } from '../components/ScaledLevelSwitch';
import { useScaledLevels } from '../hooks/useScaledLevels';
import { hasScaledLevels, scaleTrainer } from '../utils/scaledLevels';

const TRAINERS_PER_PAGE = 20;
type ScopeMode = 'all' | 'important';
const ALL_IMPORTANCE_FILTER = '__all__';
const ALL_GYMS_FILTER = '__all__';

export const TrainersPage = () => {
  useDocumentTitle('Trainer Scouting - Nuzlocke Tracker | Nuzlify');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentGameFile } = useGameFile();

  const gameName = currentGameFile?.game_name ?? searchParams.get('gameName') ?? null;
  const gameFileId = currentGameFile?.id ?? null;
  const starter: string | undefined =
    currentGameFile?.starter_selected ?? searchParams.get('starter') ?? undefined;

  const availableDifficulties = useMemo(() => difficultiesFor(gameName), [gameName]);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | undefined>(undefined);
  // Links in from the gyms page carry the difficulty the user was viewing, so
  // the scouted trainer matches that tier. Validated against the known options
  // so a hand-edited URL can't produce a query for a tier that doesn't exist.
  const difficultyFromParams = searchParams.get('difficulty')?.trim();
  const validDifficultyFromParams =
    difficultyFromParams && availableDifficulties?.includes(difficultyFromParams)
      ? difficultyFromParams
      : undefined;
  const activeDifficulty = availableDifficulties
    ? (selectedDifficulty ?? validDifficultyFromParams ?? availableDifficulties[0])
    : undefined;

  useEffect(() => {
    if (gameName == null) {
      navigate('/dashboard', { replace: true });
    }
  }, [gameName, navigate]);

  const { data: allTrainers = [], isLoading: isLoadingAll, isError: isTrainersError, error: trainersError } = useTrainersByGame(gameName, activeDifficulty);
  const { data: partyPokemon = [], isLoading: isLoadingParty } = usePartyPokemon(gameFileId);
  const scaled = useMemo(() => hasScaledLevels(allTrainers), [allTrainers]);
  const { basis, setBasis, teamLevel, highest } = useScaledLevels(partyPokemon);
  const { data: versionGyms = [] } = useVersionGyms(gameName, activeDifficulty);
  const { data: gymProgress } = useGymProgress(gameFileId);
  const searchTermFromParams = searchParams.get('search')?.trim() ?? '';
  const locationFilterFromParams = searchParams.get('location')?.trim() ?? '';
  const pokemonFilterFromParams = searchParams.get('pokemon')?.trim() ?? '';
  const importanceFromParams = searchParams.get('sortBy');
  const scopeFromParamsRaw = searchParams.get('scope');
  const scopeFromParams: ScopeMode = scopeFromParamsRaw === 'important' ? 'important' : 'all';
  const normalizedImportanceFromParams = importanceFromParams?.trim()
    ? normalizeImportanceReason(importanceFromParams)
    : ALL_IMPORTANCE_FILTER;
  const postGymFromParams = Number.parseInt(searchParams.get('postGym') ?? '', 10);
  const normalizedPostGymFromParams = Number.isFinite(postGymFromParams)
    ? postGymFromParams
    : null;
  const [searchTerm, setSearchTerm] = useState(searchTermFromParams);
  const [locationFilter, setLocationFilter] = useState(locationFilterFromParams);
  const [pokemonFilter, setPokemonFilter] = useState(pokemonFilterFromParams);
  const [importanceFilter, setImportanceFilter] = useState<string>(normalizedImportanceFromParams);
  const [scopeMode, setScopeMode] = useState<ScopeMode>(scopeFromParams);
  // undefined until the user picks a progress option (or a ?postGym= link
  // sets one); until then the game file's badges decide.
  const [chosenPostGym, setChosenPostGym] = useState<number | null | undefined>(
    normalizedPostGymFromParams ?? undefined
  );
  const [displayedTrainerCount, setDisplayedTrainerCount] = useState(TRAINERS_PER_PAGE);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );
  const lastScrollY = useRef(0);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleScroll = useCallback(() => {
    const currentY = window.scrollY;
    if (currentY > lastScrollY.current && currentY > 80) {
      setHeaderVisible(false);
    } else {
      setHeaderVisible(true);
    }
    lastScrollY.current = currentY;
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  // Navigating to new query params (e.g. a link from another page) replaces the filters.
  const paramsKey = JSON.stringify([
    searchTermFromParams,
    locationFilterFromParams,
    pokemonFilterFromParams,
    normalizedImportanceFromParams,
    scopeFromParams,
    normalizedPostGymFromParams,
  ]);
  if (useKeyChange(paramsKey)) {
    setSearchTerm(searchTermFromParams);
    setLocationFilter(locationFilterFromParams);
    setPokemonFilter(pokemonFilterFromParams);
    setImportanceFilter(normalizedImportanceFromParams);
    setScopeMode(scopeFromParams);
    setChosenPostGym(normalizedPostGymFromParams ?? undefined);
    setDisplayedTrainerCount(TRAINERS_PER_PAGE);
  }

  const sortedTrainers = useMemo(() => {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const trainers = [...allTrainers];
    trainers.sort((a, b) => {
      const orderDiff = a.battle_order - b.battle_order;
      if (orderDiff !== 0) {
        return orderDiff;
      }

      const trainerDiff = collator.compare(a.trainer_name, b.trainer_name);
      if (trainerDiff !== 0) {
        return trainerDiff;
      }

      return collator.compare(a.location || 'Unknown', b.location || 'Unknown');
    });
    return trainers;
  }, [allTrainers]);

  // Alola has no gyms: its progress runs through the island challenge's trials
  // and grand trials, read straight off the trainer list.
  const gymCheckpoints = useMemo(
    () =>
      gameName != null && isAlolaGame(gameName)
        ? buildTrialCheckpoints(gameName, sortedTrainers)
        : buildGymCheckpoints(versionGyms, sortedTrainers),
    [gameName, versionGyms, sortedTrainers]
  );

  // With 2 badges, start at "After Gym 2". Alola has no gym rows, so no
  // badges, so this stays null there.
  const badgePostGym = useMemo(
    () => checkpointForBadges(gymCheckpoints, (gymProgress ?? []).map((g) => g.gym_number)),
    [gymCheckpoints, gymProgress]
  );
  const postGymFilter = chosenPostGym !== undefined ? chosenPostGym : badgePostGym;
  const postGymFromBadges = chosenPostGym === undefined && badgePostGym != null;

  const importanceOptions = useMemo(() => buildImportanceOptions(sortedTrainers), [sortedTrainers]);

  // Every filter except the Pokemon one, so the species counts describe the
  // trainers the other filters leave on screen.
  const trainersBeforePokemonFilter = useMemo(() => {
    const afterGym = trainersAfterGym(sortedTrainers, gymCheckpoints, postGymFilter);
    const scoped =
      scopeMode === 'important'
        ? afterGym.filter((trainer) => trainer.is_important)
        : afterGym;
    const byImportance =
      importanceFilter === ALL_IMPORTANCE_FILTER
        ? scoped
        : scoped.filter((trainer) => matchesImportance(trainer, importanceFilter));

    const locQuery = locationFilter.trim().toLowerCase();
    const byLocation = locQuery
      ? byImportance.filter((trainer) =>
          (trainer.location || '').toLowerCase().includes(locQuery)
        )
      : byImportance;

    const query = searchTerm.trim().toLowerCase();
    if (!query) {
      return byLocation;
    }

    return byLocation.filter((trainer) => trainer.trainer_name.toLowerCase().includes(query));
  }, [scopeMode, sortedTrainers, searchTerm, locationFilter, importanceFilter, gymCheckpoints, postGymFilter]);

  const pokemonOptions = useMemo(
    () => buildPokemonOptions(trainersBeforePokemonFilter),
    [trainersBeforePokemonFilter]
  );

  const activePokemonOption = useMemo(
    () => findPokemonOption(pokemonOptions, pokemonFilter),
    [pokemonOptions, pokemonFilter]
  );

  const pokemonSuggestions = useMemo(
    () => suggestPokemonOptions(pokemonOptions, pokemonFilter),
    [pokemonOptions, pokemonFilter]
  );

  const visibleTrainers = useMemo(
    () => trainersWithPokemon(trainersBeforePokemonFilter, pokemonOptions, pokemonFilter),
    [trainersBeforePokemonFilter, pokemonOptions, pokemonFilter]
  );

  const activeGymCheckpoint = useMemo(
    () => gymCheckpoints.find((c) => c.gymNumber === postGymFilter) ?? null,
    [gymCheckpoints, postGymFilter]
  );

  const resultSummary = useMemo(() => {
    const count = visibleTrainers.length;
    const pokemonQuery = pokemonFilter.trim();
    const pokemonName = pokemonQuery
      ? (activePokemonOption?.label ?? `a Pokémon matching "${pokemonQuery}"`)
      : null;
    const noun = `trainer${count === 1 ? '' : 's'}`;
    const fromBadges =
      activeGymCheckpoint != null && postGymFromBadges
        ? ' Picked from your badges.'
        : '';

    if (activeGymCheckpoint && pokemonName) {
      return `Showing the ${count} ${noun} after ${activeGymCheckpoint.label} that ${count === 1 ? 'uses' : 'use'} ${pokemonName}.${fromBadges}`;
    }
    if (activeGymCheckpoint) {
      return `Showing the ${count} ${noun} after ${activeGymCheckpoint.label}.${fromBadges}`;
    }
    if (pokemonName) {
      return `${count} ${noun} ${count === 1 ? 'uses' : 'use'} ${pokemonName}.`;
    }
    return null;
  }, [visibleTrainers, pokemonFilter, activePokemonOption, activeGymCheckpoint, postGymFromBadges]);

  const displayedTrainers = useMemo(
    () => visibleTrainers.slice(0, displayedTrainerCount).map((t) => scaleTrainer(t, highest)),
    [visibleTrainers, displayedTrainerCount, highest]
  );
  const hasMore = displayedTrainerCount < visibleTrainers.length;

  const handleLoadMore = () => {
    setDisplayedTrainerCount((prev) =>
      Math.min(prev + TRAINERS_PER_PAGE, visibleTrainers.length)
    );
  };

  const handleScopeChange = (nextScope: ScopeMode) => {
    setScopeMode(nextScope);
    setDisplayedTrainerCount(TRAINERS_PER_PAGE);
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setDisplayedTrainerCount(TRAINERS_PER_PAGE);
  };

  const handlePokemonFilterChange = (value: string) => {
    setPokemonFilter(value);
    setDisplayedTrainerCount(TRAINERS_PER_PAGE);
  };

  const handleImportanceFilterChange = (value: string) => {
    setImportanceFilter(value);
    setDisplayedTrainerCount(TRAINERS_PER_PAGE);
  };

  const handlePostGymChange = (value: string) => {
    setChosenPostGym(value === ALL_GYMS_FILTER ? null : Number(value));
    setDisplayedTrainerCount(TRAINERS_PER_PAGE);
  };

  // Filters sit in a 3x2 grid: scope, difficulty, search on top; Pokemon,
  // sort, progress below. Difficulty and progress only exist for some games,
  // so the neighbour of a missing one spans its column to keep rows aligned.
  // On desktop each label sits above its control, so controls fill whole
  // columns and line up whatever the label lengths. On phones each cell
  // dissolves into a shared label | control grid so every control starts at
  // the same x.
  const filterCellStyle = (row: 1 | 2, column: 1 | 2 | 3, span: 1 | 2 = 1): CSSProperties =>
    isMobile
      ? { display: 'contents' }
      : {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: '6px',
          minWidth: 0,
          alignSelf: 'end',
          gridRow: row,
          gridColumn: `${column} / span ${span}`,
        };
  const hasDifficulty = availableDifficulties != null;
  const trainerNotes = romhackFor(gameName)?.trainerNotes;
  const hasProgress = gymCheckpoints.length > 0;

  const isLoading = isLoadingAll;
  const canEvaluateMatchup = !isLoadingParty && gameFileId != null && partyPokemon.length > 0;

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-light)',
        padding: '40px 20px',
        overflowX: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            justifyContent: isMobile ? 'flex-start' : 'space-between',
            alignItems: isMobile ? 'stretch' : 'center',
            gap: isMobile ? '8px' : '12px',
            position: 'sticky',
            top: '20px',
            zIndex: 10,
            backgroundColor: 'var(--color-bg-light)',
            padding: '12px 0',
            marginBottom: '8px',
            transform: headerVisible ? 'translateY(0)' : 'translateY(-120%)',
            opacity: headerVisible ? 1 : 0,
            transition: 'transform 300ms ease, opacity 300ms ease',
          }}
        >
          {isMobile ? (
            <>
              <h1
                style={{
                  color: 'var(--color-text-primary)',
                  fontSize: '1.2rem',
                  margin: 0,
                  fontFamily: 'var(--font-pokemon)',
                }}
              >
                Trainers
              </h1>
              {currentGameFile && (
                <button
                  className="btn btn-outline"
                  onClick={() => navigate('/dashboard')}
                  style={{
                    fontSize: '0.9rem',
                    padding: '8px 16px',
                    whiteSpace: 'nowrap',
                    zIndex: 11,
                    alignSelf: 'flex-start',
                  }}
                >
                  {'<-'} Back to Dashboard
                </button>
              )}
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', width: '100%' }}>
              <h1
                style={{
                  color: 'var(--color-text-primary)',
                  fontSize: '1.2rem',
                  margin: 0,
                  flex: 1,
                  minWidth: 0,
                  fontFamily: 'var(--font-pokemon)',
                }}
              >
                Trainers
              </h1>
              {currentGameFile && (
                <button
                  className="btn btn-outline"
                  onClick={() => navigate('/dashboard')}
                  style={{
                    fontSize: '0.9rem',
                    padding: '8px 16px',
                    whiteSpace: 'nowrap',
                    zIndex: 11,
                    flexShrink: 0,
                  }}
                >
                  {'<-'} Back to Dashboard
                </button>
              )}
            </div>
          )}
        </div>

        {trainerNotes && (
          <p role="note" className="card" style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
            {trainerNotes}
          </p>
        )}

        <div
          className="card"
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'max-content minmax(0, 1fr)' : 'repeat(3, minmax(0, 1fr))',
            gap: isMobile ? '12px' : '16px',
            alignItems: 'center',
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          <div style={filterCellStyle(1, 1)}>
            <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>Scope</span>
            <div
              style={{
                display: 'flex',
                justifySelf: 'start',
                // Same height as the inputs beside it, and a full column wide.
                minHeight: isMobile ? undefined : '44px',
                width: isMobile ? undefined : '100%',
                boxSizing: 'border-box',
                gap: '6px',
                padding: '4px',
                borderRadius: '999px',
                border: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-bg-light)',
              }}
            >
              <button
                type="button"
                aria-pressed={scopeMode === 'all'}
                onClick={() => handleScopeChange('all')}
                style={{
                  flex: isMobile ? undefined : 1,
                  fontSize: '0.85rem',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  border: 'none',
                  backgroundColor:
                    scopeMode === 'all' ? 'var(--color-pokemon-primary)' : 'transparent',
                  color: scopeMode === 'all' ? 'var(--color-text-white)' : 'var(--color-text-secondary)',
                  fontWeight: 600,
                }}
              >
                All
              </button>
              <button
                type="button"
                aria-pressed={scopeMode === 'important'}
                onClick={() => handleScopeChange('important')}
                style={{
                  flex: isMobile ? undefined : 1,
                  fontSize: '0.85rem',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  border: 'none',
                  backgroundColor:
                    scopeMode === 'important' ? 'var(--color-pokemon-primary)' : 'transparent',
                  color:
                    scopeMode === 'important'
                      ? 'var(--color-text-white)'
                      : 'var(--color-text-secondary)',
                  fontWeight: 600,
                }}
              >
                Important
              </button>
            </div>
          </div>

          {hasDifficulty && (
            <div style={filterCellStyle(1, 2)}>
              <label
                htmlFor="difficulty-filter"
                style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', whiteSpace: 'nowrap' }}
              >
                Difficulty
              </label>
              <select
                id="difficulty-filter"
                className="input"
                value={activeDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                style={{ flex: 1, minWidth: 0, width: '100%', boxSizing: 'border-box' }}
              >
                {availableDifficulties.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          )}

          <div style={filterCellStyle(1, hasDifficulty ? 3 : 2, hasDifficulty ? 1 : 2)}>
            <label
              htmlFor="trainer-search"
              style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Search
            </label>
            <input
              id="trainer-search"
              type="text"
              value={searchTerm}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Type trainer name..."
              className="input"
              style={{ flex: 1, minWidth: 0, width: '100%', boxSizing: 'border-box' }}
            />
          </div>

          <div style={filterCellStyle(2, 1)}>
            <label
              htmlFor="pokemon-filter"
              style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Pokémon
            </label>
            <input
              id="pokemon-filter"
              type="search"
              list="pokemon-filter-options"
              value={pokemonFilter}
              onChange={(event) => handlePokemonFilterChange(event.target.value)}
              placeholder="e.g. Pikachu"
              className="input"
              style={{ flex: 1, minWidth: 0, width: '100%', boxSizing: 'border-box' }}
            />
            <datalist id="pokemon-filter-options">
              {pokemonSuggestions.map((option) => (
                <option key={option.key} value={option.label}>
                  {`${option.trainerCount} trainer${option.trainerCount === 1 ? '' : 's'}`}
                </option>
              ))}
            </datalist>
          </div>

          <div style={filterCellStyle(2, 2, hasProgress ? 1 : 2)}>
            <label
              htmlFor="importance-filter"
              style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', whiteSpace: 'nowrap' }}
            >
              Sort by
            </label>
            <select
              id="importance-filter"
              className="input"
              value={importanceFilter}
              onChange={(event) => handleImportanceFilterChange(event.target.value)}
              style={{ flex: 1, minWidth: 0, width: '100%', boxSizing: 'border-box' }}
            >
              <option value={ALL_IMPORTANCE_FILTER}>All importance types</option>
              {importanceOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {hasProgress && (
            <div style={filterCellStyle(2, 3)}>
              <label
                htmlFor="post-gym-filter"
                style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', whiteSpace: 'nowrap' }}
              >
                Progress
              </label>
              <select
                id="post-gym-filter"
                className="input"
                value={postGymFilter ?? ALL_GYMS_FILTER}
                onChange={(event) => handlePostGymChange(event.target.value)}
                style={{ flex: 1, minWidth: 0, width: '100%', boxSizing: 'border-box' }}
              >
                <option value={ALL_GYMS_FILTER}>All trainers</option>
                {gymCheckpoints.map((checkpoint) => (
                  <option key={checkpoint.gymNumber} value={checkpoint.gymNumber}>
                    After {checkpoint.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {scaled && (
          <div className="card">
            <ScaledLevelSwitch basis={basis} teamLevel={teamLevel} onChange={setBasis} />
          </div>
        )}

        <div
          className="card"
          style={{
            padding: '10px 14px',
            borderColor: 'var(--color-border)',
            backgroundColor: 'var(--color-bg-card)',
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: '0.85rem',
              color: 'var(--color-text-secondary)',
            }}
          >
            Trainer data is hard to obtain. Information may be missing or inaccurate.
          </p>
        </div>

        {isLoading ? (
          <p style={{ color: 'var(--color-text-secondary)' }}>Loading trainers...</p>
        ) : isTrainersError ? (
          <p style={{ color: 'var(--color-text-secondary)' }}>
            {dataErrorMessage(trainersError, 'Could not load trainers for this game. Try refreshing.')}
          </p>
        ) : visibleTrainers.length === 0 ? (
          <p style={{ color: 'var(--color-text-secondary)' }}>
            {pokemonFilter.trim()
              ? `No trainers use ${activePokemonOption?.label ?? pokemonFilter.trim()} with the selected filters.`
              : `No trainers found for the selected filters${searchTerm.trim() ? ' and search' : ''}.`}
          </p>
        ) : (
          <>
            <div>
              <h2
                style={{
                  color: 'var(--color-text-primary)',
                  fontSize: '1rem',
                  margin: 0,
                  marginBottom: '16px',
                  fontWeight: 600,
                  fontFamily: 'var(--font-pokemon)',
                }}
              >
                Trainers
              </h2>
              <p
                style={{
                  color: 'var(--color-text-secondary)',
                  margin: '0 0 16px 0',
                  fontSize: '0.95rem',
                }}
              >
                Ordered by battle order.{resultSummary ? ` ${resultSummary}` : ''}
              </p>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                {displayedTrainers.map((trainer: Trainer) => (
                  <TrainerCard
                    key={trainer.id}
                    trainer={trainer}
                    highlight={trainer.is_important}
                    gameFileId={gameFileId}
                    canEvaluateMatchup={canEvaluateMatchup}
                    selectedStarter={starter}
                    selectedVersion={gameName}
                  />
                ))}
              </div>

              {/* Load More Button */}
              {hasMore && (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '20px',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleLoadMore}
                    style={{
                      fontSize: '0.9rem',
                      padding: '10px 24px',
                    }}
                  >
                    Load more ({visibleTrainers.length - displayedTrainerCount} remaining)
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
