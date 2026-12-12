const cacheName='pe-study-v1'
const base=self.registration.scope
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const book=await (await fetch('./book.json')).json()
 const images=book.chap.flatMap(c=>c.sections.flatMap(s=>s.items.filter(i=>i[0]==='img').map(i=>i[1])))
 const cache=await caches.open(cacheName)
 await cache.addAll(['./','./index.html','./style.css','./app.js','./book.json','./manifest.webmanifest','./icon180.png','./icon512.png','./wafer.webp',...images])
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('pe-study-v')&&key!==cacheName)await caches.delete(key)
 await clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(base))return
 event.respondWith((async()=>{
 const cache=await caches.open(cacheName)
 return await cache.match(event.request,{ignoreSearch:true})||fetch(event.request)
 })())
})
