/* 现代实用日语语法大全：337 条语法、总表、词形图、近义对照、分组练习、短文精读、随身听、间隔复习、学习记录。 */
'use strict'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const app = $('#app'), KEY = 'bunpo-v1'
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const wait = ms => new Promise(r => setTimeout(r, ms))

// ---------- 存储 ----------
const BLANK = { goal: 20, plan: 3, order: 'lv', done: {}, ex: {}, read: {}, cards: {}, star: {}, log: {}, hist: [], plays: {}, last: null, flt: 'all', opt: { zh: true, kana: false, big: false, rate: 1 }, rmode: 'zh', radio: { src: 'lv1', part: 'd', rep: 1, loop: true } }
const fill = d => ({ ...structuredClone(BLANK), ...d, opt: { ...BLANK.opt, ...d.opt }, radio: { ...BLANK.radio, ...d.radio } })
let S = fill({})
try { S = fill(JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {}
let saveWarned = false
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) { if (!saveWarned) { saveWarned = true; toast('浏览器不允许保存，学习记录可能丢失') } } }

// ---------- 数据 ----------
let B, AU, EN, RD, EX, GR, IN, SAME, PARTS
async function load() {
  if (B) return
  const get = f => fetch('data/' + f + '.json').then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r.json() });
  const [b, a] = await Promise.all(['book', 'audio'].map(get)); AU = a
  const by = l => Object.fromEntries(l.map(x => [x.id, x]))
  EN = by(b.entries); RD = by(b.read); EX = by(b.ex); PARTS = Object.entries(b.cats).sort((x, y) => x[0] - y[0])
  GR = {}; b.groups.forEach((g, i) => { for (const [id] of g[2]) (GR[id] ||= []).push(i) })
  IN = {}; for (const r of b.read) for (const i of r.ids) (IN[i] ||= []).push(r.id)
  SAME = {}; b.forms.forEach((f, i) => { for (const x of f[1]) (SAME[x[2]] ||= new Set()).add(i) })
  B = b
}
const fillQ = c => c[0].replace(/（[^）]*）/, c[1][c[2]]), bare = t => t.replace(/（[^）]*）/g, '')
/** 按「单元|键」取句子：[日文, 中文] */
function sent(u, k) {
  const id = u.slice(1), [i, j] = k.slice(1).split('-').map(Number)
  if (u[0] === 'e') { const e = EN[id]; return k === 'n' ? e.new : k[0] === 'x' ? e.secs[i].ex[j].slice(1) : e.sub[i].it[j].slice(1) }
  if (u[0] === 'r') return [RD[id].ja[i], '']
  if (u[0] === 'p') return k[0] === 'f' ? [bare(EX[id].f[i][1]), ''] : [fillQ(EX[id].c[i]), '']
  return B.styles[id].r[i].slice(1)
}
/** 练习卡：错题回来复习时的题面和理由 */
const quiz = c => { const [u, k] = c.split('|'); if (u[0] !== 'p') return null; const x = EX[u.slice(1)][k[0]][k.slice(1)]; return k[0] === 'f' ? { k: '改错', q: x[0], w: x[2] } : { k: '选择', q: x[0], o: x[1], w: x[3] } }
const title = u => { const id = u.slice(1); return u[0] === 'e' ? `${id} ${EN[id].t.join(' ')}` : u[0] === 'r' ? `短文 ${RD[id].t}` : u[0] === 'p' ? EX[id].t : `语体 ${B.styles[id].t}` }
const href = u => ({ e: '#/e/', r: '#/t/', p: '#/p/', s: '#/y/' }[u[0]]) + u.slice(1)
const rb = r => esc(r).replace(/\[([^|\]]+)\|([^\]]+)\]/g, '<ruby>$1<rt>$2</rt></ruby>')
const jaOf = (u, k) => { const a = AU[u]?.[k]; return a && a[2] ? rb(a[2]) : esc(sent(u, k)[0]) }
/** 说明文字里的条目编号变成链接 */
const txt = s => esc(s).replace(/(?<![\d-])(\d\d-\d\d)(?![\d-])/g, (m, i) => EN[i] ? `<a class="lk" href="#/e/${i}">${i}</a>` : m)

// ---------- 图标 ----------
const P = { back: 'M15 5l-7 7 7 7', find: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', talk: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5', book: 'M12 6C10 4.500 7 4 4 4.500V19c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.500 12 6zM12 6v14', ear: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z', pen: 'M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', tick: 'M5 12l5 5 9-10', star: 'M12 3.800l2.500 5.200 5.700.8-4.100 4 1 5.700L12 16.800 6.900 19.500l1-5.700-4.100-4 5.700-.8z', x: 'M6 6l12 12M18 6L6 18', down: 'M12 4v11M7 11l5 5 5-5M5 20h14' }
const F = { play: 'M8 5v14l11-7z', pause: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', next: 'M6 5v14l9-7zM16 5h2.500v14H16z', prev: 'M18 5v14l-9-7zM5.500 5H8v14H5.500z', stop: 'M6 6h12v12H6z' }
const ic = k => F[k] ? `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="${F[k]}"/></svg>` : `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k]}"/></svg>`
let toastT
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400) }

// ---------- 学习日志 ----------
const JST = 9 * 3600e3, DAY = 86400e3
const dk = (t = Date.now()) => new Date(t + JST).toISOString().slice(0, 10), dn = () => Math.floor((Date.now() + JST) / DAY)
const log = (d = dk()) => (S.log[d] ||= { sec: 0, e: 0, p: 0, r: 0, c: 0 })
const active = l => !!l && (l.sec >= 60 || l.e + l.p + l.r + l.c > 0)
function streak() { let n = 0, t = Date.now(); if (!active(S.log[dk(t)])) t -= DAY; while (active(S.log[dk(t)])) { n++; t -= DAY } return n }
const mins = s => s < 3600 ? `${Math.floor(s / 60)} 分钟` : `${Math.floor(s / 3600)} 小时 ${Math.floor(s % 3600 / 60)} 分`
let touched = Date.now(), tk = 0
for (const ev of ['pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => { touched = Date.now() }, { passive: true })
let lastTick = Date.now()
setInterval(() => {
  const now = Date.now(), dt = Math.min(15, Math.round((now - lastTick) / 1000)); lastTick = now
  const study = /^#\/(e|t|p|x|y|r|l|b|m)(\/|$)/.test(location.hash) && document.visibilityState === 'visible' && now - touched < 120e3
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
// 每个条目、短文或练习组是一个音频文件，整段取下来后按时间点播放，断网、锁屏也能连续播。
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
function begin(ctl) { const t = ++A.tok; A.el.pause(); try { speechSynthesis.cancel() } catch (e) {} A.on = true; A.ctl = ctl; paint(); return t }
function stop() { A.tok++; A.on = false; A.ctl = null; A.el.pause(); try { speechSynthesis.cancel() } catch (e) {} mark(); paint() }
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
  if (navigator.mediaSession) { try { navigator.mediaSession.playbackState = paused ? 'paused' : 'playing'; navigator.mediaSession.metadata = new MediaMetadata({ title: title(c.u || A.unit), artist: A.lab, album: '现代实用日语语法大全', artwork: [{ src: 'icon512.png', sizes: '512x512', type: 'image/png' }] }) } catch (e) {} }
}
for (const ev of ['play', 'pause']) A.el.addEventListener(ev, () => { if (A.on) paint() })
function pp() { const c = A.ctl; if (c?.waiting) return c.skip?.(); if (A.el.paused) A.el.play().catch(() => {}); else A.el.pause() }
if (navigator.mediaSession) for (const [a, f] of [['play', pp], ['pause', pp], ['nexttrack', () => A.ctl?.next?.()], ['previoustrack', () => A.ctl?.prev?.()]]) { try { navigator.mediaSession.setActionHandler(a, f) } catch (e) {} }
$('#player').onclick = e => {
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return
  if (a === 'pp') pp(); if (a === 'stop') stop(); if (a === 'next') A.ctl?.next?.(); if (a === 'prev') A.ctl?.prev?.()
  if (a === 'rate') { S.opt.rate = RATES[(RATES.indexOf(S.opt.rate) + 1) % RATES.length]; A.el.playbackRate = S.opt.rate; save(); paint() }
}

// ---------- 组件 ----------
const starB = c => `<button class="star ${S.star[c] ? 'on' : ''}" data-star="${c}" aria-label="收藏" aria-pressed="${!!S.star[c]}">${ic('star')}</button>`
const sx = (u, k, o = {}) => { const [, zh] = sent(u, k); return `<div class="sx" data-s="${u}|${k}"><div class="tx" data-play role="button" tabindex="0">${o.lab ? `<div class="lab">${o.lab}</div>` : ''}<div class="ja" lang="ja">${jaOf(u, k)}</div>${zh && !o.nozh ? `<div class="zh t">${esc(zh)}</div>` : ''}</div>${starB(u + '|' + k)}</div>` }
const exr = (u, k, n) => { const [, zh] = sent(u, k); return `<div class="ex" data-s="${u}|${k}"><span class="n ${/\d/.test(n) ? '' : 'c'}">${esc(n)}</span><div class="tx" data-play role="button" tabindex="0"><div class="ja" lang="ja">${jaOf(u, k)}</div><div class="zh t">${esc(zh)}</div></div>${starB(u + '|' + k)}</div>` }
const toggles = () => `<div class="chips"><button class="chip ${S.opt.zh ? 'on' : ''}" data-opt="zh">中文</button><button class="chip ${S.opt.kana ? 'on' : ''}" data-opt="kana">注音</button></div>`
const applyOpt = () => { const c = document.body.classList; c.toggle('nozh', !S.opt.zh); c.toggle('kana', S.opt.kana); c.toggle('big', S.opt.big) }
const li = (h, no, t, d, st = '') => `<a class="li" href="${h}"><span class="no">${no}</span><span class="grow"><b>${t}</b>${d ? `<span>${d}</span>` : ''}</span><span class="st">${st}</span></a>`
const V = ['还不熟', '差不多', '熟练'], LV = ['', '基础', '进阶', '高阶'], VS = v => v ? `<span class="ok">${['', '○ 还不熟', '◐ 差不多', '● 熟练'][v]}</span>` : ''
const enLi = id => { const e = EN[id]; return li('#/e/' + id, id, `<span lang="ja">${esc(e.t[0])}</span>`, esc([e.t[1], LV[e.lab[0]] + (e.lab[2] === '看懂' ? '・看懂即可' : '')].filter(Boolean).join('　')), VS(S.done[id]?.v)) }
const tags = e => `<span class="tag">${LV[e.lab[0]]}</span> <span class="tag l">${esc(e.lab[1])}</span> ${e.lab[2] === '会用' ? '<span class="tag">会用</span>' : '<span class="tag w">看懂即可</span>'}${e.isnew ? ' <span class="tag n">新增</span>' : ''}`
const ofPart = p => B.entries.filter(e => e.id.startsWith(p + '-')), nDone = l => l.filter(e => S.done[e.id]).length
const meter = (a, b) => `<div class="meter"><i style="width:${b ? Math.round(100 * a / b) : 0}%"></i></div>`
/** 学习顺序：先基础后进阶，或按书中顺序 */
const course = () => S.order === 'book' ? B.entries : [...B.entries].sort((a, b) => a.lab[0] - b.lab[0])
const items = x => x.f.length + x.c.length
const exSt = x => { const a = S.ex[x.id]?.a || {}, n = Object.keys(a).length, r = Object.values(a).filter(Boolean).length; return n ? `<span class="${n === items(x) ? 'ok' : ''}">${r}/${n === items(x) ? n : items(x)}${n === items(x) ? ' 对' : ' 进行中'}</span>` : `${x.a.length + x.b.length + items(x)} 题` }
const exLi = x => li('#/p/' + x.id, x.part === 'N' ? '新增' : x.id, esc(x.t), x.rng.length ? `覆盖 ${x.rng.join(' 到 ')}` : '覆盖本版新增的条目', exSt(x))
const rdLi = r => li('#/t/' + r.id, r.part, `<span lang="ja">${esc(r.t)}</span>`, `${esc(r.tz)}　${esc(r.k)}`, S.read[r.id] ? '<span class="ok">✓ 读过</span>' : '')

// ---------- 路由 ----------
const R = [], on = (re, fn, tab) => R.push([re, fn, tab])
const NAV = [['', 'home', '今日'], ['d', 'book', '语法'], ['x', 'pen', '练习'], ['l', 'ear', '随身听'], ['me', 'cal', '记录']]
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
  if (x = t('[data-opt]')) { const k = x.dataset.opt; S.opt[k] = !S.opt[k]; save(); applyOpt(); x.classList.toggle('on', S.opt[k]); return }
  if (x = t('[data-all]')) { const [u, ks] = x.dataset.all.split('|'); playKeys(u, ks.split(','), { follow: true }); return }
  if (x = t('[data-play]')) { const r = x.closest('[data-s]'), [u, k] = r.dataset.s.split('|'); playKeys(u, [k]); return }
  pageClick?.(e, t)
})

// ---------- 今日 ----------
on(/^\/$/, () => {
  bar('日语语法')
  const l = log(), due = dueCards().length, all = course(), n = nDone(all), next = all.filter(e => !S.done[e.id])
  const td = Object.entries(S.done).filter(([, x]) => x.d === dk()).map(([i]) => i)
  const list = [...td, ...next.slice(0, Math.max(0, S.plan - td.length)).map(e => e.id)]
  const last = S.last && EN[S.last] && !S.done[S.last] ? S.last : null, go = last || next[0]?.id, e = EN[go]
  const exn = B.ex.filter(x => Object.keys(S.ex[x.id]?.a || {}).length === items(x)).length, nx = B.ex.find(x => x.rng.length && Object.keys(S.ex[x.id]?.a || {}).length < items(x) && ofPart(x.part).filter(e => e.id >= x.rng[0] && e.id <= x.rng[1]).every((e, i, l) => nDone(l) >= l.length * .6))
  app.innerHTML = `<section class="hero"><div class="k">${last ? '继续上次' : n ? '下一条' : '从第一条开始'}</div><h2>${e ? `<span lang="ja">${esc(e.t[0])}</span> ${esc(e.t[1] || '')}` : '337 条全部学过了'}</h2><p>${e ? `${go}　${esc(B.cats[go.slice(0, 2)])}　${LV[e.lab[0]]}` : '接下来以复习和练习为主'}</p><a class="btn" href="${e ? '#/e/' + go : '#/r'}">${ic('play')}${e ? '开始' : '去复习'}</a></section>
  <div class="stats"><div><b>${Math.floor(l.sec / 60)}<small class="sub sm">/${S.goal}</small></b><span>今日分钟</span></div><div><b>${streak()}</b><span>连续天数</span></div><div><b>${n}<small class="sub sm">/337</small></b><span>学过的条目</span></div></div>${meter(Math.min(l.sec / 60, S.goal), S.goal)}
  <h2 class="h2">今天的安排</h2><div class="todo">${list.map(i => `<a class="li ${S.done[i] ? 'done' : ''}" href="#/e/${i}"><span class="ck">${S.done[i] ? ic('tick') : ''}</span><span class="grow"><b>${i} <span lang="ja">${esc(EN[i].t[0])}</span></b><span>${esc(EN[i].t[1] || B.cats[i.slice(0, 2)])}</span></span></a>`).join('')}
  <a class="li ${due ? '' : 'done'}" href="#/r"><span class="ck">${due ? '' : ic('tick')}</span><span class="grow"><b>${due ? `复习 ${due} 句` : '复习已清空'}</b><span>学过的条目、做错的题和收藏的句子，到期自动出现</span></span></a>
  ${nx ? `<a class="li" href="#/p/${nx.id}"><span class="ck"></span><span class="grow"><b>练习：${esc(nx.t)}</b><span>这一组的条目大多学过了，可以做题</span></span></a>` : ''}</div>
  <h2 class="h2">查找</h2><div class="g2">${[['#/m', '词形总图', '同形不同义'], ['#/b', '总表', '活用、敬语、接续词'], ['#/d/g', '近义对照', '意思相近怎么选'], ['#/y', '四种语体', '聊天到新闻']].map(([h, t, d]) => `<a class="btn tall" href="${h}"><b>${t}</b><small>${d}</small></a>`).join('')}</div>
  <h2 class="h2">十一篇</h2><div class="chs">${PARTS.map(partLi).join('')}</div>
  <div class="row" style="margin-top:18px"><a class="btn grow" href="#/star">我的收藏 ${Object.keys(S.star).length || ''}</a><a class="btn grow" href="#/about">用法与说明</a></div>`
}, '')
const partLi = ([p, t]) => { const l = ofPart(p), n = nDone(l); return `<a class="li" href="#/g/${p}"><span class="no">${p}</span><span class="grow"><b>${esc(t)}</b>${meter(n, l.length)}</span><span class="st num">${n}/${l.length}</span></a>` }

// ---------- 语法目录 ----------
on(/^\/d(?:\/(l|g|i))?$/, (tab = '') => {
  bar('语法')
  const tabs = `<div class="seg">${[['', '分篇'], ['l', '难度'], ['g', '近义对照'], ['i', '五十音']].map(([k, t]) => `<a class="${tab === k ? 'on' : ''}" href="#/d${k && '/' + k}" data-rep>${t}</a>`).join('')}</div>`
  if (tab === 'l') app.innerHTML = tabs + `<p class="sub sm">难度按教学经验划分，不是官方考试分级。标着“看懂即可”的，读到听到能理解就够。</p><div class="chips">${[1, 2, 3].map(v => `<button class="chip" data-to="v${v}">${LV[v]}</button>`).join('')}</div>` + [1, 2, 3].map(v => { const l = B.entries.filter(e => e.lab[0] === v); return `<div class="h" id="v${v}" style="scroll-margin-top:60px">${LV[v]}<small>${nDone(l)}/${l.length}</small></div>${l.map(e => enLi(e.id)).join('')}` }).join('')
  else if (tab === 'g') app.innerHTML = tabs + `<p class="sub sm">97 组。想说的意思差不多时，从这里比较。</p><input type="search" id="gq" placeholder="筛选，例如 原因、条件、ように" autocomplete="off"><div id="gl">${B.groups.map((g, i) => `<a class="li" href="#/c/${i}"><span class="grow"><b>${esc(g[0])}</b><span lang="ja">${esc(g[2].map(x => EN[x[0]]?.t[0] || x[1]).join('、'))}</span></span></a>`).join('')}</div>`
  else if (tab === 'i') {
    const rows = ['あ', 'か', 'さ', 'た', 'な', 'は', 'ま', 'や', 'ら', 'わ'], sets = ['あいうえお', 'かきくけこがぎぐげご', 'さしすせそざじずぜぞ', 'たちつてとだぢづでどっ', 'なにぬねの', 'はひふへほばびぶべぼぱぴぷぺぽ', 'まみむめも', 'やゆよ', 'らりるれろ', 'わをん']
    const f = w => (w.match(/[ぁ-ん]/) || [''])[0]
    app.innerHTML = tabs + `<div class="kn">${rows.map((r, i) => `<button data-to="k${i}" lang="ja">${r}</button>`).join('')}</div>` + rows.map((r, i) => `<div class="h" id="k${i}" style="scroll-margin-top:170px" lang="ja">${r}行</div><div class="ix">${B.index.filter(x => sets[i].includes(f(x[0]))).map(([k, a]) => `<a href="#/e/${a}"><b lang="ja" style="font-weight:500">${esc(k)}</b><span class="num">${a}</span></a>`).join('')}</div>`).join('')
  } else app.innerHTML = tabs + `<div class="g3" style="margin:4px 0 8px"><a class="btn" href="#/m">词形总图</a><a class="btn" href="#/b">总表</a><a class="btn" href="#/y">四种语体</a></div>` + PARTS.map(partLi).join('') + '<p class="sub sm" style="margin-top:14px">第 11、12 篇（口语缩约、句尾语气）收在口语大全里，两本书共用一套编号。</p>'
  pageClick = (e, t) => { const a = t('[data-rep]'); if (a) { e.preventDefault(); location.replace(a.hash) } const b = t('[data-to]'); if (b) $('#' + b.dataset.to).scrollIntoView({ behavior: 'smooth' }) }
  const q = $('#gq'); if (q) q.oninput = () => { const w = q.value.trim(); $$('#gl .li').forEach(x => { x.hidden = !x.textContent.includes(w) }) }
}, 'd')
on(/^\/g\/(\d\d)$/, p => {
  if (!B.cats[p]) return location.replace('#/d')
  bar('第 ' + p + ' 篇', '#/d'); const all = ofPart(p), F = { all: ['全部', () => true], 1: ['基础', e => e.lab[0] === 1], 2: ['进阶', e => e.lab[0] === 2], 3: ['高阶', e => e.lab[0] === 3], todo: ['未学', e => !S.done[e.id]], n: ['新增', e => e.isnew] }, l = all.filter(F[S.flt][1])
  app.innerHTML = `<p class="kick">第 ${p} 篇　学过 ${nDone(all)}/${all.length}</p><h1 class="ttl">${esc(B.cats[p])}</h1><button class="btn w" style="margin:10px 0 0" data-radio="g${p}">${ic('play')}连续听本篇例句</button>
  <div class="chips">${Object.entries(F).sort((a, b) => ['all', '1', '2', '3', 'todo', 'n'].indexOf(a[0]) - ['all', '1', '2', '3', 'todo', 'n'].indexOf(b[0])).map(([k, f]) => `<button class="chip ${S.flt === k ? 'on' : ''}" data-f="${k}">${f[0]} ${all.filter(f[1]).length}</button>`).join('')}</div>
  ${l.map(e => enLi(e.id)).join('') || '<p class="sub">这一档没有条目。</p>'}
  <div class="h">本篇短文</div>${B.read.filter(r => r.part === p).map(rdLi).join('')}<div class="h">本篇练习</div>${B.ex.filter(x => x.part === p).map(exLi).join('')}`
  pageClick = (e, t) => { radioBtn(t); const b = t('[data-f]'); if (b) { S.flt = b.dataset.f; save(); const y = scrollY; route().then(() => scrollTo(0, y)) } }
}, 'd')
const radioBtn = t => { const b = t('[data-radio]'); if (b) { S.radio.src = b.dataset.radio; save(); location.hash = '#/l'; radio(0) } }
on(/^\/c\/(\d+)$/, n => {
  const g = B.groups[n]; if (!g) return location.replace('#/d/g')
  bar('近义对照', '#/d/g')
  app.innerHTML = `<h1 class="ttl">${esc(g[0])}</h1><p class="exp">${txt(g[1])}</p>${toggles()}${g[2].map(([id, t]) => { const e = EN[id]; return e ? `<div class="rel">${enLi(id)}<p class="sm g" lang="ja">${esc(e.conn)}</p>${e.secs[0].ex.slice(0, 2).map((x, j) => exr('e' + id, 'x0-' + j, x[0])).join('')}</div>` : `<div class="li"><span class="no">${id}</span><span class="grow"><b lang="ja">${esc(t)}</b><span>在口语大全里</span></span></div>` }).join('')}
  <div class="g2" style="margin-top:12px">${+n ? `<a class="btn" href="#/c/${n - 1}">‹ 上一组</a>` : '<span></span>'}${B.groups[+n + 1] ? `<a class="btn" href="#/c/${+n + 1}">下一组 ›</a>` : ''}</div>`
}, 'd')

// ---------- 条目 ----------
on(/^\/e\/(\d\d-\d\d)$/, id => {
  const e = EN[id]; if (!e) return location.replace('#/d')
  const u = 'e' + id, L = B.entries, i = L.indexOf(e), pv = L[i - 1], nx = L[i + 1], keys = Object.keys(AU[u])
  S.last = id; save(); prep(u); bar(id, '#/g/' + id.slice(0, 2))
  const same = [...(SAME[id] || [])], sub = (v, n) => `<section id="v${n}" style="scroll-margin-top:60px"><div class="h">${v.k === 'd' ? '专项精读' : '同形与变体'}<button class="lk sm" data-all="${u}|${keys.filter(k => k.startsWith(`v${n}-`))}">连续听</button></div><h2 class="h2" style="margin-top:12px" lang="ja">${esc(v.t)}</h2>${v.lead ? `<p class="exp">${txt(v.lead)}</p>` : ''}${v.it.map((x, j) => `<p style="margin:18px 0 0"><b class="g">${esc(x[0][0])}</b>${x[0][1] ? `　<span class="sub sm">${esc(x[0][1])}</span>` : ''}</p>${sx(u, `v${n}-${j}`)}<p class="exp">${txt(x[3])}</p>`).join('')}${v.clue ? `<div class="box"><div class="kl">判读线索</div>${txt(v.clue)}</div>` : ''}</section>`
  app.innerHTML = `<p class="kick">${id} / ${esc(B.cats[id.slice(0, 2)])}</p><h1 class="ttl" lang="ja">${esc(e.t[0])}</h1>${e.t[1] ? `<p class="sub">${esc(e.t[1])}</p>` : ''}<p style="margin:6px 0">${tags(e)}</p>
  <div class="box"><div class="kl">接续　<a class="lk" href="#/b">看符号表</a></div><span lang="ja">${txt(e.conn)}</span></div><p class="exp">${txt(e.d)}</p>
  <div class="row"><button class="btn pri grow" data-all="${u}|${keys.filter(k => k[0] === 'x')}">${ic('play')}连续听例句</button>${e.sub ? `<button class="btn" data-jump="v0">看专项</button>` : ''}</div>${toggles()}
  ${e.secs.map((q, a) => `<div class="h"><span>${a + 1}　${esc(q.h[0])}</span></div>${q.h[1] ? `<p class="exp" style="margin-bottom:0">${txt(q.h[1])}</p>` : ''}${q.ex.map((x, b) => exr(u, `x${a}-${b}`, x[0])).join('')}`).join('')}
  <div class="lim"><b>辨析与限制</b><p class="exp" style="margin:2px 0">${txt(e.lim)}</p></div>
  <div class="h">新例</div>${sx(u, 'n')}<p class="exp">${txt(e.new[2])}</p>
  ${(e.sub || []).map(sub).join('')}
  <div class="h">容易混淆</div>${e.rel.map(enLi).join('')}
  ${(GR[id] || []).map(n => `<a class="li" href="#/c/${n}"><span class="grow"><b>对照组：${esc(B.groups[n][0])}</b><span>${esc(B.groups[n][1])}</span></span></a>`).join('')}
  ${same.length ? `<div class="h">同一词形的其他意思</div>${same.map(n => `<p class="kick" lang="ja" style="margin-top:10px">${esc(B.forms[n][0])}</p>${formRows(n, id)}`).join('')}` : ''}
  ${IN[id] ? `<div class="h">在短文里用到</div>${IN[id].map(r => rdLi(RD[r])).join('')}` : ''}
  <div class="foot"><p style="margin-bottom:8px"><b>${e.lab[2] === '会用' ? '能自己造句了吗？' : '再读到时能看懂吗？'}</b></p><div class="g3">${V.map((x, v) => `<button class="btn ${S.done[id]?.v === v + 1 ? 'pri' : ''}" data-v="${v + 1}">${x}<small>${['明天再看', '3 天后', '7 天后'][v]}</small></button>`).join('')}</div>
  <div class="g2" style="margin-top:12px">${pv ? `<a class="btn" href="#/e/${pv.id}" lang="ja">‹ ${esc(pv.t[0])}</a>` : '<span></span>'}${nx ? `<a class="btn" href="#/e/${nx.id}" lang="ja">${esc(nx.t[0])} ›</a>` : ''}</div></div>`
  pageClick = (ev, t) => {
    const j = t('[data-jump]'); if (j) $('#' + j.dataset.jump).scrollIntoView({ behavior: 'smooth' })
    const b = t('[data-v]'); if (!b) return
    const v = +b.dataset.v, first = !S.done[id]; S.done[id] = { v, d: first ? dk() : S.done[id].d, at: Date.now() }; log().e++; hist(u, v)
    for (const c of new Set([u + '|' + backKey(id), u + '|n'])) S.cards[c] = { b: v, d: dn() + BOX[v] }
    save(); const n = course(), to = S.order === 'book' ? nx : n.slice(n.indexOf(e) + 1).find(x => !S.done[x.id]) || n.find(x => !S.done[x.id])
    toast('已记录，相关句子会按时回来复习'); location.hash = to ? '#/e/' + to.id : '#/'
  }
}, 'd')
/** 回译题对应的原句；没有回译题的条目用第一句 */
let BK; const backKey = id => { if (!BK) { BK = {}; for (const x of B.ex) for (const [, ja, i] of x.a) { const e = EN[i]; e.secs.forEach((s, a) => s.ex.forEach((y, b) => { if (y[1] === ja) BK[i] ||= `x${a}-${b}` })); if (!BK[i]) (e.sub || []).forEach((s, a) => s.it.forEach((y, b) => { if (y[1] === ja) BK[i] ||= `v${a}-${b}` })) } } return BK[id] || 'x0-0' }
const formRows = (n, cur) => B.forms[n][1].map(([m, c, i]) => `<a class="li ${i === cur ? 'cur' : ''}" href="#/e/${i}"><span class="no">${i}</span><span class="grow"><b>${esc(m)}</b><span lang="ja">${esc(c)}</span></span></a>`).join('')
on(/^\/m$/, () => {
  bar('词形总图', '#/d')
  app.innerHTML = `<p class="exp">同一个词形会出现在好几处。先按接续判断是哪一种，再点进去看。</p><div class="chips">${B.forms.map((f, i) => `<button class="chip" lang="ja" data-to="m${i}">${esc(f[0])}</button>`).join('')}</div>${B.forms.map((f, i) => `<div class="h" id="m${i}" style="scroll-margin-top:60px"><span lang="ja">${esc(f[0])}</span><small>${f[1].length} 种</small></div>${formRows(i)}`).join('')}`
  pageClick = (e, t) => { const b = t('[data-to]'); if (b) $('#' + b.dataset.to).scrollIntoView({ behavior: 'smooth' }) }
}, 'd')
on(/^\/b$/, () => {
  bar('总表', '#/d')
  app.innerHTML = `<div class="chips">${B.tables.map((t, i) => `<button class="chip" data-to="b${i}">${t.id} ${esc(t.t)}</button>`).join('')}</div>${B.tables.map((t, i) => `<h2 class="h2" id="b${i}" style="scroll-margin-top:60px"><span class="g">${t.id}</span> ${esc(t.t)}</h2><p class="exp">${txt(t.d)}</p><div class="tb" tabindex="0"><table><thead><tr>${t.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((c, j) => `<${j ? 'td' : 'th'} lang="ja">${txt(c)}</${j ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table></div>${t.notes.map(n => `<p class="exp sm">${txt(n)}</p>`).join('')}`).join('')}`
  pageClick = (e, t) => { const b = t('[data-to]'); if (b) $('#' + b.dataset.to).scrollIntoView({ behavior: 'smooth' }) }
}, 'd')
on(/^\/y(?:\/(\d+))?$/, n => {
  bar('四种语体', '#/d')
  app.innerHTML = `<p class="exp">语体会改变句末、连接词、信息来源和互动方式。例句是自编的，不是实际新闻。</p>${toggles()}${B.styles.map((s, i) => `<section id="y${i}" style="scroll-margin-top:60px"><div class="h">${esc(s.t)}<button class="lk sm" data-all="s${i}|${s.r.map((_, j) => 'w' + j)}">连续听</button></div><p class="exp">${txt(s.d)}</p>${s.r.map((r, j) => sx('s' + i, 'w' + j, { lab: esc(r[0]) })).join('')}<p class="sm">${s.ids.map(x => EN[x] ? `<a class="lk" href="#/e/${x}">${x}</a>` : `<span class="sub">${x}（口语大全）</span>`).join('　')}</p></section>`).join('')}`
  if (n) setTimeout(() => $('#y' + n)?.scrollIntoView(), 30)
}, 'd')

// ---------- 练习与短文 ----------
on(/^\/x(?:\/(t))?$/, tab => {
  bar('练习')
  const wrong = Object.keys(S.cards).filter(c => c[0] === 'p' && valid(c) && S.cards[c].b < 4)
  app.innerHTML = `<div class="seg"><a class="${tab ? '' : 'on'}" href="#/x" data-rep>分组练习</a><a class="${tab ? 'on' : ''}" href="#/x/t" data-rep>短文精读</a></div>` + (tab
    ? `<p class="sub sm">每篇两篇短文，先自己读，再看译文和拆句。</p><button class="btn w" data-radio="read">${ic('play')}连续听全部短文</button>${B.read.map(rdLi).join('')}`
    : `<p class="sub sm">每组有回译、运用、改错、选择。改错和选择会记分，做错的自动进复习。</p>${wrong.length ? `<button class="btn w" data-wrong>重练错题 ${wrong.length} 道</button>` : ''}${PARTS.map(([p, t]) => `<div class="h">${p}　${esc(t)}</div>${B.ex.filter(x => x.part === p).map(exLi).join('')}`).join('')}<div class="h">新增条目综合</div>${B.ex.filter(x => x.part === 'N').map(exLi).join('')}`)
  pageClick = (e, t) => { radioBtn(t); const a = t('[data-rep]'); if (a) { e.preventDefault(); location.replace(a.hash) } if (t('[data-wrong]')) { flash(wrong, { mode: 'zh', end: '<button class="btn pri w" data-again2>回到练习</button>', click: (e, t) => { if (t('[data-again2]')) route() } }); scrollTo(0, 0) } }
}, 'x')
on(/^\/p\/([\dN]+-\d+)$/, id => {
  const x = EX[id]; if (!x) return location.replace('#/x')
  const u = 'p' + id, back = x.a.map(a => `e${a[2]}|${exKey(a)}`), st = () => (S.ex[id] ||= { a: {} }).a, i = B.ex.indexOf(x), nx = B.ex[i + 1]
  const done = S.ex[id]?.a || {}; prep(u); bar('练习', '#/x')
  const fRow = (f, n) => { const v = done['f' + n]; return `<div class="qz" id="f${n}"><div class="ja" lang="ja">${n + 1}. ${esc(f[0])}</div>${v === undefined ? `<button class="btn w" data-fs="${n}">改好了，看答案</button>` : fAns(f, n, v)}</div>` }
  const fAns = (f, n, v) => `${sx(u, 'f' + n, { lab: '改为' })}<p class="exp">${txt(f[2])}</p>${v === undefined ? `<div class="g2"><button class="btn" data-fg="${n}|0">没改对</button><button class="btn pri" data-fg="${n}|1">改对了</button></div>` : `<p class="${v ? 'ok' : 'bad'}">${v ? '改对了' : '没改对，已加入复习'}</p>`}`
  const cRow = (c, n) => { const v = done['c' + n]; return `<div class="qz" id="c${n}"><div class="ja" lang="ja">${n + 1}. ${esc(c[0])}</div><div class="ops">${c[1].map((o, j) => `<button class="op ${v === undefined ? '' : j === c[2] ? 'r' : S.ex[id].p?.['c' + n] === j ? 'w' : ''}" ${v === undefined ? '' : 'disabled'} data-c="${n}|${j}" lang="ja">${'ABC'[j]}　${esc(o)}</button>`).join('')}</div>${v === undefined ? '' : `${sx(u, 'c' + n)}<p class="exp"><b class="${v ? 'ok' : 'bad'}">${v ? '对。' : '不对，已加入复习。'}</b>${txt(c[3])}</p>`}</div>` }
  const sum = () => { const a = S.ex[id]?.a || {}, n = Object.keys(a).length; return n === items(x) ? `改错和选择答对 ${Object.values(a).filter(Boolean).length}/${n}` : `改错和选择已做 ${n}/${items(x)}` }
  app.innerHTML = `<p class="kick">${x.rng.length ? `覆盖 ${x.rng.join(' 到 ')}` : '覆盖本版新增的条目'}</p><h1 class="ttl">${esc(x.t)}</h1><p class="sub sm" id="sum">${sum()}</p>
  ${x.a.length ? `<div class="h">回译<small>把中文说成日语</small></div><button class="btn pri w" data-bt>逐句练 ${x.a.length} 句</button>${x.a.map((a, n) => `<div class="qz"><div>${n + 1}. ${esc(a[0])}</div><div data-rva="${n}"><button class="lk sm" data-ra="${n}">看答案</button></div></div>`).join('')}` : ''}
  ${x.b.length ? `<div class="h">运用<small>辨析与造句</small></div>${x.b.map((b, n) => `<div class="qz"><div>${n + 1}. ${txt(b[0])}</div><div id="b${n}"><button class="btn w" data-rb="${n}">想好了，看答案</button></div></div>`).join('')}` : ''}
  <div class="h">改错<small>每句有一处问题</small></div>${x.f.map(fRow).join('')}
  <div class="h">选择<small>选出最合适的一项</small></div>${x.c.map(cRow).join('')}
  <div class="foot">${x.rng.length ? `<a class="btn w" href="#/g/${x.part}">回到第 ${x.part} 篇</a>` : ''}<div class="g2" style="margin-top:8px"><button class="btn" data-redo>重做改错和选择</button>${nx ? `<a class="btn" href="#/p/${nx.id}">下一组 ›</a>` : ''}</div></div>`
  const rec = (k, ok) => { const a = st(); a[k] = ok ? 1 : 0; if (!ok) { S.cards[u + '|' + k] = { b: 1, d: dn() + 1 } } if (Object.keys(a).length === items(x)) { S.ex[id].d = dk(); log().p++; hist(u, 0); toast(sum()) } save(); done[k] = a[k]; $('#sum').textContent = sum() }
  pageClick = (e, t) => {
    let b
    if (t("[data-bt]")) { flash(back, { mode: 'zh', end: '<button class="btn pri w" data-again2>回到这一组</button>', click: (e, t) => { if (t('[data-again2]')) route() } }); scrollTo(0, 0) }
    if (b = t('[data-ra]')) { const [v, k] = back[b.dataset.ra].split('|'); b.parentNode.innerHTML = sx(v, k, { nozh: true, lab: `<a href="${href(v)}">${esc(title(v))} ›</a>` }); playKeys(v, [k]) }
    if (b = t('[data-rb]')) { const y = x.b[b.dataset.rb]; b.parentNode.innerHTML = `<p class="ja g" lang="ja">${esc(y[1])}</p><p class="exp">${txt(y[2])}</p>` }
    if (b = t('[data-fs]')) { const n = +b.dataset.fs; b.outerHTML = fAns(x.f[n], n); playKeys(u, ['f' + n]) }
    if (b = t('[data-fg]')) { const [n, v] = b.dataset.fg.split('|').map(Number); rec('f' + n, v); $('#f' + n).outerHTML = fRow(x.f[n], n) }
    if (b = t('[data-c]')) { const [n, j] = b.dataset.c.split('|').map(Number); if (done['c' + n] !== undefined) return; (S.ex[id] ||= { a: {} }).p = { ...S.ex[id]?.p, ['c' + n]: j }; rec('c' + n, j === x.c[n][2]); $('#c' + n).outerHTML = cRow(x.c[n], n); playKeys(u, ['c' + n]) }
    if (t('[data-redo]')) { delete S.ex[id]; save(); route() }
  }
}, 'x')
const exKey = ([, ja, i]) => { const e = EN[i]; for (const [a, s] of e.secs.entries()) for (const [b, y] of s.ex.entries()) if (y[1] === ja) return `x${a}-${b}`; for (const [a, s] of (e.sub || []).entries()) for (const [b, y] of s.it.entries()) if (y[1] === ja) return `v${a}-${b}`; return 'n' }
on(/^\/t\/(\d\d-\d)$/, id => {
  const r = RD[id]; if (!r) return location.replace('#/x/t')
  const u = 'r' + id, i = B.read.indexOf(r), nx = B.read[i + 1]; prep(u); bar('短文精读', '#/x/t')
  app.innerHTML = `<p class="kick">第 ${r.part} 篇 ${esc(B.cats[r.part])} / ${esc(r.k)}</p><h1 class="ttl" lang="ja">${esc(r.t)}</h1><p class="sub">${esc(r.tz)}</p>
  <div class="row" style="margin-top:10px"><button class="btn pri grow" data-all="${u}|${r.ja.map((_, j) => 's' + j)}">${ic('play')}听全文</button><button class="btn ${S.opt.kana ? 'pri' : ''}" data-opt="kana">注音</button></div>
  <div class="read" lang="ja">${r.ja.map((s, j) => `<span data-s="${u}|s${j}"><span data-play role="button" tabindex="0">${jaOf(u, 's' + j)}</span></span>`).join('')}</div><p class="sub sm">点一句单独听。</p>
  <div id="zh" style="margin-top:8px"><button class="btn w" data-zh>看译文</button></div>
  <div class="h">拆句</div>${r.ks.map(k => `<div class="box"><div class="ja" lang="ja">${esc(k[0])}</div><p class="exp" style="margin:6px 0 0">${txt(k[1])}</p></div>`).join('')}
  <div class="h">想一想</div><p class="exp">${txt(r.q[0])}</p><div id="qa"><button class="btn w" data-qa>看答案</button></div>
  <div class="h">用到的语法</div>${r.ids.map(enLi).join('')}
  <div class="foot"><button class="btn w ${S.read[id] ? '' : 'pri'}" data-rd>${S.read[id] ? '✓ 读过（点这里取消）' : '读完了'}</button>${nx ? `<a class="btn w" style="margin-top:8px" href="#/t/${nx.id}">下一篇：<span lang="ja">${esc(nx.t)}</span></a>` : ''}</div>`
  pageClick = (e, t) => {
    if (t('[data-zh]')) $('#zh').innerHTML = `<p class="box">${esc(r.zh)}</p>`
    if (t('[data-qa]')) $('#qa').innerHTML = `<p class="box">${txt(r.q[1])}</p>`
    if (t('[data-rd]')) { if (S.read[id]) delete S.read[id]; else { S.read[id] = dk(); log().r++; hist(u, 0); toast('已记录') } save(); const b = $('[data-rd]'); b.textContent = S.read[id] ? '✓ 读过（点这里取消）' : '读完了'; b.classList.toggle('pri', !S.read[id]) }
  }
}, 'x')

// ---------- 卡片 ----------
function flash(queue, o) {
  queue = [...queue]; let i = 0, shown = false, ok = 0; const total = queue.length
  const draw = () => {
    const c = queue[i]
    if (!c) { app.innerHTML = `${o.head || ''}<div class="flash"><div class="q">${total ? '这一轮练完了' : o.empty || '没有要练的句子'}</div>${total ? `<p class="sub">一次就说对 ${ok} / ${total} 句</p>` : ''}</div>${o.end || ''}<a class="btn w" style="margin-top:8px" href="#/">回到今日</a>`; return }
    const [u, k] = c.split('|'), [, zh] = sent(u, k), z = quiz(c), hear = o.mode === 'ja' && !z; prep(u)
    app.innerHTML = `${o.head || ''}<div class="row sub sm"><span class="grow num">${i + 1} / ${queue.length}</span><a class="lk" href="${href(u)}">${esc(title(u))}</a></div>${meter(i, queue.length)}
    <div class="flash" data-s="${c}">${hear ? `<button class="big-play" data-again aria-label="再听一遍">${ic('play')}</button>${shown ? '' : '<p class="sub">听完说出意思</p>'}` : z ? `<p class="kick">${z.k}</p><div class="q" lang="ja">${esc(z.q)}</div>${z.o ? `<p lang="ja">${z.o.map((x, j) => 'ABC'[j] + ' ' + esc(x)).join('　')}</p>` : ''}` : `<div class="q">${esc(zh)}</div>${shown ? '' : '<p class="sub">先开口说，再看答案</p>'}`}${shown ? `<hr><div class="a" lang="ja">${jaOf(u, k)}</div>${hear ? `<p class="sub">${esc(zh)}</p>` : z ? `<p class="sub">${txt(z.w)}</p>` : ''}` : ''}</div>
    ${shown ? `<div class="row" style="margin-bottom:10px"><button class="btn grow" data-again>${ic('play')}听录音</button>${starB(c)}</div><div class="g3">${['没说出来', '说得不全', '说对了'].map((x, v) => `<button class="btn ${v === 2 ? 'pri' : ''}" data-g="${v}">${x}</button>`).join('')}</div>` : '<button class="btn pri w" data-show>看答案</button>'}
    ${toggles()}${o.hint ? `<p class="sub sm">${esc(o.hint)}</p>` : ''}`
  }
  draw(); if (o.mode === 'ja' && queue[0] && o.auto) playKeys(...one(queue[0]))
  pageClick = (e, t) => {
    let b; o.click?.(e, t)
    if (t('[data-show]')) { shown = true; draw(); playKeys(...one(queue[i])) }
    if (t('[data-again]')) playKeys(...one(queue[i]))
    if (b = t('[data-g]')) { const v = +b.dataset.g, c = queue[i], again = queue.indexOf(c) < i; if (v === 2 && !again) ok++; if (!again || v === 0) gradeCard(c, v); if (v === 0) queue.push(c); i++; shown = false; stop(); draw(); scrollTo(0, 0); if (o.mode === 'ja' && queue[i] && !quiz(queue[i])) playKeys(...one(queue[i])) }
  }
}
const one = c => { const [u, k] = c.split('|'); return [u, [k]] }
on(/^\/r$/, () => {
  bar('复习', '#/'); const q = dueCards(), m = S.rmode
  flash(q.slice(0, 40), { mode: m, head: `<div class="seg">${[['zh', '看中文说日语'], ['ja', '听日语说意思']].map(([k, t]) => `<button class="${m === k ? 'on' : ''}" data-rm="${k}">${t}</button>`).join('')}</div>`, empty: '今天没有到期的句子', hint: q.length > 40 ? `今天共到期 ${q.length} 句，每轮 40 句。` : '', end: q.length ? '' : '<p class="sub sm">学完条目、做错题或收藏句子后，会自动出现在这里，按 1、3、7、14、30、60 天的间隔复习。</p>',
    click: (e, t) => { const b = t('[data-rm]'); if (b) { S.rmode = b.dataset.rm; save(); route() } } })
}, '')
on(/^\/star$/, () => {
  bar('我的收藏', '#/'); const l = Object.keys(S.star).filter(valid).sort((a, b) => S.star[b] - S.star[a])
  app.innerHTML = l.length ? `<div class="g2"><button class="btn pri" data-radio>${ic('play')}连续听</button><button class="btn" data-q>逐句练</button></div>${toggles()}${l.map(c => { const [u, k] = c.split('|'); return sx(u, k, { lab: `<a href="${href(u)}">${esc(title(u))} ›</a>` }) }).join('')}` : '<p class="loading">还没有收藏。<br>在任何句子右边点星标即可。</p>'
  pageClick = (e, t) => { if (t('[data-radio]')) { S.radio.src = 'star'; save(); location.hash = '#/l'; radio(0) } if (t('[data-q]')) { flash(l, { mode: 'zh' }); scrollTo(0, 0) } }
}, '')

// ---------- 随身听 ----------
const srcList = () => [['lv1', '基础条目'], ['lv2', '进阶条目'], ['lv3', '高阶条目'], ...PARTS.map(([k, t]) => ['g' + k, `第 ${k} 篇 ${t}`]), ['all', '全部条目'], ['read', '短文 22 篇'], ['style', '四种语体'], ['star', '我的收藏']]
function tracks() {
  const q = S.radio, all = u => Object.keys(AU[u])
  if (q.src === 'star') return Object.keys(S.star).filter(valid).sort((a, b) => S.star[a] - S.star[b]).map(c => one(c))
  if (q.src === 'read') return B.read.map(r => ['r' + r.id, all('r' + r.id)])
  if (q.src === 'style') return B.styles.map((_, i) => ['s' + i, all('s' + i)])
  const l = q.src === 'all' ? B.entries : q.src[0] === 'l' ? B.entries.filter(e => e.lab[0] === +q.src[2]) : ofPart(q.src.slice(1))
  return l.map(e => ['e' + e.id, q.part === 'd' ? all('e' + e.id).filter(k => k[0] !== 'v') : all('e' + e.id)])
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
    for (let r = 0; r < S.radio.rep; r++) { if (!await seg(l[n][0], l[n][1], t)) return; if (r < S.radio.rep - 1) { A.el.pause(); await wait(1000); if (t !== A.tok) return } }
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
  ${['star', 'read', 'style'].includes(q.src) ? '' : `<div class="set"><span>播放范围</span>${sel('part', [['d', '例句和新例'], ['all', '加上专项精读']])}</div>`}
  <div class="set"><span>每段重复</span>${sel('rep', [[1, '1 遍'], [2, '2 遍'], [3, '3 遍'], [5, '5 遍']])}</div>
  <div class="set"><span>播完以后</span>${sel('loop', [[true, '从头循环'], [false, '停止']])}</div>
  <div class="set"><span>定时停止</span><select data-sleep>${[[0, '不定时'], [10, '10 分钟'], [20, '20 分钟'], [30, '30 分钟'], [60, '60 分钟']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
  ${toggles()}<div id="now" style="margin-top:8px">${nowBox()}</div>
  <div class="h">播放列表<small>${l.length} 段</small></div>${q.src === 'star' && !l.length ? '<p class="sub">还没有收藏句子。</p>' : l.map(([u, k], j) => `<button class="li" style="width:100%;text-align:left" data-tr="${j}"><span class="no">${j + 1}</span><span class="grow"><b>${esc(q.src === 'star' ? sent(u, k[0])[0] : title(u))}</b></span><span class="st num">${Math.round(AU[u][k[k.length - 1]][1] - AU[u][k[0]][0])} 秒</span></button>`).join('')}
  <div class="h">下载到手机<small>没网也能听</small></div><div id="dl">${dlBox()}</div>`
  app.onchange = e => { const k = e.target.dataset.q; if (k) { const v = e.target.value; S.radio[k] = k === 'rep' ? +v : k === 'loop' ? v === 'true' : v; save(); if (k === 'src' || k === 'part') { stop(); const y = scrollY; route().then(() => scrollTo(0, y)) } } if ('sleep' in e.target.dataset) { const m = +e.target.value; sleepAt = m ? Date.now() + m * 60e3 : 0; toast(m ? `${m} 分钟后播完当前一段停止` : '已取消定时') } }
  pageClick = (e, t) => { let b; if (t('[data-start]')) radio(0); if (b = t('[data-tr]')) { radio(+b.dataset.tr); scrollTo({ top: 0, behavior: 'smooth' }) } if (b = t('[data-dl]')) download(b.dataset.dl) }
  showTrack(); countDl()
}, 'l')
const GROUPS = { e: ['条目录音', () => B.entries.map(e => 'e' + e.id)], o: ['短文、练习、语体录音', () => Object.keys(AU).filter(u => u[0] !== 'e')] }
const dl = { e: null, o: null, run: null }
const dlBox = () => Object.entries(GROUPS).map(([k, [t, f]]) => { const n = f().length, h = dl[k]; return `<div class="set"><span class="grow">${t}<br><span class="sub sm">${h == null ? `${n} 个文件` : `已存 ${h} / ${n}`}${B.size ? `，共约 ${B.size[k]} MB` : ''}</span></span>${h === n ? '<span class="ok">✓ 已下载</span>' : `<button class="btn" data-dl="${k}">${dl.run === k ? '暂停' : ic('down') + '下载'}</button>`}</div>` }).join('')
async function countDl() { if (!('caches' in window)) return; try { const ks = new Set((await (await caches.open('bunpo-audio-v1')).keys()).map(r => r.url.split('/').pop())); for (const k in GROUPS) dl[k] = GROUPS[k][1]().filter(u => ks.has(u + '.m4a')).length } catch (e) {} const b = $('#dl'); if (b) b.innerHTML = dlBox() }
async function download(k) {
  if (dl.run === k) { dl.run = null; return countDl() }
  if (dl.run) return toast('另一组正在下载')
  if (!('caches' in window)) return toast('这个浏览器不支持离线保存')
  dl.run = k; navigator.storage?.persist?.().catch(() => {})
  const c = await caches.open('bunpo-audio-v1'), q = GROUPS[k][1](); let fail = 0
  const work = async () => { for (let u; dl.run === k && (u = q.shift());) { const url = new URL(`audio/${u}.m4a`, location.href).href; try { if (!await c.match(url)) { const r = await fetch(url); if (!r.ok) throw Error(r.status); if (!await c.match(url)) await c.put(url, r) } } catch (e) { if (e.name === 'QuotaExceededError') { dl.run = null; toast('手机给网页的空间不够了') } fail++ } if (q.length % 5 === 0) countDl() } }
  await Promise.all([work(), work(), work()]); const full = dl.run === k; dl.run = null; await countDl(); if (full) toast(fail ? `有 ${fail} 个没下载成功，再点一次继续` : '下载完成，断网也能听')
}

// ---------- 搜索 ----------
let IDX, term = ''
const nm = s => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s、。？！?!,.「」]/g, '')
function buildIdx() {
  if (IDX) return; IDX = []
  const ix = {}; for (const [k, i] of B.index) (ix[i] ||= []).push(k)
  for (const e of B.entries) IDX.push([0, 'e' + e.id, null, nm([e.id, ...e.t, e.conn, e.d, e.lim, ...(ix[e.id] || [])].join(' '))])
  for (const r of B.read) IDX.push([0, 'r' + r.id, null, nm(r.t + r.tz + r.zh)])
  for (const u in AU) if (u[0] !== 'p') for (const k in AU[u]) { const [ja, zh] = sent(u, k), r = (AU[u][k][2] || '').replace(/\[[^|\]]+\|([^\]]+)\]/g, '$1'); IDX.push([1, u, k, nm(ja) + '|' + nm(r) + '|' + nm(zh)]) }
}
on(/^\/find$/, () => {
  bar('搜索', '#/'); buildIdx()
  app.innerHTML = `<input type="search" id="q" placeholder="日语、假名、中文或编号" value="${esc(term)}" autocomplete="off" autocapitalize="off">${toggles()}<div id="res"></div>`
  const draw = (lim = 40) => {
    const w = term.trim().split(/\s+/).map(nm).filter(Boolean), r = $('#res')
    if (!w.length) { r.innerHTML = `<p class="sub sm">空格隔开可以同时查几个词。试试：</p><div class="chips">${['わけではない', 'ように', '原因', 'に対して', '装置', 'ざるを得ない', '05-03'].map(x => `<button class="chip" data-w="${x}">${x}</button>`).join('')}</div>`; return }
    const h = IDX.filter(x => w.every(y => x[3].includes(y))), hit = x => x[1][0] === 'e' && w.some(y => nm(EN[x[1].slice(1)].t[0] + x[1].slice(1)).includes(y)), a = h.filter(x => !x[0]).sort((p, q) => hit(q) - hit(p)), b = h.filter(x => x[0])
    r.innerHTML = `<p class="sub sm">条目和短文 ${a.length} 个，句子 ${b.length} 句</p>${a.slice(0, lim / 2).map(x => x[1][0] === 'r' ? rdLi(RD[x[1].slice(1)]) : enLi(x[1].slice(1))).join('')}${b.length ? '<div class="h">句子</div>' : ''}${b.slice(0, lim).map(x => sx(x[1], x[2], { lab: `<a href="${href(x[1])}">${esc(title(x[1]))} ›</a>` })).join('')}${a.length > lim / 2 || b.length > lim ? `<button class="btn w" data-more="${lim + 60}">显示更多</button>` : ''}`
  }
  let t; $('#q').oninput = e => { term = e.target.value; clearTimeout(t); t = setTimeout(draw, 160) }
  draw(); if (!term) $('#q').focus()
  pageClick = (e, c) => { let b; if (b = c('[data-w]')) { term = $('#q').value = b.dataset.w; draw() } if (b = c('[data-more]')) draw(+b.dataset.more) }
}, '')

// ---------- 说明 ----------
on(/^\/about$/, () => {
  bar('用法与说明', '#/')
  const H = (t, ...p) => `<div class="h">${t}</div>${p.map(x => `<p class="exp">${x}</p>`).join('')}`
  app.innerHTML = H('三个标签', `${tags({ lab: [1, '通用', '会用'] })}<br>第一个是难度，分基础、进阶、高阶。第二个是使用场合，分通用、口语、书面、正式。第三个是要掌握到什么程度：“会用”要能自己说和写，“看懂即可”只要读到听到能理解。`, '标签按教学经验判断，不是官方考试分级，也没有语料频率依据。') +
  H('怎么学', '首页每天按顺序安排几条新内容，默认先学完基础，再学进阶。在“记录”页可以改成按书中顺序。', '学完一条，选一个熟练度，这条的例句会按 1、3、7、14、30、60 天的间隔回来复习。一组条目学过大半后，首页会提示做对应的练习，做错的题也会进入复习。') +
  H('怎么查', '五十音索引查词形，近义对照按意思查。一个词形有好几种意思时，看词形总图。', '例句左边写着“对照”的，是替代说法或相近结构，不是本条的例子。') +
  H('和原书的关系', '底本是《现代实用日语语法大全》分册增订版。原有 301 条和编号都保留，只统一了接续符号，补回漏排的标点，改正了すぎる接动词否定的说明。新增 36 条语法、总表、词形总图、改错题、选择题和 22 篇短文。', '第 11、12 篇在口语大全里，两本书共用一套编号。') +
  H('还没核对的部分', '全书例句，包括新增内容，没有经过日语母语者逐句审校。例句和短文都是自编的教学情境。') +
  `<div class="h">参考资料</div>${B.front['810'][2].flatMap(x => x[1].filter(y => /^https?:/.test(y[1])).map(y => `<p class="exp">${esc(x[0])}<br><a class="lk" href="${esc(y[1])}" target="_blank" rel="noopener">${esc(y[1])}</a></p>`)).join('')}<p class="exp">聖学院大学論叢，「な過ぎ」「なさ過ぎ」的使用调查<br><a class="lk" href="https://serve.repo.nii.ac.jp/records/3769" target="_blank" rel="noopener">https://serve.repo.nii.ac.jp/records/3769</a></p>` +
  H('关于录音', '日文句子均为合成录音。音声：VOICEVOX:青山龍星、VOICEVOX:冥鳴ひまり、VOICEVOX:玄野武宏。', '合成语音的声调和真人会有出入。汉字注音是自动标注的，和录音用同一套读音，常见的误读已经更正，仍可能有个别漏网。')
}, '')

// ---------- 学习记录 ----------
on(/^\/me$/, () => {
  bar('学习记录')
  const l = log(), days = Object.entries(S.log).filter(([, x]) => active(x)), sum = days.reduce((a, [, x]) => a + x.sec, 0), n = nDone(B.entries), xd = B.ex.filter(x => Object.keys(S.ex[x.id]?.a || {}).length === items(x)).length, rd = Object.keys(S.read).length
  const cs = Object.values(S.cards), wk = [...Array(7)].map((_, i) => { const t = Date.now() - (6 - i) * DAY; return [dk(t), '日一二三四五六'[new Date(t + JST).getUTCDay()]] }), mx = Math.max(S.goal * 60, ...wk.map(([d]) => S.log[d]?.sec || 0))
  const dow = new Date(Date.now() + JST).getUTCDay(), cells = []; for (let i = 83 - (6 - dow); i >= 0; i--) cells.push(dk(Date.now() - i * DAY))
  const first = (new Date(cells[0]).getUTCDay()), lv = s => !s ? '' : s < S.goal * 30 ? 'l1' : s < S.goal * 60 ? 'l2' : 'l3'
  const when = t => { const d = dk(t); return (d === dk() ? '今天' : d === dk(Date.now() - DAY) ? '昨天' : d.slice(5).replace('-', '/')) + ' ' + new Date(t + JST).toISOString().slice(11, 16) }
  app.innerHTML = `<h2 class="h2" style="margin-top:8px">今天</h2><div class="stats"><div><b>${Math.floor(l.sec / 60)}</b><span>分钟</span></div><div><b>${l.e + l.p + l.r}</b><span>条目、练习、短文</span></div><div><b>${l.c}</b><span>复习句数</span></div></div>${meter(Math.min(l.sec / 60, S.goal), S.goal)}<p class="sub sm" style="margin-top:6px">${active(l) ? '今天已打卡' : '学满 1 分钟或练完一项自动打卡'}，连续 ${streak()} 天，目标 ${S.goal} 分钟</p>
  <h2 class="h2">最近 7 天</h2><div class="week">${wk.map(([d, w]) => { const s = S.log[d]?.sec || 0; return `<div><b>${Math.round(s / 60)}</b><i class="${s >= S.goal * 60 ? 'hit' : ''}" style="height:${Math.round(100 * s / mx)}px"></i>${w}</div>` }).join('')}</div>
  <h2 class="h2">最近 12 周</h2><div class="cal">${'<i class="f"></i>'.repeat(first)}${cells.map(d => `<i class="${active(S.log[d]) ? lv(S.log[d].sec || 1) : ''} ${d === dk() ? 'td' : ''}" title="${d}"></i>`).join('')}</div>
  <div class="stats"><div><b>${mins(sum).replace(/ /g, '')}</b><span>累计时长</span></div><div><b>${days.length}</b><span>学习天数</span></div><div><b>${cs.filter(c => c.b >= 4).length}<small class="sub sm">/${cs.length}</small></b><span>已记牢的句子</span></div></div>
  <h2 class="h2">条目进度 <span class="sub sm num">${n}/337</span></h2><p class="sub sm" style="margin-bottom:8px">颜色越深越熟，点格子直接进入条目。</p>${PARTS.map(([p, t]) => `<a class="sm" href="#/g/${p}">${p}　${esc(t)}　<span class="sub num">${nDone(ofPart(p))}/${ofPart(p).length}</span></a><div class="map">${ofPart(p).map(e => `<a class="${S.done[e.id] ? 'v' + S.done[e.id].v : ''}" href="#/e/${e.id}" aria-label="${e.id} ${S.done[e.id] ? V[S.done[e.id].v - 1] : '未学'}">${+e.id.slice(3)}</a>`).join('')}</div>`).join('')}
  <h2 class="h2">练习和短文</h2>${[['练习组', xd, B.ex.length, '#/x'], ['短文', rd, B.read.length, '#/x/t']].map(([t, a, b, h]) => `<a class="li" href="${h}"><span class="grow"><b>${t}</b>${meter(a, b)}</span><span class="st num">${a}/${b}</span></a>`).join('')}
  <h2 class="h2">最近练过</h2>${S.hist.length ? S.hist.slice(0, 30).map(([t, u, v]) => li(href(u), '', esc(title(u)), when(t), v ? V[v - 1] : u[0] === 'p' ? '做完' : '读完')).join('') : '<p class="sub">还没有记录，从今日页开始第一条吧。</p>'}
  <h2 class="h2">设置</h2>
  <div class="set"><span>每日目标</span><select data-c="goal">${[10, 15, 20, 30, 45, 60].map(v => `<option value="${v}" ${S.goal === v ? 'selected' : ''}>${v} 分钟</option>`).join('')}</select></div>
  <div class="set"><span>每天新条目</span><select data-c="plan">${[1, 2, 3, 5, 10].map(v => `<option value="${v}" ${S.plan === v ? 'selected' : ''}>${v} 条</option>`).join('')}</select></div>
  <div class="set"><span>学习顺序</span><select data-c="order">${[['lv', '先基础后进阶'], ['book', '按书中顺序']].map(([v, t]) => `<option value="${v}" ${S.order === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
  <div class="set"><span>播放速度</span><select data-c="rate">${RATES.map(v => `<option value="${v}" ${S.opt.rate === v ? 'selected' : ''}>${v}×</option>`).join('')}</select></div>
  <div class="set"><span>大字</span><button class="chip ${S.opt.big ? 'on' : ''}" data-opt="big">${S.opt.big ? '已开' : '开启'}</button></div>
  <div class="set"><span class="grow">备份<br><span class="sub sm">记录只存在这台手机，换手机或清除网站数据前先导出</span></span><button class="btn" data-x="out">导出</button><label class="btn">导入<input type="file" accept="application/json,.json" hidden data-in></label></div>
  <button class="sub sm" style="padding:14px 0;text-decoration:underline" data-x="reset">清空学习记录</button>`
  app.onchange = async e => {
    const k = e.target.dataset.c; if (k === 'rate') S.opt.rate = +e.target.value; else if (k === 'order') S.order = e.target.value; else if (k) S[k] = +e.target.value; if (k) { save(); toast('已保存'); if (k === 'goal') { const y = scrollY; await route(); scrollTo(0, y) } }
    if ('in' in e.target.dataset) { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (j.app !== 'bunpo' || !j.data?.log) throw Error('不是本 App 的备份'); if (!confirm(`用 ${String(j.at).slice(0, 10)} 的备份替换现在的记录？`)) return; S = fill(j.data); save(); toast('已导入'); route() } catch (err) { toast('导入失败：' + err.message) } }
  }
  pageClick = (e, t) => {
    const x = t('[data-x]')?.dataset.x
    if (x === 'out') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'bunpo', at: new Date().toISOString(), data: S })], { type: 'application/json' })); a.download = `日语语法备份-${dk()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
    if (x === 'reset' && confirm('清空全部学习记录、收藏和复习安排？此操作不能撤销，建议先导出备份。')) { S = fill({ opt: S.opt }); save(); route(); toast('已清空') }
  }
}, 'me')

route()
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {})
