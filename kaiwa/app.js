/* 日本人日常口语表达大全：160 个场景（听、跟读、分角色）、275 条表达辞典、回译与间隔复习、随身听、学习记录。 */
'use strict'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const app = $('#app'), KEY = 'kaiwa-v1'
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const wait = ms => new Promise(r => setTimeout(r, ms))

// ---------- 存储 ----------
const BLANK = { goal: 20, plan: 2, done: {}, learned: {}, cards: {}, star: {}, log: {}, hist: [], plays: {}, last: null, opt: { ja: true, zh: true, kana: false, big: false, rate: 1 }, mode: 'listen', rmode: 'zh', radio: { src: 'c1', part: 'd', rep: 1, gap: 1, loop: true } }
const fill = d => ({ ...structuredClone(BLANK), ...d, opt: { ...BLANK.opt, ...d.opt }, radio: { ...BLANK.radio, ...d.radio } })
let S = fill({})
try { S = fill(JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {}
let saveWarned = false
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) { if (!saveWarned) { saveWarned = true; toast('浏览器不允许保存，学习记录可能丢失') } } }

// ---------- 数据 ----------
let B, D, AU, SC, EN, CH, BACK
async function load() {
  if (B) return
  const get = f => fetch('data/' + f + '.json').then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r.json() });
  [B, D, AU] = await Promise.all(['scenes', 'dict', 'audio'].map(get))
  SC = Object.fromEntries(B.scenes.map(s => [s.id, s])); EN = Object.fromEntries(D.entries.map(e => [e.id, e])); CH = B.chapters
  BACK = {}; for (const s of B.scenes) for (const r of s.rel) (BACK[r] ||= []).push(s.id)
}
/** 按「单元|键」取句子：[日文, 中文] */
function sent(u, k) {
  if (u[0] === 's') {
    const s = SC[u.slice(1)], i = +k.slice(1)
    return k[0] === 'd' ? s.lines[i].slice(1) : k[0] === 'c' ? s.cmp[i] : k === 'f' ? [s.full, s.lines[s.fn - 1][2]] : k === 'a' ? s.alt : [s.re[i][1], s.re[i][2] || s.sw]
  }
  if (u[0] === 'e') {
    const e = EN[u.slice(1)]; if (k === 'q') return [e.dr[1], e.dr[0]]
    const n = k.slice(1).split('-').map(Number)
    if (k[0] === 'x') return e.secs[n[0]].ex[n[1]].slice(1)
    const v = e.sub[n[0]]; return v.k === 'c' ? v.dl[n[1]][n[2]].slice(1) : v.it[n[1]].slice(1)
  }
  const m = k.match(/^(\w+?)(\d+)-(\d+)$/); return [B.front[m[1]].secs[m[2]].b[m[3]][1], '']
}
const title = u => u[0] === 's' ? `${u.slice(1)} ${SC[u.slice(1)].t}` : u[0] === 'e' ? `${u.slice(1)} ${EN[u.slice(1)].t.join(' ')}` : '听辨示范'
const href = u => u[0] === 's' ? '#/s/' + u.slice(1) : u[0] === 'e' ? '#/e/' + u.slice(1) : '#/about'
const rb = r => esc(r).replace(/\[([^|\]]+)\|([^\]]+)\]/g, '<ruby>$1<rt>$2</rt></ruby>')
const jaOf = (u, k) => { const a = AU[u]?.[k]; return a && a[2] ? rb(a[2]) : esc(sent(u, k)[0]) }
/** 说明文字里的条目编号变成链接 */
const txt = s => esc(s).replace(/(?<![\d-])(\d\d-\d\d)(?![\d-])/g, (m, i) => EN[i] ? `<a class="lk" href="#/e/${i}">${i}</a>` : m)

// ---------- 图标 ----------
const P = { back: 'M15 5l-7 7 7 7', find: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', talk: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5', book: 'M12 6C10 4.500 7 4 4 4.500V19c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.500 12 6zM12 6v14', ear: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', tick: 'M5 12l5 5 9-10', star: 'M12 3.800l2.500 5.200 5.700.8-4.100 4 1 5.700L12 16.800 6.900 19.500l1-5.700-4.100-4 5.700-.8z', x: 'M6 6l12 12M18 6L6 18', down: 'M12 4v11M7 11l5 5 5-5M5 20h14' }
const F = { play: 'M8 5v14l11-7z', pause: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', next: 'M6 5v14l9-7zM16 5h2.500v14H16z', prev: 'M18 5v14l-9-7zM5.500 5H8v14H5.500z', stop: 'M6 6h12v12H6z' }
const ic = k => F[k] ? `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="${F[k]}"/></svg>` : `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k]}"/></svg>`
let toastT
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400) }

// ---------- 学习日志 ----------
const JST = 9 * 3600e3, DAY = 86400e3
const dk = (t = Date.now()) => new Date(t + JST).toISOString().slice(0, 10), dn = () => Math.floor((Date.now() + JST) / DAY)
const log = (d = dk()) => (S.log[d] ||= { sec: 0, s: 0, e: 0, c: 0 })
const active = l => !!l && (l.sec >= 60 || l.s + l.e + l.c > 0)
function streak() { let n = 0, t = Date.now(); if (!active(S.log[dk(t)])) t -= DAY; while (active(S.log[dk(t)])) { n++; t -= DAY } return n }
const mins = s => s < 3600 ? `${Math.floor(s / 60)} 分钟` : `${Math.floor(s / 3600)} 小时 ${Math.floor(s % 3600 / 60)} 分`
let touched = Date.now(), tk = 0
for (const ev of ['pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => { touched = Date.now() }, { passive: true })
let lastTick = Date.now()
setInterval(() => {
  const now = Date.now(), dt = Math.min(15, Math.round((now - lastTick) / 1000)); lastTick = now
  const study = /^#\/(s|e|x|r|l)(\/|$)/.test(location.hash) && document.visibilityState === 'visible' && now - touched < 120e3
  if (!(study || A.on && !A.el.paused)) return
  log().sec += dt; if (++tk % 3 === 0) save()
}, 5000)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); else { touched = Date.now(); if (dk() !== shownDay && location.hash.length < 3) route() } })
let shownDay = dk()
const hist = (u, v) => { S.hist.unshift([Date.now(), u, v]); S.hist.length = Math.min(S.hist.length, 200) }

// ---------- 间隔复习 ----------
const BOX = [0, 1, 3, 7, 14, 30, 60]
const valid = c => { const [u, k] = c.split('|'); return !!AU[u]?.[k] }
function addCard(c, box = 1) { if (!S.cards[c] && valid(c)) S.cards[c] = { b: box, d: dn() + BOX[box] } }
function gradeCard(c, v) { const x = S.cards[c] || { b: 0 }; x.b = v === 0 ? 0 : v === 1 ? Math.max(1, x.b - 1) : Math.min(6, Math.max(1, x.b + 1)); x.d = dn() + BOX[x.b]; S.cards[c] = x; log().c++; save() }
const dueCards = () => Object.keys(S.cards).filter(c => S.cards[c].d <= dn() && valid(c)).sort((a, b) => S.cards[a].d - S.cards[b].d)

// ---------- 播放引擎 ----------
// 每个场景或条目是一个音频文件，整段取下来后按时间点播放，断网、锁屏也能连续播。
const A = { el: new Audio(), unit: null, url: null, tok: 0, on: false, blobs: new Map(), ctl: null, lab: '' }
A.el.preload = 'auto'; A.el.setAttribute('playsinline', '')
function blob(u) {
  if (!A.blobs.has(u)) {
    const p = fetch(`audio/${u}.m4a`).then(r => { if (!r.ok) throw Error(r.status); return r.blob() }).then(b => (p.url = URL.createObjectURL(new Blob([b], { type: 'audio/mp4' }))))
    p.catch(() => A.blobs.delete(u)); A.blobs.set(u, p)
    for (const [k, v] of A.blobs) { if (A.blobs.size <= 6) break; if (k !== u && k !== A.unit) { A.blobs.delete(k); v.then(x => URL.revokeObjectURL(x), () => {}) } }
  }
  return A.blobs.get(u)
}
/** 提前取好本页录音，点下去就能响 */
function prep(u) { blob(u).then(url => { if (!A.on && A.unit !== u) { A.unit = u; A.el.src = url; A.el.load() } }, () => {}) }
const mark = (u, k) => { $$('.play').forEach(x => x.classList.remove('play')); if (!u) return null; const e = $(`[data-s="${u}|${k}"]`); if (e) e.classList.add('play'); return e }
function speakTTS(t) {
  return new Promise(res => {
    if (!('speechSynthesis' in window)) return res()
    const x = new SpeechSynthesisUtterance(t.replace(/[／｜]/g, '、')); x.lang = 'ja-JP'; x.rate = S.opt.rate
    const v = speechSynthesis.getVoices().find(v => /^ja/i.test(v.lang)); if (v) x.voice = v
    x.onend = x.onerror = () => res(); speechSynthesis.cancel(); speechSynthesis.speak(x)
  })
}
let ttsWarned = false
/** 播放单元 u 的 keys（连续播放），返回是否完整播完（中途被别的播放打断则为 false） */
async function seg(u, keys, tok, follow) {
  const au = AU[u], s = au[keys[0]][0] - .06, e = au[keys[keys.length - 1]][1] + .08, el = A.el
  let p = A.blobs.get(u), url = p?.url
  if (!url) {
    try { url = await blob(u) } catch (err) {
      if (tok !== A.tok) return false
      if (!ttsWarned) { ttsWarned = true; toast('录音没取到（可能没联网），先用手机语音') }
      for (const k of keys) { mark(u, k); label(u, k); await speakTTS(sent(u, k)[0]); if (tok !== A.tok) return false }
      return true
    }
    if (tok !== A.tok) return false
  }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (err) {}
  if (A.unit !== u) { A.unit = u; el.src = url }
  if (el.readyState >= 1) el.currentTime = s
  el.defaultPlaybackRate = el.playbackRate = S.opt.rate
  const started = el.play()
  if (el.readyState < 1) {
    await new Promise(r => { el.addEventListener('loadedmetadata', r, { once: true }); setTimeout(r, 4000) })
    if (tok !== A.tok) return false
    if (s > .2) el.currentTime = s
  }
  try { await started } catch (err) { if (tok !== A.tok) return false; if (err.name === 'NotAllowedError') { toast('请再点一次播放'); stop(); return false } if (err.name !== 'AbortError') { toast('播放失败，请再试一次'); stop(); return false } }
  if (tok !== A.tok) return false
  el.playbackRate = S.opt.rate; paint()
  let cur = null
  return new Promise(res => {
    const step = () => {
      if (tok !== A.tok) return fin(false)
      const t = el.currentTime
      let k = keys[0]; for (const x of keys) if (au[x][0] - .1 <= t) k = x
      if (k !== cur) { cur = k; const n = mark(u, k); label(u, k); if (follow && n && keys.length > 1) reveal(n) }
      if (t >= e || el.ended) fin(true)
    }
    const iv = setInterval(step, 40); el.addEventListener('timeupdate', step); el.addEventListener('ended', step)
    const fin = v => { clearInterval(iv); el.removeEventListener('timeupdate', step); el.removeEventListener('ended', step); res(v) }
    step()
  })
}
const reveal = n => { const r = n.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 160) n.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
function label(u, k) { A.cur = [u, k]; A.lab = sent(u, k)[0]; paint() }
function begin(ctl) { const t = ++A.tok; A.el.pause(); try { speechSynthesis.cancel() } catch (e) {} clearTurn(); A.on = true; A.ctl = ctl; paint(); return t }
function stop() { A.tok++; A.on = false; A.ctl = null; A.el.pause(); try { speechSynthesis.cancel() } catch (e) {} mark(); clearTurn(); paint() }
function finish(tok) { if (tok === A.tok) { A.el.pause(); A.on = false; A.ctl = null; mark(); paint() } }
async function playKeys(u, keys, o = {}) {
  const t = begin({ u, keys }), n = o.times || 1
  S.plays[u] = (S.plays[u] || 0) + (keys.length > 2 ? 1 : 0)
  for (let i = 0; i < n; i++) { if (!await seg(u, keys, t, o.follow)) return false; if (i < n - 1) { A.el.pause(); await wait(700); if (t !== A.tok) return false } }
  finish(t); return true
}
const RATES = [.7, .8, .9, 1, 1.1, 1.25]
function paint() {
  const p = $('#player'); p.hidden = !A.on; if (!A.on) { if (navigator.mediaSession) navigator.mediaSession.playbackState = 'none'; return }
  const c = A.ctl || {}, paused = A.el.paused && !c.waiting
  p.innerHTML = `<div class="tx"><b lang="ja">${esc(c.waiting || A.lab)}</b><span>${esc(c.info || title(c.u || A.unit))}</span></div>${c.prev ? `<button class="ib" data-a="prev" aria-label="上一段">${ic('prev')}</button>` : ''}<button class="ib" data-a="pp" aria-label="${paused ? '播放' : '暂停'}">${ic(c.waiting ? 'next' : paused ? 'play' : 'pause')}</button>${c.next ? `<button class="ib" data-a="next" aria-label="下一段">${ic('next')}</button>` : ''}<button class="ib sp" data-a="rate" aria-label="播放速度">${S.opt.rate}×</button><button class="ib" data-a="stop" aria-label="停止">${ic('x')}</button>`
  if (navigator.mediaSession) { try { navigator.mediaSession.playbackState = paused ? 'paused' : 'playing'; navigator.mediaSession.metadata = new MediaMetadata({ title: title(c.u || A.unit), artist: A.lab, album: '日本人日常口语表达大全', artwork: [{ src: 'icon512.png', sizes: '512x512', type: 'image/png' }] }) } catch (e) {} }
}
for (const ev of ['play', 'pause']) A.el.addEventListener(ev, () => { if (A.on) paint() })
function pp() { const c = A.ctl; if (c?.waiting) return c.skip?.(); if (A.el.paused) A.el.play().catch(() => {}); else A.el.pause() }
if (navigator.mediaSession) for (const [a, f] of [['play', pp], ['pause', pp], ['nexttrack', () => A.ctl?.next?.()], ['previoustrack', () => A.ctl?.prev?.()]]) { try { navigator.mediaSession.setActionHandler(a, f) } catch (e) {} }
$('#player').onclick = e => {
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return
  if (a === 'pp') pp(); if (a === 'stop') stop(); if (a === 'next') A.ctl?.next?.(); if (a === 'prev') A.ctl?.prev?.()
  if (a === 'rate') { S.opt.rate = RATES[(RATES.indexOf(S.opt.rate) + 1) % RATES.length]; A.el.playbackRate = S.opt.rate; save(); paint() }
}

// ---------- 场景：跟读、分角色 ----------
const clearTurn = () => $$('.turn').forEach(x => x.classList.remove('turn'))
/** 等 ms 毫秒，点播放条的按钮可提前继续 */
function turnWait(ms, text, tok) { return new Promise(r => { const c = A.ctl; let t; const go = () => { clearTimeout(t); c.waiting = null; c.skip = null; r(tok === A.tok) }; c.waiting = text; c.skip = go; t = setTimeout(go, ms); paint() }) }
async function practise(id, mode) {
  const s = SC[id], u = 's' + id, keys = s.lines.map((_, i) => 'd' + i)
  if (mode === 'listen') { if (await playKeys(u, keys, { follow: true })) toast('听完了。点某一句可以单独重听'); return }
  const t = begin({ u }); S.plays[u] = (S.plays[u] || 0) + 1
  if (mode !== 'shadow') s.lines.forEach((l, i) => l[0] === mode && $(`[data-s="${u}|d${i}"]`)?.classList.add('turn'))
  for (const [i, k] of keys.entries()) {
    const dur = (AU[u][k][1] - AU[u][k][0]) / S.opt.rate * 1000, n = $(`[data-s="${u}|${k}"]`)
    if (mode === s.lines[i][0]) {
      mark(u, k); if (n) reveal(n); A.lab = s.lines[i][2]
      if (!await turnWait(dur * 1.5 + 2500, '轮到你：' + s.lines[i][2], t)) return
      n?.classList.remove('turn')
    }
    if (!await seg(u, [k], t)) return
    if (n) reveal(n); A.el.pause()
    if (mode === 'shadow') { if (!await turnWait(dur * 1.25 + 700, '跟读：' + s.lines[i][1], t)) return } else { await wait(250); if (t !== A.tok) return }
  }
  finish(t); toast(mode === 'shadow' ? '跟读完一遍' : '练完一遍，可以换另一个角色')
}

// ---------- 组件 ----------
const starB = c => `<button class="star ${S.star[c] ? 'on' : ''}" data-star="${c}" aria-label="收藏" aria-pressed="${!!S.star[c]}">${ic('star')}</button>`
const sx = (u, k, o = {}) => { const [, zh] = sent(u, k); return `<div class="sx" data-s="${u}|${k}"><div class="tx" data-play role="button" tabindex="0">${o.lab ? `<div class="lab">${o.lab}</div>` : ''}<div class="ja" lang="ja">${jaOf(u, k)}</div>${zh && !o.nozh ? `<div class="zh t">${esc(zh)}</div>` : ''}</div>${starB(u + '|' + k)}</div>` }
const exr = (u, k, n) => { const [, zh] = sent(u, k); return `<div class="ex" data-s="${u}|${k}"><span class="n ${/\d/.test(n) ? '' : 'c'}">${esc(n)}</span><div class="tx" data-play role="button" tabindex="0"><div class="ja" lang="ja">${jaOf(u, k)}</div><div class="zh t">${esc(zh)}</div></div>${starB(u + '|' + k)}</div>` }
const toggles = (ja = true) => `<div class="chips">${ja ? `<button class="chip ${S.opt.ja ? 'on' : ''}" data-opt="ja">日文</button>` : ''}<button class="chip ${S.opt.zh ? 'on' : ''}" data-opt="zh">中文</button><button class="chip ${S.opt.kana ? 'on' : ''}" data-opt="kana">注音</button></div>`
const applyOpt = () => { const c = document.body.classList; c.toggle('noja', !S.opt.ja); c.toggle('nozh', !S.opt.zh); c.toggle('kana', S.opt.kana); c.toggle('big', S.opt.big) }
const li = (h, no, t, d, st = '') => `<a class="li" href="${h}"><span class="no">${no}</span><span class="grow"><b>${t}</b>${d ? `<span>${d}</span>` : ''}</span><span class="st">${st}</span></a>`
const V = ['还不熟', '差不多', '熟练'], VS = v => v ? `<span class="ok">${['', '○ 还不熟', '◐ 差不多', '● 熟练'][v]}</span>` : ''
const scLi = id => { const s = SC[id]; return li('#/s/' + id, id, esc(s.t), esc(s.sub), VS(S.done[id]?.v)) }
const enLi = id => { const e = EN[id]; return li('#/e/' + id, id, `<span lang="ja">${esc(e.t[0])}</span>`, esc(e.t[1] || ''), S.learned[id] ? '<span class="ok">✓</span>' : e.sub ? `+${e.sub.length} 页` : '') }
const chDone = c => c.scenes.filter(i => S.done[i]).length
const meter = (a, b) => `<div class="meter"><i style="width:${b ? Math.round(100 * a / b) : 0}%"></i></div>`

// ---------- 路由 ----------
const R = [], on = (re, fn, tab) => R.push([re, fn, tab])
const NAV = [['', 'home', '今日'], ['c', 'talk', '场景'], ['d', 'book', '辞典'], ['l', 'ear', '随身听'], ['me', 'cal', '记录']]
const trail = [], posn = {}; let here = null, pageClick = null
function bar(t, back) { $('#top').innerHTML = `<div class="bar">${back ? `<button class="ib" data-back="${back}" aria-label="返回">${ic('back')}</button>` : ''}<h1>${esc(t)}</h1><a class="ib" href="#/find" aria-label="搜索">${ic('find')}</a></div>` }
$('#top').onclick = e => { const b = e.target.closest('[data-back]'); if (b) { if (trail.length > 1) history.back(); else location.hash = b.dataset.back } }
async function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || '/'
  if (here !== null) posn[here] = scrollY
  const back = trail[trail.length - 2] === h; if (back) trail.pop(); else if (trail[trail.length - 1] !== h) trail.push(h)
  if (!A.ctl?.radio) stop()
  here = h; pageClick = null; shownDay = dk()
  try { await load() } catch (e) { app.innerHTML = `<p class="loading">内容没能打开（${esc(e.message)}）。<br>请联网后重试。</p><button class="btn pri w" onclick="location.reload()">重试</button>`; B = null; return }
  for (const [re, fn, tab] of R) {
    const m = h.match(re); if (!m) continue
    $('#nav').innerHTML = NAV.map(([k, i, t]) => `<a href="#/${k}" class="${tab === k ? 'on' : ''}" ${tab === k ? 'aria-current="page"' : ''}>${ic(i)}${t}</a>`).join('')
    applyOpt(); await fn(...m.slice(1)); scrollTo(0, back ? posn[h] || 0 : 0); return
  }
  location.replace('#/')
}
addEventListener('hashchange', route)
app.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-play]')) { e.preventDefault(); e.target.click() } })
app.addEventListener('click', e => {
  const t = q => e.target.closest(q); let x
  if (x = t('[data-star]')) { const c = x.dataset.star; if (S.star[c]) delete S.star[c]; else { S.star[c] = Date.now(); if (!S.cards[c]) S.cards[c] = { b: 0, d: dn() } } save(); x.classList.toggle('on', !!S.star[c]); x.setAttribute('aria-pressed', !!S.star[c]); toast(S.star[c] ? '已收藏，并加入今日复习' : '已取消收藏'); return }
  if (x = t('[data-opt]')) { const k = x.dataset.opt; S.opt[k] = !S.opt[k]; save(); applyOpt(); x.classList.toggle('on', S.opt[k]); $$('.rv').forEach(y => y.classList.remove('rv')); return }
  if (x = t('[data-all]')) { const [u, ks] = x.dataset.all.split('|'); playKeys(u, ks.split(','), { follow: true }); return }
  if (x = t('[data-play]')) { const r = x.closest('[data-s]'), [u, k] = r.dataset.s.split('|'); r.classList.add('rv'); r.classList.remove('turn'); if (A.ctl?.skip && r.classList.contains('play')) return A.ctl.skip(); playKeys(u, [k]); return }
  pageClick?.(e, t)
})

// ---------- 今日 ----------
on(/^\/$/, () => {
  bar('口语大全')
  const l = log(), due = dueCards().length, next = B.scenes.filter(s => !S.done[s.id])
  const todayS = Object.entries(S.done).filter(([, x]) => x.d === dk()).map(([i]) => i)
  const list = [...todayS, ...next.slice(0, Math.max(0, S.plan - todayS.length)).map(s => s.id)]
  const last = S.last && (S.last[0] === 's' ? !S.done[S.last.slice(1)] : !S.learned[S.last.slice(1)]) ? S.last : null
  const go = last || (next[0] ? 's' + next[0].id : null), n = Object.keys(S.done).length
  app.innerHTML = `<section class="hero"><div class="k">${last ? '继续上次' : n ? '下一个场景' : '从第一个场景开始'}</div><h2>${go ? esc(go[0] === 's' ? SC[go.slice(1)].t : EN[go.slice(1)].t.join(' ')) : '160 个场景全部练过了'}</h2><p>${go ? (go[0] === 's' ? `场景 ${go.slice(1)} / 第 ${SC[go.slice(1)].ch} 篇 ${esc(CH[SC[go.slice(1)].ch - 1].t)}` : '表达辞典 ' + go.slice(1)) : '接下来以复习和随身听为主'}</p><a class="btn" href="${go ? href(go) : '#/r'}">${ic('play')}${go ? '开始' : '去复习'}</a></section>
  <div class="stats"><div><b>${Math.floor(l.sec / 60)}<small class="sub sm">/${S.goal}</small></b><span>今日分钟</span></div><div><b>${streak()}</b><span>连续天数</span></div><div><b>${n}<small class="sub sm">/160</small></b><span>练过的场景</span></div></div>${meter(Math.min(l.sec / 60, S.goal), S.goal)}
  <h2 class="h2">今天的安排</h2><div class="todo">${list.map(i => `<a class="li ${S.done[i] ? 'done' : ''}" href="#/s/${i}"><span class="ck">${S.done[i] ? ic('tick') : ''}</span><span class="grow"><b>场景 ${i} ${esc(SC[i].t)}</b><span>${esc(SC[i].sub)}</span></span></a>`).join('')}
  <a class="li ${due ? '' : 'done'}" href="#/r"><span class="ck">${due ? '' : ic('tick')}</span><span class="grow"><b>${due ? `复习 ${due} 句` : '复习已清空'}</b><span>练过的场景和收藏的句子，到期自动出现</span></span></a></div>
  <h2 class="h2">十六篇</h2><div class="chs">${CH.map(c => `<a class="li" href="#/c/${c.n}"><span class="no">${String(c.n).padStart(2, '0')}</span><span class="grow"><b>${esc(c.t)}</b>${meter(chDone(c), 10)}</span><span class="st num">${chDone(c)}/10</span></a>`).join('')}</div>
  <div class="row" style="margin-top:18px"><a class="btn grow" href="#/star">我的收藏 ${Object.keys(S.star).length || ''}</a><a class="btn grow" href="#/about">读法与说明</a></div>`
}, '')

// ---------- 场景 ----------
on(/^\/c$/, () => {
  bar('场景')
  app.innerHTML = `<p class="sub sm">16 篇，每篇 10 个场景，最后有十句回译。</p><div class="chs">${CH.map(c => `<a class="li" href="#/c/${c.n}"><span class="no">${String(c.n).padStart(2, '0')}</span><span class="grow"><b>${esc(c.t)}</b><span>${esc(c.intro)}</span>${meter(chDone(c), 10)}</span><span class="st num">${chDone(c)}/10</span></a>`).join('')}</div>`
}, 'c')
on(/^\/c\/(\d+)$/, n => {
  const c = CH[n - 1]; if (!c) return location.replace('#/c')
  bar(`第 ${n} 篇`, '#/c')
  const nt = CH[n]
  app.innerHTML = `<p class="kick">第 ${n} 篇 / 10 个场景</p><h1 class="ttl">${esc(c.t)}</h1><p class="sub">${esc(c.intro)}</p>
  <div class="g2" style="margin:14px 0 4px"><a class="btn pri" href="#/x/${n}">十句回译</a><button class="btn" data-radio="c${n}">${ic('play')}连续听本篇</button></div>
  ${c.scenes.map(scLi).join('')}<div class="box"><div class="kl">本篇练习</div>${esc(c.ex)}</div>${nt ? `<a class="btn w" href="#/c/${nt.n}">下一篇：${esc(nt.t)}</a>` : ''}`
  pageClick = (e, t) => { const b = t('[data-radio]'); if (b) { S.radio.src = b.dataset.radio; save(); location.hash = '#/l'; radio(0) } }
}, 'c')
on(/^\/s\/(\d{3})$/, id => {
  const s = SC[id]; if (!s) return location.replace('#/c')
  const u = 's' + id, c = CH[s.ch - 1], i = B.scenes.indexOf(s), pv = B.scenes[i - 1], nx = B.scenes[i + 1], m = S.mode
  S.last = u; save(); prep(u); bar(`场景 ${id}`, '#/c/' + s.ch)
  const tip = { listen: '先听一遍，抓住对方真正要问的事。点任意一句可以单独重听。', shadow: '每句后面留出时间，跟着说一遍。说完可点下方按钮直接继续。', A: 'A 的台词会藏起来，看中文提示自己说，再听录音核对。', B: 'B 的台词会藏起来，看中文提示自己说，再听录音核对。' }
  app.innerHTML = `<p class="kick">第 ${s.ch} 篇 ${esc(c.t)}</p><h1 class="ttl">${esc(s.t)}</h1><p class="sub">${esc(s.sub)}　<span class="tag ${s.tag === '谨慎使用' ? 'w' : s.tag === '听懂优先' ? 'l' : ''}">${esc(s.tag)}</span></p>
  <div class="seg" role="tablist">${[['listen', '听'], ['shadow', '跟读'], ['A', '我演 A'], ['B', '我演 B']].map(([k, t]) => `<button role="tab" aria-selected="${m === k}" class="${m === k ? 'on' : ''}" data-mode="${k}">${t}</button>`).join('')}</div>
  <p class="sub sm" id="tip">${tip[m]}</p>
  <div class="row" style="margin-top:8px"><button class="btn pri grow" data-go>${ic('play')}开始</button><button class="btn" data-loop>循环 3 遍</button></div>
  ${toggles()}
  <div id="dlg">${s.lines.map((l, j) => `<div class="dl ${l[0]}" data-s="${u}|d${j}"><span class="who">${l[0]}</span><div class="bub" data-play role="button" tabindex="0"><div class="ja" lang="ja">${jaOf(u, 'd' + j)}</div><div class="mask j">点一下播放并显示</div><div class="mask r">轮到你：${esc(l[2])}</div><div class="zh t">${esc(l[2])}</div></div>${starB(u + '|d' + j)}</div>`).join('')}</div>
  <div class="h">并排听<small>换一个词或句尾，意思怎么变</small></div>${s.cmp.map((_, j) => sx(u, 'c' + j)).join('')}
  <div class="h">听辨<small>第 ${s.fn} 句的关键部分与展开说法</small></div>
  <div class="cut" lang="ja">${esc(s.cut).replace(/｜/g, '<i>｜</i>')}</div>${sx(u, 'f', { lab: '展开说法', nozh: true })}<p class="exp">${txt(s.note)}</p>
  <div class="h">另一种表达<small>注意语体或信息变化</small></div>${sx(u, 'a')}
  <div class="h">临场改说<small>换一个条件，轮到你说</small></div>
  <div class="box"><b>${esc(s.sw)}</b><p class="sub sm">${esc(s.swHint)}</p></div><div id="ans"><button class="btn w" data-ans>说完了，看参考说法</button></div>
  <div class="h">关联查阅<small>接续、例句与易混表达</small></div>${s.rel.map(enLi).join('')}
  <div class="foot"><p style="margin-bottom:8px"><b>这个场景能自己说出来吗？</b></p><div class="g3">${V.map((x, v) => `<button class="btn ${S.done[id]?.v === v + 1 ? 'pri' : ''}" data-v="${v + 1}">${x}<small>${['明天再练', '3 天后', '7 天后'][v]}</small></button>`).join('')}</div>
  <div class="g2" style="margin-top:12px">${pv ? `<a class="btn" href="#/s/${pv.id}">‹ ${esc(pv.t)}</a>` : '<span></span>'}${nx ? `<a class="btn" href="#/s/${nx.id}">${esc(nx.t)} ›</a>` : `<a class="btn" href="#/x/${s.ch}">十句回译 ›</a>`}</div><p class="sub sm" style="margin-top:14px">书中第 ${s.p}–${s.p + 1} 页${S.plays[u] ? `，已完整听练 ${S.plays[u]} 遍` : ''}</p></div>`
  pageClick = (e, t) => {
    let b
    if (b = t('[data-mode]')) { stop(); S.mode = b.dataset.mode; save(); $$('[data-mode]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b) }); $('#tip').textContent = tip[S.mode] }
    if (t('[data-go]')) practise(id, S.mode)
    if (t('[data-loop]')) playKeys(u, s.lines.map((_, j) => 'd' + j), { times: 3, follow: true })
    if (t('[data-ans]')) { $('#ans').innerHTML = s.re.map((r, j) => sx(u, 'r' + j, { lab: esc(r[0]), nozh: !r[2] })).join(''); playKeys(u, s.re.map((_, j) => 'r' + j)) }
    if (b = t('[data-v]')) {
      const v = +b.dataset.v, first = !S.done[id]; S.done[id] = { v, d: first ? dk() : S.done[id].d, at: Date.now() }; log().s++; hist(u, v)
      for (const k of ['a', 'r0']) { const x = u + '|' + k; S.cards[x] = { b: v, d: dn() + BOX[v] } }
      save(); toast('已记录，相关句子会按时回来复习'); location.hash = nx && nx.ch === s.ch ? '#/s/' + nx.id : '#/x/' + s.ch
    }
  }
}, 'c')

// ---------- 十句回译 ----------
on(/^\/x\/(\d+)$/, n => {
  const c = CH[n - 1]; if (!c) return location.replace('#/c')
  bar(`第 ${n} 篇 回译`, '#/c/' + n); flash(c.scenes.map(i => `s${i}|a`), { head: `<p class="kick">先把中文说成日语，再核对</p>`, hint: c.hint, mode: 'zh', end: `<a class="btn pri w" href="#/c/${+n % 16 + 1}">${+n < 16 ? '下一篇' : '回到第一篇'}</a>` })
}, 'c')

// ---------- 卡片 ----------
function flash(queue, o) {
  queue = [...queue]; let i = 0, shown = false, ok = 0; const total = queue.length
  const draw = () => {
    const c = queue[i]
    if (!c) { app.innerHTML = `${o.head || ''}<div class="flash"><div class="q">${total ? '这一轮练完了' : o.empty || '没有要练的句子'}</div>${total ? `<p class="sub">一次就说对 ${ok} / ${total} 句</p>` : ''}</div>${o.end || ''}<a class="btn w" style="margin-top:8px" href="#/">回到今日</a>`; return }
    const [u, k] = c.split('|'), [, zh] = sent(u, k), hear = o.mode === 'ja'; prep(u)
    app.innerHTML = `${o.head || ''}<div class="row sub sm"><span class="grow num">${i + 1} / ${queue.length}</span><a class="lk" href="${href(u)}">${esc(title(u))}</a></div>${meter(i, queue.length)}
    <div class="flash" data-s="${c}">${hear ? `<button class="big-play" data-again aria-label="再听一遍">${ic('play')}</button>${shown ? '' : '<p class="sub">听完说出意思</p>'}` : `<div class="q">${esc(zh)}</div>${shown ? '' : '<p class="sub">先开口说，再看答案</p>'}`}${shown ? `<hr><div class="a" lang="ja">${jaOf(u, k)}</div>${hear ? `<p class="sub">${esc(zh)}</p>` : ''}` : ''}</div>
    ${shown ? `<div class="row" style="margin-bottom:10px"><button class="btn grow" data-again>${ic('play')}听录音</button>${starB(c)}</div><div class="g3">${['没说出来', '说得不全', '说对了'].map((x, v) => `<button class="btn ${v === 2 ? 'pri' : ''}" data-g="${v}">${x}</button>`).join('')}</div>` : '<button class="btn pri w" data-show>看答案</button>'}
    ${toggles(false)}${o.hint ? `<p class="sub sm">${esc(o.hint)}</p>` : ''}`
  }
  draw(); if (o.mode === 'ja' && queue[0] && o.auto) playKeys(...one(queue[0]))
  pageClick = (e, t) => {
    let b; o.click?.(e, t)
    if (t('[data-show]')) { shown = true; draw(); playKeys(...one(queue[i])) }
    if (t('[data-again]')) playKeys(...one(queue[i]))
    if (b = t('[data-g]')) { const v = +b.dataset.g, c = queue[i], again = queue.indexOf(c) < i; if (v === 2 && !again) ok++; if (!again || v === 0) gradeCard(c, v); if (v === 0) queue.push(c); i++; shown = false; stop(); draw(); scrollTo(0, 0); if (o.mode === 'ja' && queue[i]) playKeys(...one(queue[i])) }
  }
}
const one = c => { const [u, k] = c.split('|'); return [u, [k]] }
on(/^\/r$/, () => {
  bar('复习', '#/'); const q = dueCards(), m = S.rmode
  flash(q.slice(0, 40), { mode: m, head: `<div class="seg">${[['zh', '看中文说日语'], ['ja', '听日语说意思']].map(([k, t]) => `<button class="${m === k ? 'on' : ''}" data-rm="${k}">${t}</button>`).join('')}</div>`, empty: '今天没有到期的句子', hint: q.length > 40 ? `今天共到期 ${q.length} 句，每轮 40 句。` : '', end: q.length ? '' : '<p class="sub sm">练完场景、学完条目或收藏句子后，会自动出现在这里，按 1、3、7、14、30、60 天的间隔复习。</p>',
    click: (e, t) => { const b = t('[data-rm]'); if (b) { S.rmode = b.dataset.rm; save(); route() } } })
}, '')
on(/^\/star$/, () => {
  bar('我的收藏', '#/'); const l = Object.keys(S.star).filter(valid).sort((a, b) => S.star[b] - S.star[a])
  app.innerHTML = l.length ? `<div class="g2"><button class="btn pri" data-radio>${ic('play')}连续听</button><button class="btn" data-q>逐句练</button></div>${toggles(false)}${l.map(c => { const [u, k] = c.split('|'); return sx(u, k, { lab: `<a href="${href(u)}">${esc(title(u))} ›</a>` }) }).join('')}` : '<p class="loading">还没有收藏。<br>在任何句子右边点星标即可。</p>'
  pageClick = (e, t) => { if (t('[data-radio]')) { S.radio.src = 'star'; save(); location.hash = '#/l'; radio(0) } if (t('[data-q]')) { flash(l, { mode: 'zh' }); scrollTo(0, 0) } }
}, '')

// ---------- 辞典 ----------
const CATS = () => Object.entries(D.cats).sort((a, b) => a[0] - b[0])
on(/^\/d(?:\/(v|g|i))?$/, (tab = '') => {
  bar('表达辞典')
  const tabs = `<div class="seg">${[['', '条目'], ['v', '变体专项'], ['g', '近义辨析'], ['i', '五十音']].map(([k, t]) => `<a class="${tab === k ? 'on' : ''}" href="#/d${k && '/' + k}" data-rep>${t}</a>`).join('')}</div>`
  if (tab === 'v') app.innerHTML = tabs + `<p class="sub sm">选一个表达，比较不同接续和含义。</p>` + D.focus.map(([a, t, p]) => li(`#/e/${a}/${p}`, a, `<span lang="ja">${esc(t)}</span>`, '')).join('')
  else if (tab === 'g') app.innerHTML = tabs + D.compare.map(g => `<div class="h">${esc(g.t)}</div><p class="exp">${txt(g.d)}</p>${g.ids.map(enLi).join('')}`).join('')
  else if (tab === 'i') {
    const rows = ['あ', 'か', 'さ', 'た', 'な', 'は', 'ま', 'や', 'ら', 'わ'], sets = ['あいうえお', 'かきくけこがぎぐげご', 'さしすせそざじずぜぞ', 'たちつてとだぢづでどっ', 'なにぬねの', 'はひふへほばびぶべぼぱぴぷぺぽ', 'まみむめも', 'やゆよ', 'らりるれろ', 'わをん']
    app.innerHTML = tabs + `<div class="kn">${rows.map((r, i) => `<button data-kn="${i}" lang="ja">${r}</button>`).join('')}</div>` + rows.map((r, i) => `<div class="h" id="k${i}" style="scroll-margin-top:170px" lang="ja">${r}行</div><div class="ix">${D.index.filter(x => sets[i].includes(x[0][0])).map(([k, a]) => `<a href="#/e/${a}"><b lang="ja" style="font-weight:500">${esc(k)}</b><span class="num">${a}</span></a>`).join('')}</div>`).join('')
  } else app.innerHTML = tabs + `<p class="sub sm">275 个条目，按原书编号。编号不连续是原书如此。</p>` + CATS().map(([k, t]) => { const l = D.entries.filter(e => e.id.startsWith(k + '-')); return li('#/g/' + k, k, esc(t), `${esc(l.slice(0, 5).map(e => e.t[0]).join('、'))} 等 ${l.length} 条`, `${l.filter(e => S.learned[e.id]).length}/${l.length}`) }).join('')
  pageClick = (e, t) => { const a = t('[data-rep]'); if (a) { e.preventDefault(); location.replace(a.hash) } const b = t('[data-kn]'); if (b) $('#k' + b.dataset.kn).scrollIntoView({ behavior: 'smooth' }) }
}, 'd')
on(/^\/g\/(\d\d)$/, k => { if (!D.cats[k]) return location.replace('#/d'); bar(D.cats[k], '#/d'); app.innerHTML = `<p class="kick">${k}</p><h1 class="ttl">${esc(D.cats[k])}</h1><button class="btn w" style="margin:10px 0" data-radio>${ic('play')}连续听本类例句</button>` + D.entries.filter(e => e.id.startsWith(k + '-')).map(e => enLi(e.id)).join(''); pageClick = (e, t) => { if (t('[data-radio]')) { S.radio.src = 'g' + k; save(); location.hash = '#/l'; radio(0) } } }, 'd')
on(/^\/e\/(\d\d-\d\d)(?:\/(\d+))?$/, (id, pg) => {
  const e = EN[id]; if (!e) return location.replace('#/d')
  const u = 'e' + id, i = D.entries.indexOf(e), pv = D.entries[i - 1], nx = D.entries[i + 1], keys = Object.keys(AU[u])
  S.last = u; save(); prep(u); bar(id, '#/g/' + id.slice(0, 2))
  const secK = keys.filter(k => k[0] === 'x'), grp = D.compare.filter(g => g.ids.includes(id))
  const sub = (v, n) => {
    const ks = keys.filter(k => k.startsWith(`v${n}-`)), all = `<button class="lk sm" data-all="${u}|${ks}">连续听</button>`
    if (v.k === 'c') return `<section id="p${v.p}" style="scroll-margin-top:60px"><div class="h">对话与听辨${all}</div>${v.dl.map((d, a) => `<p class="kick" style="margin-top:12px">对话 ${a + 1}</p>${d.map((l, b) => `<div class="dl ${l[0]}" data-s="${u}|v${n}-${a}-${b}"><span class="who">${l[0]}</span><div class="bub" data-play role="button" tabindex="0"><div class="ja" lang="ja">${jaOf(u, `v${n}-${a}-${b}`)}</div><div class="mask j">点一下播放并显示</div><div class="zh t">${esc(l[2])}</div></div>${starB(`${u}|v${n}-${a}-${b}`)}</div>`).join('')}`).join('')}<p class="exp">${txt(v.note)}</p><div class="box"><div class="kl">关联　${esc(v.g)}</div>${txt(v.gd)}</div>${v.rel.map(([r, ks]) => `<div class="rel">${enLi(r)}<p class="sm g" lang="ja">${esc(EN[r].conn)}</p>${ks.map(k => exr('e' + r, k, ks.length > 1 ? 'AB'[+k.slice(-1)] : '例')).join('')}</div>`).join('')}</section>`
    return `<section id="p${v.p}" style="scroll-margin-top:60px"><div class="h">${v.k === 'd' ? '专项精读' : '同形与变体'}${all}</div><h2 class="h2" style="margin-top:12px" lang="ja">${esc(v.t)}</h2>${v.lead ? `<p class="exp">${txt(v.lead)}</p>` : ''}${v.it.map((x, j) => `<p style="margin:18px 0 0"><b class="g">${esc(x[0][0])}</b>${x[0][1] ? `　<span class="sub sm">${esc(x[0][1])}</span>` : ''}</p>${sx(u, `v${n}-${j}`)}<p class="exp">${txt(x[3])}</p>`).join('')}${v.clue ? `<div class="box"><div class="kl">判读线索</div>${txt(v.clue)}</div>` : ''}</section>`
  }
  app.innerHTML = `<p class="kick">${id} / ${esc(D.cats[id.slice(0, 2)])}</p><h1 class="ttl" lang="ja">${esc(e.t[0])}</h1>${e.t[1] ? `<p class="sub">${esc(e.t[1])}</p>` : ''}
  <div class="box"><div class="kl">接续</div><span lang="ja">${txt(e.conn)}</span></div><p class="exp">${txt(e.d)}</p>
  <div class="row"><button class="btn pri grow" data-all="${u}|${secK}">${ic('play')}连续听例句</button>${e.sub ? `<button class="btn" data-jump="${e.sub[0].p}">看专项 ${e.sub.length} 页</button>` : ''}</div>${toggles(false)}
  ${e.secs.map((q, a) => `<div class="h"><span>${String(a + 1).padStart(2, '0')}　${esc(q.h.join(' '))}</span></div>${q.ex.map((x, b) => exr(u, `x${a}-${b}`, x[0])).join('')}`).join('')}
  <div class="lim"><b>辨析与限制</b><p class="exp" style="margin:2px 0">${txt(e.lim)}</p></div>
  ${e.dr ? `<div class="h">对照练习<small>先看中文说日语</small></div><div class="box"><b>${esc(e.dr[0])}</b></div><div id="dr"><button class="btn w" data-dr>说完了，看答案</button></div>` : ''}
  ${(e.sub || []).map(sub).join('')}
  ${grp.length ? `<div class="h">近义辨析</div>${grp.map(g => `<div class="box"><div class="kl">${esc(g.t)}</div>${(e.sub || []).some(v => v.g === g.t) ? '' : txt(g.d)}<div class="chips" style="margin-bottom:0">${g.ids.filter(x => x !== id).map(x => `<a class="chip" href="#/e/${x}" lang="ja">${esc(EN[x].t[0])}</a>`).join('')}</div></div>`).join('')}` : ''}
  ${BACK[id] ? `<div class="h">出现在这些场景</div>${BACK[id].map(scLi).join('')}` : ''}
  <div class="foot"><button class="btn w ${S.learned[id] ? '' : 'pri'}" data-learn>${S.learned[id] ? '✓ 已学会（点这里取消）' : '学会了，加入复习'}</button><div class="g2" style="margin-top:12px">${pv ? `<a class="btn" href="#/e/${pv.id}" lang="ja">‹ ${esc(pv.t[0])}</a>` : '<span></span>'}${nx ? `<a class="btn" href="#/e/${nx.id}" lang="ja">${esc(nx.t[0])} ›</a>` : ''}</div><p class="sub sm" style="margin-top:14px">书中第 ${[e.p, ...(e.sub || []).map(v => v.p)].join('、')} 页</p></div>`
  if (pg) setTimeout(() => $('#p' + pg)?.scrollIntoView(), 30)
  pageClick = (ev, t) => {
    const j = t('[data-jump]'); if (j) $('#p' + j.dataset.jump).scrollIntoView({ behavior: 'smooth' })
    if (t('[data-dr]')) { $('#dr').innerHTML = sx(u, 'q', { nozh: true }) + `<p class="exp">${txt(e.dr[2])}</p>`; playKeys(u, ['q']) }
    if (t('[data-learn]')) {
      if (S.learned[id]) { delete S.learned[id]; toast('已取消') } else { S.learned[id] = dk(); log().e++; hist(u, 0); addCard(u + '|' + (e.dr ? 'q' : keys.find(k => /^v\d+-0-1$/.test(k)) || 'x0-0')); toast('已记录，明天开始复习') }
      save(); const b = $('[data-learn]'); b.textContent = S.learned[id] ? '✓ 已学会（点这里取消）' : '学会了，加入复习'; b.classList.toggle('pri', !S.learned[id])
    }
  }
}, 'd')

// ---------- 随身听 ----------
const srcList = () => [...CH.map(c => ['c' + c.n, `第 ${c.n} 篇 ${c.t}`]), ['all', '全部 160 个场景'], ...CATS().map(([k, t]) => ['g' + k, `辞典 ${k} ${t}`]), ['star', '我的收藏']]
function tracks() {
  const q = S.radio, all = u => Object.keys(AU[u])
  if (q.src === 'star') return Object.keys(S.star).filter(valid).sort((a, b) => S.star[a] - S.star[b]).map(c => one(c))
  if (q.src[0] === 'g') return D.entries.filter(e => e.id.startsWith(q.src.slice(1) + '-')).map(e => ['e' + e.id, q.part === 'd' ? all('e' + e.id).filter(k => k[0] === 'x') : all('e' + e.id)])
  const ids = q.src === 'all' ? B.scenes.map(s => s.id) : CH[q.src.slice(1) - 1].scenes
  return ids.map(i => ['s' + i, q.part === 'd' ? SC[i].lines.map((_, j) => 'd' + j) : all('s' + i)])
}
let sleepAt = 0
async function radio(i) {
  const l = tracks(); if (!l.length) return toast('收藏里还没有句子')
  const name = srcList().find(x => x[0] === S.radio.src)[1]
  const t = begin({ radio: true, u: l[i][0] }); let go = null
  const set = n => { A.ctl = { radio: true, i: n, u: l[n][0], info: `${n + 1}/${l.length}　${title(l[n][0])}`, next: () => radio((n + 1) % l.length), prev: () => radio((n - 1 + l.length) % l.length) } }
  for (let n = i; ; n = (n + 1) % l.length) {
    const nx = l[(n + 1) % l.length][0]; blob(nx).catch(() => {})
    set(n); paint(); showTrack()
    for (let r = 0; r < S.radio.rep; r++) { if (!await seg(l[n][0], l[n][1], t)) return; if (S.radio.gap && r < S.radio.rep - 1) { A.el.pause(); await wait(S.radio.gap * 1000); if (t !== A.tok) return } }
    S.plays[l[n][0]] = (S.plays[l[n][0]] || 0) + 1; save()
    if (sleepAt && Date.now() > sleepAt) { sleepAt = 0; finish(t); toast('定时时间到，已停止'); return }
    if (n === l.length - 1 && !S.radio.loop) { finish(t); toast(name + ' 听完了'); showTrack(); return }
  }
}
function showTrack() { if (here !== '/l') return; const n = A.ctl?.radio ? A.ctl.i : -1; $$('[data-tr]').forEach((x, j) => x.classList.toggle('now', j === n)); const w = $('#now'); if (w) w.innerHTML = nowBox(); if (n >= 0) $$('[data-tr]')[n]?.setAttribute('aria-current', 'true') }
function nowBox() {
  const c = A.ctl; if (!c?.radio) return `<button class="btn pri w" data-start>${ic('play')}开始播放</button>`
  const [u, ks] = tracks()[c.i] || []; if (!u) return ''
  return `<p class="kick">正在播放</p><h2 class="h2" style="margin:2px 0 8px"><a href="${href(u)}">${esc(title(u))} ›</a></h2>${ks.map(k => `<div class="ex" data-s="${u}|${k}"><div class="tx"><div class="ja" lang="ja">${jaOf(u, k)}</div><div class="zh t">${esc(sent(u, k)[1])}</div></div></div>`).join('')}`
}
on(/^\/l$/, () => {
  bar('随身听'); const q = S.radio, l = tracks(), sel = (k, o) => `<select data-q="${k}">${o.map(([v, t]) => `<option value="${v}" ${String(q[k]) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
  app.innerHTML = `<p class="sub sm">选一组内容连续播放，锁屏后也会继续。</p>
  <div class="set"><span>播放内容</span><select data-q="src" style="max-width:64%">${srcList().map(([v, t]) => `<option value="${v}" ${q.src === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
  ${q.src === 'star' ? '' : `<div class="set"><span>播放范围</span>${sel('part', q.src[0] === 'g' ? [['d', '只放例句'], ['all', '例句、练习和专项']] : [['d', '只放对话'], ['all', '对话和全部讲解例句']])}</div>`}
  <div class="set"><span>每段重复</span>${sel('rep', [[1, '1 遍'], [2, '2 遍'], [3, '3 遍'], [5, '5 遍']])}</div>
  <div class="set"><span>播完以后</span>${sel('loop', [[true, '从头循环'], [false, '停止']])}</div>
  <div class="set"><span>定时停止</span><select data-sleep>${[[0, '不定时'], [10, '10 分钟'], [20, '20 分钟'], [30, '30 分钟'], [60, '60 分钟']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
  ${toggles(false)}<div id="now" style="margin-top:8px">${nowBox()}</div>
  <div class="h">播放列表<small>${l.length} 段</small></div>${q.src === 'star' && !l.length ? '<p class="sub">还没有收藏句子。</p>' : l.slice(0, 160).map(([u, k], j) => `<button class="li" style="width:100%;text-align:left" data-tr="${j}"><span class="no">${j + 1}</span><span class="grow"><b>${esc(q.src === 'star' ? sent(u, k[0])[0] : title(u))}</b></span><span class="st num">${Math.round(AU[u][k[k.length - 1]][1] - AU[u][k[0]][0])} 秒</span></button>`).join('')}
  <div class="h">下载到手机<small>没网也能听</small></div><div id="dl">${dlBox()}</div>`
  app.onchange = e => { const k = e.target.dataset.q; if (k) { const v = e.target.value; S.radio[k] = k === 'rep' ? +v : k === 'loop' ? v === 'true' : v; save(); if (k === 'src' || k === 'part') { stop(); const y = scrollY; route().then(() => scrollTo(0, y)) } } if ('sleep' in e.target.dataset) { const m = +e.target.value; sleepAt = m ? Date.now() + m * 60e3 : 0; toast(m ? `${m} 分钟后播完当前一段停止` : '已取消定时') } }
  pageClick = (e, t) => { let b; if (t('[data-start]')) radio(0); if (b = t('[data-tr]')) { radio(+b.dataset.tr); scrollTo({ top: 0, behavior: 'smooth' }) } if (b = t('[data-dl]')) download(b.dataset.dl) }
  showTrack(); countDl()
}, 'l')
const GROUPS = { s: ['场景录音', () => B.scenes.map(s => 's' + s.id)], e: ['辞典录音', () => D.entries.map(e => 'e' + e.id)] }
const dl = { s: null, e: null, run: null }
const dlBox = () => Object.entries(GROUPS).map(([k, [t, f]]) => { const n = f().length, h = dl[k]; return `<div class="set"><span class="grow">${t}<br><span class="sub sm">${h == null ? `${n} 个文件` : `已存 ${h} / ${n}`}${B.size ? `，共约 ${B.size[k]} MB` : ''}</span></span>${h === n ? '<span class="ok">✓ 已下载</span>' : `<button class="btn" data-dl="${k}">${dl.run === k ? '暂停' : ic('down') + '下载'}</button>`}</div>` }).join('')
async function countDl() { if (!('caches' in window)) return; try { const ks = new Set((await (await caches.open('kaiwa-audio-v1')).keys()).map(r => r.url.split('/').pop())); for (const k in GROUPS) dl[k] = GROUPS[k][1]().filter(u => ks.has(u + '.m4a')).length } catch (e) {} const b = $('#dl'); if (b) b.innerHTML = dlBox() }
async function download(k) {
  if (dl.run === k) { dl.run = null; return countDl() }
  if (dl.run) return toast('另一组正在下载')
  if (!('caches' in window)) return toast('这个浏览器不支持离线保存')
  dl.run = k; navigator.storage?.persist?.().catch(() => {})
  const c = await caches.open('kaiwa-audio-v1'), q = GROUPS[k][1](); let fail = 0
  const work = async () => { for (let u; dl.run === k && (u = q.shift());) { const url = new URL(`audio/${u}.m4a`, location.href).href; try { if (!await c.match(url)) { const r = await fetch(url); if (!r.ok) throw Error(r.status); if (!await c.match(url)) await c.put(url, r) } } catch (e) { if (e.name === 'QuotaExceededError') { dl.run = null; toast('手机给网页的空间不够了') } fail++ } if (q.length % 5 === 0) countDl() } }
  await Promise.all([work(), work(), work()]); const full = dl.run === k; dl.run = null; await countDl(); if (full) toast(fail ? `有 ${fail} 个没下载成功，再点一次继续` : '下载完成，断网也能听')
}

// ---------- 搜索 ----------
let IDX, term = ''
const nm = s => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s、。？！?!,.「」]/g, '')
function buildIdx() {
  if (IDX) return; IDX = []
  for (const s of B.scenes) IDX.push([0, 's' + s.id, null, nm(s.id + s.t + s.sub)])
  for (const e of D.entries) IDX.push([0, 'e' + e.id, null, nm(e.id + e.t.join('') + e.conn + e.d + D.index.filter(x => x[1] === e.id).map(x => x[0]).join(' '))])
  for (const u in AU) if (u !== 'front') for (const k in AU[u]) { const [ja, zh] = sent(u, k), r = (AU[u][k][2] || '').replace(/\[[^|\]]+\|([^\]]+)\]/g, '$1'); IDX.push([1, u, k, nm(ja) + '|' + nm(r) + '|' + nm(zh)]) }
}
on(/^\/find$/, () => {
  bar('搜索', '#/'); buildIdx()
  app.innerHTML = `<input type="search" id="q" placeholder="日语、假名、中文或编号" value="${esc(term)}" autocomplete="off" autocapitalize="off">${toggles(false)}<div id="res"></div>`
  const draw = (lim = 40) => {
    const w = term.trim().split(/\s+/).map(nm).filter(Boolean), r = $('#res')
    if (!w.length) { r.innerHTML = `<p class="sub sm">空格隔开可以同时查几个词。试试：</p><div class="chips">${['しとく', 'わけじゃない', '委婉拒绝', 'てか', '広島', 'んですけど', '012'].map(x => `<button class="chip" data-w="${x}">${x}</button>`).join('')}</div>`; return }
    const h = IDX.filter(x => w.every(y => x[3].includes(y))), a = h.filter(x => !x[0]), b = h.filter(x => x[0])
    r.innerHTML = `<p class="sub sm">条目和场景 ${a.length} 个，句子 ${b.length} 句</p>${a.slice(0, lim / 2).map(x => x[1][0] === 's' ? scLi(x[1].slice(1)) : enLi(x[1].slice(1))).join('')}${b.length ? '<div class="h">句子</div>' : ''}${b.slice(0, lim).map(x => sx(x[1], x[2], { lab: `<a href="${href(x[1])}">${esc(title(x[1]))} ›</a>` })).join('')}${a.length > lim / 2 || b.length > lim ? `<button class="btn w" data-more="${lim + 60}">显示更多</button>` : ''}`
  }
  let t; $('#q').oninput = e => { term = e.target.value; clearTimeout(t); t = setTimeout(draw, 160) }
  draw(); if (!term) $('#q').focus()
  pageClick = (e, c) => { let b; if (b = c('[data-w]')) { term = $('#q').value = b.dataset.w; draw() } if (b = c('[data-more]')) draw(+b.dataset.more) }
}, '')

// ---------- 说明 ----------
on(/^\/about$/, () => {
  bar('读法与说明', '#/'); prep('front')
  app.innerHTML = toggles(false) + ['use', 'demo', 'table', 'about'].map(k => { const f = B.front[k]; return `<h1 class="ttl" style="margin-top:22px">${esc(f.t)}</h1>${f.secs.map((q, i) => `<div class="h">${esc(q.h.replace(/\s+/g, ' '))}</div>${q.b.map(([t, x], j) => t[0] === 'J' ? (t === 'J' && k === 'table' ? `<div class="sx" data-s="front|${k}${i}-${j}"><div class="tx ja" lang="ja" data-play role="button" tabindex="0">${esc(x.replace(/\s+/g, '')).replace(/｜/g, '　<span class="sub">｜</span>　')}</div></div>` : sx('front', `${k}${i}-${j}`)) : /^https?:/.test(x) ? `<p class="exp"><a class="lk" href="${esc(x)}" target="_blank" rel="noopener">${esc(x)}</a></p>` : `<p class="exp">${t === 'Cg' ? `<b class="g">${txt(x)}</b>` : txt(x)}</p>`).join('')}`).join('')}` }).join('') +
  `<div class="h">关于录音</div><p class="exp">全书日文句子均为合成录音。音声：VOICEVOX:青山龍星、VOICEVOX:冥鳴ひまり、VOICEVOX:玄野武宏。</p><p class="exp">合成语音的声调、方言语气和真人会有出入。汉字注音是自动标注的，和录音用同一套读音，常见的误读已经更正，仍可能有个别漏网。</p>`
}, '')

// ---------- 学习记录 ----------
on(/^\/me$/, () => {
  bar('学习记录')
  const l = log(), days = Object.entries(S.log).filter(([, x]) => active(x)), sum = days.reduce((a, [, x]) => a + x.sec, 0), n = Object.keys(S.done).length
  const cs = Object.values(S.cards), wk = [...Array(7)].map((_, i) => { const t = Date.now() - (6 - i) * DAY; return [dk(t), '日一二三四五六'[new Date(t + JST).getUTCDay()]] }), mx = Math.max(S.goal * 60, ...wk.map(([d]) => S.log[d]?.sec || 0))
  const dow = new Date(Date.now() + JST).getUTCDay(), cells = []; for (let i = 83 - (6 - dow); i >= 0; i--) cells.push(dk(Date.now() - i * DAY))
  const first = (new Date(cells[0]).getUTCDay()), lv = s => !s ? '' : s < S.goal * 30 ? 'l1' : s < S.goal * 60 ? 'l2' : 'l3'
  const when = t => { const d = dk(t); return (d === dk() ? '今天' : d === dk(Date.now() - DAY) ? '昨天' : d.slice(5).replace('-', '/')) + ' ' + new Date(t + JST).toISOString().slice(11, 16) }
  app.innerHTML = `<h2 class="h2" style="margin-top:8px">今天</h2><div class="stats"><div><b>${Math.floor(l.sec / 60)}</b><span>分钟</span></div><div><b>${l.s + l.e}</b><span>场景与条目</span></div><div><b>${l.c}</b><span>复习句数</span></div></div>${meter(Math.min(l.sec / 60, S.goal), S.goal)}<p class="sub sm" style="margin-top:6px">${active(l) ? '今天已打卡' : '学满 1 分钟或练完一项自动打卡'}，连续 ${streak()} 天，目标 ${S.goal} 分钟</p>
  <h2 class="h2">最近 7 天</h2><div class="week">${wk.map(([d, w]) => { const s = S.log[d]?.sec || 0; return `<div><b>${Math.round(s / 60)}</b><i class="${s >= S.goal * 60 ? 'hit' : ''}" style="height:${Math.round(100 * s / mx)}px"></i>${w}</div>` }).join('')}</div>
  <h2 class="h2">最近 12 周</h2><div class="cal">${'<i class="f"></i>'.repeat(first)}${cells.map(d => `<i class="${active(S.log[d]) ? lv(S.log[d].sec || 1) : ''} ${d === dk() ? 'td' : ''}" title="${d}"></i>`).join('')}</div>
  <div class="stats"><div><b>${mins(sum).replace(/ /g, '')}</b><span>累计时长</span></div><div><b>${days.length}</b><span>学习天数</span></div><div><b>${cs.filter(c => c.b >= 4).length}<small class="sub sm">/${cs.length}</small></b><span>已记牢的句子</span></div></div>
  <h2 class="h2">场景进度 <span class="sub sm num">${n}/160</span></h2><p class="sub sm" style="margin-bottom:8px">颜色越深越熟，点格子直接进入场景。</p>${CH.map(c => `<a class="sm" href="#/c/${c.n}">${c.n}. ${esc(c.t)}</a><div class="map">${c.scenes.map(i => `<a class="${S.done[i] ? 'v' + S.done[i].v : ''}" href="#/s/${i}" aria-label="场景 ${i} ${S.done[i] ? V[S.done[i].v - 1] : '未练'}">${+i}</a>`).join('')}</div>`).join('')}
  <h2 class="h2">辞典进度 <span class="sub sm num">${Object.keys(S.learned).length}/275</span></h2>${CATS().map(([k, t]) => { const x = D.entries.filter(e => e.id.startsWith(k + '-')), d = x.filter(e => S.learned[e.id]).length; return `<a class="li" href="#/g/${k}"><span class="no">${k}</span><span class="grow"><b>${esc(t)}</b>${meter(d, x.length)}</span><span class="st num">${d}/${x.length}</span></a>` }).join('')}
  <h2 class="h2">最近练过</h2>${S.hist.length ? S.hist.slice(0, 30).map(([t, u, v]) => li(href(u), '', esc(title(u)), when(t), v ? V[v - 1] : '学会了')).join('') : '<p class="sub">还没有记录，从今日页开始第一个场景吧。</p>'}
  <h2 class="h2">设置</h2>
  <div class="set"><span>每日目标</span><select data-c="goal">${[10, 15, 20, 30, 45, 60].map(v => `<option value="${v}" ${S.goal === v ? 'selected' : ''}>${v} 分钟</option>`).join('')}</select></div>
  <div class="set"><span>每天新场景</span><select data-c="plan">${[1, 2, 3, 5, 10].map(v => `<option value="${v}" ${S.plan === v ? 'selected' : ''}>${v} 个</option>`).join('')}</select></div>
  <div class="set"><span>播放速度</span><select data-c="rate">${RATES.map(v => `<option value="${v}" ${S.opt.rate === v ? 'selected' : ''}>${v}×</option>`).join('')}</select></div>
  <div class="set"><span>大字</span><button class="chip ${S.opt.big ? 'on' : ''}" data-opt="big">${S.opt.big ? '已开' : '开启'}</button></div>
  <div class="set"><span class="grow">备份<br><span class="sub sm">记录只存在这台手机，换手机或清除网站数据前先导出</span></span><button class="btn" data-x="out">导出</button><label class="btn">导入<input type="file" accept="application/json,.json" hidden data-in></label></div>
  <button class="sub sm" style="padding:14px 0;text-decoration:underline" data-x="reset">清空学习记录</button>`
  app.onchange = async e => {
    const k = e.target.dataset.c; if (k === 'rate') S.opt.rate = +e.target.value; else if (k) S[k] = +e.target.value; if (k) { save(); toast('已保存'); if (k === 'goal') { const y = scrollY; await route(); scrollTo(0, y) } }
    if ('in' in e.target.dataset) { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (j.app !== 'kaiwa' || !j.data?.log) throw Error('不是本 App 的备份'); if (!confirm(`用 ${String(j.at).slice(0, 10)} 的备份替换现在的记录？`)) return; S = fill(j.data); save(); toast('已导入'); route() } catch (err) { toast('导入失败：' + err.message) } }
  }
  pageClick = (e, t) => {
    const x = t('[data-x]')?.dataset.x
    if (x === 'out') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'kaiwa', at: new Date().toISOString(), data: S })], { type: 'application/json' })); a.download = `口语大全备份-${dk()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
    if (x === 'reset' && confirm('清空全部学习记录、收藏和复习安排？此操作不能撤销，建议先导出备份。')) { S = fill({ opt: S.opt }); save(); route(); toast('已清空') }
  }
}, 'me')

route()
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {})
