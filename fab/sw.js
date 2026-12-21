// 虚拟晶圆厂：先走网络（拿到最新版），断网时用缓存。只清理以 fab- 开头的旧缓存。
const CACHE = 'fab-v4'
const CORE = ['./', './index.html', './style.css', './manifest.webmanifest', './icon.svg', './icon180.png', './icon512.png', './vendor/three.js',
  './js/main.js', './js/stage.js', './js/world.js', './js/inside.js', './js/kit.js', './js/chart.js', './js/game.js', './js/sim.js', './js/cases.js', './js/text.js', './js/store.js', './js/report.js', './js/i18n.js', './js/en.js', './js/theory.js', './js/section.js', './js/theory2.js', './js/scenes.js', './js/fx.js', './js/lab.js', './js/atlas.js', './js/drill.js', './js/route.js', './js/pages.js', './js/ui.js', './js/audio.js', './audio/index.json']
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('fab-') && k !== CACHE) await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('.m4a')) return // 录音要分段读取，交给浏览器自己处理
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    if (/\/vendor\/|\.png$/.test(url.pathname)) { const hit = await cache.match(req); if (hit) return hit }
    try { const res = await fetch(req, { cache: 'no-cache' }); if (res.ok && res.status === 200) cache.put(req, res.clone()); return res }
    catch { return (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error()) }
  })())
})
