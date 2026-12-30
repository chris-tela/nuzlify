/**
 * Authentication service for JWT and OAuth flows.
 * Handles login, registration, OAuth callbacks, and token management.
 */
import { apiHelpers, getStoredToken, setStoredToken, removeStoredToken } from './api';
import type { User } from '../types';

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface UserRegister {
  username: string;
  password: string;
}

export interface UserLogin {
  username: string;
  password: string;
}

export interface GoogleLoginResponse {
  url: string;
}

export const register = async (userData: UserRegister): Promise<TokenResponse> => {
  const response = await apiHelpers.post<TokenResponse>('/api/auth/register', userData);
  setStoredToken(response.access_token);
  return response;
};

export const login = async (userData: UserLogin): Promise<TokenResponse> => {
  const response = await apiHelpers.post<TokenResponse>('/api/auth/login', userData);
  setStoredToken(response.access_token);
  return response;
};

/**
 * Continue as guest — creates a server-side guest account
 */
export const continueAsGuest = async (): Promise<TokenResponse> => {
  const response = await apiHelpers.post<TokenResponse>('/api/auth/guest');
  setStoredToken(response.access_token);
  return response;
};

/**
 * Logout (client-side token removal)
 */
export const logout = async (): Promise<void> => {
  try {
    await apiHelpers.post('/api/auth/logout');
  } finally {
    removeStoredToken();
  }
};

export const getGoogleLoginUrl = async (mode: 'login' | 'register' = 'register'): Promise<string> => {
  try {
    const response = await apiHelpers.get<GoogleLoginResponse>(`/api/auth/google/login?mode=${mode}`);
    return response.url;
  } catch (error) {
    console.error('Failed to get Google login URL:', error);
    throw error;
  }
};

/**
 * Initiate Google OAuth login flow
 * Redirects browser to Google OAuth page
 */
export const initiateGoogleLogin = async (mode: 'login' | 'register' = 'register'): Promise<void> => {
  const url = await getGoogleLoginUrl(mode);
  window.location.href = url;
};

/**
 * Exchange an OAuth auth code for a JWT token.
 * The backend redirects with a short-lived code instead of the token itself.
 */
export const exchangeAuthCode = async (code: string): Promise<TokenResponse> => {
  const response = await apiHelpers.post<TokenResponse>('/api/auth/exchange-code', { code });
  setStoredToken(response.access_token);
  return response;
};

export const getCurrentUser = async (): Promise<User> => {
  return await apiHelpers.get<User>('/api/auth/me');
};

/**
 * Refresh the current JWT token (silent refresh)
 * Returns a new token with a fresh expiry
 */
export const refreshToken = async (): Promise<TokenResponse> => {
  const before = getStoredToken();
  const response = await apiHelpers.post<TokenResponse>('/api/auth/refresh');
  // Signing out or switching account meanwhile must stick.
  if (getStoredToken() === before) setStoredToken(response.access_token);
  return response;
};

