import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from '../contexts/AuthContext';

// Mock services
vi.mock('../services/api', () => ({
  getStoredToken: vi.fn(() => null),
  setStoredToken: vi.fn(),
  removeStoredToken: vi.fn(),
  getStoredUser: vi.fn(() => null),
  setStoredUser: vi.fn(),
  removeStoredUser: vi.fn(),
  isCredentialRejection: vi.fn(() => false),
}));

vi.mock('../utils/queryPersister', () => ({
  clearPersistedQueryCache: vi.fn(),
  createIDBPersister: vi.fn(),
  APP_CACHE_VERSION: 'test',
}));

vi.mock('../services/authService', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  getCurrentUser: vi.fn(),
  initiateGoogleLogin: vi.fn(),
  refreshToken: vi.fn(),
  exchangeAuthCode: vi.fn(),
  continueAsGuest: vi.fn(),
}));

import { continueAsGuest as continueAsGuestService, register as registerService } from '../services/authService';
import { getCurrentUser, login as loginService, logout as logoutService } from '../services/authService';
import { getStoredToken, getStoredUser, removeStoredToken, setStoredToken } from '../services/api';
import { clearPersistedQueryCache } from '../utils/queryPersister';

const wrapper = ({ children }: { children: ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe('AuthContext - Guest', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('continueAsGuest sets user with isGuest true', async () => {
    const mockResponse = {
      access_token: 'guest-token',
      token_type: 'bearer',
      user: { id: 99, username: 'guest_xyz', is_guest: true },
    };
    vi.mocked(continueAsGuestService).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.continueAsGuest();
    });

    expect(result.current.isGuest).toBe(true);
    expect(result.current.user?.username).toBe('guest_xyz');
    expect(setStoredToken).toHaveBeenCalledWith('guest-token');
  });

  it('register while guest upgrades and clears isGuest', async () => {
    const guestResponse = {
      access_token: 'guest-token',
      token_type: 'bearer',
      user: { id: 99, username: 'guest_xyz', is_guest: true },
    };
    vi.mocked(continueAsGuestService).mockResolvedValue(guestResponse);

    const upgradeResponse = {
      access_token: 'upgraded-token',
      token_type: 'bearer',
      user: { id: 99, username: 'realname', is_guest: false },
    };
    vi.mocked(registerService).mockResolvedValue(upgradeResponse);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.continueAsGuest();
    });
    expect(result.current.isGuest).toBe(true);

    await act(async () => {
      await result.current.register('realname', 'securepass123');
    });
    expect(result.current.isGuest).toBe(false);
    expect(result.current.user?.username).toBe('realname');
  });
});

describe('AuthContext - changing who is signed in', () => {
  const ash = { id: 1, username: 'ash', is_guest: false };
  const signedIn = (user: typeof ash) => ({ access_token: `token-${user.id}`, token_type: 'bearer', user });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getStoredToken).mockReturnValue('token-1');
    vi.mocked(getStoredUser).mockReturnValue(ash);
    vi.mocked(getCurrentUser).mockResolvedValue(ash);
  });

  const setup = async () => {
    const onAccountChange = vi.fn();
    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }: { children: ReactNode }) => <AuthProvider onAccountChange={onAccountChange}>{children}</AuthProvider>,
    });
    await act(async () => {});
    return { result, onAccountChange };
  };

  it('signs out even when the server cannot be reached', async () => {
    vi.mocked(logoutService).mockRejectedValue(new Error('Network Error'));
    const { result, onAccountChange } = await setup();
    await act(() => result.current.logout());
    expect(result.current.isAuthenticated).toBe(false);
    expect(removeStoredToken).toHaveBeenCalled();
    expect(onAccountChange).toHaveBeenCalledOnce();
  });

  it('drops the last person’s data when another account takes over', async () => {
    const { result, onAccountChange } = await setup();
    vi.mocked(loginService).mockResolvedValue(signedIn({ ...ash, id: 2 }));
    await act(() => result.current.login('x', 'y'));
    expect(onAccountChange).toHaveBeenCalledOnce();
    expect(clearPersistedQueryCache).toHaveBeenCalledOnce();
  });

  it('drops leftover data when the last session was rejected', async () => {
    const { result } = await setup();
    vi.mocked(getStoredUser).mockReturnValue(null);
    vi.mocked(loginService).mockResolvedValue(signedIn({ ...ash, id: 2 }));
    await act(() => result.current.login('x', 'y'));
    expect(clearPersistedQueryCache).toHaveBeenCalledOnce();
  });

  it('keeps everything when a guest becomes a full account', async () => {
    const { result, onAccountChange } = await setup();
    vi.mocked(loginService).mockResolvedValue(signedIn({ ...ash, username: 'red' }));
    await act(() => result.current.login('x', 'y'));
    expect(onAccountChange).not.toHaveBeenCalled();
    expect(clearPersistedQueryCache).not.toHaveBeenCalled();
  });
});
