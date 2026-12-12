const NAME='hiyori-20261213-2',FILES=['./','index.html','manifest.webmanifest','icon.svg','main.js','starter.js']
self.oninstall=e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:"reload"})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hiyori-')&&k!==NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(NAME).then(async c=>(await c.match(r,{ignoreSearch:true}))||fetch(r)))
}
