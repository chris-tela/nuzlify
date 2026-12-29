import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { useGymProgress, useVersionGyms } from '@nuzlify/shared/hooks/useGyms';
import { usePokemon } from '@nuzlify/shared/hooks/usePokemon';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { cardPalette, type CardTheme } from './palette';
import { renderCard } from './renderCard';
import { buildRunSummary, displayName, type RunOutcome, type RunSummary } from './runSummary';
import './FinishRunModal.css';

interface FinishRunModalProps {
  gameFileId: number;
  gameName: string;
  onClose: () => void;
}

type CardImage = { run: RunSummary; theme: CardTheme; url: string | null };

/** The finished run, full screen. The controls sit on top, so they are never in the picture. */
function RunScreen({ run, fileName, onBack, onClose }: { run: RunSummary; fileName: string; onBack: () => void; onClose: () => void }) {
  const { theme: appTheme } = useTheme();
  const [theme, setTheme] = useState<CardTheme>(appTheme);
  const [image, setImage] = useState<CardImage | null>(null);

  useEffect(() => {
    let cancelled = false;
    renderCard(run, theme)
      .then((blob) => {
        if (!cancelled) setImage({ run, theme, url: URL.createObjectURL(blob) });
      })
      .catch(() => {
        if (!cancelled) setImage({ run, theme, url: null });
      });
    return () => { cancelled = true; };
  }, [run, theme]);

  // Free each picture once the next one has taken its place.
  useEffect(() => () => {
    if (image?.url) URL.revokeObjectURL(image.url);
  }, [image]);

  const current = image?.run === run && image.theme === theme ? image : null;

  // The bar and the backdrop change together with the picture.
  const shownTheme = image?.theme ?? theme;

  return (
    <div
      className="run-screen"
      data-theme={shownTheme}
      role="dialog"
      aria-modal="true"
      aria-label="Your run"
      style={{ background: cardPalette(shownTheme, run.outcome === 'wiped').background }}
    >
      <div className="run-screen-picture">
        {!image && <p role="status">Loading your run...</p>}
        {image && !image.url && <p role="alert">Couldn't make the image. Go back and try again.</p>}
        {image?.url && <img src={image.url} alt={`${run.title}: ${run.gameTitle}`} />}
      </div>
      <div className="run-screen-bar">
        <button type="button" className="btn btn-outline" onClick={onBack}>Back</button>
        <div className="edit-tabs">
          {(['dark', 'light'] as const).map((option) => (
            <button key={option} type="button" className={`edit-tab ${theme === option ? 'active' : ''}`} aria-pressed={theme === option} onClick={() => setTheme(option)}>
              {option === 'dark' ? 'Dark' : 'Light'}
            </button>
          ))}
        </div>
        {current?.url
          ? <a className="btn btn-primary" href={current.url} download={fileName}>Save picture</a>
          : <button type="button" className="btn btn-primary" disabled>Save picture</button>}
        <button type="button" className="run-screen-close" aria-label="Close" onClick={onClose}>×</button>
      </div>
    </div>
  );
}

export function FinishRunModal({ gameFileId, gameName, onClose }: FinishRunModalProps) {
  const pokemon = usePokemon(gameFileId);
  const progress = useGymProgress(gameFileId);
  const gyms = useVersionGyms(gameName);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  /** undefined: not chosen yet. null: skipped. */
  const [mvpId, setMvpId] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Hold the page behind still. Its scrollbar goes away, so pad for the gap it leaves.
  useEffect(() => {
    const root = document.documentElement;
    const { body } = document;
    const before = { overflow: root.style.overflow, padding: body.style.paddingRight };
    const scrollbar = root.clientWidth ? window.innerWidth - root.clientWidth : 0;
    root.style.overflow = 'hidden';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = before.overflow;
      body.style.paddingRight = before.padding;
    };
  }, []);

  const run = useMemo(
    () => outcome && mvpId !== undefined
      ? buildRunSummary({ gameName, pokemon: pokemon.data ?? [], outcome, mvpId, gymProgress: progress.data ?? [], versionGyms: gyms.data ?? [] })
      : null,
    [gameName, outcome, mvpId, pokemon.data, progress.data, gyms.data],
  );

  const mons = pokemon.data ?? [];
  const groups = [
    { label: outcome === 'wiped' ? 'Final team' : 'Champions', mons: mons.filter((p) => p.status === 'Party') },
    { label: 'Retired', mons: mons.filter((p) => p.status !== 'Party' && p.status !== 'Fainted') },
    { label: 'Fainted', mons: mons.filter((p) => p.status === 'Fainted') },
  ];

  const content = () => {
    if (pokemon.isLoading || progress.isLoading || gyms.isLoading) return <p role="status">Loading your run...</p>;
    if (pokemon.isError || progress.isError || gyms.isError) return <p role="alert">Couldn't load your run. Check your connection and try again.</p>;
    if (!outcome) {
      return (
        <>
          <h2>Share run</h2>
          <p>See your whole run on one screen, and save it as a picture to share.</p>
          <div className="finish-run-outcomes">
            <button type="button" className="finish-run-outcome" style={{ '--outcome': '#A855F7' } as CSSProperties} onClick={() => setOutcome('won')}>
              <strong>Won</strong> Beat the League
            </button>
            <button type="button" className="finish-run-outcome" style={{ '--outcome': '#EF4444' } as CSSProperties} onClick={() => setOutcome('wiped')}>
              <strong>Wiped</strong> Game over
            </button>
          </div>
          <div className="finish-run-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          </div>
        </>
      );
    }
    return (
      <>
        <h2>Pick your MVP</h2>
        <p>They get the trophy.</p>
        {groups.filter((group) => group.mons.length > 0).map((group) => (
          <section key={group.label}>
            <h3>{group.label}</h3>
            <div className="finish-run-mons">
              {group.mons.map((p) => (
                <button key={p.id} type="button" className={`finish-run-mon ${p.status === 'Fainted' ? 'is-fainted' : ''}`} onClick={() => setMvpId(p.id)}>
                  <img src={getPokemonSpritePath(p.name)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                  <span>{displayName(p)}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
        <div className="finish-run-actions is-pinned">
          <button type="button" className="btn btn-outline" onClick={() => setOutcome(null)}>Back</button>
          <button type="button" className="btn btn-outline" onClick={() => setMvpId(null)}>Skip</button>
        </div>
      </>
    );
  };

  if (run) {
    const ending = outcome === 'won' ? 'hall-of-fame' : 'game-over';
    const fileName = `nuzlify-${gameName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${ending}.png`;
    return <RunScreen run={run} fileName={fileName} onBack={() => setMvpId(undefined)} onClose={onClose} />;
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="card finish-run" role="dialog" aria-modal="true" aria-label="Share run" onClick={(e) => e.stopPropagation()}>
        {content()}
      </div>
    </div>
  );
}
