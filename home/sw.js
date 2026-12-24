// Everything of this app is stored encrypted (d/*.bin, names in list.bin). This worker opens it on the phone with the key made from the access code.
const DATA = 'home-data', BASE = new URL('./', self.location).href, TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', glb: 'model/gltf-binary', png: 'image/png', jpg: 'image/jpeg' };
let key = null, list = null, at = 0;
const db = () => new Promise((ok, no) => { const r = indexedDB.open('home-key', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const getKey = async () => key || (key = await db().then(d => new Promise((ok, no) => { const r = d.transaction('k').objectStore('k').get('key'); r.onsuccess = () => { d.close(); ok(r.result || null); }; r.onerror = () => no(r.error); })));
const open = async b => { const k = await getKey(); if (!k) throw Error('no key'); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12)); };
async function names(fresh) {      // newest list when online, the stored one otherwise
  if (list && !fresh && Date.now() - at < 6e5) return list;
  const c = await caches.open(DATA); let r = null; try { r = await fetch(BASE + 'list.bin', { cache: 'no-store', signal: AbortSignal.timeout?.(8000) }); if (!r.ok) r = null; } catch {}
  let b = r && await r.clone().arrayBuffer(), l = null; if (b) try { l = JSON.parse(new TextDecoder().decode(await open(b))); await c.put('list.bin', r); } catch (e) { if (!key) throw e; }
  if (!l) { const o = await c.match('list.bin'); if (!o) throw Error('no list'); l = JSON.parse(new TextDecoder().decode(await open(await o.arrayBuffer()))); }
  at = Date.now(); list = l; if (fresh) tidy(c, l); return l;
}
async function tidy(c, l) { const live = new Set(Object.values(l).map(v => v[0] + '.bin')); for (const q of await c.keys()) { const n = q.url.split('/').pop(); if (n !== 'list.bin' && !live.has(n)) c.delete(q); } }
async function serve(name, req) {
  const l = await names(name === 'app.html'), e = l[name]; if (!e) return new Response('', { status: 404 });
  const head = { 'content-type': TYPES[name.split('.').pop()] || 'application/octet-stream', 'content-length': e[1], 'cache-control': 'no-store' }; if (req.method === 'HEAD') return new Response(null, { headers: head });
  const c = await caches.open(DATA), u = BASE + 'd/' + e[0] + '.bin'; let r = await c.match(u);
  if (!r) { r = await fetch(u); if (!r.ok) return new Response('', { status: 502 }); try { await c.put(u, r.clone()); } catch {} }
  try { return new Response(await open(await r.arrayBuffer()), { headers: head }); } catch (x) { await c.delete(u); throw x; }
}
const OWN = new Set(['', 'index.html', 'sw.js', 'manifest.webmanifest', 'icon180.png', 'icon512.png', 'list.bin']);
self.addEventListener('install', e => e.waitUntil(caches.open('home-shell').then(c => c.addAll(['./', 'icon180.png', 'icon512.png', 'manifest.webmanifest'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (e.data === 'key') { key = null; list = null; } });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (!u.href.startsWith(BASE) || !['GET', 'HEAD'].includes(e.request.method)) return;
  const n = decodeURIComponent(u.href.slice(BASE.length).split(/[?#]/)[0]); if (n === 'list.bin' || n === 'sw.js' || n.startsWith('d/')) return;
  if (OWN.has(n)) return e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open('home-shell').then(c => c.put(n === 'index.html' ? './' : u.pathname, k)); } return r; }).catch(() => caches.match(n === '' || n === 'index.html' ? './' : e.request, { ignoreSearch: true })));
  e.respondWith(serve(n, e.request).catch(x => e.request.mode === 'navigate' ? Response.redirect(BASE, 302) : new Response(String(x), { status: 503 })));
});
