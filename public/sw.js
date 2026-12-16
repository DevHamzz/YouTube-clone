/* NeuTube service worker.
 * - /assets/* (hashed, immutable): cache-first
 * - page navigations: network-first, falling back to the cached app shell when offline
 * - thumbnails / avatars (ytimg, ggpht, googleusercontent): stale-while-revalidate, capped
 * - YouTube API and the player iframe are never touched (the app has its own API cache)
 */
const VERSION = 'v2'
const SHELL = 'neutube-shell-' + VERSION
const ASSETS = 'neutube-assets-' + VERSION
const IMAGES = 'neutube-images-' + VERSION
const MAX_IMAGES = 150

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon.svg']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('neutube-') && ![SHELL, ASSETS, IMAGES].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function trim(cache, max) {
  const keys = await cache.keys()
  if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)))
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // app shell: network first, offline fallback
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(SHELL).then((c) => c.put('/', copy))
          return res
        })
        .catch(() => caches.match('/').then((r) => r || Response.error())),
    )
    return
  }

  // hashed build files
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    e.respondWith(
      caches.open(ASSETS).then(async (c) => {
        const hit = await c.match(req)
        if (hit) return hit
        const res = await fetch(req)
        if (res.ok) c.put(req, res.clone())
        return res
      }),
    )
    return
  }

  // same-origin static files (icons, manifest)
  if (url.origin === self.location.origin && /\.(png|svg|webmanifest|ico)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req)))
    return
  }

  // thumbnails and avatars
  if (/(^|\.)(ytimg\.com|ggpht\.com|googleusercontent\.com)$/.test(url.hostname)) {
    e.respondWith(
      caches.open(IMAGES).then(async (c) => {
        const hit = await c.match(req)
        const net = fetch(req)
          .then((res) => {
            if (res.ok || res.type === 'opaque') {
              c.put(req, res.clone()).then(() => trim(c, MAX_IMAGES))
            }
            return res
          })
          .catch(() => hit)
        return hit || net
      }),
    )
  }
})
