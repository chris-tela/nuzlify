/**
 * The route catch flow, shared by the route list and the map: the Log Encounter form (route encounters or any
 * Pokemon), Mark as Seen, and the "log the full area?" question for sub-areas whose parent isn't logged.
 */
import { createElement, Fragment, useCallback, useMemo, useRef, useState, type ReactElement } from 'react';
import { useAddPokemonFromRoute, useAddRouteProgress, useRouteEncounters, useRouteProgress } from '../../hooks/useRoutes';
import { useOwnedEvolutionFamilies, usePokemon, usePokemonInfoByName, useSearchPokemon } from '../../hooks/usePokemon';
import { useVersion } from '../../hooks/useVersions';
import { getParentRoute } from '../../services/routeService';
import type { PokemonCreate } from '../../services/pokemonService';
import type { BasePokemon } from '../../types';
import { Status, type NatureValue, type StatusValue } from '../../types/enums';
import { parseEncounters, type RawEncounter } from '../../utils/encounterIcons';
import { CatchModal } from './CatchModal';
import { LogFullAreaModal } from './LogFullAreaModal';
import { getErrorDetail } from '../../utils/errorHandler';
import { useKeyChange } from '../../hooks/useKeyChange';

export interface CatchFlow {
  /** Open the Log Encounter form for a route (or derived route), optionally with a Pokemon picked. */
  openCatch: (routeSlug: string, pokemonName?: string) => void;
  markAsSeen: (routeSlug: string) => Promise<void>;
  /** Route name -> Pokemon caught there this session. */
  caughtThisSession: Record<string, string>;
  error: string | null;
  /** The last failed Mark as seen, shown next to that route's button. Cleared on the next attempt. */
  seenError: { route: string; message: string } | null;
  /** The catch form and the full-area question: render once. */
  modals: ReactElement;
}

/**
 * Names that count as "already owned" (dupes clause): the owned species plus every other member of their
 * evolution families.
 */
export function ownedNameSet(owned: { name: string }[], familyNames: string[]): Set<string> {
  const set = new Set(owned.map((p) => p.name.toLowerCase()));
  familyNames.forEach((name) => set.add(name.toLowerCase()));
  return set;
}

function useCatchFlowState(gameFileId: number | null, gameName: string | null) {
  const { data: encounteredRoutes = [] } = useRouteProgress(gameFileId);
  const { data: allOwnedPokemon = [] } = usePokemon(gameFileId);
  const { data: ownedFamilyNames = [] } = useOwnedEvolutionFamilies(gameFileId);
  const ownedPokemonNames = useMemo(() => ownedNameSet(allOwnedPokemon, ownedFamilyNames), [allOwnedPokemon, ownedFamilyNames]);
  const { data: versionData } = useVersion(gameName);
  const generation = versionData?.generation_id ?? null;
  const addRouteProgressMutation = useAddRouteProgress(gameFileId);
  const addPokemonFromRouteMutation = useAddPokemonFromRoute(gameFileId);

  const [routeCaughtPokemon, setRouteCaughtPokemon] = useState<Record<string, string>>({});

  const [showCatchModal, setShowCatchModal] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [selectedPokemonName, setSelectedPokemonName] = useState<string>('');
  const [nickname, setNickname] = useState('');
  const [levelInput, setLevelInput] = useState('5');
  const [nature, setNature] = useState<NatureValue | ''>('');
  const [ability, setAbility] = useState('');
  const [gender, setGender] = useState<string>('');
  const [status, setStatus] = useState<StatusValue | ''>(Status.PARTY);
  const [error, setError] = useState<string | null>(null);
  const [seenError, setSeenError] = useState<{ route: string; message: string } | null>(null);

  // Catch mode: pick from this route's encounters, or search for any Pokemon
  // (off-route catches like gifts/statics/trades that aren't in the wild table).
  const [catchMode, setCatchMode] = useState<'route' | 'any'>('route');
  const [pokemonSearchInput, setPokemonSearchInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const isClickingSuggestionRef = useRef(false);

  // Driven purely by the search input text so it works whether the user toggled
  // to search mode or a no-encounter route forced it. The input is only rendered
  // (and cleared) in search mode, so this stays inactive during dropdown mode.
  const pokemonSearchQuery = pokemonSearchInput.trim().length >= 1
    ? pokemonSearchInput.trim()
    : null;
  const { data: searchResults = [], isLoading: isSearching } = useSearchPokemon(pokemonSearchQuery, 10);

  const [showLogFullAreaModal, setShowLogFullAreaModal] = useState(false);
  const [pendingRouteAction, setPendingRouteAction] = useState<{
    route: string;
    parentRoute: string;
    action: 'markAsSeen' | 'submitCatch';
    pokemonData?: {
      pokemon: PokemonCreate;
      routeName: string;
      pokemonName: string;
      allowOffRoute: boolean;
    };
  } | null>(null);

  const level = parseInt(levelInput, 10) || 0;

  // Fetch Pokemon info for ability dropdown when a Pokemon is selected
  const { data: pokemonInfo } = usePokemonInfoByName(selectedPokemonName || null);

  const { data: routeEncounters } = useRouteEncounters(selectedRoute, gameName);
  const encounterRows = routeEncounters?.data;

  const handleMarkAsSeen = useCallback(async (routeName: string) => {
    try {
      setError(null);
      setSeenError(null);
      
      if (gameFileId) {
        try {
          const parentRouteInfo = await getParentRoute(gameFileId, routeName);
          
          if (parentRouteInfo.is_derived && parentRouteInfo.parent_route) {
            const isParentEncountered = encounteredRoutes.includes(parentRouteInfo.parent_route);
            
            if (!isParentEncountered) {
              // Show confirmation modal instead of browser popup
              setPendingRouteAction({
                route: routeName,
                parentRoute: parentRouteInfo.parent_route,
                action: 'markAsSeen',
              });
              setShowLogFullAreaModal(true);
              return;
            } else {
              // Parent already encountered, just add the derived route
              await addRouteProgressMutation.mutateAsync({ route: routeName, includeParent: false });
            }
          } else {
            // Regular route, add normally
            await addRouteProgressMutation.mutateAsync({ route: routeName, includeParent: false });
          }
        } catch {
          // If checking parent fails, just try to add the route normally
          // (might be a regular route that doesn't exist in the route table yet)
          await addRouteProgressMutation.mutateAsync({ route: routeName, includeParent: false });
        }
      }
    } catch (err) {
      const message = getErrorDetail(err) || 'Failed to confirm route';
      setError(message);
      setSeenError({ route: routeName, message });
    }
  }, [addRouteProgressMutation, gameFileId, encounteredRoutes]);

  const handleOpenCatchModal = useCallback((routeName: string, pokemonName?: string) => {
    // routeName can be either the original route or a derived route
    setSelectedRoute(routeName);
    setShowCatchModal(true);
    setError(null);
    setSelectedPokemonName(pokemonName || '');
    setNickname('');
    setLevelInput('5'); // Will be updated when routeEncounters loads or when Pokemon is selected
    setNature('');
    setAbility('');
    setGender('');
    setStatus(Status.PARTY);
    // Always open in "this route" mode; user can toggle to search inside the modal
    setCatchMode('route');
    setPokemonSearchInput('');
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
  }, []);

  // Switch between picking a route encounter and searching for any Pokemon.
  // Clears the current selection so the two inputs never disagree.
  const switchCatchMode = useCallback((mode: 'route' | 'any') => {
    setCatchMode(mode);
    setSelectedPokemonName('');
    setPokemonSearchInput('');
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
    setError(null);
  }, []);

  const selectSearchPokemon = useCallback((pokemon: BasePokemon) => {
    isClickingSuggestionRef.current = true;
    setSelectedPokemonName(pokemon.name);
    setPokemonSearchInput(pokemon.name);
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
    setError(null);
    if (pokemon.abilities?.length > 0) {
      setAbility(pokemon.abilities[0]);
    }
    setTimeout(() => { isClickingSuggestionRef.current = false; }, 300);
  }, []);

  const handleSearchKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => Math.min(prev + 1, searchResults.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedSuggestionIndex(prev => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === 'Enter' && selectedSuggestionIndex >= 0) {
      e.preventDefault();
      selectSearchPokemon(searchResults[selectedSuggestionIndex]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setSelectedSuggestionIndex(-1);
    }
  }, [showSuggestions, searchResults, selectedSuggestionIndex, selectSearchPokemon]);

  const getMinLevelForPokemon = useCallback((pokemonName: string): number | null => {
    if (!Array.isArray(encounterRows)) {
      return null;
    }
    const encounter = (encounterRows as RawEncounter[]).find(
      (enc) => enc[0] && typeof enc[0] === 'object' && enc[0].name && enc[0].name.toLowerCase() === pokemonName.toLowerCase()
    );
    const minLevel = encounter?.[1]?.min_level;
    return typeof minLevel === 'number' ? minLevel : null;
  }, [encounterRows]);

  // Prefill the level when a Pokemon is picked or the route's encounters load
  const levelPrefillKey = JSON.stringify([showCatchModal, selectedPokemonName, selectedRoute, Array.isArray(encounterRows)]);
  if (useKeyChange(levelPrefillKey) && showCatchModal && selectedPokemonName && encounterRows) {
    const minLevel = getMinLevelForPokemon(selectedPokemonName);
    if (minLevel !== null) {
      setLevelInput(String(minLevel || 1));
    }
  }

  const handleCloseCatchModal = useCallback(() => {
    setShowCatchModal(false);
    setError(null);
    setSelectedRoute(null);
    setSelectedPokemonName('');
    setNickname('');
    setLevelInput('5');
    setNature('');
    setAbility('');
    setGender('');
    setStatus(Status.PARTY);
    setCatchMode('route');
    setPokemonSearchInput('');
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
  }, []);

  const handleSubmitCatch = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoute || !selectedPokemonName) {
      setError('Please select a Pokemon');
      return;
    }

    if (level < 1 || level > 100) {
      setError('Level must be between 1 and 100');
      return;
    }

    // Off-route catches (searched Pokemon not in this route's encounter table)
    // skip the membership check and tell the backend to allow it. A route with
    // no wild encounters at all is always treated as off-route.
    const parsedEncounters = Array.isArray(encounterRows) ? parseEncounters(encounterRows) : [];
    const isOffRoute = catchMode === 'any' || parsedEncounters.length === 0;

    if (!isOffRoute) {
      const encounter = parsedEncounters.find(
        (enc) => enc.pokemon.toLowerCase() === selectedPokemonName.toLowerCase()
      );

      if (!encounter) {
        setError('Pokemon not found in route encounters');
        return;
      }
    }

    if (!pokemonInfo?.poke_id) {
      setError('Loading Pokemon information... Please wait a moment and try again.');
      return;
    }

    try {
      setError(null);
      
      // Prepare Pokemon data
      const pokemonData = {
        poke_id: pokemonInfo.poke_id,
        nickname: nickname.trim() || null,
        nature: nature || null,
        ability: ability.trim() || null,
        level: level,
        gender: gender || null,
        status: status || Status.PARTY,
      };

      // Check if this is a derived route and handle parent route logging
      if (selectedRoute && !encounteredRoutes.includes(selectedRoute) && gameFileId) {
        try {
          const parentRouteInfo = await getParentRoute(gameFileId, selectedRoute);
          
          if (parentRouteInfo.is_derived && parentRouteInfo.parent_route) {
            const isParentEncountered = encounteredRoutes.includes(parentRouteInfo.parent_route);
            
            if (!isParentEncountered) {
              // Show confirmation modal - store Pokemon data to add after confirmation
              setPendingRouteAction({
                route: selectedRoute,
                parentRoute: parentRouteInfo.parent_route,
                action: 'submitCatch',
                pokemonData: {
                  pokemon: pokemonData,
                  routeName: selectedRoute,
                  pokemonName: selectedPokemonName,
                  allowOffRoute: isOffRoute,
                },
              });
              setShowLogFullAreaModal(true);
              return; // Don't add Pokemon or close modal yet, wait for user confirmation
            } else {
              // Parent already encountered, add Pokemon and route, then close modal
              await addPokemonFromRouteMutation.mutateAsync({
                routeName: selectedRoute,
                pokemon: pokemonData,
                allowOffRoute: isOffRoute,
                pokemonName: selectedPokemonName,
              });
              
              // Track which Pokemon was caught from this route
              if (selectedRoute) {
                setRouteCaughtPokemon(prev => ({
                  ...prev,
                  [selectedRoute]: selectedPokemonName,
                }));
              }
              
              await addRouteProgressMutation.mutateAsync({ route: selectedRoute, includeParent: false });
              handleCloseCatchModal();
            }
          } else {
            // Regular route, add Pokemon and route, then close modal
            await addPokemonFromRouteMutation.mutateAsync({
              routeName: selectedRoute,
              pokemon: pokemonData,
              allowOffRoute: isOffRoute,
              pokemonName: selectedPokemonName,
            });
            
            // Track which Pokemon was caught from this route
            if (selectedRoute) {
              setRouteCaughtPokemon(prev => ({
                ...prev,
                [selectedRoute]: selectedPokemonName,
              }));
            }
            
            await addRouteProgressMutation.mutateAsync({ route: selectedRoute, includeParent: false });
            handleCloseCatchModal();
          }
        } catch (routeErr) {
          // The parent-route check failed (e.g. a zero-encounter location has no
          // Route row, so the lookup 404s). Still add the Pokemon and log the
          // route itself so it moves to Encountered.
          await addPokemonFromRouteMutation.mutateAsync({
            routeName: selectedRoute,
            pokemon: pokemonData,
            allowOffRoute: isOffRoute,
            pokemonName: selectedPokemonName,
          });

          // Track which Pokemon was caught from this route
          if (selectedRoute) {
            setRouteCaughtPokemon(prev => ({
              ...prev,
              [selectedRoute]: selectedPokemonName,
            }));
          }

          console.warn('Failed to check parent route, logging route directly:', routeErr);
          await addRouteProgressMutation.mutateAsync({ route: selectedRoute, includeParent: false });
          handleCloseCatchModal();
        }
      } else {
        // Route already encountered or no route to add, just add Pokemon and close modal
        await addPokemonFromRouteMutation.mutateAsync({
          routeName: selectedRoute,
          pokemon: pokemonData,
          allowOffRoute: isOffRoute,
          pokemonName: selectedPokemonName,
        });
        
        // Track which Pokemon was caught from this route
        if (selectedRoute) {
          setRouteCaughtPokemon(prev => ({
            ...prev,
            [selectedRoute]: selectedPokemonName,
          }));
        }
        
        handleCloseCatchModal();
      }
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to add Pokemon');
    }
  }, [selectedRoute, selectedPokemonName, nickname, nature, ability, level, gender, status, pokemonInfo, encounterRows, encounteredRoutes, addPokemonFromRouteMutation, addRouteProgressMutation, handleCloseCatchModal, gameFileId, catchMode]);

  const encounters = useMemo(
    () => (Array.isArray(encounterRows) ? parseEncounters(encounterRows) : []),
    [encounterRows],
  );

  // When the selected route has no wild encounters, there's nothing to pick from
  // the dropdown — force the "search any Pokemon" mode and hide the toggle.
  const hasRouteEncounters = encounters.length > 0;
  const effectiveCatchMode: 'route' | 'any' = hasRouteEncounters ? catchMode : 'any';

  return {
    seenError,
    setSeenError,
    ability,
    catchMode,
    effectiveCatchMode,
    encounters,
    error,
    gender,
    getMinLevelForPokemon,
    handleCloseCatchModal,
    handleMarkAsSeen,
    handleOpenCatchModal,
    handleSearchKeyDown,
    handleSubmitCatch,
    hasRouteEncounters,
    isClickingSuggestionRef,
    isSearching,
    level,
    levelInput,
    nature,
    nickname,
    pendingRouteAction,
    pokemonInfo,
    pokemonSearchInput,
    pokemonSearchQuery,
    routeCaughtPokemon,
    routeEncounters,
    searchResults,
    selectSearchPokemon,
    selectedPokemonName,
    selectedRoute,
    selectedSuggestionIndex,
    setAbility,
    setCatchMode,
    setError,
    setGender,
    setLevelInput,
    setNature,
    setNickname,
    setPendingRouteAction,
    setPokemonSearchInput,
    setRouteCaughtPokemon,
    setSelectedPokemonName,
    setSelectedRoute,
    setSelectedSuggestionIndex,
    setShowCatchModal,
    setShowLogFullAreaModal,
    setShowSuggestions,
    setStatus,
    showCatchModal,
    showLogFullAreaModal,
    showSuggestions,
    status,
    switchCatchMode,
    ownedPokemonNames,
    generation,
    encounteredRoutes,
    addRouteProgressMutation,
    addPokemonFromRouteMutation,
  };
}

export type CatchFlowState = ReturnType<typeof useCatchFlowState>;

export function useCatchFlow(gameFileId: number | null, gameName: string | null): CatchFlow {
  const s = useCatchFlowState(gameFileId, gameName);
  return {
    openCatch: s.handleOpenCatchModal,
    markAsSeen: s.handleMarkAsSeen,
    caughtThisSession: s.routeCaughtPokemon,
    error: s.error,
    seenError: s.seenError,
    modals: createElement(Fragment, null, createElement(CatchModal, { s }), createElement(LogFullAreaModal, { s })),
  };
}
