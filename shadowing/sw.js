// 影子跟读：页面与音频先走网络，断网时用缓存（听过的音频可离线再听）
const CACHE='shadowing-v1'
const CORE=['./','./index.html','./style.css?v=1','./app.js?v=1','./book.json','./manifest.webmanifest','./icon180.png','./icon512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('shadowing-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 if(req.headers.has('range'))return
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE)
  try{const res=await fetch(req,{cache:'no-cache'});if(res.ok&&res.status===200)cache.put(req,res.clone());return res}
  catch{return (await cache.match(req))||(await cache.match(req,{ignoreSearch:true}))||(req.mode==='navigate'?cache.match('./index.html'):Response.error())}
 })())
})
