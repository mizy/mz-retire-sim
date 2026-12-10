/* 自动生成：scripts/build-sw.mjs。请勿手改。 */
const CACHE_NAME = 'retire-sim-2322d0c83c'
const PRECACHE_URLS = [
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "assets/fonts/OFL.txt",
  "assets/fusion-pixel-12px-monospaced-zh_hans-f1bNrS66.woff2",
  "assets/game-BonJyD-L.js",
  "assets/game-I2aSe-sj.css",
  "assets/home-BLkQE0ee.png",
  "assets/index-CsuWD9-2.js",
  "assets/legacyMain-CXL1wDka.js",
  "assets/legacyMain-Uh95BZy6.css",
  "assets/licenses/kenney-roguelike-license.txt",
  "assets/simWorker-Dd5KKJ4t.js",
  "assets/simulate-DMFz5Em7.js",
  "assets/town-syz9W7W6.png"
]
const INDEX_URL = new URL('index.html', self.registration.scope).href

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') {
    return
  }
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) {
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy))
          }
          return response
        })
        .catch(() => caches.match(INDEX_URL).then((cached) => cached || Response.error())),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        return cached
      }
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      })
    }),
  )
})
