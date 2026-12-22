// 改了页面或 data/ 里的文件后更新 NAME 的日期，手机才会取新版。音频单独存放，换版不会丢。
const NAME='hiyori-20261223-1',AUDIO='hiyori-audio',FILES=['./','index.html','style.css','app.js','manifest.webmanifest','icon.svg','icon180.png','data/book.json','data/voice.json','data/ruby.json']
self.oninstall=e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil((async()=>{
 const audio=await caches.open(AUDIO)
 for(const k of await caches.keys())if(/^hiyori-(charon-|\d{8}-)/.test(k)&&k!==NAME){
 const old=await caches.open(k)
 for(const r of await old.keys())if(r.url.includes('.bin'))await audio.put(r,await old.match(r)).catch(()=>{})      // 旧版听过的音频留着用
 await caches.delete(k)
 }
 await self.clients.claim()
})())
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
 if(new URL(r.url).pathname.endsWith('.bin'))e.respondWith(caches.open(AUDIO).then(async c=>(await c.match(r))||fetch(r).then(s=>{if(s.ok)c.put(r,s.clone()).catch(()=>{});return s})))
 else e.respondWith(caches.open(NAME).then(async c=>(await c.match(r,{ignoreSearch:true}))||fetch(r)))
}
