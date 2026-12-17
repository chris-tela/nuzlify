import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the api module
vi.mock('../services/api', () => ({
  apiHelpers: {
    post: vi.fn(),
    get: vi.fn(),
  },
  setStoredToken: vi.fn(),
  removeStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
}));

import { continueAsGuest } from '../services/authService';
import { apiHelpers, setStoredToken } from '../services/api';

describe('continueAsGuest', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls POST /api/auth/guest and stores the token', async () => {
    const mockResponse = {
      access_token: 'guest-jwt-token',
      token_type: 'bearer',
      user: { id: 1, username: 'guest_abc123', is_guest: true },
    };
    vi.mocked(apiHelpers.post).mockResolvedValue(mockResponse);

    const result = await continueAsGuest();

    expect(apiHelpers.post).toHaveBeenCalledWith('/api/auth/guest');
    expect(setStoredToken).toHaveBeenCalledWith('guest-jwt-token');
    expect(result.user.is_guest).toBe(true);
  });
});
