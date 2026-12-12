const cacheName='fab-english-v1',base=self.registration.scope
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./icon.svg'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(base))return;e.respondWith((async()=>{const c=await caches.open(cacheName);try{const v=await fetch(r);if(v.ok)await c.put(r,v.clone());return v}catch{return (await c.match(r,{ignoreSearch:true}))||await c.match('./')||Response.error()}})())})
