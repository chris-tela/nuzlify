/**
 * Displays game files in a Pokemon-style save screen format
 */
import { SAVE_FILE_ACCEPT, saveStateMessage } from '../utils/saveFileTypes';
import { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useGameFile } from '../hooks/useGameFile';
import { usePartyPokemon } from '../hooks/usePokemon';
import { useGymProgress } from '../hooks/useGyms';
import { usePokemon } from '../hooks/usePokemon';
import { useVersions } from '../hooks/useVersions';
import { getGameFiles, deleteGameFile, accessGameFile } from '../services/gameFileService';
import { parseSaveFile, createGameFileFromSave, updateGameFileFromSave, planUpdateFromSave } from '../services/saveFileService';
import { SaveFileUpload } from '../components/SaveFileUpload';
import { SavePreviewModal } from '../components/SavePreviewModal';
import { getPokemonSpritePath } from '../utils/pokemonSprites';
import { formatGameName } from '../utils/formatGameName';
import { gameCoverPath } from '../utils/gameCovers';
import type { MergePreview, ParsedSavePreview, Pokemon, SaveImportChoices } from '../types';
import { getErrorDetail, getErrorDetailRaw } from '../utils/errorHandler';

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

// Hacks with a Complete and a Classic patch, and whose stats Classic keeps.
const CLASSIC_STATS: Record<string, string> = {
  'renegade-platinum': 'USUM',
  'blaze-black-2-redux': 'Gen 8',
  'volt-white-2-redux': 'Gen 8',
  'sacred-gold': 'Gen 4',
  'storm-silver': 'Gen 4',
};

// Mirrors GUEST_MAX_GAME_FILES in the backend. The API is the real gate; this
// only lets us show the prompt instead of surfacing a bare 403.
const GUEST_MAX_GAME_FILES = 4;
const GUEST_LIMIT_MESSAGE = 'Create an account to create more game files!';

export const GameFilesPage = () => {
  useDocumentTitle('My Nuzlocke Runs | Nuzlify');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { logout, isGuest } = useAuth();
  const { gameFiles, setGameFiles, currentGameFile, setCurrentGameFile } = useGameFile();
  const isAtGuestLimit = isGuest && gameFiles.length >= GUEST_MAX_GAME_FILES;
  const { data: versions = [], isLoading: isLoadingVersions } = useVersions();
  // Games whose saves the parser can actually read. Rom hacks are excluded, so
  // their cards hide "Update Save" rather than failing after a file is picked.
  const saveImportableVersions = useMemo(
    () =>
      new Set(
        versions
          .filter((v) => v.supports_save_import)
          .map((v) => v.version_name.toLowerCase())
      ),
    [versions]
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 640);
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // On phones, scroll the new game form to the top so the whole form is on screen.
  const createFormRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (showCreateForm && isMobile) {
      createFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [showCreateForm, isMobile]);
  const [hasLoadedGameFiles, setHasLoadedGameFiles] = useState(false);
  // A failed load must not look like "no runs": that hid a guest's runs and
  // then the guest limit refused their import with no visible reason.
  const [loadFailed, setLoadFailed] = useState(false);
  const [trainerName, setTrainerName] = useState('');
  const [selectedGame, setSelectedGame] = useState('');
  const [romhackVariant, setRomhackVariant] = useState<'complete' | 'classic'>('complete');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showImportForm, setShowImportForm] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<ParsedSavePreview | null>(null);
  const [importConfirmLoading, setImportConfirmLoading] = useState(false);

  const [updateGameFileId, setUpdateGameFileId] = useState<number | null>(null);
  const [updatePreview, setUpdatePreview] = useState<ParsedSavePreview | null>(null);
  const [updateMergePreview, setUpdateMergePreview] = useState<MergePreview | null>(null);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateConfirmLoading, setUpdateConfirmLoading] = useState(false);

  // Only the newest load may update the page, so an older request that fails
  // late can't show an error over runs that did load.
  const latestLoad = useRef(0);
  const loadGameFiles = async () => {
    const load = ++latestLoad.current;
    setLoadFailed(false);
    try {
      const files = await getGameFiles();
      if (load !== latestLoad.current) return;
      // Don't auto-select - user must click "Load" to select a game file.
      setGameFiles(files);
      setHasLoadedGameFiles(true);
    } catch (error) {
      if (load !== latestLoad.current) return;
      console.error('Failed to load game files:', error);
      setLoadFailed(true);
    }
  };

  // Load game files on mount
  useEffect(() => {
    loadGameFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setGameFiles]);

  // A user with no runs has nothing to select, so drop them straight into game
  // selection rather than an empty save screen. Derived from the run count so it
  // also fires when the last run is deleted, not just on first load. Clicking
  // Cancel still leaves the empty-state card reachable.
  useEffect(() => {
    if (hasLoadedGameFiles && gameFiles.length === 0) {
      setShowCreateForm(true);
    }
  }, [hasLoadedGameFiles, gameFiles.length]);

  useEffect(() => {
    const preselect = searchParams.get('game');
    if (preselect) {
      setSelectedGame(preselect);
      setShowCreateForm(true);
    }
  }, [searchParams]);

  // A game picked by the link (?game=, from a guide or a public map) can sit far down the list, which scrolls on
  // its own, so bring its tile into the middle of the list where it can be seen.
  const versionListRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const preselect = searchParams.get('game');
    const list = versionListRef.current;
    if (!preselect || !list || !showCreateForm) return;
    const tile = list.querySelector<HTMLElement>(`[data-version="${CSS.escape(preselect)}"]`);
    if (!tile) return;
    const offset = tile.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += offset - (list.clientHeight - tile.offsetHeight) / 2;
  }, [searchParams, showCreateForm, isLoadingVersions, versions.length]);

  const handleLogout = async () => {
    await logout();
    navigate('/login?logout=true', { replace: true });
  };

  const handleDeleteGameFile = async (gameFileId: number) => {
    if (window.confirm('Are you sure you want to delete this game file?')) {
      try {
        await deleteGameFile(gameFileId);
        const updatedFiles = gameFiles.filter((gf) => gf.id !== gameFileId);
        setGameFiles(updatedFiles);
        if (currentGameFile?.id === gameFileId) {
          setCurrentGameFile(null);
        }
      } catch (error) {
        console.error('Failed to delete game file:', error);
      }
    }
  };

  const handleCreateGameFile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!selectedGame) {
      setError('Please select a game');
      return;
    }

    setIsCreating(true);
    try {
      // Do not create the game file yet; move to starter selection first.
      const params = new URLSearchParams({ gameName: selectedGame });
      if (trainerName.trim()) {
        params.set('trainerName', trainerName.trim());
      }
      if (CLASSIC_STATS[selectedGame]) {
        params.set('romhackVariant', romhackVariant);
      }
      navigate(`/starters?${params.toString()}`);
    } catch (err) {
      setError(getErrorDetail(err) || 'Failed to continue to starter selection');
    } finally {
      setIsCreating(false);
    }
  };

  const handleImportFileSelected = async (file: File) => {
    setImportError(null);
    setImportLoading(true);
    try {
      const preview = await parseSaveFile(file);
      setImportPreview(preview);
    } catch (err) {
      const detail = getErrorDetailRaw(err);
      let msg: string;
      if (typeof detail === 'string') msg = detail;
      else if (Array.isArray(detail) && detail.length > 0) {
        const first = detail[0] as { msg?: string; loc?: (string | number)[] } | null;
        msg = first?.msg ?? (first?.loc ? `${first.loc.join('.')}: ${first.msg}` : JSON.stringify(first));
      } else msg = (err instanceof Error && err.message) || 'Failed to parse save file';
      setImportError(msg);
    } finally {
      setImportLoading(false);
    }
  };

  const handleImportConfirm = async (choices: SaveImportChoices, gameName?: string) => {
    if (!importPreview || !gameName) return;
    setImportError(null);
    setImportConfirmLoading(true);
    try {
      await createGameFileFromSave(importPreview, gameName, choices);
      const files = await getGameFiles();
      setGameFiles(files);
      setImportPreview(null);
      setShowImportForm(false);
    } catch (err) {
      setImportError(getErrorDetail(err) || 'Failed to create game file from save');
    } finally {
      setImportConfirmLoading(false);
    }
  };

  const handleImportCancel = () => {
    setImportPreview(null);
    setImportError(null);
  };

  const handleUpdateFileSelected = async (file: File, gameFileId: number) => {
    setUpdateError(null);
    setUpdateGameFileId(gameFileId);
    const stateMsg = saveStateMessage(file.name);
    if (stateMsg) {
      setUpdateError(stateMsg);
      return;
    }
    setUpdateMergePreview(null);
    setUpdateLoading(true);
    try {
      const preview = await parseSaveFile(file, gameFileId);
      // Client-side game mismatch pre-check
      const targetGameFile = gameFiles.find(gf => gf.id === gameFileId);
      if (targetGameFile && !preview.compatible_versions.includes(targetGameFile.game_name)) {
        setUpdateError(
          `This save is from ${preview.game} but this game file is ${formatGameName(targetGameFile.game_name)}.`
        );
        setUpdateLoading(false);
        return;
      }
      // What the update would change: matches, Pokémon not found, blocks.
      setUpdateMergePreview(await planUpdateFromSave(gameFileId, preview));
      setUpdatePreview(preview);
    } catch (err) {
      setUpdateError(getErrorDetail(err) || 'Failed to parse save file');
    } finally {
      setUpdateLoading(false);
    }
  };

  const handleUpdateConfirm = async (choices: SaveImportChoices) => {
    if (!updatePreview || !updateGameFileId) return;
    setUpdateError(null);
    setUpdateConfirmLoading(true);
    try {
      await updateGameFileFromSave(updateGameFileId, updatePreview, choices);
      const files = await getGameFiles();
      setGameFiles(files);
      // Invalidate React Query caches so cards/dashboard show updated data
      queryClient.invalidateQueries({ queryKey: ['pokemon', updateGameFileId] });
      queryClient.invalidateQueries({ queryKey: ['gyms', updateGameFileId] });
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      setUpdatePreview(null);
      setUpdateMergePreview(null);
      setUpdateGameFileId(null);
    } catch (err) {
      setUpdateError(getErrorDetail(err) || 'Failed to update game file from save');
    } finally {
      setUpdateConfirmLoading(false);
    }
  };

  const handleUpdateCancel = () => {
    setUpdatePreview(null);
    setUpdateMergePreview(null);
    setUpdateGameFileId(null);
    setUpdateError(null);
  };

  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const year = date.getFullYear();
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${month}/${day}/${year} ${hours}:${minutes}`;
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--color-bg-light)',
      padding: '40px 20px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '24px',
      position: 'relative',
    }}>
      {/* Header */}
      <div style={{
        width: '100%',
        maxWidth: '600px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '16px',
        marginBottom: '20px',
      }}>
        <h1 style={{
          color: 'var(--color-text-primary)',
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          margin: 0,
        }}>
          Game Files
        </h1>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          {currentGameFile && (
            <button
              onClick={() => navigate(`/dashboard?gameFileId=${currentGameFile.id}`)}
              className="btn btn-primary"
              style={{ fontSize: '14px', padding: '8px 16px' }}
            >
              Go to Dashboard
            </button>
          )}
          <button
            onClick={() => {
              // Importing a save creates a game file too, so it is capped the
              // same way as "New Game".
              if (!showImportForm && isAtGuestLimit) {
                setError(GUEST_LIMIT_MESSAGE);
                return;
              }
              setError(null);
              setShowImportForm(!showImportForm);
              setShowCreateForm(false);
            }}
            className="btn btn-primary"
            style={{ fontSize: '14px', padding: '8px 16px' }}
          >
            {showImportForm ? 'Cancel Import' : 'Import Save'}
          </button>
          <button
            onClick={() => {
              if (!showCreateForm && isAtGuestLimit) {
                setError(GUEST_LIMIT_MESSAGE);
                return;
              }
              setError(null);
              setShowCreateForm(!showCreateForm);
              setShowImportForm(false);
            }}
            className="btn btn-primary"
            style={{ fontSize: '14px', padding: '8px 16px' }}
          >
            {showCreateForm ? 'Cancel' : 'New Game'}
          </button>
          <button
            onClick={handleLogout}
            className="btn btn-outline"
            style={{ fontSize: '14px', padding: '8px 16px' }}
          >
            Logout
          </button>
        </div>
      </div>

      {/* Guest limit error */}
      {error && error.includes('Create an account') && (
        <div style={{
          maxWidth: '600px',
          width: '100%',
          padding: '12px',
          textAlign: 'center',
          border: '2px solid #F87171',
          borderRadius: '8px',
          backgroundColor: '#FEE2E2',
          color: '#991B1B',
          fontSize: '14px',
        }}>
          {error}
        </div>
      )}

      {/* Create Game File Form */}
      {showCreateForm && (
        <div ref={createFormRef} className="card" style={{
          scrollMarginTop: isMobile ? '8px' : undefined,
          maxWidth: '900px',
          width: '100%',
          boxSizing: 'border-box',
          padding: isMobile ? '16px' : '28px',
        }}>
          <h2 style={{
            color: 'var(--color-text-primary)',
            fontSize: '1.5rem',
            marginBottom: '20px',
          }}>
            Create New Game File
          </h2>
          <form onSubmit={handleCreateGameFile}>
            <div style={{ marginBottom: '20px' }}>
              <label
                htmlFor="trainer-name"
                style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontSize: '14px',
                  fontWeight: '600',
                  color: 'var(--color-text-primary)',
                }}
              >
                Trainer Name{' '}
                <span style={{ fontWeight: 400, color: 'var(--color-text-secondary)' }}>
                  (optional)
                </span>
              </label>
              <input
                id="trainer-name"
                type="text"
                value={trainerName}
                onChange={(e) => setTrainerName(e.target.value)}
                className="input"
                placeholder="Leave blank to use 'Trainer'"
                style={{ width: '100%', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label
                style={{
                  display: 'block',
                  marginBottom: '16px',
                  fontSize: '14px',
                  fontWeight: '600',
                  color: 'var(--color-text-primary)',
                }}
              >
                Game Version
              </label>
              {isLoadingVersions ? (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--color-text-secondary)' }}>
                  Loading games...
                </div>
              ) : (
                <div ref={versionListRef} style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
                  gap: isMobile ? '10px' : '16px',
                  // On phones, leave room for the rest of the form so it fits one screen.
                  maxHeight: isMobile ? 'max(220px, calc(100dvh - 330px))' : '500px',
                  overflowY: 'auto',
                  padding: '8px',
                }}>
                  {versions
                    .filter((v) => !v.retired)
                    .sort((a, b) => {
                      // First sort by generation_id
                      if (a.generation_id !== b.generation_id) {
                        return a.generation_id - b.generation_id;
                      }
                      // Then sort by version_id within the same generation
                      return a.version_id - b.version_id;
                    })
                    .map((version) => {
                    const gameImagePath = gameCoverPath(version.version_name);
                    const isSelected = selectedGame === version.version_name;
                    const coverPx = version.version_name.toLowerCase() === 'renegade-platinum' ? 64 : 80;

                    return (
                      <div
                        key={version.version_name}
                        data-version={version.version_name}
                        onClick={() => setSelectedGame(version.version_name)}
                        style={{
                          padding: '12px',
                          // Site purples: light on hover, dark when picked.
                          border: isSelected ? '2px solid #7E22CE' : '2px solid var(--color-border)',
                          borderRadius: '8px',
                          // A purple fill keeps the picked tile ahead of the lighter hover
                          // border on the dark theme, where #7E22CE alone reads dimmer.
                          backgroundColor: isSelected ? 'color-mix(in srgb, #7E22CE 18%, var(--color-bg-card))' : 'var(--color-bg-card)',
                          cursor: 'pointer',
                          transition: 'all 150ms ease',
                          textAlign: 'center',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                        onMouseEnter={(e) => {
                          if (!isSelected) {
                            e.currentTarget.style.borderColor = '#A855F7';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!isSelected) {
                            e.currentTarget.style.borderColor = 'var(--color-border)';
                          }
                        }}
                      >
                        {gameImagePath ? (
                          <img
                            src={gameImagePath}
                            alt={formatGameName(version.version_name)}
                            style={{
                              width: `${coverPx}px`,
                              height: `${coverPx}px`,
                              objectFit: 'contain',
                              display: 'block',
                            }}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div style={{
                            width: '80px',
                            height: '80px',
                            backgroundColor: 'var(--color-bg-light)',
                            borderRadius: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--color-text-secondary)',
                            fontSize: '10px',
                          }}>
                            No Image
                          </div>
                        )}
                        <div style={{
                          fontSize: '10px',
                          fontFamily: 'var(--font-pokemon)',
                          color: 'var(--color-text-primary)',
                          lineHeight: '1.2',
                          letterSpacing: '0px',
                        }}>
                          {formatGameName(version.version_name)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {CLASSIC_STATS[selectedGame] && (
              <div style={{ marginBottom: '24px' }}>
                <label
                  style={{
                    display: 'block',
                    marginBottom: '12px',
                    fontSize: '14px',
                    fontWeight: '600',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  Patch
                </label>
                <div style={{ display: 'flex', gap: '12px' }}>
                  {([
                    { id: 'complete', label: 'Complete', hint: 'Custom types, BST, and abilities (default)' },
                    { id: 'classic', label: 'Classic', hint: `${CLASSIC_STATS[selectedGame]} stats and canon types` },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRomhackVariant(opt.id)}
                      className="btn"
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '4px',
                        whiteSpace: 'normal',
                        height: 'auto',
                        lineHeight: 1.3,
                        border: romhackVariant === opt.id
                          ? '2px solid #7E22CE'
                          : '2px solid var(--color-border)',
                        backgroundColor: romhackVariant === opt.id
                          ? 'color-mix(in srgb, #7E22CE 18%, var(--color-bg-card))'
                          : 'var(--color-bg-card)',
                      }}
                    >
                      <div style={{ fontWeight: 700 }}>{opt.label}</div>
                      <div style={{ fontSize: '12px', fontWeight: 400, color: 'var(--color-text-secondary)' }}>{opt.hint}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div style={{
                marginBottom: '20px',
                padding: '12px',
                backgroundColor: '#FEE2E2',
                border: '2px solid #F87171',
                borderRadius: '8px',
                color: '#991B1B',
                fontSize: '14px',
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isCreating || isLoadingVersions}
              className="btn btn-primary"
              style={{
                width: '100%',
                fontSize: '16px',
                padding: '14px 24px',
              }}
            >
              {isCreating ? 'Loading...' : 'Next'}
            </button>
          </form>
        </div>
      )}

      {/* Import Save File Form */}
      {showImportForm && (
        <div className="card" style={{
          maxWidth: '900px',
          width: '100%',
          boxSizing: 'border-box',
          padding: isMobile ? '16px' : '28px',
        }}>
          <h2 style={{
            color: 'var(--color-text-primary)',
            fontSize: '1.5rem',
            marginBottom: '20px',
          }}>
            Import from Save File
          </h2>
          <SaveFileUpload
            onFileSelected={handleImportFileSelected}
            isLoading={importLoading}
            error={importError}
          />
        </div>
      )}

      {loadFailed && (
        <div role="alert" className="card" style={{
          maxWidth: '900px', width: '100%', boxSizing: 'border-box',
          padding: 'clamp(16px, 5vw, 24px)', textAlign: 'center',
          border: '1px solid #EF4444',
        }}>
          <p style={{ color: 'var(--color-text-primary)', fontSize: '16px', margin: '0 0 12px 0' }}>
            Couldn't load your runs. Check your connection and try again.
          </p>
          <button className="btn btn-primary" onClick={loadGameFiles} style={{ padding: '8px 20px' }}>
            Try again
          </button>
        </div>
      )}

      {/* Game Files List - Only show when not creating new game, and only
          once the runs have actually loaded. */}
      {!showCreateForm && hasLoadedGameFiles && (
        <>
          {gameFiles.length === 0 ? (
            <div className="card" style={{
              maxWidth: '600px',
              width: '100%',
              boxSizing: 'border-box',
              padding: 'clamp(20px, 6vw, 40px)',
              textAlign: 'center',
            }}>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '18px' }}>
                No game files found. Create a new game file to get started!
              </p>
            </div>
          ) : (
            <div style={{
              width: '100%',
              maxWidth: '600px',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
            }}>
              {gameFiles.map((gameFile) => (
                <GameFileCard
                  key={gameFile.id}
                  gameFile={gameFile}
                  isSelected={currentGameFile?.id === gameFile.id}
                  onSelect={() => {
                    setCurrentGameFile(gameFile);
                    accessGameFile(gameFile.id).catch((err) => console.error('Failed to record access:', err));
                    navigate(`/dashboard?gameFileId=${gameFile.id}`);
                  }}
                  onDelete={() => handleDeleteGameFile(gameFile.id)}
                  onUpdateFromSave={handleUpdateFileSelected}
                  updateLoading={updateLoading && updateGameFileId === gameFile.id}
                  updateError={updateGameFileId === gameFile.id ? updateError : null}
                  supportsSaveImport={saveImportableVersions.has(gameFile.game_name.toLowerCase())}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Last saved info at bottom */}
      {currentGameFile?.created_at && (
        <div style={{
          marginTop: 'auto',
          paddingTop: '20px',
          color: 'var(--color-text-secondary)',
          fontSize: '14px',
        }}>
          Created on {formatDate(currentGameFile.created_at)}
        </div>
      )}

      {/* Import preview modal */}
      {importPreview && (
        <SavePreviewModal
          preview={importPreview}
          mode="create"
          onConfirm={handleImportConfirm}
          onCancel={handleImportCancel}
          isLoading={importConfirmLoading}
          error={importError}
        />
      )}

      {/* Update preview modal */}
      {updatePreview && (
        <SavePreviewModal
          preview={updatePreview}
          mode="update"
          mergePreview={updateMergePreview}
          onConfirm={handleUpdateConfirm}
          onCancel={handleUpdateCancel}
          isLoading={updateConfirmLoading}
          error={updateError}
        />
      )}
    </div>
  );
};

interface GameFileCardProps {
  gameFile: import('../types').GameFile;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onUpdateFromSave: (file: File, gameFileId: number, existingPokemon: Pokemon[]) => void;
  updateLoading?: boolean;
  updateError?: string | null;
  /** Rom hacks have no readable save format, so there is nothing to update from. */
  supportsSaveImport?: boolean;
}

const GameFileCard = ({ gameFile, isSelected, onSelect, onDelete, onUpdateFromSave, updateLoading, updateError, supportsSaveImport = true }: GameFileCardProps) => {
  const navigate = useNavigate();
  const updateFileRef = useRef<HTMLInputElement>(null);
  const { data: partyPokemon = [], isLoading: isLoadingParty } = usePartyPokemon(gameFile.id);
  const { data: gymProgress = [], isLoading: isLoadingGyms } = useGymProgress(gameFile.id);
  const { data: allPokemon = [], isLoading: isLoadingPokemon } = usePokemon(gameFile.id);

  const isLoading = isLoadingParty || isLoadingGyms || isLoadingPokemon;

  const gymBadgesCount = gymProgress?.length || 0;
  const pokedexCount = allPokemon?.length || 0;

  // Create array of 6 pokemon slots (fill with party pokemon, pad with nulls)
  const pokemonSlots = Array.from({ length: 6 }, (_, i) => partyPokemon[i] || null);

  const gameImagePath = gameCoverPath(gameFile.game_name);
  const isRenegadePlatinum = gameFile.game_name.toLowerCase() === 'renegade-platinum';

  return (
    <div className="card" style={{
      padding: '28px',
      border: isSelected ? '2px solid #9333EA' : '2px solid var(--color-border)',
      boxShadow: isSelected ? '0 0 16px rgba(147, 51, 234, 0.4), 0 0 32px rgba(147, 51, 234, 0.15)' : 'none',
      cursor: 'pointer',
      transition: 'all 150ms ease',
      backgroundColor: 'var(--color-bg-card)',
      maxWidth: '100%',
    }}
    onClick={onSelect}
    >
      {/* Game Image */}
      {gameImagePath && (
        <div style={{
          width: '100%',
          marginBottom: '20px',
          borderRadius: '8px',
          overflow: 'hidden',
          backgroundColor: 'var(--color-bg-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <img
            src={gameImagePath}
            alt={formatGameName(gameFile.game_name)}
            style={{
              maxWidth: isRenegadePlatinum ? '220px' : '100%',
              height: 'auto',
              maxHeight: isRenegadePlatinum ? '200px' : '300px',
              objectFit: 'contain',
              display: 'block',
            }}
            onError={(e) => {
              // Hide image if it fails to load
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>
      )}

      {/* Trainer Name */}
      <div style={{
        color: 'var(--color-text-primary)',
        fontSize: '14px',
        marginBottom: '12px',
        fontFamily: 'var(--font-pokemon)',
        lineHeight: '1.0',
        letterSpacing: '0px',
      }}>
        {gameFile.trainer_name}
      </div>

      {/* Location */}
      <div style={{
        color: 'var(--color-text-primary)',
        fontSize: '12px',
        marginBottom: '6px',
        fontFamily: 'var(--font-pokemon)',
        lineHeight: '1.4',
        letterSpacing: '0px',
      }}>
        {formatGameName(gameFile.game_name)}
      </div>

      {/* Starter Pokemon */}
      {gameFile.starter_pokemon && (
        <div style={{
          color: 'var(--color-text-secondary)',
          fontSize: '11px',
          marginBottom: '4px',
          fontFamily: 'var(--font-pokemon)',
          lineHeight: '1.2',
          letterSpacing: '0px',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
        }}>
          <span>Starter:</span>
          {getPokemonSpritePath(gameFile.starter_pokemon) ? (
            <img
              src={getPokemonSpritePath(gameFile.starter_pokemon)}
              alt={gameFile.starter_pokemon}
              style={{
                width: '48px',
                height: '48px',
                objectFit: 'contain',
                imageRendering: 'pixelated',
              }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : null}
          <span style={{ textTransform: 'capitalize' }}>
            {gameFile.starter_pokemon.replace(/-/g, ' ')}
          </span>
        </div>
      )}

      {/* Stats */}
      <div style={{
        color: 'var(--color-text-primary)',
        fontSize: '10px',
        marginBottom: '20px',
        display: 'flex',
        gap: '16px',
        flexWrap: 'wrap',
        fontFamily: 'var(--font-pokemon)',
        lineHeight: '1.4',
        letterSpacing: '0px',
      }}>
        {isLoading ? (
          <span style={{ color: 'var(--color-text-secondary)' }}>Loading...</span>
        ) : (
          <>
            <span>Gym Badges: {gymBadgesCount}</span>
            <span>Pokédex: {pokedexCount}</span>
          </>
        )}
      </div>

      {/* Divider */}
      <div style={{
        height: '1px',
        backgroundColor: 'var(--color-border)',
        marginBottom: '20px',
      }} />

      {/* Party Pokemon Sprites */}
      <div style={{
        display: 'flex',
        gap: '12px',
        marginBottom: '24px',
        justifyContent: 'center',
        flexWrap: 'wrap',
      }}>
        {isLoading ? (
          <div style={{ color: 'var(--color-text-secondary)', fontSize: '14px' }}>Loading party...</div>
        ) : (
          pokemonSlots.map((pokemon, index) => (
            <div
              key={index}
              style={{
                width: '72px',
                height: '72px',
                backgroundColor: pokemon ? 'transparent' : 'var(--color-bg-light)',
                border: pokemon ? 'none' : '1px solid var(--color-border)',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {pokemon ? (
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
                    // Fallback if image fails to load
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : null}
            </div>
          ))
        )}
      </div>

      {/* Hidden file input for save update */}
      <input
        ref={updateFileRef}
        type="file"
        accept={SAVE_FILE_ACCEPT}
        style={{ display: 'none' }}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onUpdateFromSave(file, gameFile.id, allPokemon);
            e.target.value = '';
          }
        }}
      />

      {/* Action Buttons */}
      <div style={{
        display: 'flex',
        gap: '12px',
        justifyContent: 'center',
        flexWrap: 'wrap',
      }}>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          className="btn btn-primary"
          style={{
            flex: 1,
            maxWidth: '160px',
            backgroundColor: isSelected ? '#9333EA' : 'transparent',
            border: '2px solid #9333EA',
            color: isSelected ? 'var(--color-text-white)' : '#9333EA',
          }}
        >
          {isSelected ? 'Selected' : 'Load'}
        </button>
        {GAME_TO_GUIDE[gameFile.game_name.toLowerCase()] && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/guides/${GAME_TO_GUIDE[gameFile.game_name.toLowerCase()]}?from=game-files`);
            }}
            className="btn btn-outline"
            style={{
              flex: 1,
              maxWidth: '160px',
            }}
          >
            View Guide
          </button>
        )}
        {supportsSaveImport && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              updateFileRef.current?.click();
            }}
            className="btn btn-outline"
            disabled={updateLoading}
            style={{
              flex: 1,
              maxWidth: '160px',
            }}
          >
            {updateLoading ? 'Parsing...' : 'Update Save'}
          </button>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="btn btn-outline-danger"
          style={{
            flex: 1,
            maxWidth: '160px',
          }}
        >
          Delete
        </button>
      </div>
      {updateError && (
        <div style={{
          marginTop: '12px',
          padding: '8px',
          backgroundColor: '#FEE2E2',
          border: '1px solid #F87171',
          borderRadius: '8px',
          color: '#991B1B',
          fontSize: '12px',
        }}>
          {updateError}
        </div>
      )}
    </div>
  );
};
