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
import { setStoredToken } from '../services/api';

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
