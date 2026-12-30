/* Jarvis service worker — makes the app installable + offline-capable.
 * Strategy:
 *   - navigation requests : network-first, fall back to cached shell
 *   - static assets       : cache-first (stale-while-revalidate)
 *   - /api/*              : network only (never cache dynamic AI responses)
 */
const VERSION = 'jarvis-v1'
const SHELL_CACHE = `${VERSION}-shell`
const ASSET_CACHE = `${VERSION}-assets`

const SHELL_URLS = ['/', '/dashboard', '/manifest.webmanifest', '/offline']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL_URLS).catch(() => undefined)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  // Navigations → network first, cached page fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(SHELL_CACHE).then((c) => c.put(request, copy)).catch(() => undefined)
          return res
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('/dashboard')) || Response.error()),
    )
    return
  }

  // Static assets → stale-while-revalidate
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || /\.(png|jpg|svg|css|js|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        const network = fetch(request)
          .then((res) => {
            if (res && res.status === 200) cache.put(request, res.clone()).catch(() => undefined)
            return res
          })
          .catch(() => cached)
        return cached || network
      }),
    )
  }
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/dashboard'))
})
