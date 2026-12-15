// 口语大全：页面与数据先走网络、断网用缓存；录音播放或下载后一直留在本机。只清理 kaiwa-app- 开头的旧缓存。
const APP = 'kaiwa-app-v1', SND = 'kaiwa-audio-v1'
const CORE = ['./', './index.html', './style.css?v=1', './app.js?v=1', './manifest.webmanifest', './icon180.png', './icon512.png', './data/scenes.json', './data/dict.json', './data/audio.json']
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(CORE)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('kaiwa-app-') && k !== APP) await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return
  e.respondWith((async () => {
    if (u.pathname.endsWith('.m4a')) {
      const c = await caches.open(SND), hit = await c.match(r); if (hit) return hit
      const res = await fetch(r); if (res.status === 200) c.put(r, res.clone()).catch(() => {}); return res
    }
    const c = await caches.open(APP)
    try { const res = await fetch(r, { cache: 'no-cache' }); if (res.status === 200) c.put(r, res.clone()); return res }
    catch (err) { return (await c.match(r)) || (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? c.match('./index.html') : Response.error()) }
  })())
})
