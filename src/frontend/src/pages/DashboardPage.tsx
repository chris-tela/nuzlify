import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameFile } from '../hooks/useGameFile';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePokemon, usePartyPokemon, useAddPokemon } from '../hooks/usePokemon';
import { useUpcomingGyms, useGymProgress, useVersionGyms } from '../hooks/useGyms';
import { getPokemonSpritePath } from '../utils/pokemonSprites';
import { resolveBadgeImageUrl, resolveTypeIconUrl } from '../utils/spriteResolvers';
import { AddPokemonModal } from '../components/AddPokemonModal';
import { PokemonEditModal } from '../components/PokemonEditModal';
import { GameFileNotes } from '../components/GameFileNotes';
import { useVersion } from '../hooks/useVersions';
import { mechanicsGeneration } from '../services/versionService';
import { formatGameName } from '../utils/formatGameName';
import { getTypeAccent } from '../utils/typeUtils';
import type { GymProgressEntry, VersionGym } from '../types/gym';

// Only needed once a run ends, so it loads on demand.
const FinishRunModal = lazy(() => import('../features/hallOfFame/FinishRunModal').then((m) => ({ default: m.FinishRunModal })));

const GAME_TO_GUIDE: Record<string, string> = {
  red: 'red-blue', blue: 'red-blue',
  yellow: 'yellow',
  gold: 'gold-silver', silver: 'gold-silver',
  crystal: 'crystal',
  ruby: 'ruby-sapphire', sapphire: 'ruby-sapphire',
  emerald: 'emerald',
  firered: 'firered-leafgreen', leafgreen: 'firered-leafgreen',
  diamond: 'diamond-pearl', pearl: 'diamond-pearl',
  platinum: 'platinum',
  heartgold: 'heartgold-soulsilver', soulsilver: 'heartgold-soulsilver',
  black: 'black-white', white: 'black-white',
  'black-2': 'black-2-white-2', 'white-2': 'black-2-white-2',
  x: 'x-y', y: 'x-y',
  'omega-ruby': 'omega-ruby-alpha-sapphire', 'alpha-sapphire': 'omega-ruby-alpha-sapphire',
  sun: 'sun-moon', moon: 'sun-moon',
  'ultra-sun': 'ultra-sun-ultra-moon', 'ultra-moon': 'ultra-sun-ultra-moon',
  'brilliant-diamond': 'brilliant-diamond-shining-pearl', 'shining-pearl': 'brilliant-diamond-shining-pearl',
  unbound: 'unbound',
  'heart-and-soul': 'heart-and-soul',
  'renegade-platinum': 'renegade-platinum',
  'emerald-kaizo': 'emerald-kaizo',
  'run-and-bun': 'run-and-bun',
  'radical-red': 'radical-red',
  'blaze-black-2-redux': 'blaze-black-2-volt-white-2-redux',
  'volt-white-2-redux': 'blaze-black-2-volt-white-2-redux',
  'sacred-gold': 'sacred-gold-storm-silver', 'storm-silver': 'sacred-gold-storm-silver',
};

export const DashboardPage = () => {
  useDocumentTitle('Dashboard - Nuzlocke Tracker | Nuzlify');
  const navigate = useNavigate();
  const { currentGameFile } = useGameFile();
  const gameFileId = currentGameFile?.id ?? null;

  const { data: partyPokemon = [], isLoading: isLoadingParty } = usePartyPokemon(gameFileId);
  const { data: allPokemon = [] } = usePokemon(gameFileId);
  const { data: gymProgress = [] } = useGymProgress(gameFileId);
  const { data: upcomingGymsResponse, isLoading: isLoadingGyms } = useUpcomingGyms(gameFileId);
  const { data: versionGyms = [] } = useVersionGyms(currentGameFile?.game_name || null);
  const gameName = currentGameFile?.game_name ?? null;
  const { data: versionData } = useVersion(gameName);
  const generation = mechanicsGeneration(versionData);
  const addPokemonMutation = useAddPokemon(gameFileId);

  const [showAddPokemonModal, setShowAddPokemonModal] = useState(false);
  const [showFinishRun, setShowFinishRun] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const nextGym = upcomingGymsResponse?.upcoming_gyms?.[0] ?? null;
  const nextGymLabel = nextGym
    ? `Gym ${nextGym.gym_number} - ${nextGym.trainer_name || 'Next Gym'}${
        nextGym.badge_type ? ` (${nextGym.badge_type})` : ''
      }`
    : 'No upcoming gyms';

  const completedGymMap = new Map<number, GymProgressEntry>();
  gymProgress.forEach((gym) => {
    const gymNumber = Number.parseInt(String(gym.gym_number), 10);
    if (!Number.isFinite(gymNumber)) return;
    if (!completedGymMap.has(gymNumber)) {
      completedGymMap.set(gymNumber, gym);
    }
  });
  const completedGyms = Array.from(completedGymMap.values()).sort(
    (a, b) =>
      Number.parseInt(String(a.gym_number), 10) - Number.parseInt(String(b.gym_number), 10)
  );

  const versionGymByNumber = new Map<number, VersionGym>();
  versionGyms.forEach((gym) => {
    const gymNumber = Number.parseInt(String(gym.gym_number), 10);
    if (!Number.isFinite(gymNumber)) return;
    if (!versionGymByNumber.has(gymNumber)) {
      versionGymByNumber.set(gymNumber, gym);
    }
  });

  const achievedBadges = completedGyms.map((completedGym) => {
    const gymNumber = Number.parseInt(String(completedGym.gym_number), 10);
    const versionGym = Number.isFinite(gymNumber) ? versionGymByNumber.get(gymNumber) : undefined;
    return {
      gym_number: completedGym.gym_number,
      location: completedGym.location || versionGym?.location || '',
      badge_name: completedGym.badge_name || versionGym?.badge_name || `Gym ${completedGym.gym_number}`,
      badge_path: versionGym?.badge_path,
      gym_path: versionGym?.gym_path,
      // Needed for the type-icon fallback on games that ship no badge art.
      badge_type: versionGym?.badge_type,
    };
  });

  const badgesCount = completedGyms.length;
  const pokedexCount = allPokemon.length;


  useEffect(() => {
    // If there is no selected game file, send the user back to game file selection
    // The GameFileContext will try to load from URL, so give it a moment
    if (!currentGameFile) {
      // Check if gameFileId is in URL - if so, wait a bit for context to load it
      const urlParams = new URLSearchParams(window.location.search);
      const gameFileIdFromUrl = urlParams.get('gameFileId');
      if (!gameFileIdFromUrl) {
        navigate('/game-files');
      }
    }
  }, [currentGameFile, navigate]);

  if (!currentGameFile) {
    return null;
  }

  const isLoading = isLoadingParty || isLoadingGyms;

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
        overflowX: 'hidden',
        boxSizing: 'border-box',
        width: '100%',
        '--color-border': '#C084FC',
      } as CSSProperties}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '900px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <button
          onClick={() => navigate('/game-files')}
          className="btn btn-outline"
          style={{ fontSize: '14px', padding: '8px 16px' }}
        >
          {'<-'} Back to Game Files
        </button>
      </div>
      {/* Hero Card */}
      <div
        className="card"
        style={{
          maxWidth: '900px',
          width: '100%',
          padding: '28px',
          boxSizing: 'border-box',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
          gap: '24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <h1
            style={{
              color: 'var(--color-text-primary)',
              fontSize: '1.2rem',
              marginBottom: '8px',
              fontFamily: 'var(--font-pokemon)',
            }}
          >
            {currentGameFile.trainer_name}'s Run
          </h1>
          <p
            style={{
              color: 'var(--color-text-secondary)',
              fontSize: '0.9rem',
              marginBottom: '16px',
            }}
          >
            {formatGameName(currentGameFile.game_name)}
          </p>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
              Badges Earned ({badgesCount})
            </div>
            {achievedBadges.length === 0 ? (
              <div style={{ color: 'var(--color-text-secondary)', fontSize: '0.82rem' }}>
                No badges earned yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {achievedBadges.map((gym) => {
                  const badgeSprite =
                    resolveBadgeImageUrl(gym.badge_path || gym.gym_path) ??
                    // Rom hacks ship no badge art; fall back to the gym's type icon.
                    resolveTypeIconUrl(gym.badge_type);
                  return (
                    <div
                      key={`badge-earned-${gym.gym_number}`}
                      title={`${gym.badge_name} - ${gym.location}`}
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '8px',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-bg-light)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {badgeSprite ? (
                        <img
                          src={badgeSprite}
                          alt={gym.badge_name || `Gym ${gym.gym_number} badge`}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <span style={{ fontSize: '0.65rem', color: 'var(--color-text-secondary)' }}>
                          {gym.gym_number}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
              Caught Pokemon ({pokedexCount})
            </div>
            {allPokemon.length === 0 ? (
              <div style={{ color: 'var(--color-text-secondary)', fontSize: '0.82rem' }}>
                No Pokemon caught yet.
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '4px',
                  maxHeight: '164px',
                  overflowY: 'auto',
                  paddingRight: '4px',
                }}
              >
                {allPokemon.map((pokemon) => (
                  <div
                    key={`caught-${pokemon.id}`}
                    title={pokemon.nickname || pokemon.name}
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '8px',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-bg-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={getPokemonSpritePath(pokemon.name)}
                      alt={pokemon.nickname || pokemon.name}
                      loading="lazy"
                      decoding="async"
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
                ))}
              </div>
            )}
            <GameFileNotes gameFileId={currentGameFile.id} notes={currentGameFile.notes} />
          </div>
        </div>

        <div
          style={{
            borderRadius: '12px',
            background: 'var(--color-bg-card)',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div
            style={{
              marginBottom: '4px',
              color: 'var(--color-text-primary)',
              fontWeight: 600,
              fontSize: '0.95rem',
            }}
          >
            Next Actions
          </div>

          {isLoading ? (
            <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>Loading...</p>
          ) : (
            <>
              {/* Next Routes button */}
              <button
                type="button"
                onClick={() => navigate(`/routes?gameFileId=${gameFileId}`)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-light)',
                  color: 'var(--color-text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                  fontSize: '0.9rem',
                  transition: 'all 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.color = 'white';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans.forEach((span) => {
                    (span as HTMLElement).style.color = 'rgba(255, 255, 255, 0.95)';
                  });
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-bg-light)';
                  e.currentTarget.style.borderColor = 'var(--color-border)';
                  e.currentTarget.style.color = 'var(--color-text-primary)';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans[0].style.color = '';
                  (spans[1] as HTMLElement).style.color = 'var(--color-text-secondary)';
                }}
              >
                <span style={{ fontWeight: 600 }}>Next Routes</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  View upcoming routes & encounters
                </span>
              </button>

              {/* Next Gyms button */}
              <button
                type="button"
                onClick={() => navigate(`/gyms?gameFileId=${gameFileId}`)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-light)',
                  color: 'var(--color-text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                  fontSize: '0.9rem',
                  transition: 'all 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.color = 'white';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans.forEach((span) => {
                    (span as HTMLElement).style.color = 'rgba(255, 255, 255, 0.95)';
                  });
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-bg-light)';
                  e.currentTarget.style.borderColor = 'var(--color-border)';
                  e.currentTarget.style.color = 'var(--color-text-primary)';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans[0].style.color = '';
                  (spans[1] as HTMLElement).style.color = 'var(--color-text-secondary)';
                }}
              >
                <span style={{ fontWeight: 600 }}>Next Gyms</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  {nextGymLabel}
                </span>
              </button>

              {/* View Team button */}
              <button
                type="button"
                onClick={() => navigate('/team')}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-light)',
                  color: 'var(--color-text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                  fontSize: '0.9rem',
                  transition: 'all 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.color = 'white';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans.forEach((span) => {
                    (span as HTMLElement).style.color = 'rgba(255, 255, 255, 0.95)';
                  });
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-bg-light)';
                  e.currentTarget.style.borderColor = 'var(--color-border)';
                  e.currentTarget.style.color = 'var(--color-text-primary)';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans[0].style.color = '';
                  (spans[1] as HTMLElement).style.color = 'var(--color-text-secondary)';
                }}
              >
                <span style={{ fontWeight: 600 }}>View Team</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  Manage party, levels, and more
                </span>
              </button>

              {/* View Trainers button */}
              <button
                type="button"
                onClick={() => navigate(`/trainers?gameName=${encodeURIComponent(currentGameFile?.game_name ?? '')}`)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-light)',
                  color: 'var(--color-text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                  fontSize: '0.9rem',
                  transition: 'all 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.color = 'white';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans.forEach((span) => {
                    (span as HTMLElement).style.color = 'rgba(255, 255, 255, 0.95)';
                  });
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-bg-light)';
                  e.currentTarget.style.borderColor = 'var(--color-border)';
                  e.currentTarget.style.color = 'var(--color-text-primary)';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans[0].style.color = '';
                  (spans[1] as HTMLElement).style.color = 'var(--color-text-secondary)';
                }}
              >
                <span style={{ fontWeight: 600 }}>View Trainers</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  Browse all trainers & key battles
                </span>
              </button>

              {currentGameFile?.game_name && GAME_TO_GUIDE[currentGameFile.game_name.toLowerCase()] && (
              <button
                type="button"
                onClick={() => navigate(`/guides/${GAME_TO_GUIDE[currentGameFile.game_name.toLowerCase()]}`)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-light)',
                  color: 'var(--color-text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                  fontSize: '0.9rem',
                  transition: 'all 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.color = 'white';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans.forEach((span) => {
                    (span as HTMLElement).style.color = 'rgba(255, 255, 255, 0.95)';
                  });
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-bg-light)';
                  e.currentTarget.style.borderColor = 'var(--color-border)';
                  e.currentTarget.style.color = 'var(--color-text-primary)';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans[0].style.color = '';
                  (spans[1] as HTMLElement).style.color = 'var(--color-text-secondary)';
                }}
              >
                <span style={{ fontWeight: 600 }}>View Guide</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  Find guaranteed encounters and a Nuzlocke walkthrough for {formatGameName(currentGameFile.game_name)}
                </span>
              </button>
              )}

              {/* Add Pokemon button */}
              <button
                type="button"
                onClick={() => setShowAddPokemonModal(true)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-light)',
                  color: 'var(--color-text-primary)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                  fontSize: '0.9rem',
                  transition: 'all 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.borderColor = 'var(--color-pokemon-primary)';
                  e.currentTarget.style.color = 'white';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans.forEach((span) => {
                    (span as HTMLElement).style.color = 'rgba(255, 255, 255, 0.95)';
                  });
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--color-bg-light)';
                  e.currentTarget.style.borderColor = 'var(--color-border)';
                  e.currentTarget.style.color = 'var(--color-text-primary)';
                  const spans = e.currentTarget.querySelectorAll('span');
                  spans[0].style.color = '';
                  (spans[1] as HTMLElement).style.color = 'var(--color-text-secondary)';
                }}
              >
                <span style={{ fontWeight: 600 }}>Add Pokemon</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  Add any Pokemon to cover missed encounters
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Party Strip */}
      <div
        className="card"
        style={{
          maxWidth: '900px',
          width: '100%',
          padding: '20px 24px',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <h2
            style={{
              color: 'var(--color-text-primary)',
              fontSize: '0.85rem',
              margin: 0,
              fontFamily: 'var(--font-pokemon)',
            }}
          >
            Party
          </h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            {allPokemon.length > 0 && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowFinishRun(true)}
                style={{ fontSize: '0.8rem', padding: '6px 12px' }}
              >
                Share run
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate(`/team?gameFileId=${gameFileId}`)}
              style={{ fontSize: '0.8rem', padding: '6px 12px' }}
            >
              Manage Team
            </button>
          </div>
        </div>

        {isLoadingParty ? (
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>Loading party...</p>
        ) : partyPokemon.length === 0 ? (
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
            {/* Use plain ASCII to avoid encoding issues */}
            No Pokemon in your party yet.
          </p>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '12px',
            }}
          >
            {partyPokemon.slice(0, 6).map((pokemon) => (
              <button
                type="button"
                key={pokemon.id}
                className="party-slot"
                onClick={() => setEditingId(pokemon.id)}
                aria-label={`Edit ${pokemon.nickname || pokemon.name}, level ${pokemon.level}`}
                style={{
                  // The slot's hover edge and pencil take the Pokémon's first type colour.
                  ['--slot-accent' as string]: getTypeAccent(pokemon.types?.[0]) ?? 'var(--color-text-secondary)',
                  font: 'inherit',
                  cursor: 'pointer',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-bg-card)',
                  border: '1px solid var(--color-border)',
                  padding: '8px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  position: 'relative',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: '72px',
                    height: '72px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--color-bg-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src={getPokemonSpritePath(pokemon.name)}
                    alt={pokemon.nickname || pokemon.name}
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
                <div
                  className="party-slot-name"
                  style={{
                    fontSize: '0.65rem',
                    color: 'var(--color-text-primary)',
                    textAlign: 'center',
                    fontWeight: 600,
                    fontFamily: 'var(--font-pokemon)',
                    textTransform: 'capitalize',
                    width: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {pokemon.nickname || pokemon.name}
                </div>
                <div
                  style={{
                    fontSize: '0.6rem',
                    color: 'var(--color-text-secondary)',
                    fontFamily: 'var(--font-pokemon)',
                  }}
                >
                  Lv. {pokemon.level}
                </div>
                <span className="party-slot-edit" aria-hidden>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {editingId !== null && gameFileId && currentGameFile && (() => {
        // Read from the live party so the IV/EV tabs see their own saves.
        const editing = partyPokemon.find(p => p.id === editingId);
        return editing ? (
          <PokemonEditModal
            pokemon={editing}
            gameFileId={gameFileId}
            gameName={currentGameFile.game_name}
            onClose={() => setEditingId(null)}
          />
        ) : null;
      })()}

      {showFinishRun && gameFileId && (
        <Suspense fallback={null}>
          <FinishRunModal gameFileId={gameFileId} gameName={currentGameFile.game_name} onClose={() => setShowFinishRun(false)} />
        </Suspense>
      )}

      {showAddPokemonModal && (
        <AddPokemonModal
          onClose={() => setShowAddPokemonModal(false)}
          generation={generation}
          showStatus={true}
          gameFileId={gameFileId}
          onAdd={async (result) => {
            return await addPokemonMutation.mutateAsync({
              poke_id: result.pokemonInfo.poke_id,
              nickname: result.nickname,
              nature: result.nature,
              ability: result.ability,
              level: result.level,
              gender: result.gender,
              status: result.status,
              caught_on: null,
              displayName: result.pokemonInfo.name,
              displayTypes: result.pokemonInfo.types,
            });
          }}
        />
      )}
    </div>
  );
};
