import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        // Sin "injectManifest" ni precache masivo: ver workbox.runtimeCaching más abajo.
        includeAssets: ['favicon.png', 'apple-touch-icon.png', 'icon.svg', 'icon-maskable.svg', 'icon.ico'],
        manifest: {
          id: '/',
          name: 'SuperAging',
          short_name: 'SuperAging',
          description: 'Plataforma accesible de minijuegos cognitivos para personas mayores: cálculo mental, memoria, puzzles y agilidad mental. 100% offline y adaptable a cualquier dispositivo.',
          theme_color: '#0f172a',
          background_color: '#0f172a',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icon-maskable.svg',
              sizes: '512x512',
              type: 'image/svg+xml',
              purpose: 'maskable',
            },
            {
              src: '/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          // NO se precachea todo el build. Antes se precacheaban ~12 MB (48 carátulas
          // de ~200 KB + el JS de todos los juegos). En conexiones lentas o móviles,
          // la instalación del service worker agotaba el tiempo de espera y dejaba el
          // SW a medias: Chrome servía una versión cacheada e incompleta (pantalla
          // en blanco), y el modo incógnito fallaba porque la instalación nunca
          // terminaba. Ahora solo se precachea el shell mínimo (HTML + favicons) y
          // los assets se cachean bajo demanda con límites de tamaño y antigüedad.
          globPatterns: ['**/*.{html,ico,svg}', 'favicon.png', 'apple-touch-icon.png'],
          // Un build nuevo sustituye al anterior en la siguiente visita.
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallback: 'index.html',
          runtimeCaching: [
            {
              // Carátulas, iconos y sonidos: cache-first, tope de tamaño y de entradas.
              urlPattern: /\.(?:jpg|jpeg|png|webp|mp3|ogg|wav|woff2?)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'superaging-media',
                expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // JS/CSS de los juegos (lazy chunks): cache-first acotado.
              urlPattern: /\.(?:js|css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'superaging-assets',
                expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // Navegación (HTML): red primero, caché si no hay conexión.
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'superaging-pages',
                networkTimeoutSeconds: 5,
                expiration: { maxEntries: 10 },
              },
            },
          ],
        },
        devOptions: {
          // En `vite dev` el service worker interfería con el HMR y podía servir
          // una versión antigua del bundle (confusión típica en Chrome/incógnito).
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
