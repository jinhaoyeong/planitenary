/// <reference types="vitest/config" />
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  server: {
    fs: {
      // An isolated Git worktree may share the installed dependencies through
      // a directory junction. Allow both the worktree path and its resolved
      // target so Vite can serve local font files during visual QA.
      allow: [
        searchForWorkspaceRoot(process.cwd()),
        resolve(process.cwd(), 'node_modules'),
        realpathSync(resolve(process.cwd(), 'node_modules')),
      ],
    },
  },
  test: {
    /**
     * `node` stays the default so the pure `src/lib` suites keep running in
     * milliseconds. A component test asks for a DOM per file with a
     * `// @vitest-environment jsdom` docblock, so only the files that need
     * jsdom pay for it.
     */
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Planitenary',
        short_name: 'Planitenary',
        description: 'Plan and organize your trips',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: 'apple-touch-icon.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'apple-touch-icon.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,jpeg}'],
        // There are country covers for the entire destination picker. Keep the
        // app shell lean and cache only the covers a traveller actually sees.
        globIgnores: ['**/country-*.jpg'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/country-[^/]+\.jpg$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'country-artwork-cache',
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // <== 365 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // <== 365 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
})
