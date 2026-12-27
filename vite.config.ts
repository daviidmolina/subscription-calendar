import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * El modo «artifact» genera la vista previa incrustable: mismo código, sin service worker
 * (los marcos aislados no lo admiten).
 */
export default defineConfig(({ mode }) => ({
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: mode === 'artifact',
      registerType: 'autoUpdate',
      // El registro y el momento de actualizar se deciden en src/update.ts.
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Solo la piden las vistas previas de los enlaces, nunca la aplicación.
        globIgnores: ['compartir.png'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      manifest: {
        id: './',
        name: 'Al día · Suscripciones',
        short_name: 'Al día',
        description: 'Tus suscripciones y sus próximos cargos, en un calendario.',
        lang: 'es-ES',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#efedea',
        theme_color: '#efedea',
        categories: ['finance', 'productivity'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Añadir suscripción', short_name: 'Añadir', url: './?accion=anadir' },
          { name: 'Estadísticas', url: './#estadisticas' },
          { name: 'Widgets', url: './#widgets' },
        ],
      },
    }),
  ],
  build: { target: ['es2022', 'safari16.4', 'chrome111'] },
}));
