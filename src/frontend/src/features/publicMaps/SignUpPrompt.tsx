import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getPokemonSpritePath } from '@nuzlify/shared/utils/pokemonSprites';
import { newRunHref, registerHref, signInHref } from './links';

/** What is being logged: the version shown (the run that gets started for it) and, for one row, its Pokémon. */
interface AskFor {
  version: string;
  versionLabel: string;
  pokemon?: string;
}
type Ask = (what: AskFor) => void;

const AskContext = createContext<Ask>(() => {});

/** Opens the "make an account?" dialog for a version, optionally for one Pokémon. */
export const useSignUpPrompt = () => useContext(AskContext);

const FOCUSABLE = 'a[href], button:not([disabled])';

function SignUpDialog({ what, onClose }: { what: AskFor; onClose: () => void }) {
  const { pokemon, version, versionLabel } = what;
  // signing in or up lands on the new-game form with this version picked
  const next = newRunHref(version);
  const titleId = useId();
  const bodyId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    primaryRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // keep Tab inside the dialog while it is open
  const trapTab = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !cardRef.current) return;
    const items = [...cardRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="modal-overlay public-signup-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={cardRef}
        className="card public-signup"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={trapTab}
      >
        {pokemon && (
          <img className="public-signup-sprite" src={getPokemonSpritePath(pokemon)} alt="" width={72} height={72} />
        )}
        <h2 id={titleId} className="public-signup-title">
          Log {pokemon ? <span className="public-signup-name">{pokemon}</span> : 'Pokémon'} in your run
        </h2>
        <p id={bodyId} className="public-signup-body">
          Make an account and start a {versionLabel} run: log catches as you play, build your team and pick up where you left off.
        </p>
        <div className="public-signup-actions">
          <button type="button" className="btn btn-outline public-signup-btn" onClick={onClose}>
            Not now
          </button>
          <Link ref={primaryRef} className="btn btn-primary public-signup-btn" to={registerHref(next)}>
            Create an account
          </Link>
        </div>
        <p className="public-signup-alt">
          Already have one?{' '}
          <Link className="public-maps-link" to={signInHref(next)}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

/** Gives the page's Log actions a dialog that offers an account, instead of sending visitors straight to sign-in. */
export function SignUpPromptProvider({ children }: { children: ReactNode }) {
  const [asking, setAsking] = useState<AskFor | null>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  const ask = useCallback<Ask>((what) => {
    returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setAsking(what);
  }, []);

  const close = useCallback(() => {
    setAsking(null);
    returnTo.current?.focus();
  }, []);

  return (
    <AskContext.Provider value={ask}>
      {children}
      {asking && <SignUpDialog what={asking} onClose={close} />}
    </AskContext.Provider>
  );
}
