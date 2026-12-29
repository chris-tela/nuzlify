/**
 * Track badges earned and preview upcoming gym battles
 */
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameFile } from '@nuzlify/shared/hooks/useGameFile';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useGymProgress, useUpcomingGyms, useAddGym, useVersionGyms } from '@nuzlify/shared/hooks/useGyms';
import { PokemonTypeBadge } from '../components/PokemonTypeBadge';
import { TrainerCard } from '../components/TrainerCard';
import { usePokemonInfoByName } from '@nuzlify/shared/hooks/usePokemon';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { resolveGymLeaderSpriteUrl, resolveBadgeImageUrl, resolveTypeIconUrl } from '@nuzlify/shared/utils/spriteResolvers';
import { handleTrainerSpriteError } from '../utils/imageErrors';
import { resolveTypes, getTypeAccent } from '@nuzlify/shared/utils/typeUtils';
import { useVersion } from '@nuzlify/shared/hooks/useVersions';
import { getErrorDetail } from '@nuzlify/shared/utils/errorHandler';
import type { GymRosterEntry, GymSubtype, GymSummary } from '@nuzlify/shared/types/gym';
import type { Trainer } from '@nuzlify/shared/types/trainer';
import { DIFFICULTY_TIERS } from '@nuzlify/shared/utils/romhackMeta';

interface GymData extends GymSummary {
  pokemon?: GymRosterEntry[];
  trainer?: Trainer | null;
}

const PokemonSprite = ({ pokemonName, size = 64 }: { pokemonName: string; size?: number }) => {
  const { data: pokemonInfo, isLoading } = usePokemonInfoByName(pokemonName.toLowerCase());

  if (isLoading) {
    return (
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '8px',
          backgroundColor: 'var(--color-bg-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.7rem',
          color: 'var(--color-text-secondary)',
        }}
      >
        ...
      </div>
    );
  }

  if (!pokemonInfo?.name) {
    return (
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '8px',
          backgroundColor: 'var(--color-bg-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.7rem',
          color: 'var(--color-text-secondary)',
        }}
      >
        ?
      </div>
    );
  }

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '8px',
        backgroundColor: 'var(--color-bg-light)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <img
        src={getPokemonSpritePath(pokemonInfo.name)}
        alt={pokemonName}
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
  );
};

// Component to display Pokemon types
const PokemonTypes = ({ pokemonName, generation }: { pokemonName: string; generation?: number | null }) => {
  const { data: pokemonInfo, isLoading } = usePokemonInfoByName(pokemonName.toLowerCase());

  if (isLoading || !pokemonInfo?.types || pokemonInfo.types.length === 0) {
    return null;
  }

  return (
    <>
      {resolveTypes(pokemonInfo, generation).map((type) => (
        <PokemonTypeBadge key={type} type={type} />
      ))}
    </>
  );
};

const TransparentBadgeImage = ({
  src,
  alt,
  width,
  height,
}: {
  src: string;
  alt: string;
  width: string;
  height: string;
}) => {
  // The matte-stripped copy, kept with the src it was made from.
  const [processed, setProcessed] = useState<{ src: string; url: string } | null>(null);
  const resolvedSrc = processed?.src === src ? processed.url : src;

  useEffect(() => {
    let cancelled = false;

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(image, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;

        // Remove white matte/halo pixels while preserving real badge colors.
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const a = pixels[i + 3];
          if (a === 0) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const saturation = max === 0 ? 0 : (max - min) / max;
          const isNearWhite = r >= 236 && g >= 236 && b >= 236;
          const isLowSaturation = saturation <= 0.12;

          if (isNearWhite && isLowSaturation) {
            pixels[i + 3] = 0;
          }
        }

        ctx.putImageData(imageData, 0, 0);
        if (!cancelled) {
          setProcessed({ src, url: canvas.toDataURL('image/png') });
        }
      } catch {
        // Tainted canvas or similar: keep showing the original image.
      }
    };
    image.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      style={{
        width,
        height,
        objectFit: 'contain',
        backgroundColor: 'transparent',
      }}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
};

// Accent colors for trial/kahuna differentiation
const TRIAL_ACCENT = '#14b8a6';
const KAHUNA_ACCENT = '#f59e0b';

function getSubtypeAccent(subtype?: GymSubtype): string | null {
  if (subtype === 'trial') return TRIAL_ACCENT;
  if (subtype === 'kahuna') return KAHUNA_ACCENT;
  return null;
}

// Component for individual gym badge in timeline
const BadgeItem = ({
  gymNumber,
  badgeName,
  badgeImageUrl,
  location,
  isCompleted,
  isSelected,
  onClick,
  compact = false,
  gymSubtype,
  badgeType,
}: {
  gymNumber: string;
  badgeName: string;
  badgeImageUrl: string | null;
  location: string;
  badgeType?: string;
  isCompleted: boolean;
  isSelected: boolean;
  onClick: () => void;
  compact?: boolean;
  gymSubtype?: GymSubtype;
}) => {
  const badgeSize = compact ? '48px' : '56px';
  const subtypeAccent = getSubtypeAccent(gymSubtype);
  const isTrial = gymSubtype === 'trial';
  // Games without badge art (rom hacks) fall back to the gym's type icon.
  const typeIconUrl = badgeImageUrl ? null : resolveTypeIconUrl(badgeType);

  const typeAccent = getTypeAccent(badgeType);
  // Resting border carries the gym's specialty type; the trial/kahuna accent
  // still outranks it when a gym has one.
  const restingBorderColor = typeAccent || 'var(--color-border)';
  const selectedBorderColor = subtypeAccent || typeAccent || 'var(--color-pokemon-blue)';
  const selectedGlow = isCompleted
    ? '0 0 8px rgba(34, 197, 94, 0.45)'
    : subtypeAccent
      ? `0 0 8px ${subtypeAccent}66`
      : '0 0 8px rgba(79, 70, 229, 0.5)';

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: compact ? '6px' : '10px',
        cursor: 'pointer',
        padding: compact ? '10px 8px' : '14px',
        borderRadius: '12px',
        border: isCompleted
          ? '2px solid var(--color-pokemon-green)'
          : isSelected
            ? `2px solid ${selectedBorderColor}`
            : `1px solid ${restingBorderColor}`,
        backgroundColor: isSelected
          ? 'var(--color-bg-light)'
          : isCompleted
            ? 'var(--color-bg-card)'
            : 'var(--color-bg-light)',
        transition: 'all 150ms ease',
        minWidth: compact ? '0' : '120px',
        width: compact ? '100%' : 'auto',
        opacity: isCompleted || isSelected ? 1 : 0.6,
        boxShadow: isSelected ? selectedGlow : 'none',
      }}
      onMouseEnter={(e) => {
        if (!isSelected) {
          e.currentTarget.style.opacity = '1';
          if (!isCompleted) {
            e.currentTarget.style.borderColor = selectedBorderColor;
          }
        }
      }}
      onMouseLeave={(e) => {
        if (!isSelected) {
          if (isCompleted) {
            e.currentTarget.style.borderColor = 'var(--color-pokemon-green)';
          } else {
            e.currentTarget.style.borderColor = restingBorderColor;
          }
          e.currentTarget.style.opacity = isCompleted ? '1' : '0.6';
        }
      }}
    >
      {/* Badge/Crystal Icon */}
      <div
        style={{
          width: badgeSize,
          height: badgeSize,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {badgeImageUrl ? (
          <div style={{ transform: isTrial ? 'rotate(45deg)' : undefined }}>
            <TransparentBadgeImage
              src={badgeImageUrl}
              alt={badgeName}
              width={badgeSize}
              height={badgeSize}
            />
          </div>
        ) : typeIconUrl ? (
          <img
            src={typeIconUrl}
            alt={`${badgeType} type`}
            title={badgeName}
            width={badgeSize}
            height={badgeSize}
            style={{
              width: badgeSize,
              height: badgeSize,
              display: 'block',
              borderRadius: '50%',
              // Uncompleted gyms stay dimmed so the timeline still reads as progress.
              filter: isCompleted ? undefined : 'grayscale(0.65)',
              boxShadow: isCompleted
                ? `0 0 0 3px ${subtypeAccent || 'var(--color-pokemon-green)'}`
                : undefined,
            }}
          />
        ) : (
          <div
            style={{
              width: badgeSize,
              height: badgeSize,
              borderRadius: isTrial ? '4px' : '50%',
              transform: isTrial ? 'rotate(45deg)' : undefined,
              backgroundColor: isCompleted
                ? subtypeAccent || 'var(--color-pokemon-green)'
                : 'var(--color-bg-card)',
              border: `3px solid ${
                isCompleted
                  ? subtypeAccent || 'var(--color-pokemon-green)'
                  : subtypeAccent || 'var(--color-border)'
              }`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: compact ? '1.2rem' : '1.5rem',
              fontWeight: 'bold',
              color: isCompleted ? 'var(--color-text-white)' : 'var(--color-text-secondary)',
            }}
          >
            <span style={{ transform: isTrial ? 'rotate(-45deg)' : undefined }}>
              {gymNumber}
            </span>
          </div>
        )}
      </div>
      <div
        style={{
          textAlign: 'center',
          fontSize: compact ? '0.7rem' : '0.75rem',
          color: isCompleted ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
          fontWeight: isSelected ? 600 : 400,
          lineHeight: '1.3',
        }}
      >
        <div style={{ fontWeight: 600, marginBottom: '2px' }}>{badgeName}</div>
        <div style={{ fontSize: compact ? '0.65rem' : '0.7rem', opacity: 0.8 }}>{location}</div>
        {gymSubtype && (
          <div
            style={{
              fontSize: '0.6rem',
              fontWeight: 600,
              color: subtypeAccent || 'var(--color-text-secondary)',
              textTransform: 'capitalize',
              marginTop: '2px',
            }}
          >
            {gymSubtype === 'trial' ? 'Trial' : 'Kahuna'}
          </div>
        )}
      </div>
    </div>
  );
};

export const GymsPage = () => {
  useDocumentTitle('Gym Badges - Nuzlocke Tracker | Nuzlify');
  const navigate = useNavigate();
  const { currentGameFile } = useGameFile();
  const gameFileId = currentGameFile?.id ?? null;
  const [viewportWidth, setViewportWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  const { data: gymProgress = [], isLoading: isLoadingProgress } = useGymProgress(gameFileId);
  const { data: upcomingGymsResponse, isLoading: isLoadingUpcoming } = useUpcomingGyms(gameFileId);
  const gameName = currentGameFile?.game_name || null;
  const { data: versionData } = useVersion(gameName);
  const generation = versionData?.species_generation ?? versionData?.generation_id ?? null;

  const availableDifficulties = gameName ? DIFFICULTY_TIERS[gameName] ?? null : null;
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | undefined>(undefined);
  const activeDifficulty = availableDifficulties
    ? (selectedDifficulty ?? availableDifficulties[0])
    : undefined;

  const { data: versionGyms = [], isLoading: isLoadingVersionGyms } = useVersionGyms(gameName, activeDifficulty);
  const addGymMutation = useAddGym(gameFileId);

  // Derive max gym count from version data (e.g. 16 for HG/SS, 8 for most games)
  const maxGyms = useMemo(() => {
    if (versionGyms.length === 0) return 8;
    return Math.max(...versionGyms.map((g) => Number.parseInt(String(g.gym_number), 10)).filter(Number.isFinite));
  }, [versionGyms]);

  // Extract upcoming gyms from response and normalize gym_number to string
  const upcomingGyms: GymData[] = (upcomingGymsResponse?.upcoming_gyms || []).map((gym) => ({
    ...gym,
    gym_number: String(gym.gym_number), // Normalize to string for consistency
  }))
  .filter((gym) => {
    const gymNumber = Number.parseInt(gym.gym_number, 10);
    return Number.isFinite(gymNumber) && gymNumber >= 1 && gymNumber <= maxGyms;
  })
  // /upcoming-gyms is not difficulty-aware, so for games that have difficulty
  // tiers it returns one row per tier. Those rows override the (correctly
  // filtered) version gyms in the merge below, which would otherwise surface a
  // different tier's leader — e.g. the Difficult trainer while on Insane.
  .filter((gym) => !activeDifficulty || gym.difficulty === activeDifficulty);

  const completedGymNumbers = useMemo(() => new Set(
    gymProgress
      .map((gym) => Number.parseInt(String(gym.gym_number), 10))
      .filter((gymNumber) => Number.isFinite(gymNumber) && gymNumber >= 1 && gymNumber <= maxGyms)
  ), [gymProgress, maxGyms]);
  const completedGymCount = completedGymNumbers.size;
  const hasCompletedAllGyms = completedGymCount >= maxGyms;

  // Get all gyms (from version, merged with progress data) for display
  const allGyms: GymData[] = useMemo(() => {
    // Start with all version gyms to ensure we have complete data
    const versionGymsData: GymData[] = versionGyms
      .map((gym) => ({
        gym_number: String(gym.gym_number),
        gym_path: gym.gym_path,
        badge_path: gym.badge_path,
        location: gym.location || '',
        badge_name: gym.badge_name || '',
        trainer_name: gym.trainer_name,
        trainer_image: gym.trainer_image,
        badge_type: gym.badge_type,
        gym_subtype: gym.gym_subtype ?? null,
        pokemon: gym.pokemon,
        trainer: gym.trainer ?? null,
      }))
      .filter((gym) => {
        const gymNumber = Number.parseInt(gym.gym_number, 10);
        return Number.isFinite(gymNumber) && gymNumber >= 1 && gymNumber <= maxGyms;
      });

    const gymsMap = new Map<string, GymData>();
    
    // Add all version gyms first (these have complete data)
    versionGymsData.forEach(gym => {
      gymsMap.set(gym.gym_number, gym);
    });

    // Override with upcoming gyms data if available (they might have updated info)
    upcomingGyms.forEach(gym => {
      if (gymsMap.has(gym.gym_number)) {
        // Merge data, keeping version gym data as base but updating with upcoming gym data
        const existing = gymsMap.get(gym.gym_number)!;
        gymsMap.set(gym.gym_number, { ...existing, ...gym });
      } else {
        gymsMap.set(gym.gym_number, gym);
      }
    });

    // Sort by gym number and return array
    return Array.from(gymsMap.values()).sort((a, b) => {
      const numA = parseInt(a.gym_number, 10);
      const numB = parseInt(b.gym_number, 10);
      return numA - numB;
    });
  }, [versionGyms, upcomingGyms, maxGyms]);

  const hasTrialGyms = useMemo(() => {
    return allGyms.some(g => g.gym_subtype === 'trial' || g.gym_subtype === 'kahuna');
  }, [allGyms]);

  const trialNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    let trialCount = 0;
    for (const gym of allGyms) {
      if (gym.gym_subtype === 'trial') {
        trialCount++;
        map.set(gym.gym_number, trialCount);
      }
    }
    return map;
  }, [allGyms]);

  // Find the next gym that can be marked as completed
  const nextGymToComplete = useMemo(() => {
    const completedCount = completedGymCount;
    if (completedCount >= maxGyms) return null;
    const nextGymNum = completedCount + 1;
    return upcomingGyms.find(gym => parseInt(gym.gym_number, 10) === nextGymNum) || null;
  }, [completedGymCount, upcomingGyms, maxGyms]);

  const [selectedGymNumber, setSelectedGymNumber] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Select the first upcoming gym once gyms load, or the last one if all are done
  if (!selectedGymNumber && allGyms.length > 0) {
    if (hasCompletedAllGyms) {
      setSelectedGymNumber(String(maxGyms));
    } else {
      const firstUpcoming = allGyms.find((gym) => {
        const gymNumber = Number.parseInt(gym.gym_number, 10);
        return Number.isFinite(gymNumber) && !completedGymNumbers.has(gymNumber);
      }) || allGyms[0];
      setSelectedGymNumber(firstUpcoming.gym_number);
    }
  }

  useEffect(() => {
    if (!currentGameFile) {
      navigate('/game-files');
    }
  }, [currentGameFile, navigate]);

  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (!currentGameFile || !gameFileId) {
    return null;
  }

  const isLoading = isLoadingProgress || isLoadingUpcoming || isLoadingVersionGyms;

  const selectedGym = allGyms.find(gym => gym.gym_number === selectedGymNumber);
  const isSelectedGymCompleted = selectedGym 
    ? completedGymNumbers.has(Number.parseInt(String(selectedGym.gym_number), 10))
    : false;
  const canMarkSelectedGymCompleted =
    !isSelectedGymCompleted &&
    !!nextGymToComplete &&
    !!selectedGym &&
    selectedGym.gym_number === nextGymToComplete.gym_number;
  const isMobile = viewportWidth <= 768;
  const isSmallMobile = viewportWidth <= 480;

  const handleMarkGymCompleted = async () => {
    if (!nextGymToComplete) {
      setError('No gym available to mark as completed');
      return;
    }

    try {
      setError(null);
      const completedGymNumber = parseInt(nextGymToComplete.gym_number, 10);
      await addGymMutation.mutateAsync(completedGymNumber);
      setShowConfirmModal(false);

      // Automatically select the next gym after completion
      // Since gym numbers are sequential, calculate the next one
      const nextGymNum = completedGymNumber + 1;
      if (nextGymNum <= maxGyms) {
        // Set the next gym number directly (it will be found in allGyms once queries refetch)
        setSelectedGymNumber(String(nextGymNum));
      } else {
        // All gyms completed, keep current selection
        setSelectedGymNumber(nextGymToComplete.gym_number);
      }
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to mark gym as completed');
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-light)',
        padding: isMobile ? '20px 12px' : '40px 20px',
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: isMobile ? '16px' : '24px',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: isMobile ? 'stretch' : 'center',
            flexDirection: isMobile ? 'column' : 'row',
            gap: isMobile ? '10px' : '0',
          }}
        >
          <h1
            style={{
              color: 'var(--color-text-primary)',
              fontSize: isMobile ? '1rem' : '1.2rem',
              margin: 0,
              fontFamily: 'var(--font-pokemon)',
            }}
          >
            {hasTrialGyms ? 'Island Trials' : 'Gyms'}
          </h1>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: isMobile ? '100%' : 'auto' }}>
            {availableDifficulties && (
              <select
                value={activeDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                style={{
                  fontSize: isMobile ? '0.85rem' : '0.9rem',
                  padding: isMobile ? '10px 14px' : '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-light)',
                  color: 'var(--color-text-primary)',
                  cursor: 'pointer',
                  flex: isMobile ? 1 : undefined,
                }}
              >
                {availableDifficulties.map((d) => (
                  <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                ))}
              </select>
            )}
            <button
              className="btn btn-outline"
              onClick={() => navigate(`/dashboard?gameFileId=${gameFileId}`)}
              style={{
                fontSize: isMobile ? '0.85rem' : '0.9rem',
                padding: isMobile ? '10px 14px' : '8px 16px',
                flex: isMobile ? 1 : undefined,
              }}
            >
              {'<-'} Back to Dashboard
            </button>
          </div>
        </div>

        {/* Badge Timeline */}
        <div className="card" style={{ padding: isMobile ? '16px' : '24px' }}>
          <h2
            style={{
              color: 'var(--color-text-primary)',
              fontSize: isMobile ? '0.85rem' : '1rem',
              marginTop: 0,
              marginBottom: isMobile ? '14px' : '20px',
              fontWeight: 600,
              fontFamily: 'var(--font-pokemon)',
            }}
          >
            {hasTrialGyms ? 'Trial Progress' : 'Badge Timeline'}
          </h2>
          {isLoading ? (
            <p style={{ color: 'var(--color-text-secondary)' }}>Loading gyms...</p>
          ) : (
            <div
              style={{
                display: 'flex',
                gap: isMobile ? '8px' : '12px',
                justifyContent: 'flex-start',
                overflowX: 'auto',
                paddingBottom: '8px',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {Array.from({ length: maxGyms }, (_, i) => {
                const gymNumber = String(i + 1);
                const gym = allGyms.find(g => g.gym_number === gymNumber);
                const isCompleted = completedGymNumbers.has(i + 1);
                
                if (!gym) {
                  // Gym not yet loaded/available
                  return (
                    <BadgeItem
                      key={gymNumber}
                      gymNumber={gymNumber}
                      badgeName="???"
                      badgeImageUrl={null}
                      location="Unknown"
                      isCompleted={false}
                      isSelected={false}
                      onClick={() => {}}
                    />
                  );
                }

                return (
                  <BadgeItem
                    key={gymNumber}
                    gymNumber={gymNumber}
                    badgeName={gym.badge_name}
                    badgeImageUrl={resolveBadgeImageUrl(gym.badge_path || gym.gym_path)}
                    location={gym.location}
                    badgeType={gym.badge_type}
                    isCompleted={isCompleted}
                    isSelected={selectedGymNumber === gymNumber}
                    onClick={() => setSelectedGymNumber(gymNumber)}
                    gymSubtype={gym.gym_subtype}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Completed State */}
        {hasCompletedAllGyms && (
          <div className="card" style={{ padding: isMobile ? '16px' : '24px' }}>
            <h2
              style={{
                color: 'var(--color-text-primary)',
                fontSize: isMobile ? '1.25rem' : '1.55rem',
                marginTop: 0,
                marginBottom: '12px',
                fontWeight: 700,
              }}
            >
              {hasTrialGyms ? 'Island Challenge Completed' : 'Gym Challenge Completed'}
            </h2>
            <p
              style={{
                color: 'var(--color-text-secondary)',
                marginTop: 0,
                marginBottom: '18px',
                fontSize: isMobile ? '0.92rem' : '0.96rem',
              }}
            >
              {hasTrialGyms
                ? 'You have completed all trials and grand trials. Next up: prepare for the Elite Four.'
                : `You have earned all ${maxGyms} badges. Next up: prepare for the Elite Four.`}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                navigate(
                  `/trainers?gameName=${encodeURIComponent(currentGameFile.game_name)}&sortBy=${encodeURIComponent('elite four')}&scope=important` +
                    (activeDifficulty ? `&difficulty=${encodeURIComponent(activeDifficulty)}` : '')
                )
              }
              style={{
                fontSize: isMobile ? '0.9rem' : '0.95rem',
                padding: isMobile ? '12px 16px' : '10px 18px',
                width: isMobile ? '100%' : 'auto',
              }}
            >
              View Elite Four Trainers
            </button>
          </div>
        )}

        {/* Gym Detail Panel */}
        {selectedGym ? (
          <div
            className="card"
            style={{
              padding: isMobile ? '16px' : '24px',
              // Tint the panel border with the gym's specialty type; undefined
              // leaves the .card default in place for gyms with no type.
              borderColor: getTypeAccent(selectedGym.badge_type) ?? undefined,
            }}
          >
            <h2
              style={{
                color: 'var(--color-text-primary)',
                fontSize: isMobile ? '1.2rem' : '1.5rem',
                marginTop: 0,
                marginBottom: isMobile ? '12px' : '16px',
                fontWeight: 600,
              }}
            >
              {selectedGym.gym_subtype === 'trial'
                ? `Trial ${trialNumberMap.get(selectedGym.gym_number) ?? selectedGym.gym_number}: ${selectedGym.location}`
                : selectedGym.gym_subtype === 'kahuna'
                  ? `Grand Trial: ${selectedGym.trainer_name || selectedGym.location}`
                  : `Gym ${selectedGym.gym_number}: ${selectedGym.location}`}
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'minmax(160px, 0.7fr) 2.5fr',
                gap: isMobile ? '16px' : '24px',
                marginBottom: isMobile ? '16px' : '24px',
              }}
            >
              {/* Gym Info */}
              <div>
                <div
                  style={{
                    marginBottom: '12px',
                    padding: '12px',
                    backgroundColor: 'var(--color-bg-light)',
                    borderRadius: '8px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.85rem',
                      color: 'var(--color-text-secondary)',
                      marginBottom: '8px',
                    }}
                  >
                    Badge
                  </div>
                  {resolveBadgeImageUrl(selectedGym.badge_path || selectedGym.gym_path) ? (
                    <div
                      style={{
                        width: '64px',
                        height: '64px',
                        marginBottom: '8px',
                      }}
                    >
                      <TransparentBadgeImage
                        src={resolveBadgeImageUrl(selectedGym.badge_path || selectedGym.gym_path)!}
                        alt={selectedGym.badge_name}
                        width="100%"
                        height="100%"
                      />
                    </div>
                  ) : resolveTypeIconUrl(selectedGym.badge_type) ? (
                    <img
                      src={resolveTypeIconUrl(selectedGym.badge_type)!}
                      alt={`${selectedGym.badge_type} type`}
                      style={{
                        width: '64px',
                        height: '64px',
                        marginBottom: '8px',
                        display: 'block',
                      }}
                    />
                  ) : null}
                  <div
                    style={{
                      fontSize: '1.1rem',
                      fontWeight: 600,
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    {selectedGym.badge_name}
                  </div>
                </div>

                {selectedGym.trainer_name && (
                  <div
                    style={{
                      marginBottom: '12px',
                      padding: '12px',
                      backgroundColor: 'var(--color-bg-light)',
                      borderRadius: '8px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.85rem',
                        color: getSubtypeAccent(selectedGym.gym_subtype) || 'var(--color-text-secondary)',
                        marginBottom: '8px',
                      }}
                    >
                      {selectedGym.gym_subtype === 'trial'
                        ? 'Totem Pokemon'
                        : selectedGym.gym_subtype === 'kahuna'
                          ? 'Island Kahuna'
                          : 'Gym Leader'}
                    </div>
                    {resolveGymLeaderSpriteUrl(selectedGym) && (
                      <div
                        style={{
                          width: isSmallMobile ? '96px' : '120px',
                          height: isSmallMobile ? '96px' : '120px',
                          borderRadius: '8px',
                          backgroundColor: 'var(--color-bg-card)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                          border: '1px solid var(--color-border)',
                          marginBottom: '8px',
                        }}
                      >
                        <img
                          src={resolveGymLeaderSpriteUrl(selectedGym)!}
                          alt={selectedGym.trainer_name}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                            imageRendering: 'pixelated',
                          }}
                          onError={handleTrainerSpriteError}
                        />
                      </div>
                    )}
                    <div
                      style={{
                        fontSize: '1.1rem',
                        fontWeight: 600,
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      {selectedGym.trainer_name}
                    </div>
                  </div>
                )}

                {selectedGym.badge_type && (
                  <div
                    style={{
                      marginBottom: '12px',
                      padding: '12px',
                      backgroundColor: 'var(--color-bg-light)',
                      borderRadius: '8px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.85rem',
                        color: 'var(--color-text-secondary)',
                        marginBottom: '4px',
                      }}
                    >
                      Type Specialty
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <PokemonTypeBadge type={selectedGym.badge_type.toLowerCase()} />
                    </div>
                  </div>
                )}

                {isSelectedGymCompleted && (
                  <div
                    style={{
                      padding: '12px',
                      backgroundColor: 'var(--color-pokemon-green)',
                      borderRadius: '8px',
                      color: 'var(--color-text-white)',
                      fontWeight: 600,
                      textAlign: 'center',
                    }}
                  >
                    ✓ Completed
                  </div>
                )}
              </div>

              {/* Gym Leader Team - use TrainerCard when trainer is mapped, else fallback */}
              <div style={{ minWidth: 0 }}>
                <h3
                  style={{
                    color: 'var(--color-text-primary)',
                    fontSize: isMobile ? '1rem' : '1.1rem',
                    marginTop: 0,
                    marginBottom: isMobile ? '12px' : '16px',
                    fontWeight: 600,
                  }}
                >
                  {selectedGym.gym_subtype === 'trial'
                    ? 'Totem Pokemon'
                    : selectedGym.gym_subtype === 'kahuna'
                      ? 'Kahuna Team'
                      : 'Gym Leader Team'}
                </h3>
                {selectedGym.trainer ? (
                  <TrainerCard
                    trainer={selectedGym.trainer}
                    gameFileId={gameFileId}
                    canEvaluateMatchup={!!gameFileId}
                    defaultExpanded
                    movesLayout={isMobile ? 'row' : '2x2'}
                  />
                ) : selectedGym.pokemon && Array.isArray(selectedGym.pokemon) && selectedGym.pokemon.length > 0 ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(auto-fit, minmax(${isSmallMobile ? 120 : 140}px, 1fr))`,
                      gap: isMobile ? '10px' : '12px',
                    }}
                  >
                    {selectedGym.pokemon.map((poke, index) => {
                      const pokemonName = typeof poke === 'string' ? poke : poke.name;
                      const level = typeof poke === 'object' && poke.level ? poke.level : null;
                      
                      return (
                        <div
                          key={index}
                          style={{
                            padding: isMobile ? '10px' : '14px',
                            borderRadius: '10px',
                            border: '1px solid var(--color-border)',
                            backgroundColor: 'var(--color-bg-card)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '10px',
                          }}
                        >
                          <PokemonSprite pokemonName={pokemonName} size={isSmallMobile ? 60 : 72} />
                          <div
                            style={{
                              textAlign: 'center',
                              width: '100%',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '4px',
                            }}
                          >
                            <div
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 600,
                                color: 'var(--color-text-primary)',
                                textTransform: 'capitalize',
                                fontFamily: 'var(--font-pokemon)',
                              }}
                            >
                              {pokemonName}
                            </div>
                            {level !== null && (
                              <div
                                style={{
                                  fontSize: '0.6rem',
                                  color: 'var(--color-text-secondary)',
                                  fontFamily: 'var(--font-pokemon)',
                                }}
                              >
                                Lv. {level}
                              </div>
                            )}
                            <div
                              style={{
                                display: 'flex',
                                gap: '4px',
                                justifyContent: 'center',
                                flexWrap: 'wrap',
                                marginTop: '2px',
                              }}
                            >
                              <PokemonTypes pokemonName={pokemonName} generation={generation} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: 'var(--color-text-secondary)' }}>
                    Team information not available.
                  </p>
                )}
              </div>
            </div>

            {/* Bottom Action Row */}
            {(canMarkSelectedGymCompleted || !!selectedGym.trainer_name) && (
              <div
                style={{
                  marginTop: '16px',
                  paddingTop: '16px',
                  borderTop: '1px solid var(--color-border)',
                  display: 'flex',
                  alignItems: isMobile ? 'stretch' : 'center',
                  justifyContent: 'flex-start',
                  flexDirection: isMobile ? 'column' : 'row',
                  gap: '12px',
                  flexWrap: isMobile ? 'nowrap' : 'wrap',
                }}
              >
                {canMarkSelectedGymCompleted ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowConfirmModal(true)}
                  style={{
                    fontSize: isMobile ? '0.9rem' : '0.9rem',
                    padding: isMobile ? '12px 16px' : '10px 20px',
                    width: isMobile ? '100%' : 'auto',
                  }}
                >
                  {selectedGym.gym_subtype === 'trial'
                    ? `Mark Trial ${trialNumberMap.get(selectedGym.gym_number) ?? selectedGym.gym_number} Completed`
                    : selectedGym.gym_subtype === 'kahuna'
                      ? `Mark Grand Trial Completed`
                      : `Mark Gym ${selectedGym.gym_number} Completed`}
                </button>
                ) : null}
                {selectedGym.trainer_name && (() => {
                  let searchTerm = selectedGym.trainer_name!;
                  let sortBy = 'gym leader';
                  if (selectedGym.gym_subtype === 'trial') {
                    const name = selectedGym.trainer_name!;
                    if (name.toLowerCase() === 'mina') {
                      searchTerm = '';
                      sortBy = "minas trial";
                    } else {
                      searchTerm = name;
                      sortBy = 'totem pokemon';
                    }
                  } else if (selectedGym.gym_subtype === 'kahuna') {
                    searchTerm = selectedGym.trainer_name!;
                    sortBy = 'island kahuna';
                  }
                  // Carry the viewed difficulty across so /trainers scouts the
                  // same tier instead of falling back to its first option.
                  const difficultyParam = activeDifficulty
                    ? `&difficulty=${encodeURIComponent(activeDifficulty)}`
                    : '';
                  const trainerUrl = `/trainers?search=${encodeURIComponent(searchTerm)}&sortBy=${encodeURIComponent(sortBy)}&scope=important${difficultyParam}`;
                  return (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => navigate(trainerUrl)}
                      style={{
                        fontSize: isMobile ? '0.9rem' : '0.95rem',
                        padding: isMobile ? '12px 16px' : '10px 18px',
                        marginLeft: isMobile ? 0 : 'auto',
                        width: isMobile ? '100%' : 'auto',
                      }}
                    >
                      SEE DETAILS IN TRAINER TAB
                    </button>
                  );
                })()}
              </div>
            )}
          </div>
        ) : null}

        {/* Error Display */}
        {error && (
          <div
            style={{
              padding: '12px',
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
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && nextGymToComplete && (
        <div
          className="modal-overlay"
          onClick={() => setShowConfirmModal(false)}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: isMobile ? 'calc(100vw - 24px)' : '480px',
              padding: isMobile ? '16px' : '24px',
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
              {nextGymToComplete.gym_subtype === 'trial'
                ? `Mark ${nextGymToComplete.location} as Completed?`
                : nextGymToComplete.gym_subtype === 'kahuna'
                  ? `Mark Grand Trial (${nextGymToComplete.trainer_name || nextGymToComplete.location}) as Completed?`
                  : `Mark Gym ${nextGymToComplete.gym_number} as Completed?`}
            </h2>
            <p
              style={{
                color: 'var(--color-text-secondary)',
                marginBottom: '20px',
              }}
            >
              {nextGymToComplete.gym_subtype === 'trial'
                ? `This will mark ${nextGymToComplete.location} as completed. Reward: ${nextGymToComplete.badge_name}.`
                : nextGymToComplete.gym_subtype === 'kahuna'
                  ? `This will mark the Grand Trial against ${nextGymToComplete.trainer_name || 'the Kahuna'} as completed. Reward: ${nextGymToComplete.badge_name}.`
                  : `This will mark the ${nextGymToComplete.badge_name} Badge as earned at ${nextGymToComplete.location}.`}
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
              }}
            >
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setShowConfirmModal(false);
                  setError(null);
                }}
                style={{ fontSize: '0.85rem', padding: '8px 14px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleMarkGymCompleted}
                disabled={addGymMutation.isPending}
                style={{ fontSize: '0.85rem', padding: '8px 14px' }}
              >
                {addGymMutation.isPending ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
