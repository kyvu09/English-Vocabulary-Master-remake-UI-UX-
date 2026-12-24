import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const MPA_PAGES = [
  'login',
  'dashboard',
  'vocabulary',
  'sessions',
  'practice',
  'results',
  'leaderboard',
  'settings'
] as const;

/**
 * Rewrites clean MPA paths like `/vocabulary` or `/vocabulary?action=add`
 * directly to `/vocabulary/index.html` in both `vite dev` and `vite preview`,
 * matching Firebase Hosting clean URLs with zero trailing-slash redirects.
 */
function mpaCleanUrlsPlugin(): Plugin {
  const rewriteMiddleware = (
    req: { url?: string },
    _res: unknown,
    next: () => void
  ) => {
    if (req.url) {
      const [pathname, search = ''] = req.url.split('?');
      const clean = pathname.replace(/\/+$/, '');
      const slug = clean.slice(1);
      if ((MPA_PAGES as readonly string[]).includes(slug)) {
        req.url = `/${slug}/index.html${search ? `?${search}` : ''}`;
      }
    }
    next();
  };

  return {
    name: 'ev-master-mpa-clean-urls',
    configureServer(server) {
      server.middlewares.use(rewriteMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteMiddleware);
    }
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [
    mpaCleanUrlsPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/logo-128.png', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'EV Master — Học Từ Vựng Tiếng Anh',
        short_name: 'EV Master',
        description:
          'Ứng dụng học từ vựng tiếng Anh thông minh với SRS, 6 chế độ luyện tập, Gamification và Activity Heatmap.',
        theme_color: '#4f46e5',
        background_color: '#0b0f19',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/dashboard',
        lang: 'vi',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-css',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-woff2',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          },
          {
            urlPattern: /^https:\/\/(freedictionaryapi\.com|api\.mymemory\.translated\.net)\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'dictionary-api-cache',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 }
            }
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        login: path.resolve(__dirname, 'login/index.html'),
        dashboard: path.resolve(__dirname, 'dashboard/index.html'),
        vocabulary: path.resolve(__dirname, 'vocabulary/index.html'),
        sessions: path.resolve(__dirname, 'sessions/index.html'),
        practice: path.resolve(__dirname, 'practice/index.html'),
        results: path.resolve(__dirname, 'results/index.html'),
        leaderboard: path.resolve(__dirname, 'leaderboard/index.html'),
        settings: path.resolve(__dirname, 'settings/index.html')
      },
      output: {
        manualChunks: {
          'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          'vendor-motion': ['motion'],
          'vendor-charts': ['recharts'],
          'vendor-table': ['@tanstack/react-table', '@tanstack/react-query'],
          'vendor-radix': [
            '@radix-ui/react-avatar',
            '@radix-ui/react-dialog',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-label',
            '@radix-ui/react-popover',
            '@radix-ui/react-progress',
            '@radix-ui/react-select',
            '@radix-ui/react-separator',
            '@radix-ui/react-slot',
            '@radix-ui/react-switch',
            '@radix-ui/react-tabs',
            '@radix-ui/react-tooltip',
            'cmdk'
          ]
        }
      }
    }
  }
});
