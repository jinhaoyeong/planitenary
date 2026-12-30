import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      manifest: {
        name: 'Our Trips',
        short_name: 'Our Trips',
        description: 'Trip plans, maps, budget and photos',
        theme_color: '#C9175A',
        background_color: '#F7EEF0',
        display: 'standalone',
        start_url: '/',
        // The map pin with a heart; the full-bleed one is for phones that
        // cut icons into their own shape.
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,jpeg}'],
        // Keeps a page from being saved in place of a file; it is part of the worker itself.
        importScripts: ['sw-guard.js'],
        globIgnores: ['sw-guard.js'],
        // The server's addresses are never the app's page.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // The cities' models, once looked at, open without signal too.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/cities/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'city-models',
              expiration: { maxEntries: 30 },
              cacheableResponse: { statuses: [200] }
            }
          },
          {
            // Shared photos, documents and screenshots never change once
            // saved, so keep each one for opening without signal.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/files/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'shared-files',
              expiration: {
                maxEntries: 400,
                maxAgeSeconds: 60 * 60 * 24 * 365
              },
              cacheableResponse: {
                statuses: [200]
              }
            }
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
  server: {
    // `npx wrangler dev` runs the sync server here while developing.
    proxy: {
      // Keep the app's own address, so the server sees the same site as in use.
      '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false }
    }
  },
})
