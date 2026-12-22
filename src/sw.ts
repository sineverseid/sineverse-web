// SINEVERSE service worker (audit PWA 22 Des 2026).
//
// Sebelumnya generateSW dengan navigateFallback index.html: navigasi
// offline menampilkan app shell, offline.html tidak pernah disajikan.
// Sekarang: navigasi network-first (online selalu segar), dan bila
// jaringan gagal, offline.html yang disajikan. Aset shell di-precache,
// gambar cache-first, chunk JS/CSS stale-while-revalidate — sama
// seperti perilaku runtime cache sebelumnya.
interface PrecacheEntry {
  url: string
  revision?: string | null
}

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: PrecacheEntry[]
}

const MANIFEST: PrecacheEntry[] = self.__WB_MANIFEST
const VERSION = MANIFEST.map((e) => `${e.url}:${e.revision ?? ''}`).join('|')
let hash = 0
for (let i = 0; i < VERSION.length; i++) hash = (hash * 31 + VERSION.charCodeAt(i)) >>> 0
const PRECACHE = `sineverse-precache-${hash.toString(36)}`
const IMAGE_CACHE = 'sineverse-images'
const JS_CSS_CACHE = 'sineverse-js-css'
const KEEP = new Set([PRECACHE, IMAGE_CACHE, JS_CSS_CACHE])

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE)
      await cache.addAll(MANIFEST.map((e) => e.url))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((n) => n.startsWith('sineverse-') && !KEEP.has(n))
          .map((n) => caches.delete(n)),
      )
      // Cache lama generateSW (workbox-precache-*) dibersihkan juga.
      await Promise.all(
        names.filter((n) => n.startsWith('workbox-')).map((n) => caches.delete(n)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') void self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Navigasi: online ambil dari jaringan; offline sajikan offline.html.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request)
        } catch {
          const cache = await caches.open(PRECACHE)
          const offline = await cache.match('offline.html', { ignoreSearch: true })
          return (
            offline ??
            new Response('Tidak terhubung', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          )
        }
      })(),
    )
    return
  }

  const path = url.pathname.replace(/^\//, '')
  const precached = MANIFEST.some((e) => e.url === path)
  if (precached) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PRECACHE)
        const hit = await cache.match(path, { ignoreSearch: true })
        return hit ?? fetch(request)
      })(),
    )
    return
  }

  if (request.destination === 'image') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(IMAGE_CACHE)
        const hit = await cache.match(request)
        if (hit) return hit
        const res = await fetch(request)
        if (res.ok) void cache.put(request, res.clone())
        return res
      })(),
    )
    return
  }

  if (/\.(?:js|css)$/.test(url.pathname) && !url.pathname.endsWith('/sw.js')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(JS_CSS_CACHE)
        const hit = await cache.match(request)
        const network = fetch(request)
          .then((res) => {
            if (res.ok) void cache.put(request, res.clone())
            return res
          })
          .catch(() => hit)
        return hit ?? network
      })(),
    )
  }
})
