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
      includeAssets: ['favicon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'offline.html'],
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
        // App shell only. Supabase API responses are never cached.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // pdf.js hanya untuk preview dokumen Founder/Admin: jangan
        // precache chunk + worker-nya untuk semua pengguna.
        globIgnores: ['**/pdf-*.js', '**/pdf.worker.min-*.js'],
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
