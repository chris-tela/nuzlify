/**
 * Pokemon-style login page with OAuth and JWT login options
 */
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@nuzlify/shared/hooks/useAuth';
import { OAuthLogin } from '../components/OAuthLogin';
import { getErrorMessage } from '@nuzlify/shared/utils/errorHandler';
import { usePageMeta } from '../hooks/usePageMeta';
import { safeReturnPath } from '../utils/returnTo';

function getReturnTo(): string {
  const saved = sessionStorage.getItem('returnTo');
  if (saved) sessionStorage.removeItem('returnTo');
  return saved || '/game-files';
}

export const LoginPage = () => {
  usePageMeta({
    title: 'Sign In - Nuzlocke Tracker | Nuzlify',
    description:
      'Sign in to Nuzlify to save your Nuzlocke runs across devices. Pokemon Nuzlocke tracker with save file import, trainer scouting, and damage calculator.',
    canonical: 'https://nuzlify.com/login',
  });
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { login, register, isAuthenticated, isLoading, continueAsGuest } = useAuth();
  // ?mode=register (from the public maps' sign-up prompt) opens on the create-account tab
  const [isRegisterMode, setIsRegisterMode] = useState(() => searchParams.get('mode') === 'register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  // The guest button sits at the top of the card, ~200px above the login form's
  // error box, so it needs its own error rendered next to it. Otherwise a failed
  // guest login shows no feedback anywhere near the button that triggered it.
  const [guestError, setGuestError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Signing in fires two redirects: the already-signed-in effect below, and the form or guest handler after it.
  // getReturnTo() clears what it reads, so both share the first answer or the second would land on /game-files.
  const returnTarget = useRef<string | null>(null);
  const returnTo = () => (returnTarget.current ??= getReturnTo());

  // Check for error query parameter (from OAuth callback)
  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) {
      const errorMessage = decodeURIComponent(errorParam);
      setError(errorMessage);

      // If error is about account not found, switch to register mode
      if (errorMessage.includes('Account not found') || errorMessage.includes('Please use Register')) {
        setIsRegisterMode(true);
      }

      // Clear the error from URL
      setSearchParams((prev) => {
        prev.delete('error');
        return prev;
      }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // ?from=/some/page (the public maps' sign-in links) is where to go back to after signing in. Saved where the
  // auth guard saves it, so password, guest and OAuth sign-ins (AuthCallbackPage) all return there.
  // Runs before the already-signed-in redirect below.
  useEffect(() => {
    const from = safeReturnPath(searchParams.get('from'));
    if (from) sessionStorage.setItem('returnTo', from);
  }, [searchParams]);

  // Redirect if already authenticated (but only if not coming from logout)
  useEffect(() => {
    if (!isLoading && isAuthenticated && !window.location.search.includes('logout')) {
      navigate(returnTo(), { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    if (isRegisterMode && username.trim().length < 3) {
      setError('Username must be at least 3 characters');
      setIsSubmitting(false);
      return;
    }

    try {
      if (isRegisterMode) {
        await register(username, password);
      } else {
        await login(username, password);
      }
      navigate(returnTo());
    } catch (err) {
      const errorMessage = getErrorMessage(err);
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuestContinue = async () => {
    setGuestError(null);
    setIsSubmitting(true);
    try {
      await continueAsGuest();
      navigate(returnTo());
    } catch (err) {
      const errorMessage = getErrorMessage(err);
      setGuestError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-light)'
      }}>
        <div style={{ fontSize: '18px', color: 'var(--color-text-secondary)' }}>
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--color-bg-light)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
    }}>
      <div className="card" style={{
        maxWidth: '450px',
        width: '100%',
        minWidth: '320px',
        padding: '40px',
        textAlign: 'center',
        boxSizing: 'border-box',
        border: '2px solid var(--color-pokemon-primary)',
      }}>
        {/* Back to landing page */}
        <div style={{ marginBottom: '16px', textAlign: 'left' }}>
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--color-text-secondary)',
              cursor: 'pointer',
              fontSize: '0.9rem',
              padding: 0,
            }}
          >
            {'<-'} Back
          </button>
        </div>

        {/* Pokemon Logo/Title */}
        <div style={{ marginBottom: '32px' }}>
          <h1 style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '1.3rem',
            fontWeight: '700',
            color: 'var(--color-pokemon-primary)',
            marginBottom: '8px',
            lineHeight: 1.6,
          }}>
            Nuzlocke Tracker
          </h1>
          <p style={{
            color: 'var(--color-text-secondary)',
            fontSize: '16px',
            margin: 0,
          }}>
            Track your Pokemon journey
          </p>
        </div>

        {/* Guest Option - primary path, no account required */}
        <button
          type="button"
          onClick={handleGuestContinue}
          disabled={isSubmitting}
          style={{
            width: '100%',
            fontSize: '16px',
            fontWeight: 600,
            padding: '14px 24px',
            border: '2px solid var(--color-pokemon-primary)',
            borderRadius: '8px',
            backgroundColor: 'transparent',
            color: 'var(--color-pokemon-primary)',
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            transition: 'all 150ms ease',
          }}
          onMouseEnter={(e) => {
            if (isSubmitting) return;
            e.currentTarget.style.backgroundColor = 'var(--color-bg-light)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          Continue as Guest
        </button>

        {guestError && (
          <div
            style={{
              marginTop: '12px',
              padding: '12px',
              backgroundColor: '#FEE2E2',
              border: '2px solid #F87171',
              borderRadius: '8px',
              color: '#991B1B',
              fontSize: '14px',
              textAlign: 'left',
              wordWrap: 'break-word',
              overflowWrap: 'break-word',
              maxWidth: '100%',
              boxSizing: 'border-box',
            }}
          >
            {guestError}
          </div>
        )}

        {/* Divider */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          margin: '28px 0',
          color: 'var(--color-text-secondary)',
        }}>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--color-border)' }} />
          <span style={{ padding: '0 16px', fontSize: '14px' }}>OR SIGN IN TO SYNC</span>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--color-border)' }} />
        </div>

        {/* Mode Toggle */}
        <div style={{
          display: 'flex',
          gap: '8px',
          marginBottom: '32px',
          backgroundColor: 'var(--color-bg-light)',
          padding: '4px',
          borderRadius: '8px',
        }}>
          <button
            type="button"
            onClick={() => {
              setIsRegisterMode(false);
              setError(null);
            }}
            style={{
              flex: 1,
              padding: '10px',
              border: 'none',
              borderRadius: '6px',
              backgroundColor: isRegisterMode ? 'transparent' : 'var(--color-bg-card)',
              color: isRegisterMode ? 'var(--color-text-secondary)' : 'var(--color-pokemon-primary)',
              fontWeight: isRegisterMode ? '400' : '600',
              cursor: 'pointer',
              transition: 'all 150ms ease',
              boxShadow: isRegisterMode ? 'none' : 'var(--shadow-sm)',
            }}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegisterMode(true);
              setError(null);
            }}
            style={{
              flex: 1,
              padding: '10px',
              border: 'none',
              borderRadius: '6px',
              backgroundColor: isRegisterMode ? 'var(--color-bg-card)' : 'transparent',
              color: isRegisterMode ? 'var(--color-pokemon-primary)' : 'var(--color-text-secondary)',
              fontWeight: isRegisterMode ? '600' : '400',
              cursor: 'pointer',
              transition: 'all 150ms ease',
              boxShadow: isRegisterMode ? 'var(--shadow-sm)' : 'none',
            }}
          >
            Register
          </button>
        </div>

        {/* OAuth Login Section */}
        <OAuthLogin mode={isRegisterMode ? 'register' : 'login'} />

        {/* Divider */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          margin: '32px 0',
          color: 'var(--color-text-secondary)',
        }}>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--color-border)' }} />
          <span style={{ padding: '0 16px', fontSize: '14px' }}>OR</span>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--color-border)' }} />
        </div>

        {/* JWT Login Form */}
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '20px', textAlign: 'left' }}>
            <label
              htmlFor="username"
              style={{
                display: 'block',
                marginBottom: '8px',
                fontSize: '14px',
                fontWeight: '600',
                color: 'var(--color-text-primary)',
              }}
            >
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="input"
              placeholder="Enter your username"
              style={{
                width: '100%',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ marginBottom: '24px', textAlign: 'left' }}>
            <label
              htmlFor="password"
              style={{
                display: 'block',
                marginBottom: '8px',
                fontSize: '14px',
                fontWeight: '600',
                color: 'var(--color-text-primary)',
              }}
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="input"
              placeholder="Enter your password"
              style={{
                width: '100%',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {error && (
            <div
              style={{
                marginBottom: '20px',
                padding: '12px',
                backgroundColor: '#FEE2E2',
                border: '2px solid #F87171',
                borderRadius: '8px',
                color: '#991B1B',
                fontSize: '14px',
                textAlign: 'left',
                wordWrap: 'break-word',
                overflowWrap: 'break-word',
                maxWidth: '100%',
                boxSizing: 'border-box',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary"
            style={{
              width: '100%',
              fontSize: '16px',
              padding: '14px 24px',
            }}
          >
            {isSubmitting
              ? 'Loading...'
              : isRegisterMode
              ? 'Create Account'
              : 'Login'}
          </button>
        </form>

      </div>
    </div>
  );
};
