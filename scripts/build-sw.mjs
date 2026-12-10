#!/usr/bin/env node
/**
 * 生成 dist/sw.js：把 Vite 产物清单写进应用壳预缓存列表。
 *
 * 只读取本地 dist/ 文件并写本地 dist/sw.js，不访问网络。
 * 这样离线刷新时 index.html 引用的哈希化 JS/CSS 一定在缓存里，
 * 而不是依赖首次加载时恰好被 fetch 处理器看到。
 */
import { createHash } from 'node:crypto'
import { readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const dist = join(root, 'dist')
const staticFiles = [
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
]

const assetsDir = join(dist, 'assets')
const assetFiles = (await readdir(assetsDir, { recursive: true }))
  .filter((name) => /\.(?:js|css|png|svg|woff2?|txt)$/i.test(name))
  .sort()
  .map((name) => `assets/${name.replaceAll('\\\\', '/')}`)

const precache = [...new Set([...staticFiles, ...assetFiles])]
for (const file of precache) {
  const info = await stat(join(dist, file))
  if (!info.isFile()) {
    throw new Error(`预缓存目标不是文件：${file}`)
  }
}

const indexHtml = await readFile(join(dist, 'index.html'))
const version = createHash('sha256')
  .update(indexHtml)
  .update(precache.join('\n'))
  .digest('hex')
  .slice(0, 10)

const serviceWorker = `/* 自动生成：scripts/build-sw.mjs。请勿手改。 */
const CACHE_NAME = 'retire-sim-${version}'
const PRECACHE_URLS = ${JSON.stringify(precache, null, 2)}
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
`

await writeFile(join(dist, 'sw.js'), serviceWorker)
console.log(`dist/sw.js 已生成：${precache.length} 个预缓存文件，缓存版本 ${version}`)
