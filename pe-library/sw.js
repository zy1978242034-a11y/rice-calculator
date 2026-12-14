// PE 学习库：页面与数据先走网络（拿到最新版），断网时用缓存；原页图片和音频首次打开后缓存。
// 只清理以 pe-library- 开头的旧缓存，不碰同域名下其他 App 的缓存。
const CACHE = 'pe-library-v2'
const CORE = ['./', './index.html', './style.css?v=2', './app.js?v=2', './practice.js?v=2', './manifest.webmanifest', './icon.svg', './icon180.png', './icon512.png',
  './data/books.json', './data/terms.json', './data/pe4.json', './data/b1.json', './data/b2.json', './data/b3.json', './data/course.json', './audio/index.json']
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pe-library-') && k !== CACHE) await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (req.headers.has('range')) return
  const stable = /\.(webp|m4a|png)$/.test(url.pathname)
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    if (stable) {
      const hit = await cache.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok && res.status === 200) cache.put(req, res.clone())
      return res
    }
    try {
      const res = await fetch(req, { cache: 'no-cache' })
      if (res.ok && res.status === 200) cache.put(req, res.clone())
      return res
    } catch (err) {
      return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error())
    }
  })())
})
