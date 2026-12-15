// 更新于 2026-12-15。改了页面文件后更新此日期，手机才会取新版；NAME 不变则已缓存的音频保留。
const NAME='hiyori-charon-5',FILES=['./','index.html','manifest.webmanifest','icon.svg','main.js','starter.js','charon/book.gz','charon/sample.mp3']
self.oninstall=e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:"reload"})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^hiyori-(charon-|\d{8}-)/.test(k)&&k!==NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(NAME).then(async c=>(await c.match(r,{ignoreSearch:true}))||fetch(r).then(res=>{if(res.ok&&r.url.endsWith('.bin'))c.put(r,res.clone()).catch(()=>{});return res})))
}
