"use strict";
const version="%%VERSION%%";
const scope=new URL(self.registration.scope);
const prefix="chou-weight-v2-"+scope.pathname+"-";
const cacheName=prefix+version;
const shell=new URL("index.html",scope);
const documentPaths=new Set([scope.pathname,shell.pathname,new URL("チョウの体重管理.html",scope).pathname]);
const assets=["manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","version.json"];
const assetUrls=new Set(assets.map(name=>new URL(name,scope).href));

async function fetchShell(){
  const url=new URL(shell);
  url.searchParams.set("chou-version",version);
  const res=await fetch(url,{cache:"no-store"});
  const marker='<meta name="chou-version" content="'+version+'">';
  if(!res.ok||!(await res.clone().text()).includes(marker))throw Error("Waiting for matching app files");
  return res;
}
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const res=await fetchShell();
  const cache=await caches.open(cacheName);
  await cache.addAll([...assetUrls].map(url=>new Request(url,{cache:"reload"})));
  await cache.put(shell,res);
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener("message",event=>{
  if(event.data?.type==="SKIP_WAITING")event.waitUntil(self.skipWaiting());
});
async function cachedDocument(){
  const cache=await caches.open(cacheName);
  const stored=await cache.match(shell);
  if(stored)return stored;
  const res=await fetchShell();
  await cache.put(shell,res.clone());
  return res;
}
self.addEventListener("fetch",event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  if(documentPaths.has(url.pathname))event.respondWith(cachedDocument());
  else if(assetUrls.has(url.href))event.respondWith(caches.open(cacheName).then(async c=>await c.match(req)||fetch(req)));
});
