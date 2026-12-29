import './platform/web'; // first: the shared code reads it
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from '@nuzlify/shared/contexts/AuthContext';
import { GameFileProvider, STORAGE_KEY as CURRENT_GAME_FILE_KEY } from '@nuzlify/shared/contexts/GameFileContext';
import { createCachePersister, APP_CACHE_VERSION } from '@nuzlify/shared/utils/queryPersister';
import { createAppQueryClient } from '@nuzlify/shared/appQueryClient';
import { startSyncEngine } from '@nuzlify/shared/offline/syncEngine';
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

const persister = createCachePersister({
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
          <AuthProvider>
            <GameFileProvider>
              <App />
            </GameFileProvider>
          </AuthProvider>
        </PersistQueryClientProvider>
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>
);
