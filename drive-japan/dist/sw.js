const name='drive-jp-v4.7'
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(['./','./app.js','./v2.css','./manifest.webmanifest','./icon.png'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 let u=new URL(e.request.url)
 if(u.origin!==location.origin||e.request.method!=='GET'||!['./','./app.js','./v2.css','./manifest.webmanifest','./icon.png'].some(p=>new URL(p,self.registration.scope).pathname===u.pathname))return
 e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(u.pathname))))
})
