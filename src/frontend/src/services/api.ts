/**
 * Base API service with Axios instance and interceptors.
 * Handles JWT token attachment and error handling.
 */
import axios from 'axios';
import type { AxiosInstance, AxiosError, AxiosResponse } from 'axios';

// Production: set VITE_API_BASE_URL to your backend URL (e.g. Railway).
// Vercel rewrites do not reliably forward multipart/form-data; direct requests fix import-save.
const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL = typeof rawApiBaseUrl === 'string' && rawApiBaseUrl.trim() !== ''
  ? rawApiBaseUrl.trim()
  : '';
const isDev = import.meta.env.DEV;

// Log the API base URL for debugging
if (isDev) {
  const baseUrlLogValue = API_BASE_URL || '(same-origin)';
  console.log(`[API Config] Using API Base URL: ${baseUrlLogValue}`);
}

// Token storage key
const TOKEN_STORAGE_KEY = 'nuzlocke_auth_token';
// Cached user, so a cold-start (incl. offline) can render without waiting on /api/auth/me.
const USER_STORAGE_KEY = 'nuzlocke_auth_user';

// FastAPI details that mean the credentials are definitively bad (vs. a transient
// network/server blip). Only these should ever clear the session. Kept in sync
// with the response interceptor below.
const CREDENTIAL_REJECTION_DETAILS = ['Could not validate credentials', 'Not authenticated'];

export const getStoredToken = (): string | null => {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
};

export const setStoredToken = (token: string): void => {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
};

export const removeStoredToken = (): void => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
};

/**
 * Get the cached user object (may be stale; refreshed in the background on boot).
 */
export const getStoredUser = <T = unknown>(): T | null => {
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

/**
 * Cache the user object for offline-tolerant boot.
 */
export const setStoredUser = (user: unknown): void => {
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
};

export const removeStoredUser = (): void => {
  localStorage.removeItem(USER_STORAGE_KEY);
};

/**
 * True only when the server explicitly rejected the credentials (bad/expired
 * token) — NOT for network errors, timeouts, or 5xx. Use this to decide whether
 * it's safe to clear the session; a network failure must never log the user out.
 */
export const isCredentialRejection = (error: unknown): boolean => {
  const axiosError = error as AxiosError<{ detail?: string }>;
  if (!axiosError || axiosError.response?.status !== 401) return false;
  const detail = axiosError.response?.data?.detail || '';
  return CREDENTIAL_REJECTION_DETAILS.includes(detail);
};

const createApiInstance = (): AxiosInstance => {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor: attach JWT token, fix FormData Content-Type
  instance.interceptors.request.use(
    (config) => {
      const token = getStoredToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      // FormData must not have Content-Type set - browser adds multipart boundary
      if (config.data instanceof FormData && config.headers) {
        delete config.headers['Content-Type'];
      }
      // Log request for debugging
      if (isDev) console.log(`[API Request] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  // Response interceptor: handle 401/403 errors
  instance.interceptors.response.use(
    (response) => {
      // Log successful responses for debugging
      if (isDev) console.log(`[API Response] ${response.config.method?.toUpperCase()} ${response.config.url} - ${response.status}`);
      return response;
    },
    (error: AxiosError) => {
      // Log errors for debugging
      if (error.response) {
        const status = error.response.status;
        if (isDev) console.error(`[API Error] ${error.config?.method?.toUpperCase()} ${error.config?.url} - ${status}`, error.response.data);
        
        // Handle authentication errors — only force logout on explicit auth rejection
        if (status === 401) {
          const detail = (error.response?.data as { detail?: string })?.detail || '';
          // Only clear token if the server explicitly says credentials are bad.
          // Don't nuke the session for transient errors or network blips.
          if (CREDENTIAL_REJECTION_DETAILS.includes(detail)) {
            removeStoredToken();
            removeStoredUser();

            if (window.location.pathname !== '/login' && window.location.pathname !== '/auth/callback') {
              window.location.href = '/login';
            }
          }
        }
      } else if (error.request) {
        // Request was made but no response received
        if (isDev) console.error(`[API Error] ${error.config?.method?.toUpperCase()} ${error.config?.url} - No response from server`, error.message);
      } else {
        // Error setting up the request
        if (isDev) console.error(`[API Error] ${error.config?.method?.toUpperCase()} ${error.config?.url} - Request setup failed`, error.message);
      }
      
      return Promise.reject(error);
    }
  );

  return instance;
};

// Export the configured axios instance
export const api = createApiInstance();

export const apiHelpers = {
  /**
   * GET request helper
   */
  get: async <T>(url: string, config?: Parameters<typeof api.get>[1]): Promise<T> => {
    const response: AxiosResponse<T> = await api.get(url, config);
    return response.data;
  },

  /**
   * POST request helper
   */
  post: async <T>(
    url: string,
    data?: unknown,
    config?: Parameters<typeof api.post>[2]
  ): Promise<T> => {
    try {
      const response: AxiosResponse<T> = await api.post(url, data, config);
      return response.data;
    } catch (error) {
      // Re-throw with more context for debugging
      if (isDev) console.error(`POST ${url} failed:`, error);
      throw error;
    }
  },

  /**
   * PUT request helper
   */
  put: async <T>(
    url: string,
    data?: unknown,
    config?: Parameters<typeof api.put>[2]
  ): Promise<T> => {
    const response: AxiosResponse<T> = await api.put(url, data, config);
    return response.data;
  },

  /**
   * DELETE request helper
   */
  delete: async <T>(url: string, config?: Parameters<typeof api.delete>[1]): Promise<T> => {
    const response: AxiosResponse<T> = await api.delete(url, config);
    return response.data;
  },

  /**
   * PATCH request helper
   */
  patch: async <T>(
    url: string,
    data?: unknown,
    config?: Parameters<typeof api.patch>[2]
  ): Promise<T> => {
    const response: AxiosResponse<T> = await api.patch(url, data, config);
    return response.data;
  },
};

