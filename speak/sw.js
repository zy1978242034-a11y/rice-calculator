// 职场口语：页面与数据先走网络、断网用缓存；录音首次播放后缓存。只清理 speak- 开头的旧缓存。
const CACHE = 'speak-v1'
const CORE = ['./', './index.html', './style.css?v=1', './speak.css?v=1', './app.js?v=1', './manifest.webmanifest', './icon.svg', './icon180.png', './icon512.png', './data/book.json', './audio/index.json']
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('speak-') && k !== CACHE) await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range')) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    if (url.pathname.endsWith('.m4a') || url.pathname.endsWith('.png')) {
      const hit = await cache.match(req); if (hit) return hit
      const res = await fetch(req); if (res.status === 200) cache.put(req, res.clone()); return res
    }
    try { const res = await fetch(req, { cache: 'no-cache' }); if (res.status === 200) cache.put(req, res.clone()); return res }
    catch (err) { return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error()) }
  })())
})
