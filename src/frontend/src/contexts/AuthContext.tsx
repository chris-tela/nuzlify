/**
 * Manages user authentication state, token, and auth operations
 */
import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type { ReactNode } from 'react';
import { getStoredToken, setStoredToken, removeStoredToken, getStoredUser, setStoredUser, removeStoredUser, isCredentialRejection } from '../services/api';
import { clearPersistedQueryCache } from '../utils/queryPersister';
import { login as loginService, register as registerService, logout as logoutService, getCurrentUser as getCurrentUserService, initiateGoogleLogin, refreshToken as refreshTokenService, exchangeAuthCode, continueAsGuest as continueAsGuestService } from '../services/authService';
import { notifyAuthReady } from '../offline/syncEngine';
import type { User } from '../types';

// Refresh token every 24 hours (token lasts 30 days, so plenty of margin)
const TOKEN_REFRESH_INTERVAL_MS = 1000 * 60 * 60 * 24;

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loginWithGoogle: (mode?: 'login' | 'register') => Promise<void>;
  refreshUser: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
  /** Runs just before someone else (or nobody) is signed in, to drop what is held in memory. */
  onAccountChange?: () => void;
}

export const AuthProvider = ({ children, onAccountChange }: AuthProviderProps) => {
  // Hydrate synchronously from storage so first paint never blocks on the
  // network — essential for offline cold-starts. Only gate rendering when we
  // have a token but no cached user to show yet (revalidated below).
  const [user, setUser] = useState<User | null>(() =>
    getStoredToken() ? getStoredUser<User>() : null
  );
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !!getStoredToken() && !getStoredUser<User>()
  );

  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Persist the user alongside the token so the next cold start (including
  // offline) can hydrate immediately. If the signed-in user changed, drop the
  // previous account's persisted React Query cache so runs don't leak across
  // accounts on a shared device.
  const applyAuthedUser = useCallback((nextUser: User) => {
    const prev = getStoredUser<User>();
    // No previous user can also mean their session was rejected, with their cache still here.
    if (prev?.id !== nextUser.id) {
      onAccountChange?.();
      void clearPersistedQueryCache();
    }
    setStoredUser(nextUser);
    setUser(nextUser);
  }, [onAccountChange]);

  const silentRefresh = useCallback(async () => {
    const stored = getStoredToken();
    if (!stored) return;
    try {
      const response = await refreshTokenService();
      setToken(response.access_token);
    } catch {
      // Refresh failed — token may be expired. Don't nuke the session
      // unless the user actively triggers a request that 401s.
    }
  }, []);

  // Revalidate the cached session against the server in the background. State is
  // already hydrated from storage (above), so this never blocks first paint.
  // Only a definitive credential rejection clears the session; network errors /
  // 5xx must NOT log the user out (offline-tolerant).
  useEffect(() => {
    if (!getStoredToken()) return;

    getCurrentUserService()
      .then((currentUser) => {
        setStoredUser(currentUser);
        setUser(currentUser);
      })
      .catch((error) => {
        if (isCredentialRejection(error)) {
          removeStoredToken();
          removeStoredUser();
          setToken(null);
          setUser(null);
        }
        // else: offline / transient — keep the cached session as-is.
      })
      .finally(() => {
        setIsLoading(false);
        notifyAuthReady();
      });
  }, []);

  // Silent token refresh on an interval
  useEffect(() => {
    if (token) {
      refreshIntervalRef.current = setInterval(silentRefresh, TOKEN_REFRESH_INTERVAL_MS);
    }
    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
        refreshIntervalRef.current = null;
      }
    };
  }, [token, silentRefresh]);

  // Handle OAuth callback from URL (code exchange flow)
  useEffect(() => {
    const handleOAuthCallback = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const codeParam = urlParams.get('code');

      if (codeParam) {
        try {
          const response = await exchangeAuthCode(codeParam);
          setToken(response.access_token);
          applyAuthedUser(response.user);
          // Clean up URL
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch (error) {
          console.error('Failed to exchange auth code:', error);
          removeStoredToken();
          setToken(null);
        }
        setIsLoading(false);
      }
    };

    handleOAuthCallback();
  }, []);

  const login = async (username: string, password: string) => {
    const response = await loginService({ username, password });
    setStoredToken(response.access_token);
    setToken(response.access_token);
    applyAuthedUser(response.user);
    notifyAuthReady();
  };

  const register = async (username: string, password: string) => {
    const response = await registerService({ username, password });
    setStoredToken(response.access_token);
    setToken(response.access_token);
    applyAuthedUser(response.user);
    notifyAuthReady();
  };

  const logout = async () => {
    // Signing out works offline too; the server keeps no session to end.
    await logoutService().catch(() => {});
    onAccountChange?.();
    removeStoredToken();
    removeStoredUser();
    void clearPersistedQueryCache();
    setToken(null);
    setUser(null);
  };

  const loginWithGoogle = async (mode: 'login' | 'register' = 'register') => {
    await initiateGoogleLogin(mode);
  };

  const refreshUser = async () => {
    if (token) {
      try {
        const currentUser = await getCurrentUserService();
        setStoredUser(currentUser);
        setUser(currentUser);
      } catch (error) {
        console.error('Failed to refresh user:', error);
        // Only log out on a definitive credential rejection; a network blip
        // must not end the session (offline-tolerant).
        if (isCredentialRejection(error)) {
          await logout();
        }
      }
    }
  };

  const continueAsGuest = async () => {
    const response = await continueAsGuestService();
    setStoredToken(response.access_token);
    setToken(response.access_token);
    applyAuthedUser(response.user);
    notifyAuthReady();
  };

  const value: AuthContextType = {
    user,
    token,
    isLoading,
    isAuthenticated: !!user && !!token,
    isGuest: !!user && !!user.is_guest,
    login,
    register,
    logout,
    loginWithGoogle,
    refreshUser,
    continueAsGuest,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

