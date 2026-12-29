/**
 * What the shared code needs from the device. The website and the mobile app
 * each call configurePlatform() before anything else runs
 * (src/frontend/src/platform/web.ts is the website's).
 *
 * Read platform() inside functions, never at module level: imports run before
 * the app has configured it.
 */
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import type { OfflineStore } from './offline/operations';

/** Synchronous, because the first screen renders from it. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

type Unsubscribe = () => void;

export interface Platform {
  isDev: boolean;
  /** Prefix for /api calls; '' for the same origin. */
  apiBaseUrl: string;
  /** Prefix for Pokemon, trainer, badge and type art; '' for the same origin. */
  artBaseUrl: string;

  storage: KeyValueStore;
  /** For the sign-in token and cached user. */
  secureStorage: KeyValueStore;
  offlineStore: OfflineStore;
  queryCache: {
    get(key: string): Promise<PersistedClient | undefined>;
    set(key: string, value: PersistedClient): Promise<void>;
    del(key: string): Promise<void>;
  };

  isOnline(): boolean;
  /** Called on every change, in both directions. */
  onConnectivityChange(callback: () => void): Unsubscribe;
  onForeground(callback: () => void): Unsubscribe;
  /** The app was hidden or is closing: the last chance to save. */
  onBackground(callback: () => void): Unsubscribe;

  randomUUID(): string;
  /** Run when the UI is idle, by `timeout` ms at the latest; after `fallbackDelay` ms where idleness isn't known. */
  runWhenIdle(fn: () => void, opts: { timeout: number; fallbackDelay: number }): Unsubscribe;
  prefetchImage(url: string): void;

  /** The server rejected the stored session, which has already been cleared. */
  onSessionRejected(): void;
  openGoogleSignIn(url: string): void;
  /** The one-time code Google sign-in returned with, if the app was opened by that redirect. */
  readSignInCode(): string | null;
  clearSignInCode(): void;
}

let current: Platform | null = null;

export function configurePlatform(platform: Platform): void {
  current = platform;
}

export function platform(): Platform {
  if (!current) throw new Error('configurePlatform() must run before shared code is used');
  return current;
}
