/* PE 学习库：四类内容分开。1–3 为三本书（文字重排 + 原页），4 为晶圆研习的工艺/SPC/DOE 章节 + 实操训练。 */
'use strict'
const $ = s => document.querySelector(s)
const app = $('#app'), top_ = $('#top')
const KEY = 'pe-library-v1'
const CATS = [
  { n: 1, book: 'b1', color: 'var(--c1)', k: '第一类 · 器件与 DRAM', t: '从硅到一位数据', d: '半导体原理、DRAM 怎样存数据、晶圆制程与 PE 现场工作。' },
  { n: 2, book: 'b2', color: 'var(--c2)', k: '第二类 · 制程化学', t: '晶圆上的化学', d: '反应式、平衡与速率，热氧化、CVD/ALD、清洗、光刻、刻蚀、CMP 的化学。' },
  { n: 3, book: 'b3', color: 'var(--c3)', k: '第三类 · 器件到良率', t: '从电压到良率', d: '器件物理、制程整合、设备控制，以及量测、SPC、DOE 与异常分析。' },
  { n: 4, book: 'pe', color: 'var(--c4)', k: '第四类 · PE 工艺与 SPC/DOE', t: '工艺模块与统计实操', d: '晶圆研习里的工艺、设备、量测、SPC/DOE 章节（日中对照、有音频），加上可反复练的计算题。' }
]
const BOOKNAME = { b1: '从硅到一位数据', b2: '晶圆上的化学', b3: '从电压到良率' }
const catOf = b => CATS.find(c => c.book === b)
const ALLC = { n: 0, book: 'all', color: 'var(--teal)', t: '全部术语' }

// ---------- 存储 ----------
let S = { read: {}, last: {}, marks: {}, cards: {}, view: 'text', done: {} }
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) {} }
window.PXdone = S.done

// ---------- 数据 ----------
const cache = {}
async function load(name) {
  if (!cache[name]) cache[name] = fetch(name).then(r => { if (!r.ok) throw Error(r.status); return r.json() })
  return cache[name]
}
const books = () => load('data/books.json')
const book = id => load(`data/${id}.json`)
const termsData = () => load('data/terms.json')
const pe4 = () => load('data/pe4.json')
const audioIdx = () => load('audio/index.json').then(a => new Set(a)).catch(() => new Set())
const peAud = () => load('../pe-study/audio/index.json').catch(() => ({}))

// ---------- 小工具 ----------
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const ICON = {
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  home: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  search: '<circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  star: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  starf: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z" fill="currentColor"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  page: '<rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
}
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`
function bar(title, sub, back, extra = '') {
  top_.innerHTML = `<div class="bar">${back ? `<a class="ib" href="${back}" aria-label="返回">${icon('back')}</a>` : `<span class="ib" aria-hidden="true"><img src="icon.svg" width="26" height="26" alt=""></span>`}<h1>${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}</h1>${extra}<a class="ib" href="#/s" aria-label="搜索">${icon('search')}</a>${back ? `<a class="ib" href="#/" aria-label="首页">${icon('home')}</a>` : ''}</div>`
}
let toastT
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200) }
function ring(p, color) { const r = 10, c = 2 * Math.PI * r; return `<svg class="ring" viewBox="0 0 26 26"><circle cx="13" cy="13" r="${r}" fill="none" stroke="var(--line)" stroke-width="3.5"/><circle cx="13" cy="13" r="${r}" fill="none" stroke="${color}" stroke-width="3.5" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 13 13)" stroke-linecap="round"/></svg>` }
const pageKey = (b, n) => b + ':' + n
function setCC(color) { document.body.style.setProperty('--cc', color) }

// ---------- 音频 ----------
let player = new Audio(), playSeq = 0
function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; u.rate = 0.9
    const v = speechSynthesis.getVoices().find(v => /ja/i.test(v.lang)); if (v) u.voice = v
    speechSynthesis.cancel(); speechSynthesis.speak(u); return true
  } catch (e) { return false }
}
async function playList(urls, fallbackText, onEnd) {
  const seq = ++playSeq
  player.pause()
  try { speechSynthesis.cancel() } catch (e) {}
  if (!urls || !urls.length) { if (fallbackText) { speak(fallbackText); toast('该条暂无预生成音频，已用系统语音') } return }
  let i = 0
  const next = () => {
    if (seq !== playSeq) return
    if (i >= urls.length) { onEnd && onEnd(); return }
    player.src = urls[i++]
    player.onended = next
    player.onerror = () => { if (seq !== playSeq) return; if (fallbackText) { speak(fallbackText); toast('音频加载失败，已用系统语音') } }
    player.play().catch(err => { if (err.name !== 'AbortError') toast('无法播放：请调大音量或关闭静音') })
  }
  next()
}
async function playTerm(t) {
  const have = t.a.startsWith('../') ? true : (await audioIdx()).has(t.a.replace(/^audio\//, ''))
  playList(have ? [t.a] : null, t.ja.replace(/[／｜]/g, '、'))
}

// ---------- 路由 ----------
let routeAC = new AbortController()
const routes = []
const on = (re, fn) => routes.push([re, fn])
async function route() {
  const h = location.hash.slice(1) || '/'
  window.scrollTo(0, 0)
  document.body.classList.remove('has-pager')
  app.onclick = null; top_.onclick = null; app.ontouchstart = app.ontouchend = null
  routeAC.abort(); routeAC = new AbortController()
  for (const [re, fn] of routes) {
    const m = h.match(re)
    if (m) {
      try { await fn(...m.slice(1)) } catch (e) { console.error(e); app.innerHTML = `<div class="card">加载失败：${esc(e.message)}。请联网后重试。</div>` }
      return
    }
  }
  location.hash = '#/'
}
window.addEventListener('hashchange', route)

// ---------- 首页：去重后的学习路线 ----------
const course = () => load('data/course.json').then(c => {
  if (!c.flat) { c.flat = []; c.units.forEach((u, ui) => u.lessons.forEach((l, li) => l.items.forEach(it => c.flat.push({ ...it, ui, li, lesson: l.name, unit: u.name })))) }
  return c
})
const itemKey = it => it.s === 'pe' ? `pe:${it.c}:${it.n}` : it.s === 'x' ? `x:${it.id}` : `${it.s}:${it.n}`
const isDone = it => !!S.read[itemKey(it)]
on(/^\/$/, async () => {
  setCC('var(--teal)')
  bar('PE 学习库', '按顺序学，重复内容已去掉')
  const c = await course()
  const done = c.flat.filter(isDone).length
  const nextI = c.flat.findIndex(it => !isDone(it))
  app.innerHTML = `
  <a class="card resume" href="#/l/${nextI < 0 ? 0 : nextI}">${icon('page')}<div class="grow"><b>${done ? '继续学习' : '从第一课开始'}</b><span class="small muted">${nextI < 0 ? '全部学完了' : esc(c.flat[nextI].unit + ' · ' + c.flat[nextI].lesson)}</span></div></a>
  <div class="meter" style="--cc:var(--teal)"><i style="width:${(100 * done / c.flat.length).toFixed(1)}%"></i></div><div class="mrow"><span>已完成 ${done} / ${c.flat.length}</span><span>${Math.round(100 * done / c.flat.length)}%</span></div>
  ${c.units.map((u, ui) => {
    const its = c.flat.filter(x => x.ui === ui), d = its.filter(isDone).length
    return `<a class="sec" href="#/u/${ui}">${ring(d / its.length, 'var(--teal)')}<div class="t"><b>${esc(u.name)}</b><small>${esc(u.desc)}</small></div><span class="p">${d}/${its.length}</span></a>`
  }).join('')}
  <div class="part">工具</div>
  <a class="sec" href="#/t">${icon('star')}<div class="t">术语卡<small>三本书与晶圆研习的术语合并去重</small></div></a>
  <a class="sec" href="#/c/4/practice">${icon('play')}<div class="t">实操训练<small>控制图、Cp/Cpk、DOE、量具 R&R、工艺计算</small></div></a>
  <div class="part">原书查阅</div>
  <p class="note" style="margin-top:0">学习路线里删掉的重复页，在原书里仍能查到。</p>
  ${CATS.map(c => `<a class="sec" href="#/c/${c.n}" style="border-left:4px solid ${c.color}"><div class="t">${c.t}<small>${c.k}</small></div></a>`).join('')}
  <p class="note">音声：VOICEVOX:青山龍星</p>`
})
on(/^\/u\/(\d+)$/, async ui => {
  ui = +ui; setCC('var(--teal)')
  const c = await course(), u = c.units[ui]
  if (!u) { location.hash = '#/'; return }
  bar(u.name, u.desc, '#/')
  const SRC = { b1: '从硅到一位数据', b2: '晶圆上的化学', b3: '从电压到良率', pe: '晶圆研习', x: '实操' }
  app.innerHTML = u.lessons.map((l, li) => `<div class="part">${esc(l.name)}</div>` + c.flat.map((it, gi) => [it, gi]).filter(([it]) => it.ui === ui && it.li === li).map(([it, gi]) =>
    `<a class="sec" href="#/l/${gi}">${ring(isDone(it) ? 1 : 0, 'var(--teal)')}<div class="t">${esc(it.t)}<small>${SRC[it.s]}${it.s === 'x' ? '' : ' · ' + (it.s === 'pe' ? it.c : 'p' + it.n)}</small></div></a>`).join('')).join('')
})
on(/^\/l\/(\d+)$/, async gi => {
  gi = +gi
  const c = await course(), it = c.flat[gi]
  if (!it) { location.hash = '#/'; return }
  setCC(it.s === 'x' || it.s === 'pe' ? 'var(--c4)' : catOf(it.s).color)
  S.lastAny = { href: `#/l/${gi}`, label: it.unit + ' · ' + it.t }; save()
  bar(it.lesson, `${it.unit} · ${gi + 1}/${c.flat.length}`, `#/u/${it.ui}`)
  const view = S.view
  if (it.s === 'x') {
    app.innerHTML = PX.page(it.id)
    PX.bind(app.querySelector('.ex'), it.id, { toast, rerender: route, saveDone: () => { S.done = window.PXdone; S.read[itemKey(it)] = 1; save() } })
  } else if (it.s === 'pe') {
    const [d, aud] = await Promise.all([pe4(), peAud()])
    const s = d.groups.flatMap(g => g.chaps).find(x => x.id === it.c).sections.find(x => x.page === it.n)
    app.innerHTML = `<div class="reader"><div class="kick">晶圆研习 ${esc(it.c)}</div><h1 class="pt">${esc(s.name)}</h1><div class="kick ja" lang="ja">${esc(s.ja)}</div>
    <div class="row" style="margin:8px 0"><button class="btn pri" data-act="all">${icon('play')} 连续播放本节</button><button class="btn" data-act="stop">停止</button></div>
    ${s.items.map((x, i) => peItem(x, 's' + s.page + '_' + i, aud)).join('')}</div>`
    bindPe(aud)
  } else {
    const data = await book(it.s), pg = data.pages.find(p => p.n === it.n)
    app.innerHTML = `<div class="reader"><div class="kick">${BOOKNAME[it.s]} p${it.n}</div>${view === 'orig' ? `<div class="origpage"><img src="img/${it.s}/p${it.n}.webp" alt="原书第 ${it.n} 页" data-zoom="${it.s}:${it.n}"></div>` : renderBlocks(pg, it.s)}</div>`
  }
  const prev = gi > 0, next = gi < c.flat.length - 1
  const pager = document.createElement('div'); pager.className = 'pager'
  pager.innerHTML = `<div class="in"><a class="btn ${prev ? '' : 'ghost'}" ${prev ? `href="#/l/${gi - 1}"` : ''}>‹</a>
  ${it.s === 'b1' || it.s === 'b2' || it.s === 'b3' ? `<div class="seg"><button class="${view === 'text' ? 'on' : ''}" data-act="view" data-v="text">文字</button><button class="${view === 'orig' ? 'on' : ''}" data-act="view" data-v="orig">原页</button></div>` : ''}
  <button class="btn pri grow" data-act="next">${next ? (isDone(it) ? '下一项 ›' : '学完 · 下一项 ›') : '学完全部'}</button></div>`
  app.appendChild(pager)
  app.addEventListener('click', e => {
    const a = e.target.closest('[data-act="next"],[data-act="view"],[data-zoom],a[data-go]')
    if (!a) return
    if (a.dataset.go) { const [b, p] = a.dataset.go.split(':'); const k = c.flat.findIndex(x => x.s === b && x.n === +p); location.hash = k >= 0 ? `#/l/${k}` : `#/r/${b}/${p}`; return }
    if (a.dataset.zoom) return zoom(a.dataset.zoom)
    if (a.dataset.act === 'view') { S.view = a.dataset.v; save(); route(); return }
    if (a.dataset.act === 'next') { S.read[itemKey(it)] = 1; save(); playSeq++; player.pause(); location.hash = next ? `#/l/${gi + 1}` : '#/' }
  }, { signal: routeAC.signal })
  swipe(prev && `#/l/${gi - 1}`, next && `#/l/${gi + 1}`)
})
// 合并去重后的术语卡
on(/^\/t$/, async () => {
  setCC('var(--teal)'); bar('术语卡', '三本书与晶圆研习合并去重', '#/')
  return termsView(ALLC, '')
})
// ---------- 分类页 ----------
on(/^\/c\/([123])(?:\/(toc|terms|marks))?$/, async (n, tab = 'toc') => {
  const c = CATS[n - 1]; setCC(c.color)
  bar(c.t, c.k, '#/')
  const meta = (await books()).find(x => x.id === c.book)
  const tabs = `<div class="tabs">${[['toc', '目录'], ['terms', '术语卡'], ['marks', '书签']].map(([k, t]) => `<a class="${tab === k ? 'on' : ''}" href="#/c/${n}/${k}">${t}</a>`).join('')}</div>`
  if (tab === 'terms') return termsView(c, tabs)
  if (tab === 'marks') {
    const data = await book(c.book)
    const ms = Object.keys(S.marks).filter(k => k.startsWith(c.book + ':')).map(k => +k.split(':')[1])
    app.innerHTML = tabs + (ms.length ? ms.map(p => { const pg = data.pages.find(x => x.n === p); return `<a class="sec" href="#/r/${c.book}/${p}"><div class="t">${esc(pg ? pg.title : '')}</div><span class="p">p${p}</span></a>` }).join('') : '<p class="muted">还没有书签。阅读时点右上角的星标加入。</p>')
    return
  }
  const last = S.last[c.book]
  app.innerHTML = `${tabs}
  <p class="muted small" style="margin:0">${esc(meta.sub)} · 共 ${meta.count} 页</p>
  ${last ? `<a class="btn pri" style="margin:10px 0;width:100%" href="#/r/${c.book}/${last}">继续阅读 p${last}</a>` : `<a class="btn pri" style="margin:10px 0;width:100%" href="#/r/${c.book}/${meta.toc[0].secs[0].pages[0]}">从头开始</a>`}
  ${meta.toc.map(part => `<div class="part">${esc(part.part)}</div>${part.secs.map(s => {
    const done = s.pages.filter(p => S.read[pageKey(c.book, p)]).length
    return `<a class="sec" href="#/r/${c.book}/${s.pages[0]}">${ring(s.pages.length ? done / s.pages.length : 0, c.color)}<div class="t">${esc(s.name)}<small>p${s.pages[0]}${s.pages.length > 1 ? '–' + s.pages[s.pages.length - 1] : ''} · ${s.pages.length} 页</small></div></a>`
  }).join('')}`).join('')}`
})

// ---------- 阅读器 ----------
function cropDiv(b, pg, bookId) {
  const [x0, y0, x1, y1] = b.box, bw = x1 - x0, bh = y1 - y0, W = pg.w, H = pg.h
  const px = W - bw < 1 ? 0 : x0 / (W - bw) * 100, py = H - bh < 1 ? 0 : y0 / (H - bh) * 100
  const maxw = b.k === 'math' ? `max-width:${Math.round(bw * 1.45)}px;` : ''
  return `<div class="crop" data-zoom="${bookId}:${pg.n}" style="${maxw}aspect-ratio:${bw.toFixed(1)}/${bh.toFixed(1)};background-image:url(img/${bookId}/p${pg.n}.webp);background-size:${(W / bw * 100).toFixed(2)}% auto;background-position:${px.toFixed(2)}% ${py.toFixed(2)}%" role="img" aria-label="原书${b.k === 'math' ? '公式' : b.k === 'table' ? '表格' : '图'}"></div>`
}
function renderBlocks(pg, bookId) {
  return pg.blocks.map(b => {
    switch (b.t) {
      case 'h1': return `<h1 class="pt">${b.h}</h1>`
      case 'kick': return `<div class="kick">${b.h}</div>`
      case 'h2': return `<h2>${b.h}</h2>`
      case 'p': return `<p>${b.h}</p>`
      case 'call': return `<div class="call">${b.h}</div>`
      case 'cap': return `<div class="cap">${b.h}</div>`
      case 'meta': return `<div class="meta">${b.h}</div>`
      case 'img':
        if (b.tb) return `<div class="tbl">${b.tb}<div class="orig" data-zoom="${bookId}:${pg.n}">看原表 ›</div></div>`
        return cropDiv(b, pg, bookId)
    }
    return ''
  }).join('')
}
on(/^\/r\/(b[123])\/(\d+)$/, async (bookId, n) => {
  n = +n
  const c = catOf(bookId); setCC(c.color)
  const [meta, data] = await Promise.all([books().then(m => m.find(x => x.id === bookId)), book(bookId)])
  const idx = data.pages.findIndex(p => p.n === n)
  if (idx < 0) { location.hash = `#/c/${c.n}`; return }
  const pg = data.pages[idx]
  const sec = meta.toc.flatMap(p => p.secs.map(s => ({ ...s, part: p.part }))).find(s => s.pages.includes(n))
  S.last[bookId] = n; S.lastAny = { href: `#/r/${bookId}/${n}`, label: `${c.t} p${n} · ${pg.title}` }; save()
  const mk = S.marks[pageKey(bookId, n)]
  bar(sec ? sec.name : c.t, `${c.t} · p${n}`, `#/c/${c.n}`, `<button class="ib" data-act="mark" aria-label="书签" style="color:${mk ? c.color : 'inherit'}">${icon(mk ? 'starf' : 'star')}</button>`)
  const view = S.view
  app.innerHTML = `<div class="reader">${view === 'orig' ? `<div class="origpage"><img src="img/${bookId}/p${n}.webp" alt="原书第 ${n} 页" data-zoom="${bookId}:${n}"></div><p class="note">点图片可放大。</p>` : renderBlocks(pg, bookId)}</div>`
  document.body.classList.add('has-pager')
  const prev = data.pages[idx - 1], next = data.pages[idx + 1]
  const pager = document.createElement('div'); pager.className = 'pager'
  pager.innerHTML = `<div class="in"><a class="btn ${prev ? '' : 'ghost'}" ${prev ? `href="#/r/${bookId}/${prev.n}"` : 'aria-disabled="true"'}>‹</a>
  <div class="seg"><button class="${view === 'text' ? 'on' : ''}" data-act="view" data-v="text">文字</button><button class="${view === 'orig' ? 'on' : ''}" data-act="view" data-v="orig">原页</button></div>
  <span class="pg">${idx + 1} / ${data.pages.length}</span>
  <button class="btn pri grow" data-act="next">${next ? (S.read[pageKey(bookId, n)] ? '下一页 ›' : '读完 · 下一页 ›') : '读完本书'}</button></div>`
  app.appendChild(pager)
  app.onclick = e => {
    const a = e.target.closest('[data-act],[data-zoom],a[data-go]')
    if (!a) return
    if (a.dataset.go) { const [b, p] = a.dataset.go.split(':'); const target = data.pages.find(x => x.n === +p) ? p : null; if (target) location.hash = `#/r/${b}/${p}`; else toast('该页不在本书正文范围'); return }
    if (a.dataset.zoom) return zoom(a.dataset.zoom)
    if (a.dataset.act === 'view') { S.view = a.dataset.v; save(); route() }
    if (a.dataset.act === 'next') { S.read[pageKey(bookId, n)] = 1; save(); if (next) location.hash = `#/r/${bookId}/${next.n}`; else { toast('本书已读完'); location.hash = `#/c/${c.n}` } }
  }
  top_.onclick = e => { if (e.target.closest('[data-act="mark"]')) { if (S.marks[pageKey(bookId, n)]) delete S.marks[pageKey(bookId, n)]; else S.marks[pageKey(bookId, n)] = 1; save(); route() } }
  swipe(prev && `#/r/${bookId}/${prev.n}`, next && `#/r/${bookId}/${next.n}`)
})
function zoom(key) {
  const [b, p] = key.split(':')
  const sh = $('#sheet'); sh.hidden = false
  sh.innerHTML = `<div class="sbar"><button data-z="fit">适合宽度</button>&nbsp;<button data-z="close">关闭</button></div><div class="zoom"><img src="img/${b}/p${p}.webp" alt="原书第 ${p} 页"></div>`
  sh.onclick = e => { const z = e.target.closest('[data-z]'); if (!z) return; if (z.dataset.z === 'close') { sh.hidden = true; sh.innerHTML = '' } else sh.querySelector('.zoom').classList.toggle('fit') }
}
let sx = null, sy = null
function swipe(prevH, nextH) {
  app.ontouchstart = e => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY } }
  app.ontouchend = e => {
    if (sx === null) return
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy) && !e.target.closest('.tbl,.data,.chart')) {
      if (dx < 0 && nextH) location.hash = nextH
      if (dx > 0 && prevH) location.hash = prevH
    }
  }
}

// ---------- 术语卡 ----------
const BOX = [0, 1, 3, 7, 14, 30]
const today = () => Math.floor((Date.now() + 9 * 3600e3) / 86400e3)
function termsFor(all, c) {
  if (c.book !== 'all') return all.filter(t => t.books[c.book])
  const m = new Map()
  for (const t of all) { const o = m.get(t.ja); if (!o) m.set(t.ja, { ...t, books: { ...t.books } }); else { for (const k in t.books) o.books[k] = t.books[k]; if (!o.rd && t.rd) { o.rd = t.rd; o.auto = t.auto } if (!o.a.startsWith('../') && t.a.startsWith('../')) o.a = t.a; o.note = o.note || t.note } }
  return [...m.values()]
}
async function termsView(c, tabs) {
  const all = (await termsData()).terms
  const list = termsFor(all, c)
  const due = list.filter(t => { const s = S.cards[t.ja]; return !s || s.due <= today() })
  const learned = list.filter(t => S.cards[t.ja] && S.cards[t.ja].box >= 3).length
  const q = new URLSearchParams(location.hash.split('?')[1] || '').get('q') || ''
  app.innerHTML = `${tabs}
  <div class="card"><div class="row"><div class="grow"><b>${list.length}</b> 个术语 · 已掌握 ${learned} · 今天待练 ${Math.min(due.length, 30)}</div><a class="btn pri" href="#/k/${c.n || 0}">开始练习</a></div>
  <p class="note">卡片先显示日语，想出中文和英文后再翻面。${c.n !== 4 ? '读音来自书中术语表或晶圆研习；标「自动」的读音由两套工具一致给出，未核对；没有读音的词表示两套工具不一致，暂不显示。' : ''}</p></div>
  <input class="search" placeholder="筛选：日语、中文或英文" value="${esc(q)}" data-f>
  <div data-list></div>`
  const draw = f => {
    const L = f ? list.filter(t => (t.ja + t.zh + t.en + t.rd).toLowerCase().includes(f.toLowerCase())) : list
    app.querySelector('[data-list]').innerHTML = L.slice(0, 400).map((t, i) => termRow(t, c)).join('') + (L.length > 400 ? `<p class="note">只显示前 400 条，请用筛选。</p>` : '')
  }
  draw(q)
  app.querySelector('[data-f]').oninput = e => draw(e.target.value.trim())
  app.onclick = e => { const b = e.target.closest('[data-play]'); if (b) playTerm(list.find(t => t.ja === b.dataset.play)) }
}
function srcLinks(t, c) {
  if (c.book === 'all') return `<div class="src">${Object.keys(t.books).filter(b => b !== 'pe').map(b => t.books[b].sort((x, y) => x - y).map(p => `<a href="#/r/${b}/${p}">${BOOKNAME[b].slice(0, 2)} p${p}</a>`).join(' ')).join(' ')}</div>${t.note ? `<div class="e">${esc(t.note)}</div>` : ''}`
  if (c.book === 'pe') return t.note ? `<div class="e">${esc(t.note)}</div>` : ''
  return `<div class="src">${t.books[c.book].sort((a, b) => a - b).map(p => `<a href="#/r/${c.book}/${p}">p${p}</a>`).join(' ')}</div>`
}
function termRow(t, c) {
  return `<div class="term"><div class="w"><div class="j ja" lang="ja">${esc(t.ja)}${t.auto === 'ok' ? '<span class="tag">自动注音</span>' : ''}</div>${t.rd ? `<div class="r ja" lang="ja">${esc(t.rd)}</div>` : ''}<div class="m">${esc(t.zh)}</div><div class="e">${esc(t.en)}</div>${srcLinks(t, c)}</div><button class="ib" data-play="${esc(t.ja)}" aria-label="朗读">${icon('play')}</button></div>`
}
on(/^\/k\/([01234])$/, async n => {
  const c = +n ? CATS[n - 1] : ALLC; setCC(c.color)
  bar('术语卡练习', c.t, +n ? `#/c/${c.n}/terms` : '#/t')
  const list = termsFor((await termsData()).terms, c)
  const due = list.filter(t => S.cards[t.ja] && S.cards[t.ja].due <= today())
  const fresh = list.filter(t => !S.cards[t.ja])
  const queue = [...due, ...fresh.slice(0, Math.max(0, 30 - due.length))].slice(0, 30)
  let i = 0, shown = false
  const draw = () => {
    if (i >= queue.length) { app.innerHTML = `<div class="card"><b>今天这组练完了。</b><p class="muted">记住的词会在 1、3、7、14、30 天后再出现。</p><a class="btn pri" href="${c.n ? `#/c/${c.n}/terms` : '#/t'}">回到术语列表</a></div>`; return }
    const t = queue[i]
    app.innerHTML = `<p class="small muted">${i + 1} / ${queue.length}</p>
    <div class="flash" data-flip><div class="j ja" lang="ja">${esc(t.ja)}</div>${shown && t.rd ? `<div class="r ja" lang="ja">${esc(t.rd)}${t.auto === 'ok' ? ' <span class="tag">自动注音</span>' : ''}</div>` : ''}
    ${shown ? `<div class="ans"><div class="m">${esc(t.zh)}</div><div class="muted">${esc(t.en)}</div>${srcLinks(t, c)}</div>` : '<p class="muted small" style="margin-top:18px">先想中文意思和英文，再点卡片翻面</p>'}</div>
    <div class="row" style="justify-content:center;margin-bottom:10px"><button class="btn" data-act="play">${icon('play')} 听读音</button></div>
    ${shown ? `<div class="grade"><button class="btn" data-g="0">不会</button><button class="btn" data-g="1">模糊</button><button class="btn pri" data-g="2">记住了</button></div>` : ''}`
  }
  app.onclick = e => {
    if (e.target.closest('[data-act="play"]')) return playTerm(queue[i])
    const g = e.target.closest('[data-g]')
    if (g) {
      const t = queue[i], s = S.cards[t.ja] || { box: 0, due: 0 }
      const v = +g.dataset.g
      s.box = v === 0 ? 0 : v === 1 ? Math.max(1, s.box) : Math.min(BOX.length - 1, s.box + 1)
      s.due = today() + BOX[s.box]
      S.cards[t.ja] = s; save()
      if (v === 0) queue.push(t)
      i++; shown = false; draw(); return
    }
    if (e.target.closest('[data-flip]')) { shown = !shown; draw() }
  }
  draw()
})

// ---------- 第四类 ----------
on(/^\/c\/4(?:\/(chap|practice|terms))?$/, async (tab = 'chap') => {
  const c = CATS[3]; setCC(c.color)
  bar(c.t, c.k, '#/')
  const tabs = `<div class="tabs">${[['chap', '工艺与 SPC/DOE 章节'], ['practice', '实操训练'], ['terms', '术语卡']].map(([k, t]) => `<a class="${tab === k ? 'on' : ''}" href="#/c/4/${k}">${t}</a>`).join('')}</div>`
  if (tab === 'terms') return termsView(c, tabs)
  if (tab === 'practice') { app.innerHTML = tabs + PX.index(); return }
  const d = await pe4()
  app.innerHTML = `${tabs}<p class="muted small" style="margin:0">来自晶圆研习，日语在前、中文在后，句子音频为 VOICEVOX 预生成。阅读进度与晶圆研习分开记录。</p>
  ${d.groups.map(g => `<div class="part">${esc(g.name)}</div>${g.chaps.map(ch => {
    const n = ch.sections.length, done = ch.sections.filter(s => S.read['pe:' + ch.id + ':' + s.page]).length
    return `<a class="sec" href="#/p4/${ch.id}">${ring(done / n, c.color)}<div class="t">${esc(ch.id)} ${esc(ch.name)}<small class="ja" lang="ja">${esc(ch.ja)} · ${n} 节</small></div></a>`
  }).join('')}`).join('')}`
})
function peItem(it, key, aud) {
  const [type, a, b] = it
  if (type === 'img') return `<div class="figure"><img src="../pe-study/${esc(a)}" alt="教材图示" loading="lazy"></div>`
  if (type === 'formula') return `<div class="formula">${esc(a).replace(/ {3,}/g, '\n')}</div>`
  if (type === 'title') return `<div class="subhead ja" lang="ja">${esc(b)}<small>${esc(a)}</small></div>`
  if (type === 'table') return `<div class="tbl"><table>${a.map((r, i) => '<tr>' + r.map(x => i ? `<td>${esc(x)}</td>` : `<th>${esc(x)}</th>`).join('') + '</tr>').join('')}</table></div>`
  const strip = s => esc(s).replace(/\[S\d+(?:\s+S\d+)*\]/g, '')
  return `<div class="para" data-key="${key}"><p class="jp ja" lang="ja">${strip(b)}</p><p class="zh">${strip(a)}</p><div class="acts">${aud[key] ? '' : '<span class="small muted">系统语音</span>'}<button class="ib" data-play="${key}" aria-label="朗读日语">${icon('play')}</button></div></div>`
}
on(/^\/p4\/([A-Z]\d\d)(?:\/(\d+))?$/, async (id, page) => {
  const c = CATS[3]; setCC(c.color)
  const [d, aud] = await Promise.all([pe4(), peAud()])
  const chs = d.groups.flatMap(g => g.chaps), ch = chs.find(x => x.id === id)
  if (!ch) { location.hash = '#/c/4'; return }
  const idx = Math.max(0, ch.sections.findIndex(s => s.page == page)), s = ch.sections[idx]
  S.lastAny = { href: `#/p4/${id}/${s.page}`, label: `第四类 ${id} ${ch.name} · ${s.name}` }; save()
  bar(`${id} ${ch.name}`, `${idx + 1} / ${ch.sections.length} · ${s.name}`, '#/c/4/chap')
  const items = s.items.map((it, i) => peItem(it, 's' + s.page + '_' + i, aud))
  app.innerHTML = `<div class="reader"><h1 class="pt">${esc(s.name)}</h1><div class="kick ja" lang="ja">${esc(s.ja)}</div>
  <div class="row" style="margin:8px 0"><button class="btn pri" data-act="all">${icon('play')} 连续播放本节</button><button class="btn" data-act="stop">停止</button></div>
  ${items.join('')}</div>`
  document.body.classList.add('has-pager')
  const prev = ch.sections[idx - 1], next = ch.sections[idx + 1]
  const ci = chs.indexOf(ch), nextCh = chs[ci + 1]
  const pager = document.createElement('div'); pager.className = 'pager'
  pager.innerHTML = `<div class="in"><a class="btn ${prev ? '' : 'ghost'}" ${prev ? `href="#/p4/${id}/${prev.page}"` : ''}>‹</a><span class="pg">${idx + 1} / ${ch.sections.length}</span><button class="btn pri grow" data-act="next">${next ? '读完 · 下一节 ›' : nextCh ? '读完 · 下一章 ›' : '读完'}</button></div>`
  app.appendChild(pager)
  bindPe(aud)
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-act="next"]'); if (!b) return
    S.read['pe:' + id + ':' + s.page] = 1; save(); playSeq++; player.pause(); location.hash = next ? `#/p4/${id}/${next.page}` : nextCh ? `#/p4/${nextCh.id}` : '#/c/4/chap'
  }, { signal: routeAC.signal })
  swipe(prev && `#/p4/${id}/${prev.page}`, next && `#/p4/${id}/${next.page}`)
})
function bindPe(aud) {
  const urls = key => { const n = aud[key]; return n ? [...Array(n)].map((_, k) => `../pe-study/audio/s/${key}_${k}.m4a`) : null }
  const paras = [...app.querySelectorAll('.para')]
  const playPara = (el, then) => {
    paras.forEach(p => p.classList.remove('playing')); el.classList.add('playing'); el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    playList(urls(el.dataset.key), el.querySelector('.jp').textContent, then)
  }
  app.onclick = e => {
    const b = e.target.closest('[data-play],[data-act]')
    if (!b) return
    if (b.dataset.play) return playPara(b.closest('.para'))
    if (b.dataset.act === 'stop') { playSeq++; player.pause(); try { speechSynthesis.cancel() } catch (x) {} paras.forEach(p => p.classList.remove('playing')) }
    if (b.dataset.act === 'all') { let k = 0; const go = () => { if (k < paras.length) playPara(paras[k++], () => setTimeout(go, 600)) }; go() }
  }
}
on(/^\/x\/(\w+)$/, async id => {
  const c = CATS[3]; setCC(c.color)
  const item = PX.LIST.find(x => x[0] === id)
  if (!item) { location.hash = '#/c/4/practice'; return }
  bar(item[1], '实操训练', '#/c/4/practice')
  app.innerHTML = PX.page(id)
  const el = app.querySelector('.ex')
  PX.bind(el, id, { toast, rerender: route, saveDone: () => { S.done = window.PXdone; save() } })
})
// 实操页里的「对照教材」链接：pe 章节
on(/^\/r\/pe\/(\w+)$/, id => { location.hash = `#/p4/${id}` })

// ---------- 搜索 ----------
on(/^\/s(?:\?q=(.*))?$/, async q => {
  setCC('var(--teal)')
  bar('搜索', '三本书正文与第四类章节', '#/')
  q = decodeURIComponent(q || '')
  app.innerHTML = `<input class="search" type="search" placeholder="例如：选择比、Cpk、ALD、保持时間" value="${esc(q)}" autofocus data-q><div data-res class="small muted" style="margin-top:10px">输入至少 2 个字。</div>`
  const inp = app.querySelector('[data-q]'), res = app.querySelector('[data-res]')
  let tm
  const run = async () => {
    const v = inp.value.trim()
    history.replaceState(null, '', '#/s?q=' + encodeURIComponent(v))
    if (v.length < 2) { res.innerHTML = '输入至少 2 个字。'; return }
    const out = []
    const re = new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    for (const c of CATS.slice(0, 3)) {
      const d = await book(c.book)
      for (const p of d.pages) {
        const txt = p.blocks.map(b => (b.h || '') + ' ' + (b.tb || '')).join(' ').replace(/<[^>]+>/g, '')
        const m = txt.search(re)
        if (m >= 0) out.push({ c, href: `#/r/${c.book}/${p.n}`, t: `${c.t} p${p.n} · ${p.title}`, s: txt.slice(Math.max(0, m - 30), m + 50) })
      }
    }
    const d4 = await pe4()
    for (const ch of d4.groups.flatMap(g => g.chaps)) for (const s of ch.sections) {
      const txt = s.items.map(it => it[0] === 'pair' ? it[2] + ' ' + it[1] : '').join(' ')
      const m = txt.search(re)
      if (m >= 0) out.push({ c: CATS[3], href: `#/p4/${ch.id}/${s.page}`, t: `第四类 ${ch.id} · ${s.name}`, s: txt.slice(Math.max(0, m - 30), m + 50) })
    }
    const hl = s => esc(s).replace(new RegExp(esc(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), x => `<mark>${x}</mark>`)
    res.innerHTML = out.length ? `<p>${out.length} 处</p>` + out.slice(0, 120).map(o => `<a class="hit" href="${o.href}" style="border-left:4px solid ${o.c.color}"><b>${esc(o.t)}</b><span>…${hl(o.s)}…</span></a>`).join('') : '没有找到。'
  }
  inp.oninput = () => { clearTimeout(tm); tm = setTimeout(run, 250) }
  if (q) run()
})

// ---------- 启动 ----------
route()
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {})
