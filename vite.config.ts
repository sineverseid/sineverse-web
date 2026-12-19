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
      workbox: {
        // App shell saja. Audit 169: pola lama assets/*.js ikut
        // mem-precache semua chunk bersama non-halaman (admin, founder,
        // mentor, pdf preview, dll — total precache 1,4 MB untuk semua
        // pengunjung termasuk tamu) dan font latin-ext+vietnamese yang
        // tidak dipakai bahasa Indonesia. Sekarang precache hanya shell
        // yang dibutuhkan render pertama; chunk lain dimuat saat
        // dibutuhkan lalu disimpan runtime cache di bawah. Ikon
        // 512/maskable diambil browser saat install, tidak di-precache.
        // Supabase API tidak di-cache.
        globPatterns: [
          'index.html',
          'offline.html',
          'favicon.png',
          'pwa-192x192.png',
          'assets/index-*.js',
          'assets/supabase-*.js',
          // Chunk yang di-modulepreload index.html (render pertama):
          // tanpa ini shell offline bisa gagal memuat bundle utama.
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
        runtimeCaching: [
          {
            // Gambar same-origin (ilustrasi, hero, header): sekali
            // (globalThis di service worker = scope SW; cast hanya
            // untuk tsconfig node, hilang saat config ditranspile).
            // diunduh, berikutnya dari cache.
            urlPattern: ({ url, request }) =>
              url.origin === (globalThis as unknown as { location: { origin: string } }).location.origin &&
              request.destination === 'image',
            handler: 'CacheFirst',
            options: {
              cacheName: 'sineverse-images',
              expiration: {
                maxEntries: 150,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Chunk halaman (*Page-*) + CSS malas: tampil dari cache
            // sambil diperbarui di latar (hash nama file berubah tiap
            // deploy, jadi versi lama tidak pernah dipakai ulang untuk
            // build baru).
            urlPattern: ({ url }) =>
              url.origin === (globalThis as unknown as { location: { origin: string } }).location.origin &&
              /\.(?:js|css)$/.test(url.pathname) &&
              !url.pathname.endsWith('/sw.js'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'sineverse-js-css',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
        navigateFallback: 'index.html',
        // Jangan layani app shell untuk URL gambar/font: navigasi langsung
        // ke .jpg/.webp (mis. ilustrasi) harus mengembalikan gambarnya,
        // bukan index.html. Tanpa ini, membuka tautan gambar langsung
        // menampilkan halaman kosong berjudul SINEVERSE.
        navigateFallbackDenylist: [/^.*\.(jpg|jpeg|png|webp|svg|ico|woff2)$/],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
})
