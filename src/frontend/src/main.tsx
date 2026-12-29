import { StrictMode, useCallback, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { GameFileProvider, STORAGE_KEY as CURRENT_GAME_FILE_KEY, useGameFile } from './contexts/GameFileContext';
import { createIDBPersister, APP_CACHE_VERSION } from './utils/queryPersister';
import { createAppQueryClient } from './appQueryClient';
import { startSyncEngine } from './offline/syncEngine';
import { registerWebMcpTools } from './utils/webMcp';
import './index.css';
import './styles/design-system.css';
import App from './App.tsx';

// Top-level query-key prefixes worth keeping offline: run data + the reference
// data needed to render it. Volatile/transient queries are excluded.
const PERSISTED_KEY_PREFIXES = new Set([
  'gameFiles',
  'pokemon',
  'routes',
  'gyms',
  'trainers',
  'moves',
  'versions',
  'generations',
  'routeMap',
  'derivedRoutes',
  'parentRoute',
]);

const queryClient = createAppQueryClient();

const persister = createIDBPersister({
  // The open run's data is kept on disk; other runs' data is pruned.
  getCurrentGameFileId: () => {
    try {
      const id = Number(localStorage.getItem(CURRENT_GAME_FILE_KEY));
      return Number.isInteger(id) && id > 0 ? id : null;
    } catch {
      return null;
    }
  },
});

startSyncEngine(queryClient);
registerWebMcpTools();

/** Forgets the last person's runs when someone else signs in, or nobody. */
// eslint-disable-next-line react-refresh/only-export-components -- the entry file has nothing to export
function Session({ children }: { children: ReactNode }) {
  const { setCurrentGameFile, setGameFiles } = useGameFile();
  const forgetRuns = useCallback(() => {
    queryClient.clear();
    setCurrentGameFile(null);
    setGameFiles([]);
  }, [setCurrentGameFile, setGameFiles]);
  return <AuthProvider onAccountChange={forgetRuns}>{children}</AuthProvider>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister,
            maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
            buster: APP_CACHE_VERSION,
            dehydrateOptions: {
              shouldDehydrateQuery: (query) => {
                if (query.state.status !== 'success') return false;
                const prefix = query.queryKey[0];
                return typeof prefix === 'string' && PERSISTED_KEY_PREFIXES.has(prefix);
              },
            },
          }}
        >
          <GameFileProvider>
            <Session>
              <App />
            </Session>
          </GameFileProvider>
        </PersistQueryClientProvider>
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>
);
