/**
 * The website's side of the shared code's platform interface. Import this
 * before anything else in an entry point: importing it is what configures it.
 */
import { get, set, del } from 'idb-keyval';
import { configurePlatform, type KeyValueStore } from '@nuzlify/shared/platform';
import { dexieStore } from './offlineDb';

// Looked up on every call: localStorage doesn't exist in the build-time render.
const browserStorage: KeyValueStore = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};

function onVisibility(state: DocumentVisibilityState, callback: () => void): () => void {
  const listener = () => {
    if (document.visibilityState === state) callback();
  };
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}

configurePlatform({
  isDev: import.meta.env.DEV,
  // Production: set VITE_API_BASE_URL to your backend URL (e.g. Railway).
  // Vercel rewrites do not reliably forward multipart/form-data; direct requests fix import-save.
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '').trim(),
  artBaseUrl: '',

  storage: browserStorage,
  secureStorage: browserStorage,
  offlineStore: dexieStore,
  queryCache: { get: (key) => get(key), set: (key, value) => set(key, value), del: (key) => del(key) },

  isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
  onConnectivityChange: (callback) => {
    window.addEventListener('online', callback);
    window.addEventListener('offline', callback);
    return () => {
      window.removeEventListener('online', callback);
      window.removeEventListener('offline', callback);
    };
  },
  onForeground: (callback) => onVisibility('visible', callback),
  onBackground: (callback) => {
    const stop = onVisibility('hidden', callback);
    window.addEventListener('pagehide', callback);
    return () => {
      stop();
      window.removeEventListener('pagehide', callback);
    };
  },

  randomUUID: () => crypto.randomUUID(),
  runWhenIdle: (fn, { timeout, fallbackDelay }) => {
    // Safari has no requestIdleCallback.
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(fn, { timeout });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(fn, fallbackDelay);
    return () => clearTimeout(id);
  },
  prefetchImage: (url) => { new Image().src = url; },

  onSessionRejected: () => {
    if (window.location.pathname !== '/login' && window.location.pathname !== '/auth/callback') {
      window.location.href = '/login';
    }
  },
  openGoogleSignIn: (url) => { window.location.href = url; },
  readSignInCode: () => new URLSearchParams(window.location.search).get('code'),
  clearSignInCode: () => window.history.replaceState({}, document.title, window.location.pathname),
});
