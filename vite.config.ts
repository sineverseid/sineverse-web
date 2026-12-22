import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the build works on any GitHub Pages subpath.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Tanpa includeAssets: file yang sama sudah masuk globPatterns di
      // bawah; includeAssets membuat entri precache dobel (audit 169).
      // Ikon manifest tidak di-precache (512+maskable = 193 KB, hanya
      // diambil browser saat install; pwa-192 tetap lewat globPatterns).
      includeManifestIcons: false,
      manifest: {
        name: 'SINEVERSE',
        short_name: 'SINEVERSE',
        description: 'Your World of Filmmaking',
        lang: 'id',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#172438',
        background_color: '#F5F7FA',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      // SW khusus src/sw.ts (audit PWA 22 Des 2026): navigasi
      // network-first, offline menyajikan offline.html. Precache hanya
      // shell render pertama; chunk lain runtime cache di sw.ts.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectManifest: {
        injectionPoint: 'self.__WB_MANIFEST',
        globPatterns: [
          'index.html',
          'offline.html',
          'favicon.png',
          'pwa-192x192.png',
          'assets/index-*.js',
          'assets/supabase-*.js',
          'assets/friendlyError-*.js',
          'assets/smpBadges-*.js',
          'assets/workbox-window*.js',
          'assets/index-*.css',
          'assets/plus-jakarta-sans-latin-[0-9]*.woff2',
        ],
        globIgnores: [
          'illustrations/**',
          '**/pdf-*.js',
          '**/pdf.worker.min-*.js',
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
})
