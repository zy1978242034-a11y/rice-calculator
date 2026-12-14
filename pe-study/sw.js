// 晶圆研习 v2：页面文件先走网络（拿到最新版），断网时用缓存
const CACHE='pe-study-v6'
const CORE=['./','./index.html','./style.css?v=6','./app.js?v=6','./book.json','./audio/index.json','./manifest.webmanifest','./icon180.png','./icon512.png',
 './Fig_loop.webp','./Fig_dram.webp','./Fig_nand.webp','./Fig_pattern.webp','./Fig_tool.webp','./Fig_spc.webp','./Fig_yield.webp','./Fig_doe.webp','./Fig_pm.webp']
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('pe-study-')&&k!==CACHE)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE)
  try{
   const res=await fetch(req,{cache:'no-cache'})
   if(res.ok)cache.put(req,res.clone())
   return res
  }catch{
   return (await cache.match(req))||(await cache.match(req,{ignoreSearch:true}))||(req.mode==='navigate'?cache.match('./index.html'):Response.error())
  }
 })())
})
