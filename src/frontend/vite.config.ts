import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath } from 'node:url'
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { searchForWorkspaceRoot, type Plugin, type ProxyOptions } from 'vite'

// Pokémon sprites, badges and box art are not in the public repository (see
// NOTICE.md). In `npm run dev`, each art file is served from disk when it's
// there (for example after `python populate.py sprites`) and fetched from the
// live site when it isn't, so a partial local copy never leaves gaps. Set
// NUZLIFY_ART_URL to send every art request somewhere else instead.
const LOCAL_API = 'http://localhost:8000'
const ART_URL = process.env.NUZLIFY_ART_URL ?? 'https://nuzlify.com'
// The live site lets browsers cache its 404 page for a day, which would keep
// hiding art that was added locally after the first look.
const ART_PROXY: ProxyOptions = {
  target: ART_URL,
  changeOrigin: true,
  configure: (proxy) => {
    proxy.on('proxyRes', (res) => {
      if ((res.statusCode ?? 0) >= 400) res.headers['cache-control'] = 'no-store'
    })
  },
}
const GAME_ART_PROXY: Record<string, ProxyOptions> = !process.env.NUZLIFY_ART_URL
  ? { '/images/games': ART_PROXY }
  : {}

// URL prefix -> folder the API serves it from (src/backend/api/main.py).
const LOCAL_ART_DIRS: Record<string, string> = {
  '/images/games/': './public/images/games',
  '/assets/': '../backend/assets',
  '/data-sprites/': '../data/sprites',
  '/data-badges/': '../data/badges',
}
const ART_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
}

function localArtFirst(): Plugin {
  return {
    name: 'nuzlify-local-art-first',
    apply: 'serve',
    configureServer(server) {
      if (process.env.NUZLIFY_ART_URL) return
      // Runs before Vite's proxy, so files on disk win and the rest fall through.
      server.middlewares.use((req, res, next) => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0])
        const prefix = Object.keys(LOCAL_ART_DIRS).find((p) => path.startsWith(p))
        const type = ART_TYPES[extname(path).toLowerCase()]
        if (!prefix || !type) return next()
        const root = fileURLToPath(new URL(LOCAL_ART_DIRS[prefix], import.meta.url))
        const file = resolve(root, path.slice(prefix.length))
        if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return next()
        res.setHeader('Content-Type', type)
        createReadStream(file).pipe(res)
      })
    },
  }
}

const ROMHACKS_DIR = fileURLToPath(new URL('../data/rom_hacks', import.meta.url))
const ROMHACK_META_FILES = existsSync(ROMHACKS_DIR)
  ? readdirSync(ROMHACKS_DIR)
      .map((folder) => `${ROMHACKS_DIR}/${folder}/meta.json`)
      .filter((file) => existsSync(file))
  : []

// https://vite.dev/config/
// isSsrBuild: the build-time guide renderer (src/ssr/guides.tsx) needs no service worker.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [
    react(),
    localArtFirst(),
    ...(isSsrBuild ? [] : [VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      // Keep the hand-written public/manifest.json (already correct + linked in index.html).
      manifest: false,
      workbox: {
        // Precache the built app shell so client routes render with zero network.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2}'],
        navigateFallback: '/index.html',
        // Only authenticated client-router paths should fall back to the app
        // shell. Unknown URLs must hit the network so Vercel can serve 404.html.
        navigateFallbackAllowlist: [
          /^\/(game-files|dashboard|team|routes|gyms|trainers?|starters|icon-legend|auth\/callback)(\/|$)/,
        ],
        // Never let the SPA fallback swallow API/asset requests.
        navigateFallbackDenylist: [/^\/api\//, /^\/assets\//, /^\/data-sprites\//, /^\/data-badges\//, /^\/manifest\.json$/],
        // Large bundles (e.g. @smogon/calc) can exceed the 2 MiB default.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        runtimeCaching: [
          {
            // Immutable-ish sprites/badges/static assets. Match same-origin
            // (vercel.json rewrite) AND absolute Railway URLs.
            urlPattern: ({ url }) =>
              /\/(data-sprites|data-badges|assets)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'nuzlocke-static-assets',
              expiration: { maxEntries: 2000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Read-only reference data (pokedex/species/encounters/versions/gyms/trainers).
            // Reference endpoints are the /api GETs that are NOT scoped to a game file.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' &&
              url.pathname.startsWith('/api/') &&
              !/\/game-files?\//.test(url.pathname) &&
              !url.pathname.startsWith('/api/auth/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'nuzlocke-reference-api',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // User run-data GETs. Primary offline source is the persisted React
            // Query cache (main.tsx); this is a same-URL safety net.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' &&
              url.pathname.startsWith('/api/') &&
              /\/game-files?\//.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'nuzlocke-rundata-api',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    })]),
  ],
  // The build-time guide render swaps the interactive trainer card for a plain table.
  resolve: isSsrBuild
    ? {
        alias: [
          {
            find: /^.*\/components\/TrainerCard$/,
            replacement: fileURLToPath(new URL('./src/ssr/StaticTrainerCard.tsx', import.meta.url)),
          },
        ],
      }
    : undefined,
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
  server: {
    // Rom hack meta.json files are bundled from outside the frontend folder
    // (src/utils/romhackMeta.ts), so the dev server may read them too. Only
    // the meta files: the hacks' generated data next to them stays unserved.
    fs: {
      allow: [searchForWorkspaceRoot(process.cwd()), ...ROMHACK_META_FILES],
    },
    proxy: {
      '/api': {
        target: LOCAL_API,
        changeOrigin: true,
      },
      '/assets': ART_PROXY,
      '/data-sprites': ART_PROXY,
      '/data-badges': ART_PROXY,
      ...GAME_ART_PROXY,
    },
  },
  // `vite preview` serves the production build. Vite's built app bundle lives
  // under /assets/*, so we must NOT proxy all of /assets here (that would send
  // the app's own JS/CSS to the backend and 404 it — leaving a blank page).
  // Only backend-served assets live under /assets/sprites; proxy just those,
  // and let the bundle serve statically. Mirrors Vercel's static-first routing.
  preview: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/assets/sprites': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/data-sprites': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/data-badges': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
}))
