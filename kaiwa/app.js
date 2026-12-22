/* 日本人日常口语表达大全 V4.2：总论、语音篇、210 课（理论、例句、对话、解析）、长对话、填空、回译、275 条表达辞典、随身听、学习记录。 */
'use strict'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const app = $('#app'), KEY = 'kaiwa-v1'
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const wait = ms => new Promise(r => setTimeout(r, ms))

// ---------- 存储 ----------
const BLANK = { goal: 20, plan: 2, done: {}, learned: {}, cards: {}, star: {}, log: {}, hist: [], plays: {}, last: null, opt: { ja: true, zh: true, kana: false, big: false, rate: 1 }, long: {}, fillr: {}, backr: {}, ph: {}, order: 'need', mode: 'listen', rmode: 'zh', radio: { src: 'c1', part: 'd', rep: 1, gap: 1, loop: true } }
const fill = d => ({ ...structuredClone(BLANK), ...d, opt: { ...BLANK.opt, ...d.opt }, radio: { ...BLANK.radio, ...d.radio } })
let S = fill({})
try { S = fill(JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {}
let saveWarned = false
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) { if (!saveWarned) { saveWarned = true; toast('浏览器不允许保存，学习记录可能丢失') } } }

// ---------- 数据 ----------
let B, D, G, AU, SC, EN, CH, LG, PH, OV, WD, BACK, PAGES
/** 注音文本：[週末|しゅうまつ]、{本课重点} */
const plain = r => String(r).replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1').replace(/[{}]/g, '')
async function load() {
  if (B) return
  const get = f => fetch('data/' + f + '.json').then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r.json() });
  [B, D, G, AU] = await Promise.all(['scenes', 'dict', 'guide', 'audio'].map(get))
  const by = a => Object.fromEntries(a.map(x => [x.id, x]))
  SC = by(B.scenes); EN = by(D.entries); CH = B.chapters; LG = by(B.long); OV = by(G.ov); PH = Object.fromEntries(G.ph.map(x => [x.p, x])); WD = CH[20].words.filter(Array.isArray).flatMap(g => g[1])
  BACK = {}; for (const s of B.scenes) for (const r of s.rel) (BACK[r] ||= []).push(s.id)
  PAGES = [...G.pg, ...D.entries.flatMap(e => [[e.p, '/e/' + e.id], ...(e.sub || []).map(v => [v.p, `/e/${e.id}/${v.p}`])])].sort((a, b) => a[0] - b[0])
  // 旧版「听辨示范」里的收藏和复习卡，改指到总论 16
  let mv = 0; for (const m of [S.star, S.cards]) for (const k in m) { const x = k.match(/^front\|demo(\d)-([01])$/); if (x) { m[`o16|c0-${+x[1] + 1}-${x[2]}`] = m[k]; delete m[k]; mv = 1 } }
  if (mv) save()
}
/** 书页 → App 页面 */
function pageRoute(n) { let r = null; for (const [p, h] of PAGES) { if (p > n) break; r = h } return r }
/** 按「单元|键」取原始文字：[可含注音的日文, 中文] */
function raw(u, k) {
  const i = +k.slice(1)
  if (u[0] === 's') { const s = SC[u.slice(1)]; return k[0] === 'd' ? s.lines[i].slice(1) : k[0] === 'c' ? s.cmp[i] : k === 'f' ? [s.full, s.lines[s.fn - 1][2]] : k === 'a' ? s.alt : [s.re[i][1], s.re[i][2] || s.sw] }
  if (u[0] === 't') { const s = SC[u.slice(1)], n = k.slice(1).split('-').map(Number); return k[0] === 'x' ? s.ex[i] : k[0] === 'm' ? s.deep.pairs[n[0]].slice(n[1] * 2, n[1] * 2 + 2) : [s.err[n[0]][1][n[1]], s.err[n[0]][2]] }
  if (u[0] === 'l') return LG[u.slice(1)].lines[i].slice(1)
  if (u[0] === 'e') {
    const e = EN[u.slice(1)]; if (k === 'q') return [e.dr[1], e.dr[0]]
    const n = k.slice(1).split('-').map(Number)
    if (k[0] === 'x') return e.secs[n[0]].ex[n[1]].slice(1)
    const v = e.sub[n[0]]; return v.k === 'c' ? v.dl[n[1]][n[2]].slice(1) : v.it[n[1]].slice(1)
  }
  if (u === 'prv') return [G.rv[i][2], `${G.rv[i][0]} ← ${G.rv[i][1]}`]
  if (u[0] === 'p') { const e = PH[u.slice(1)]; return k === 'h' ? e.h.slice(1) : [/检查/.test(e.r[i][1]) ? e.r[i][0] : e.r[i][1], e.r[i][2]] }
  if (u[0] === 'o') { const [b, r, c] = k.slice(1).split('-').map(Number), t = OV[u.slice(1)].b[b][1]; return u === 'o04' ? [t[r][0], t[r][c]] : [t[r][c], c ? t[r][0] : ''] }
  return [WD[i][1] ? `[${WD[i][0]}|${WD[i][1]}]` : WD[i][0], WD[i][2]]
}
const sent = (u, k) => { const [a, b] = raw(u, k); return [plain(a), b] }
const title = u => { const i = u.slice(1); return u[0] === 's' ? `${i} ${SC[i].sub}` : u[0] === 't' ? `${i} ${SC[i].sub}（例句）` : u[0] === 'l' ? `长对话 ${i} ${LG[i].t}` : u[0] === 'e' ? `${i} ${EN[i].t.join(' ')}` : u === 'prv' ? '反查表' : u[0] === 'p' ? `语音篇 ${PH[i].t}` : u[0] === 'o' ? `总论 ${i} ${OV[i].t}` : '工厂现场词表' }
const href = (u, k = '') => { const i = u.slice(1); return u[0] === 's' ? `#/s/${i}/${k && !/^d|^c/.test(k) ? 'a' : 'd'}` : u[0] === 't' ? `#/s/${i}/${k[0] === 'm' ? 'm' : k[0] === 'o' ? 't' : 'x'}` : u[0] === 'l' ? '#/t/' + i : u[0] === 'e' ? '#/e/' + i : u === 'prv' ? '#/p/rv' : u[0] === 'p' ? '#/p/' + i : u[0] === 'o' ? '#/o/' + i : '#/w' }
const rb = r => esc(r).replace(/\[([^|\]]+)\|([^\]]+)\]/g, '<ruby>$1<rt>$2</rt></ruby>').replace(/\{/g, '<b class="hl">').replace(/\}/g, '</b>')
const jaOf = (u, k) => rb(AU[u]?.[k]?.[2] || raw(u, k)[0])
/** 说明文字里的条目编号、课号、页码变成链接 */
const txt = s => rb(s).replace(/(?<![\d-])(\d\d-\d\d)(?![\d-])/g, (m, i) => EN[i] ? `<a class="lk" href="#/e/${i}">${i}</a>` : m)
  .replace(/第 ?\d[\d 、–至]*课/g, m => m.replace(/\d{3}/g, i => SC[i] ? `<a class="lk" href="#/s/${i}">${i}</a>` : i))
  .replace(/第 ?\d[\d 、–至]*页|P\.\d+(?:–\d+)?/g, m => m.replace(/\d+/g, n => { const r = pageRoute(+n); return r ? `<a class="lk" href="#${r}">${n}</a>` : n }))
  .replace(/https?:\/\/[\w./~%?=&#-]+/g, m => m.includes('"') ? m : `<a class="lk" href="${m}" target="_blank" rel="noopener">${m}</a>`)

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
  const study = /^#\/(s|e|x|r|l|t|f|o|p|w)(\/|$)/.test(location.hash) && document.visibilityState === 'visible' && now - touched < 120e3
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
/** 重录过的文件换网址，手机里存的旧录音就不会再用 */
const aurl = u => `audio/${u}.m4a${B.rev?.[u] ? '?r' + B.rev[u] : ''}`
function blob(u) {
  if (!A.blobs.has(u)) {
    const p = fetch(aurl(u)).then(r => { if (!r.ok) throw Error(r.status); return r.blob() }).then(b => (p.url = URL.createObjectURL(new Blob([b], { type: 'audio/mp4' }))))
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

// ---------- 对话：跟读、分角色 ----------
const clearTurn = () => $$('.turn').forEach(x => x.classList.remove('turn'))
/** 等 ms 毫秒，点播放条的按钮可提前继续 */
function turnWait(ms, text, tok) { return new Promise(r => { const c = A.ctl; let t; const go = () => { clearTimeout(t); c.waiting = null; c.skip = null; r(tok === A.tok) }; c.waiting = text; c.skip = go; t = setTimeout(go, ms); paint() }) }
async function practise(u, lines, mode) {
  const keys = lines.map((_, i) => 'd' + i)
  if (mode === 'listen') { if (await playKeys(u, keys, { follow: true })) toast('听完了。点某一句可以单独重听'); return }
  const t = begin({ u }); S.plays[u] = (S.plays[u] || 0) + 1
  if (mode !== 'shadow') lines.forEach((l, i) => l[0] === mode && $(`[data-s="${u}|d${i}"]`)?.classList.add('turn'))
  for (const [i, k] of keys.entries()) {
    const dur = (AU[u][k][1] - AU[u][k][0]) / S.opt.rate * 1000, n = $(`[data-s="${u}|${k}"]`)
    if (mode === lines[i][0]) {
      mark(u, k); if (n) reveal(n); A.lab = lines[i][2]
      if (!await turnWait(dur * 1.5 + 2500, '轮到你：' + lines[i][2], t)) return
      n?.classList.remove('turn')
    }
    if (!await seg(u, [k], t)) return
    if (n) reveal(n); A.el.pause()
    if (mode === 'shadow') { if (!await turnWait(dur * 1.25 + 700, '跟读：' + plain(lines[i][1]), t)) return } else { await wait(250); if (t !== A.tok) return }
  }
  finish(t); toast(mode === 'shadow' ? '跟读完一遍' : '练完一遍，可以换另一个角色')
}
/** 对话气泡。who 是说话人列表，决定颜色 */
const bubbles = (u, lines, who) => lines.map((l, j) => { const w = who.indexOf(l[0]); return `<div class="dl ${'ABCDE'[w]} ${l[0].length > 1 ? 'nm' : ''}" data-s="${u}|d${j}"><span class="who">${esc(l[0])}</span><div class="bub" data-play role="button" tabindex="0"><div class="ja" lang="ja">${jaOf(u, 'd' + j)}</div><div class="mask j">点一下播放并显示</div><div class="mask r">轮到你：${esc(l[2])}</div><div class="zh t">${esc(l[2])}</div></div>${starB(u + '|d' + j)}</div>` }).join('')
/** 听、跟读、分角色的切换条；返回 [html, 点击处理] */
function talkBar(u, lines, who) {
  let m = ['listen', 'shadow', ...who].includes(S.mode) ? S.mode : 'listen'
  const tip = k => k === 'listen' ? '先听一遍，抓住对方真正要问的事。点任意一句可以单独重听。' : k === 'shadow' ? '每句后面留出时间，跟着说一遍。说完可点下方按钮直接继续。' : `${k} 的台词会藏起来，看中文提示自己说，再听录音核对。`
  const html = `<div class="seg sc" role="tablist">${[['listen', '听'], ['shadow', '跟读'], ...who.map(w => [w, '我演 ' + w])].map(([k, t]) => `<button role="tab" aria-selected="${m === k}" class="${m === k ? 'on' : ''}" data-mode="${k}">${esc(t)}</button>`).join('')}</div><p class="sub sm" id="tip">${esc(tip(m))}</p><div class="row" style="margin-top:8px"><button class="btn pri grow" data-go>${ic('play')}开始</button><button class="btn" data-loop>循环 3 遍</button></div>`
  const click = (e, t) => {
    const b = t('[data-mode]')
    if (b) { stop(); m = S.mode = b.dataset.mode; save(); $$('[data-mode]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b) }); $('#tip').textContent = tip(m) }
    if (t('[data-go]')) practise(u, lines, m)
    if (t('[data-loop]')) playKeys(u, lines.map((_, j) => 'd' + j), { times: 3, follow: true })
  }
  return [html, click]
}

// ---------- 组件 ----------
const starB = c => `<button class="star ${S.star[c] ? 'on' : ''}" data-star="${c}" aria-label="收藏" aria-pressed="${!!S.star[c]}">${ic('star')}</button>`
const sx = (u, k, o = {}) => { const zh = raw(u, k)[1]; return `<div class="sx" data-s="${u}|${k}"><div class="tx" data-play role="button" tabindex="0">${o.lab ? `<div class="lab">${o.lab}</div>` : ''}<div class="ja" lang="ja">${jaOf(u, k)}</div>${zh && !o.nozh ? `<div class="zh t">${esc(zh)}</div>` : ''}</div>${starB(u + '|' + k)}</div>` }
const exr = (u, k, n) => { const zh = raw(u, k)[1]; return `<div class="ex" data-s="${u}|${k}"><span class="n ${/\d/.test(n) ? '' : 'c'}">${esc(n)}</span><div class="tx" data-play role="button" tabindex="0"><div class="ja" lang="ja">${jaOf(u, k)}</div><div class="zh t">${esc(zh)}</div></div>${starB(u + '|' + k)}</div>` }
const toggles = (ja = true) => `<div class="chips">${ja ? `<button class="chip ${S.opt.ja ? 'on' : ''}" data-opt="ja">日文</button>` : ''}<button class="chip ${S.opt.zh ? 'on' : ''}" data-opt="zh">中文</button><button class="chip ${S.opt.kana ? 'on' : ''}" data-opt="kana">注音</button></div>`
const applyOpt = () => { const c = document.body.classList; c.toggle('noja', !S.opt.ja); c.toggle('nozh', !S.opt.zh); c.toggle('kana', S.opt.kana); c.toggle('big', S.opt.big) }
const li = (h, no, t, d, st = '') => `<a class="li" href="${h}"><span class="no">${no}</span><span class="grow"><b>${t}</b>${d ? `<span>${d}</span>` : ''}</span><span class="st">${st}</span></a>`
const V = ['还不熟', '差不多', '熟练'], VS = v => v ? `<span class="ok">${['', '○ 还不熟', '◐ 差不多', '● 熟练'][v]}</span>` : ''
const LV = ['查阅', '选学', '★ 必学']
const scLi = id => { const s = SC[id]; return li('#/s/' + id, id, `${s.lv === 2 ? '<i class="st1">★</i> ' : ''}${esc(s.sub)}`, esc(s.t), VS(S.done[id]?.v)) }
const need = () => B.scenes.filter(s => s.lv === 2).map(s => s.id)
const lgLi = id => li('#/t/' + id, id, esc(LG[id].t), esc(LG[id].intro), S.long[id] ? '<span class="ok">✓</span>' : `${LG[id].lines.length} 句`)
const enLi = id => { const e = EN[id]; return li('#/e/' + id, id, `<span lang="ja">${esc(e.t[0])}</span>`, esc(e.t[1] || ''), S.learned[id] ? '<span class="ok">✓</span>' : e.sub ? `+${e.sub.length} 页` : '') }
const chDone = c => c.scenes.filter(i => S.done[i]).length
const meter = (a, b) => `<div class="meter"><i style="width:${b ? Math.round(100 * a / b) : 0}%"></i></div>`

// ---------- 路由 ----------
const R = [], on = (re, fn, tab) => R.push([re, fn, tab])
const NAV = [['', 'home', '今日'], ['c', 'talk', '课程'], ['d', 'book', '辞典'], ['l', 'ear', '随身听'], ['me', 'cal', '记录']]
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
/** 接下来要学的课：必学优先或按书的顺序 */
const todoList = () => { const a = B.scenes.filter(s => !S.done[s.id]); return (S.order === 'need' ? [...a.filter(s => s.lv === 2), ...a.filter(s => s.lv === 1), ...a.filter(s => !s.lv)] : a).map(s => s.id) }
on(/^\/$/, () => {
  bar('口语大全')
  const l = log(), due = dueCards().length, next = todoList()
  const todayS = Object.entries(S.done).filter(([, x]) => x.d === dk()).map(([i]) => i)
  const list = [...todayS, ...next.slice(0, Math.max(0, S.plan - todayS.length))]
  const li0 = S.last && S.last.slice(1), last = S.last && (S.last[0] === 's' ? SC[li0] && !S.done[li0] : EN[li0] && !S.learned[li0]) ? S.last : null
  const go = last || (next[0] ? 's' + next[0] : null), n = Object.keys(S.done).length, nd = need().filter(i => S.done[i]).length, g = go?.slice(1)
  const phD = G.ph.find(e => S.ph[e.p] === dk()), phN = phD || G.ph.find(e => !S.ph[e.p])
  app.innerHTML = `<section class="hero"><div class="k">${last ? '继续上次' : n ? '下一课' : '从第一课开始'}</div><h2>${go ? esc(go[0] === 's' ? SC[g].sub : EN[g].t.join(' ')) : '210 课全部学过了'}</h2><p>${go ? (go[0] === 's' ? `第 ${g} 课 ${esc(SC[g].t)}　${LV[SC[g].lv]}` : '表达辞典 ' + g) : '接下来以复习和随身听为主'}</p><a class="btn" href="${go ? (go[0] === 's' ? '#/s/' + g : href(go)) : '#/r'}">${ic('play')}${go ? '开始' : '去复习'}</a></section>
  <div class="stats"><div><b>${Math.floor(l.sec / 60)}<small class="sub sm">/${S.goal}</small></b><span>今日分钟</span></div><div><b>${streak()}</b><span>连续天数</span></div><div><b>${nd}<small class="sub sm">/64</small></b><span>必学课</span></div></div>${meter(Math.min(l.sec / 60, S.goal), S.goal)}
  <h2 class="h2">今天的安排</h2><div class="todo">${list.map(i => `<a class="li ${S.done[i] ? 'done' : ''}" href="#/s/${i}"><span class="ck">${S.done[i] ? ic('tick') : ''}</span><span class="grow"><b>${i} ${esc(SC[i].sub)}</b><span>${esc(SC[i].t)}　${LV[SC[i].lv]}</span></span></a>`).join('')}
  ${phN ? `<a class="li ${phD ? 'done' : ''}" href="#/p/${phN.p}"><span class="ck">${phD ? ic('tick') : ''}</span><span class="grow"><b>语音篇 ${esc(phN.t)}</b><span>每天一页，和必学课并行</span></span></a>` : ''}
  <a class="li ${due ? '' : 'done'}" href="#/r"><span class="ck">${due ? '' : ic('tick')}</span><span class="grow"><b>${due ? `复习 ${due} 句` : '复习已清空'}</b><span>学过的课和收藏的句子，到期自动出现</span></span></a></div>
  <h2 class="h2">从哪里开始</h2><div class="g2 tiles"><a class="btn" href="#/c/need">必学 64 课<small>第一轮只走这些</small></a><a class="btn" href="#/c/use">我想说……<small>按用途找课</small></a><a class="btn" href="#/c/ov">口语总论<small>17 页底层规则</small></a><a class="btn" href="#/c/ph">语音篇<small>九类变化，附反查表</small></a></div>
  <h2 class="h2">二十一篇</h2><div class="chs">${chList()}</div>
  <div class="row" style="margin-top:18px"><a class="btn grow" href="#/star">我的收藏 ${Object.keys(S.star).length || ''}</a><a class="btn grow" href="#/about">读法与说明</a></div>`
}, '')

// ---------- 课程目录 ----------
const chList = d => CH.map(c => `<a class="li" href="#/c/${c.n}"><span class="no">${String(c.n).padStart(2, '0')}</span><span class="grow"><b>${esc(c.t)}</b>${d ? `<span>${esc(c.intro)}</span>` : ''}${meter(chDone(c), 10)}</span><span class="st num">${chDone(c)}/10</span></a>`).join('')
const phLi = p => { const e = PH[p]; return li('#/p/' + p, 'P.' + p, esc(e.t), '', S.ph[p] ? '<span class="ok">✓</span>' : '') }
const ovLi = i => li('#/o/' + i, i, esc(OV[i].t), esc(OV[i].k))
on(/^\/c(?:\/(need|use|ov|ph))?$/, (tab = '') => {
  bar('课程')
  const tabs = `<div class="seg sc">${[['', '21 篇'], ['need', '必学'], ['use', '我想说'], ['ov', '总论'], ['ph', '语音篇']].map(([k, t]) => `<a class="${tab === k ? 'on' : ''}" href="#/c${k && '/' + k}" data-rep>${t}</a>`).join('')}</div>`
  let h
  if (tab === 'need') h = `<p class="sub sm">挑选标准：每天都会碰到、换个场景还能用、不会就听不懂或容易得罪人。这是教学判断，不是语料频次排名。<a class="lk" href="#/o/15">十二周安排</a></p>${CH.map(c => { const a = c.scenes.filter(i => SC[i].lv === 2); return a.length ? `<div class="h">${String(c.n).padStart(2, '0')} ${esc(c.t)}</div>${a.map(scLi).join('')}` : '' }).join('')}`
  else if (tab === 'use') h = `<p class="sub sm">先想好要做什么，再点课名。</p>${G.use.map(([t, a], i) => `<details class="fold"><summary>${esc(t)}<small>${a.length} 课</small></summary>${a.map(scLi).join('')}</details>`).join('')}`
  else if (tab === 'ov') h = `<p class="sub sm">第一次先通读总论，再按周读语音篇。</p>${G.ov.map(o => ovLi(o.id)).join('')}`
  else if (tab === 'ph') h = `<p class="sub sm">先找出自己漏听的原因。第 01 至 07 类是声音或词形的变化，08、09 类是省略和语气。每天一页，不必先读完。</p>${li('#/p/sym', '记号', '先认声音，再看记号', '假名、罗马音、国际音标怎么看')}${li('#/p/29', '总表', '九类变化，一张表看完', '先分类，再还原', S.ph[29] ? '<span class="ok">✓</span>' : '')}${li('#/p/rv', '反查', '反查表', '从听到的形找原形，共 72 条')}
    ${G.chap.map(c => { const a = G.ph.filter(e => e.p >= c[3] && e.p <= c[4]); return `<details class="fold"><summary><b class="g">${c[0]}</b>　${esc(c[1])}<small>${a.filter(e => S.ph[e.p]).length}/${a.length} 页</small><span class="sub sm d">${esc(c[2])}</span></summary>${a.map(e => phLi(e.p)).join('')}</details>` }).join('')}${li('#/p/res', '外部', '去听真实的声音', '东京外国语大学、国际交流基金的公开录音')}`
  else h = `<p class="sub sm">21 篇，每篇 10 课、2 段长对话、20 题填空、30 句回译。</p><div class="chs">${chList(true)}</div>`
  app.innerHTML = tabs + h
  pageClick = (e, t) => { const a = t('[data-rep]'); if (a) { e.preventDefault(); location.replace(a.hash) } }
}, 'c')
on(/^\/c\/(\d+)$/, n => {
  const c = CH[n - 1]; if (!c) return location.replace('#/c')
  bar(`第 ${n} 篇`, '#/c'); const nt = CH[n], fr = S.fillr[n], br = S.backr[n]
  app.innerHTML = `<p class="kick">第 ${n} 篇 / 10 课</p><h1 class="ttl">${esc(c.t)}</h1><p class="sub">${esc(c.intro)}</p>
  <button class="btn w" style="margin:12px 0 4px" data-radio="c${n}">${ic('play')}连续听本篇</button>
  ${c.words ? li('#/w', '词表', '工厂现场词表', '先认词，再进课文。设备、工序、数据、报告 50 个词') : ''}${c.scenes.map(scLi).join('')}
  <div class="h">长对话<small>每段 20 句以上，有打断、听错、改口</small></div>${c.long.map(lgLi).join('')}
  <div class="h">本篇练习</div><p class="exp">${esc(c.ex)}</p><div class="g2 tiles"><a class="btn" href="#/f/${n}">填空 20 题<small>${fr ? `上次 ${fr[0]}/${fr[1]}` : '十课混在一起'}</small></a><a class="btn" href="#/x/${n}">回译 30 句<small>${br ? `上次 ${br[0]}/${br[1]}` : '先说中文，再说日语'}</small></a></div>
  ${nt ? `<a class="btn w" style="margin-top:14px" href="#/c/${nt.n}">下一篇：${esc(nt.t)}</a>` : ''}`
  pageClick = (e, t) => { const b = t('[data-radio]'); if (b) { S.radio.src = b.dataset.radio; if (!['d', 'x', 'dx', 'all'].includes(S.radio.part)) S.radio.part = 'd'; save(); location.hash = '#/l'; radio(0) } }
}, 'c')

// ---------- 一课：理论、深入、例句、对话、解析 ----------
const CIR = ['①', '②', '③', '④', '⑤']
on(/^\/s\/(\d{3})(?:\/([tmxda]))?$/, (id, tab = 't') => {
  const s = SC[id]; if (!s) return location.replace('#/c')
  if (tab === 'm' && !s.deep) tab = 't'
  const u = 's' + id, x = 't' + id, c = CH[s.ch - 1], i = B.scenes.indexOf(s), pv = B.scenes[i - 1], nx = B.scenes[i + 1]
  const T = [['t', '理论'], ...(s.deep ? [['m', '深入']] : []), ['x', '例句'], ['d', '对话'], ['a', '解析']], ti = T.findIndex(y => y[0] === tab), nt = T[ti + 1]
  S.last = u; save(); prep(tab === 'd' || tab === 'a' ? u : x); bar(`第 ${id} 课`, '#/c/' + s.ch)
  const who = [...new Set(s.lines.map(l => l[0]))], [tb, tc] = talkBar(u, s.lines, who)
  const body = {
    t: () => `<div class="core">${txt(s.core)}</div>
    <div class="h">怎么接</div><ul class="ul">${s.conn.map(y => `<li>${txt(y)}</li>`).join('')}</ul>
    <div class="h">怎么用<small>每一点对应一组例句</small></div>${s.use.map(([a, b], j) => `<p class="use"><b><i>${CIR[j]}</i>${txt(a)}</b>${txt(b)}</p>`).join('')}
    ${s.err.length ? `<div class="h">容易出错<small>点 ○ 听正确说法</small></div>${s.err.map(([w, r, n], j) => `<div class="err">${w.map(y => `<p class="no" lang="ja">✕ ${rb(y)}</p>`).join('')}${r.map((y, q) => AU[x][`o${j}-${q}`] ? `<div class="yes" data-s="${x}|o${j}-${q}"><div data-play role="button" tabindex="0" lang="ja">○ ${rb(y)}</div>${starB(`${x}|o${j}-${q}`)}</div>` : `<p class="yes" lang="ja">○ ${rb(y)}</p>`).join('')}${n ? `<p class="sub sm">${txt(n)}</p>` : ''}</div>`).join('')}` : ''}
    ${s.say ? `<div class="h">说出口的时候</div><p class="exp">${txt(s.say)}</p>` : ''}`,
    m: () => `${s.deep.secs.map(([a, b]) => `<h2 class="h2">${txt(a)}</h2><p class="exp">${txt(b)}</p>`).join('')}
    <div class="h">最小对比<small>只差一处，意思就变</small></div>${s.deep.pairs.map((_, j) => `<div class="pair">${sx(x, `m${j}-0`)}${sx(x, `m${j}-1`)}</div>`).join('')}
    <div class="h">自测<small>先说出答案，再点开</small></div>${s.deep.q.map(([a, b]) => `<details class="fold qa"><summary>${txt(a)}</summary><p class="exp">${txt(b)}</p></details>`).join('')}`,
    x: () => { let n = 0; return `<p class="sub sm">橙色部分是本课要学的。先读日语，再遮住日语看中文说出来。</p><button class="btn pri w" style="margin-top:8px" data-all="${x}|${s.ex.map((_, j) => 'x' + j)}">${ic('play')}连续听 12 句</button>${toggles()}<div class="lx">${s.use.map(([a], j) => `<div class="h"><span>${CIR[j]}　${txt(a)}</span></div>${Array.from({ length: s.g[j] }, () => exr(x, 'x' + n, String(++n).padStart(2, '0'))).join('')}`).join('')}</div>` },
    d: () => `${tb}${toggles()}<div id="dlg">${bubbles(u, s.lines, who)}</div>
    <div class="h">并排听<small>换一个词或句尾，意思怎么变</small></div>${s.cmp.map((_, j) => sx(u, 'c' + j)).join('')}
    <div class="h">临场改说<small>换一个条件，轮到你说</small></div><div class="box"><b>${esc(s.sw)}</b></div><div id="ans"><button class="btn w" data-ans>说完了，看参考说法</button></div>`,
    a: () => `<div class="h">听辨<small>第 ${s.fn} 句的切分与完整说法</small></div><div class="cut" lang="ja">${rb(s.cut).replace(/｜/g, '<i>｜</i>')}</div>${sx(u, 'f', { lab: '完整说法', nozh: true })}<p class="exp">${txt(s.note)}</p>
    <div class="h">另一种表达</div>${sx(u, 'a')}
    <div class="h">临场改说<small>${esc(s.sw)}</small></div>${s.re.map((r, j) => sx(u, 'r' + j, { lab: esc(r[0]), nozh: !r[2] })).join('')}
    <div class="h">继续查<small>辞典里的接续、例句与易混表达</small></div>${s.rel.map(enLi).join('')}
    <div class="foot"><p style="margin-bottom:8px"><b>这一课能自己说出来吗？</b></p><div class="g3">${V.map((y, v) => `<button class="btn ${S.done[id]?.v === v + 1 ? 'pri' : ''}" data-v="${v + 1}">${y}<small>${['明天再练', '3 天后', '7 天后'][v]}</small></button>`).join('')}</div></div>`
  }
  app.innerHTML = `<p class="kick">第 ${s.ch} 篇 ${esc(c.t)}</p><h1 class="ttl">${txt(s.sub)}</h1><p class="sub">${esc(s.t)}　<span class="tag ${s.lv === 2 ? '' : 'l'}">${LV[s.lv]}</span> <span class="tag ${s.tag === '谨慎使用' ? 'w' : 'l'}">${esc(s.tag)}</span></p>
  <div class="seg step">${T.map(([k, t]) => `<a class="${k === tab ? 'on' : ''}" href="#/s/${id}/${k}" data-rep>${t}</a>`).join('')}</div>
  ${body[tab]()}
  ${nt ? `<a class="btn pri w" style="margin-top:26px" href="#/s/${id}/${nt[0]}" data-rep>下一步：${nt[1]}</a>` : ''}
  <div class="g2" style="margin-top:12px">${pv ? `<a class="btn" href="#/s/${pv.id}">‹ ${esc(pv.sub)}</a>` : '<span></span>'}${nx ? `<a class="btn" href="#/s/${nx.id}">${esc(nx.sub)} ›</a>` : ''}</div><p class="sub sm" style="margin-top:14px">书中第 ${s.p[0]}–${s.p[1]} 页${S.plays[u] ? `，对话已完整听练 ${S.plays[u]} 遍` : ''}</p>`
  pageClick = (e, t) => {
    let b; if (b = t('[data-rep]')) { e.preventDefault(); return location.replace(b.hash) }
    if (tab === 'd') tc(e, t)
    if (t('[data-ans]')) { $('#ans').innerHTML = s.re.map((r, j) => sx(u, 'r' + j, { lab: esc(r[0]), nozh: !r[2] })).join(''); playKeys(u, s.re.map((_, j) => 'r' + j)) }
    if (b = t('[data-v]')) {
      const v = +b.dataset.v, first = !S.done[id]; S.done[id] = { v, d: first ? dk() : S.done[id].d, at: Date.now() }; log().s++; hist(u, v)
      for (const k of [u + '|a', u + '|r0', ...c.back.map(y => y[0]).filter(y => y.startsWith(x + '|'))]) S.cards[k] = { b: v, d: dn() + BOX[v] }
      save(); toast('已记录，相关句子会按时回来复习')
      const q = S.order === 'need' ? todoList()[0] : nx?.id; location.hash = nx && nx.ch === s.ch && S.order !== 'need' ? '#/s/' + nx.id : q && S.order === 'need' ? '#/' : '#/c/' + s.ch
    }
  }
}, 'c')

// ---------- 长对话 ----------
on(/^\/t\/(\d\d-\d)$/, id => {
  const l = LG[id]; if (!l) return location.replace('#/c')
  const u = 'l' + id, n = +id.slice(0, 2), who = [...new Set(l.lines.map(x => x[0]))], [tb, tc] = talkBar(u, l.lines, who), i = B.long.indexOf(l), nx = B.long[i + 1]
  prep(u); bar(`长对话 ${id}`, '#/c/' + n)
  app.innerHTML = `<p class="kick">第 ${n} 篇 ${esc(CH[n - 1].t)}</p><h1 class="ttl">${esc(l.t)}</h1><p class="sub">${esc(l.intro)}</p>
  <div class="h">先带着问题听<small>听完再点开答案</small></div>${l.q.map(([a, b]) => `<details class="fold qa"><summary>${txt(a)}</summary><p class="exp">${txt(b)}</p></details>`).join('')}
  ${tb}${toggles()}<div id="dlg">${bubbles(u, l.lines, who)}</div>
  <div class="h">要点</div><p class="exp">${txt(l.tip)}</p>
  <div class="foot"><button class="btn w ${S.long[id] ? '' : 'pri'}" data-ok>${S.long[id] ? '✓ 已听懂（点这里取消）' : '听懂了，记一笔'}</button>${nx ? `<a class="btn w" style="margin-top:10px" href="#/t/${nx.id}">下一段：${esc(nx.t)}</a>` : ''}<p class="sub sm" style="margin-top:14px">书中第 ${l.p}–${l.p + 1} 页</p></div>`
  pageClick = (e, t) => { tc(e, t); if (t('[data-ok]')) { if (S.long[id]) delete S.long[id]; else { S.long[id] = dk(); log().s++; hist(u, 0) } save(); const b = $('[data-ok]'); b.textContent = S.long[id] ? '✓ 已听懂（点这里取消）' : '听懂了，记一笔'; b.classList.toggle('pri', !S.long[id]) } }
}, 'c')

// ---------- 填空、回译 ----------
on(/^\/f\/(\d+)$/, n => {
  const c = CH[n - 1]; if (!c) return location.replace('#/c')
  bar(`第 ${n} 篇 填空`, '#/c/' + n)
  flash(c.fill.map(f => f[3]), { mode: 'zh', zh: Object.fromEntries(c.fill.map(f => [f[3], f[1]])), fill: Object.fromEntries(c.fill.map(f => [f[3], f[0]])), head: '<p class="kick">十课混在一起，先判断该用哪个表达</p>', hint: '空里填了别的说法，先看中文意思有没有变，再看语气是否相同。意思和语气都不变，也算对。', done: (a, b) => { S.fillr[n] = [a, b]; save() }, end: `<a class="btn pri w" href="#/x/${n}">接着做回译</a>` })
}, 'c')
on(/^\/x\/(\d+)$/, n => {
  const c = CH[n - 1]; if (!c) return location.replace('#/c')
  bar(`第 ${n} 篇 回译`, '#/c/' + n)
  flash(c.back.map(b => b[0]), { mode: 'zh', zh: Object.fromEntries(c.back.filter(b => b[1])), head: '<p class="kick">先把中文说成日语，再核对</p>', hint: '换一种自然说法也算对。重点核对动作由谁做、否定落在哪里、对方接下来要做什么。', done: (a, b) => { S.backr[n] = [a, b]; save() }, end: `<a class="btn pri w" href="#/c/${+n % 21 + 1}">${+n < 21 ? '下一篇' : '回到第一篇'}</a>` })
}, 'c')

// ---------- 工厂现场词表 ----------
on(/^\/w$/, () => {
  bar('工厂现场词表', '#/c/21'); prep('w'); let n = 0
  app.innerHTML = `<p class="sub sm">先认词，再进第 21 篇课文。点词听读音。</p><button class="btn pri w" style="margin-top:8px" data-all="w|${WD.map((_, i) => 'w' + i)}">${ic('play')}连续听</button>${toggles(false)}${CH[20].words.map(g => Array.isArray(g) ? `<div class="h">${esc(g[0])}</div>${g[1].map(() => { const k = 'w' + n++; return exr('w', k, '') }).join('')}` : `<p class="exp">${esc(g)}</p>`).join('')}`
}, 'c')

// ---------- 总论、语音篇 ----------
/** 表格。能读的格子点一下就播放 */
const table = (u, b, rows) => `<div class="tw"><table class="tb"><tr>${rows[0].map(x => `<th>${txt(x)}</th>`).join('')}</tr>${rows.slice(1).map((r, i) => `<tr>${r.map((x, j) => { const k = `c${b}-${i + 1}-${j}`; return AU[u]?.[k] ? `<td data-s="${u}|${k}"><span class="pl" data-play role="button" tabindex="0" lang="ja">${u === 'o04' ? txt(x) : AU[u][k][2] ? rb(AU[u][k][2]) : txt(x)}</span></td>` : `<td>${txt(x)}</td>` }).join('')}</tr>`).join('')}</table></div>`
const nameOf = h => { const [, k, i] = h.split('/'); return k === 's' ? `第 ${i} 课 ${SC[i].sub}` : k === 'o' ? '总论 ' + OV[i].t : k === 'p' && PH[i] ? '语音篇 ' + PH[i].t : k === 'e' ? '辞典 ' + EN[i].t.join(' ') : k === 't' ? '长对话 ' + LG[i].t : k === 'c' ? `第 ${i} 篇 ${CH[i - 1].t}` : i === 'rv' ? '反查表' : '' }
const goLi = (t, p) => { const h = pageRoute(p); return li('#' + h, '›', esc(t.replace(/\s*\/\s*/, '：')), esc(nameOf(h)), 'P.' + p) }
const blocks = (u, bs) => bs.map((b, i) => b[0] === 'p' ? `<p class="exp">${txt(b[1])}</p>` : b[0] === 'h' ? `<div class="h">${esc(b[1])}${b[2] ? `<a class="lk sm" href="${esc(b[2])}" target="_blank" rel="noopener">打开 ↗</a>` : ''}</div>` : b[0] === 'li' ? `<ul class="ul">${b[1].map(x => `<li>${txt(x)}</li>`).join('')}</ul>` : b[0] === 'ls' ? b[1].map(scLi).join('') : b[0] === 'go' ? goLi(b[1], b[2]) : b[0] === 'a' ? `<a class="li" href="${esc(b[2])}" target="_blank" rel="noopener"><span class="grow"><b lang="ja">${esc(b[1])}</b>${b[3] ? `<span>${esc(b[3])}</span>` : ''}</span><span class="st">打开 ↗</span></a>` : table(u, i, b[1])).join('')
on(/^\/o\/(\d\d)$/, id => {
  const o = OV[id]; if (!o) return location.replace('#/c/ov')
  const u = 'o' + id, nx = OV[String(+id + 1).padStart(2, '0')]; if (AU[u]) prep(u); bar(`总论 ${id}`, '#/c/ov')
  app.innerHTML = `<p class="kick">${esc(o.k)}</p><h1 class="ttl">${esc(o.t)}</h1>${AU[u] ? `<div class="row" style="margin:10px 0"><button class="btn grow" data-all="${u}|${Object.keys(AU[u])}">${ic('play')}连续听表里的日语</button></div>${toggles(false).replace(/<button[^>]*data-opt="zh"[^>]*>.*?<\/button>/, '')}` : ''}${id === '04' ? '<p class="sub sm">点“上扬”“下降”两格，听同一句话的两种语调。</p>' : id === '03' ? '<p class="sub sm">点表里的词听高低差别，＼ 是下降的位置。</p>' : ''}${blocks(u, o.b)}
  ${nx ? `<a class="btn pri w" style="margin-top:24px" href="#/o/${nx.id}">下一页：${esc(nx.t)}</a>` : '<a class="btn pri w" style="margin-top:24px" href="#/c/ph">接着读语音篇</a>'}<p class="sub sm" style="margin-top:14px">书中第 ${o.p} 页</p>`
}, 'c')
on(/^\/p\/(sym|res)$/, k => { const o = G[k]; bar('语音篇', '#/c/ph'); app.innerHTML = `<h1 class="ttl">${esc(o.t)}</h1>${blocks('', o.b)}<p class="sub sm" style="margin-top:14px">书中第 ${o.p} 页</p>` }, 'c')
on(/^\/p\/rv$/, () => {
  bar('反查表', '#/c/ph'); prep('prv')
  app.innerHTML = `<h1 class="ttl">听到的形，原来是什么</h1><p class="sub sm">点例句听读音，点页码看讲解。</p><input type="search" id="q" placeholder="输入听到的形" autocomplete="off" style="margin:10px 0"><div class="tw"><table class="tb"><tr><th>听到</th><th>原形</th><th>例</th><th>页</th></tr>${G.rv.map((r, i) => `<tr data-r="${esc(nm(r[0] + r[1]))}"><td lang="ja"><b>${esc(r[0])}</b></td><td lang="ja">${esc(r[1])}</td><td data-s="prv|r${i}"><span class="pl" data-play role="button" tabindex="0" lang="ja">${jaOf('prv', 'r' + i)}</span></td><td><a class="lk" href="#/p/${r[3]}">${r[3]}</a></td></tr>`).join('')}</table></div><p class="exp">${txt(G.rvn)}</p>`
  $('#q').oninput = e => { const w = nm(e.target.value); $$('[data-r]').forEach(x => { x.hidden = !x.dataset.r.includes(w) }) }
}, 'c')
on(/^\/p\/(\d+)$/, p => {
  const e = PH[p]; if (!e) return location.replace('#/c/ph')
  const u = 'p' + p, ks = Object.keys(AU[u] || {}), i = G.ph.indexOf(e), pv = G.ph[i - 1], nx = G.ph[i + 1], c = G.chap.find(x => +p >= x[3] && +p <= x[4])
  if (ks.length) prep(u); bar(c ? `${c[0]} ${c[1]}` : '九类总表', '#/c/ph')
  const fig = f => `<div class="fig">${f.map(([a, cs]) => `<div class="fr"><span>${txt(a)}</span><div>${cs.map(([t, w, k]) => `<i class="${k}" style="flex:${w}">${esc(t)}</i>`).join('')}</div></div>`).join('')}</div>`
  app.innerHTML = `<p class="kick" lang="ja">${esc(e.k)}</p><h1 class="ttl">${txt(e.t)}</h1><p class="exp">${txt(e.in)}</p>
  ${e.h ? `<div class="hero2" data-s="${u}|h"><div data-play role="button" tabindex="0"><small lang="ja">${esc(e.h[0])}</small><div class="ja" lang="ja">${esc(e.h[1])}</div><p>${esc(e.h[2])}</p></div>${starB(u + '|h')}</div><p class="exp">${txt(e.bd)}</p>` : ''}
  ${e.fig ? fig(e.fig) : e.im ? `<div class="pw"><img class="pic ${+p < 80 ? 'wide' : ''}" src="img/p${p}.webp" width="${e.im[0]}" height="${e.im[1]}" alt="${esc(e.t)}示意图" loading="lazy"></div>` : ''}
  <div class="h">${esc(e.tt[0])}<small>${esc(e.tt[1])}</small></div>${ks.length > 1 ? `<button class="btn w" data-all="${u}|${ks.filter(k => k !== 'h')}">${ic('play')}连续听</button>` : ''}
  ${e.r.map(([a, b, d], j) => { const k = 'r' + j, chk = /检查/.test(b), lk = p === '29' ? `#/p/${G.chap[j][3]}` : ''; return `<div class="pr" ${AU[u][k] ? `data-s="${u}|${k}"` : ''}><span class="lb" ${/[ぁ-んァ-ヶ]/.test(a) ? 'lang="ja"' : ''}>${lk ? `<a class="lk" href="${lk}">${esc(a)}</a>` : esc(a)}</span><div class="tx" ${AU[u][k] ? 'data-play role="button" tabindex="0"' : ''}><div class="ja" lang="ja">${chk ? esc(b) : jaOf(u, k)}</div><div class="zh">${txt(d)}</div></div>${AU[u][k] ? starB(`${u}|${k}`) : ''}</div>` }).join('')}
  <p class="exp">${txt(e.ft)}</p>
  <div class="h">先开口<small>想好再看参考</small></div><div class="box"><b>${txt(e.q)}</b></div><details class="fold qa"><summary>看参考</summary><p class="exp">${txt(e.a)}</p></details>
  ${e.go ? goLi('相关页', e.go) : ''}
  <div class="foot"><button class="btn w ${S.ph[p] ? '' : 'pri'}" data-ok>${S.ph[p] ? '✓ 已学（点这里取消）' : '这一页学完了'}</button><div class="g2" style="margin-top:12px">${pv ? `<a class="btn" href="#/p/${pv.p}">‹ ${esc(pv.t)}</a>` : '<span></span>'}${nx ? `<a class="btn" href="#/p/${nx.p}">${esc(nx.t)} ›</a>` : `<a class="btn" href="#/p/res">去听真实的声音 ›</a>`}</div><p class="sub sm" style="margin-top:14px">书中第 ${p} 页</p></div>`
  pageClick = (ev, t) => { if (t('[data-ok]')) { if (S.ph[p]) delete S.ph[p]; else { S.ph[p] = dk(); log().e++; hist(u, 0); addCard(u + '|h') } save(); const b = $('[data-ok]'); b.textContent = S.ph[p] ? '✓ 已学（点这里取消）' : '这一页学完了'; b.classList.toggle('pri', !S.ph[p]) } }
}, 'c')

// ---------- 卡片 ----------
function flash(queue, o) {
  queue = [...queue]; let i = 0, shown = false, ok = 0; const total = queue.length
  const draw = () => {
    const c = queue[i]
    if (!c) { app.innerHTML = `${o.head || ''}<div class="flash"><div class="q">${total ? '这一轮练完了' : o.empty || '没有要练的句子'}</div>${total ? `<p class="sub">一次就说对 ${ok} / ${total} 句</p>` : ''}</div>${o.end || ''}<a class="btn w" style="margin-top:8px" href="#/">回到今日</a>`; if (total) o.done?.(ok, total); return }
    const [u, k] = c.split('|'), zh = o.zh?.[c] || raw(u, k)[1], hear = o.mode === 'ja', f = o.fill?.[c]; prep(u)
    app.innerHTML = `${o.head || ''}<div class="row sub sm"><span class="grow num">${i + 1} / ${queue.length}</span>${f && !shown ? '' : `<a class="lk" href="${href(u, k)}">${esc(title(u))}</a>`}</div>${meter(i, queue.length)}
    <div class="flash" data-s="${c}">${hear ? `<button class="big-play" data-again aria-label="再听一遍">${ic('play')}</button>${shown ? '' : '<p class="sub">听完说出意思</p>'}` : `<div class="q">${esc(zh)}</div>${f && !shown ? `<div class="a" lang="ja">${rb(f.replace(/\{[^}]*\}/g, '＿＿＿'))}</div>` : ''}${shown ? '' : `<p class="sub">${f ? '空里填什么？整句说出来' : '先开口说，再看答案'}</p>`}`}${shown ? `<hr><div class="a" lang="ja">${f ? rb(f) : jaOf(u, k)}</div>${hear ? `<p class="sub">${esc(zh)}</p>` : ''}` : ''}</div>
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
  flash(q.slice(0, 40), { mode: m, head: `<div class="seg">${[['zh', '看中文说日语'], ['ja', '听日语说意思']].map(([k, t]) => `<button class="${m === k ? 'on' : ''}" data-rm="${k}">${t}</button>`).join('')}</div>`, empty: '今天没有到期的句子', hint: q.length > 40 ? `今天共到期 ${q.length} 句，每轮 40 句。` : '', end: q.length ? '' : '<p class="sub sm">练完课文、学完条目或收藏句子后，会自动出现在这里，按 1、3、7、14、30、60 天的间隔复习。</p>',
    click: (e, t) => { const b = t('[data-rm]'); if (b) { S.rmode = b.dataset.rm; save(); route() } } })
}, '')
on(/^\/star$/, () => {
  bar('我的收藏', '#/'); const l = Object.keys(S.star).filter(valid).sort((a, b) => S.star[b] - S.star[a])
  app.innerHTML = l.length ? `<div class="g2"><button class="btn pri" data-radio>${ic('play')}连续听</button><button class="btn" data-q>逐句练</button></div>${toggles(false)}${l.map(c => { const [u, k] = c.split('|'); return sx(u, k, { lab: `<a href="${href(u, k)}">${esc(title(u))} ›</a>` }) }).join('')}` : '<p class="loading">还没有收藏。<br>在任何句子右边点星标即可。</p>'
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
  ${BACK[id] ? `<div class="h">出现在这些课</div>${BACK[id].map(scLi).join('')}` : ''}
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
const srcList = () => [['need', '必学 64 课'], ...CH.map(c => ['c' + c.n, `第 ${c.n} 篇 ${c.t}`]), ['all', '全部 210 课'], ['long', '全部长对话'], ...G.chap.map(c => ['p' + c[0], `语音篇 ${c[1]}`]), ['prv', '语音篇 反查表 72 条'], ['w', '工厂现场词表'], ...CATS().map(([k, t]) => ['g' + k, `辞典 ${k} ${t}`]), ['star', '我的收藏']]
const isC = q => q === 'need' || q === 'all' || q[0] === 'c'
function tracks() {
  const q = S.radio, all = u => Object.keys(AU[u])
  if (!srcList().some(x => x[0] === q.src)) q.src = 'need'
  if (q.src === 'star') return Object.keys(S.star).filter(valid).sort((a, b) => S.star[a] - S.star[b]).map(c => one(c))
  if (q.src === 'long') return B.long.map(l => ['l' + l.id, all('l' + l.id)])
  if (q.src === 'prv' || q.src === 'w') { const k = all(q.src), o = []; for (let i = 0; i < k.length; i += 12) o.push([q.src, k.slice(i, i + 12)]); return o }
  if (q.src[0] === 'p') { const c = G.chap.find(x => x[0] === q.src.slice(1)); return G.ph.filter(e => e.p >= c[3] && e.p <= c[4] && all('p' + e.p).length).map(e => ['p' + e.p, all('p' + e.p)]) }
  if (q.src[0] === 'g') return D.entries.filter(e => e.id.startsWith(q.src.slice(1) + '-')).map(e => ['e' + e.id, q.part === 'd' ? all('e' + e.id).filter(k => k[0] === 'x') : all('e' + e.id)])
  const ids = q.src === 'all' ? B.scenes.map(s => s.id) : q.src === 'need' ? need() : CH[q.src.slice(1) - 1].scenes
  const D1 = i => ['s' + i, SC[i].lines.map((_, j) => 'd' + j)], X = i => ['t' + i, all('t' + i).filter(k => k[0] === 'x')]
  return ids.flatMap(i => q.part === 'x' ? [X(i)] : q.part === 'dx' ? [X(i), D1(i)] : q.part === 'all' ? [['t' + i, all('t' + i)], ['s' + i, all('s' + i)]] : [D1(i)])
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
  return `<p class="kick">正在播放</p><h2 class="h2" style="margin:2px 0 8px"><a href="${href(u, ks[0])}">${esc(title(u))} ›</a></h2>${ks.map(k => `<div class="ex" data-s="${u}|${k}"><div class="tx"><div class="ja" lang="ja">${jaOf(u, k)}</div><div class="zh t">${esc(raw(u, k)[1])}</div></div></div>`).join('')}`
}
on(/^\/l$/, () => {
  bar('随身听'); const q = S.radio, l = tracks(), sel = (k, o) => `<select data-q="${k}">${o.map(([v, t]) => `<option value="${v}" ${String(q[k]) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
  app.innerHTML = `<p class="sub sm">选一组内容连续播放，锁屏后也会继续。</p>
  <div class="set"><span>播放内容</span><select data-q="src" style="max-width:64%">${srcList().map(([v, t]) => `<option value="${v}" ${q.src === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
  ${isC(q.src) || q.src[0] === 'g' ? `<div class="set"><span>播放范围</span>${sel('part', q.src[0] === 'g' ? [['d', '只放例句'], ['all', '例句、练习和专项']] : [['d', '只放对话'], ['x', '只放例句'], ['dx', '例句＋对话'], ['all', '全部句子']])}</div>` : ''}
  <div class="set"><span>每段重复</span>${sel('rep', [[1, '1 遍'], [2, '2 遍'], [3, '3 遍'], [5, '5 遍']])}</div>
  <div class="set"><span>播完以后</span>${sel('loop', [[true, '从头循环'], [false, '停止']])}</div>
  <div class="set"><span>定时停止</span><select data-sleep>${[[0, '不定时'], [10, '10 分钟'], [20, '20 分钟'], [30, '30 分钟'], [60, '60 分钟']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
  ${toggles(false)}<div id="now" style="margin-top:8px">${nowBox()}</div>
  <div class="h">播放列表<small>${l.length} 段</small></div>${q.src === 'star' && !l.length ? '<p class="sub">还没有收藏句子。</p>' : l.slice(0, 220).map(([u, k], j) => `<button class="li" style="width:100%;text-align:left" data-tr="${j}"><span class="no">${j + 1}</span><span class="grow"><b>${esc(q.src === 'star' ? sent(u, k[0])[0] : title(u))}</b></span><span class="st num">${Math.round(AU[u][k[k.length - 1]][1] - AU[u][k[0]][0])} 秒</span></button>`).join('')}
  <div class="h">下载到手机<small>没网也能听</small></div><div id="dl">${dlBox()}</div>`
  app.onchange = e => { const k = e.target.dataset.q; if (k) { const v = e.target.value; S.radio[k] = k === 'rep' ? +v : k === 'loop' ? v === 'true' : v; save(); if (k === 'src' || k === 'part') { stop(); const y = scrollY; route().then(() => scrollTo(0, y)) } } if ('sleep' in e.target.dataset) { const m = +e.target.value; sleepAt = m ? Date.now() + m * 60e3 : 0; toast(m ? `${m} 分钟后播完当前一段停止` : '已取消定时') } }
  pageClick = (e, t) => { let b; if (t('[data-start]')) radio(0); if (b = t('[data-tr]')) { radio(+b.dataset.tr); scrollTo({ top: 0, behavior: 'smooth' }) } if (b = t('[data-dl]')) download(b.dataset.dl) }
  showTrack(); countDl()
}, 'l')
const GROUPS = { s: ['课文对话', () => B.scenes.map(s => 's' + s.id)], t: ['课文例句', () => B.scenes.map(s => 't' + s.id)], l: ['长对话', () => B.long.map(l => 'l' + l.id)], p: ['总论、语音篇、词表', () => Object.keys(AU).filter(u => 'pow'.includes(u[0]))], e: ['辞典', () => D.entries.map(e => 'e' + e.id)] }
const dl = { run: null }
const dlBox = () => Object.entries(GROUPS).map(([k, [t, f]]) => { const n = f().length, h = dl[k]; return `<div class="set"><span class="grow">${t}<br><span class="sub sm">${h == null ? `${n} 个文件` : `已存 ${h} / ${n}`}${B.size ? `，共约 ${B.size[k]} MB` : ''}</span></span>${h === n ? '<span class="ok">✓ 已下载</span>' : `<button class="btn" data-dl="${k}">${dl.run === k ? '暂停' : ic('down') + '下载'}</button>`}</div>` }).join('')
async function countDl() { if (!('caches' in window)) return; try { const ks = new Set((await (await caches.open('kaiwa-audio-v1')).keys()).map(r => r.url.split('/').pop())); for (const k in GROUPS) dl[k] = GROUPS[k][1]().filter(u => ks.has(aurl(u).split('/').pop())).length } catch (e) {} const b = $('#dl'); if (b) b.innerHTML = dlBox() }
async function download(k) {
  if (dl.run === k) { dl.run = null; return countDl() }
  if (dl.run) return toast('另一组正在下载')
  if (!('caches' in window)) return toast('这个浏览器不支持离线保存')
  dl.run = k; navigator.storage?.persist?.().catch(() => {})
  const c = await caches.open('kaiwa-audio-v1'), q = GROUPS[k][1](); let fail = 0
  const work = async () => { for (let u; dl.run === k && (u = q.shift());) { const url = new URL(aurl(u), location.href).href; try { if (!await c.match(url)) { const r = await fetch(url); if (!r.ok) throw Error(r.status); if (!await c.match(url)) await c.put(url, r) } } catch (e) { if (e.name === 'QuotaExceededError') { dl.run = null; toast('手机给网页的空间不够了') } fail++ } if (q.length % 5 === 0) countDl() } }
  await Promise.all([work(), work(), work()]); const full = dl.run === k; dl.run = null; await countDl(); if (full) toast(fail ? `有 ${fail} 个没下载成功，再点一次继续` : '下载完成，断网也能听')
}

// ---------- 搜索 ----------
let IDX, term = ''
const nm = s => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s、。？！?!,.「」]/g, '')
function buildIdx() {
  if (IDX) return; IDX = []
  for (const s of B.scenes) IDX.push([0, 's' + s.id, null, nm(s.id + s.t + s.sub + s.core + s.conn.join(''))])
  for (const l of B.long) IDX.push([0, 'l' + l.id, null, nm('长对话' + l.t + l.intro)])
  for (const e of G.ph) IDX.push([0, 'p' + e.p, null, nm('语音篇' + e.t + e.k + e.in + (e.bd || '') + e.r.flat().join(''))])
  for (const o of G.ov) IDX.push([0, 'o' + o.id, null, nm('总论' + o.t + o.k)])
  for (const e of D.entries) IDX.push([0, 'e' + e.id, null, nm(e.id + e.t.join('') + e.conn + e.d + D.index.filter(x => x[1] === e.id).map(x => x[0]).join(' '))])
  for (const u in AU) for (const k in AU[u]) { const [ja, zh] = sent(u, k), r = (AU[u][k][2] || raw(u, k)[0]).replace(/\[[^|\]]+\|([^\]]+)\]/g, '$1'); IDX.push([1, u, k, nm(ja) + '|' + nm(r) + '|' + nm(zh)]) }
}
on(/^\/find$/, () => {
  bar('搜索', '#/'); buildIdx()
  app.innerHTML = `<input type="search" id="q" placeholder="日语、假名、中文或编号" value="${esc(term)}" autocomplete="off" autocapitalize="off">${toggles(false)}<div id="res"></div>`
  const draw = (lim = 40) => {
    const w = term.trim().split(/\s+/).map(nm).filter(Boolean), r = $('#res')
    if (!w.length) { r.innerHTML = `<p class="sub sm">空格隔开可以同时查几个词。试试：</p><div class="chips">${['しとく', 'わけじゃない', '委婉拒绝', 'てか', '広島', '規格', '漏听', '012'].map(x => `<button class="chip" data-w="${x}">${x}</button>`).join('')}</div>`; return }
    const h = IDX.filter(x => w.every(y => x[3].includes(y))), a = h.filter(x => !x[0]), b = h.filter(x => x[0])
    r.innerHTML = `<p class="sub sm">课、条目和讲解 ${a.length} 个，句子 ${b.length} 句</p>${a.slice(0, lim / 2).map(x => ({ s: scLi, e: enLi, l: lgLi, p: phLi, o: ovLi })[x[1][0]](x[1].slice(1))).join('')}${b.length ? '<div class="h">句子</div>' : ''}${b.slice(0, lim).map(x => sx(x[1], x[2], { lab: `<a href="${href(x[1], x[2])}">${esc(title(x[1]))} ›</a>` })).join('')}${a.length > lim / 2 || b.length > lim ? `<button class="btn w" data-more="${lim + 60}">显示更多</button>` : ''}`
  }
  let t; $('#q').oninput = e => { term = e.target.value; clearTimeout(t); t = setTimeout(draw, 160) }
  draw(); if (!term) $('#q').focus()
  pageClick = (e, c) => { let b; if (b = c('[data-w]')) { term = $('#q').value = b.dataset.w; draw() } if (b = c('[data-more]')) draw(+b.dataset.more) }
}, '')

// ---------- 说明 ----------
on(/^\/about$/, () => {
  bar('读法与说明', '#/')
  app.innerHTML = ['use', 'about'].map(k => { const f = B.front[k]; return `<h1 class="ttl" style="margin-top:22px">${esc(f.t)}</h1>${f.b.map(([h, x]) => `<div class="h">${esc(h)}</div><p class="exp">${txt(x)}</p>`).join('')}` }).join('') +
  `<div class="h">关于录音</div><p class="exp">书中的日语例句、对话、长对话、语音篇和辞典例句都有合成录音。音声：VOICEVOX:青山龍星、VOICEVOX:冥鳴ひまり、VOICEVOX:玄野武宏。标 ✕ 的错误说法没有录。</p><p class="exp">合成语音的声调、方言语气和真人会有出入。语音篇里的上扬、下降和弱化尤其要以第 100 页的真人录音为准。</p>
  <div class="h">关于注音</div><p class="exp">假名按书上的标注，录音逐句和它核对过。书上有几十处自动注音读错（例如「何時に来れる」标成 き、「二人なら入れる」标成 い），网页里已经改正，录音也按改正后的读。辞典部分书上没有注音，网页里的是自动标注。</p>`
}, '')

// ---------- 学习记录 ----------
on(/^\/me$/, () => {
  bar('学习记录')
  const l = log(), days = Object.entries(S.log).filter(([, x]) => active(x)), sum = days.reduce((a, [, x]) => a + x.sec, 0), n = Object.keys(S.done).length
  const cs = Object.values(S.cards), wk = [...Array(7)].map((_, i) => { const t = Date.now() - (6 - i) * DAY; return [dk(t), '日一二三四五六'[new Date(t + JST).getUTCDay()]] }), mx = Math.max(S.goal * 60, ...wk.map(([d]) => S.log[d]?.sec || 0))
  const dow = new Date(Date.now() + JST).getUTCDay(), cells = []; for (let i = 83 - (6 - dow); i >= 0; i--) cells.push(dk(Date.now() - i * DAY))
  const first = (new Date(cells[0]).getUTCDay()), lv = s => !s ? '' : s < S.goal * 30 ? 'l1' : s < S.goal * 60 ? 'l2' : 'l3'
  const when = t => { const d = dk(t); return (d === dk() ? '今天' : d === dk(Date.now() - DAY) ? '昨天' : d.slice(5).replace('-', '/')) + ' ' + new Date(t + JST).toISOString().slice(11, 16) }
  app.innerHTML = `<h2 class="h2" style="margin-top:8px">今天</h2><div class="stats"><div><b>${Math.floor(l.sec / 60)}</b><span>分钟</span></div><div><b>${l.s + l.e}</b><span>课与条目</span></div><div><b>${l.c}</b><span>复习句数</span></div></div>${meter(Math.min(l.sec / 60, S.goal), S.goal)}<p class="sub sm" style="margin-top:6px">${active(l) ? '今天已打卡' : '学满 1 分钟或练完一项自动打卡'}，连续 ${streak()} 天，目标 ${S.goal} 分钟</p>
  <h2 class="h2">最近 7 天</h2><div class="week">${wk.map(([d, w]) => { const s = S.log[d]?.sec || 0; return `<div><b>${Math.round(s / 60)}</b><i class="${s >= S.goal * 60 ? 'hit' : ''}" style="height:${Math.round(100 * s / mx)}px"></i>${w}</div>` }).join('')}</div>
  <h2 class="h2">最近 12 周</h2><div class="cal">${'<i class="f"></i>'.repeat(first)}${cells.map(d => `<i class="${active(S.log[d]) ? lv(S.log[d].sec || 1) : ''} ${d === dk() ? 'td' : ''}" title="${d}"></i>`).join('')}</div>
  <div class="stats"><div><b>${mins(sum).replace(/ /g, '')}</b><span>累计时长</span></div><div><b>${days.length}</b><span>学习天数</span></div><div><b>${cs.filter(c => c.b >= 4).length}<small class="sub sm">/${cs.length}</small></b><span>已记牢的句子</span></div></div>
  <h2 class="h2">课程进度 <span class="sub sm num">${n}/210，必学 ${need().filter(i => S.done[i]).length}/64</span></h2><p class="sub sm" style="margin-bottom:8px">颜色越深越熟，加粗的是必学课，点格子直接进入。</p>${CH.map(c => `<a class="sm" href="#/c/${c.n}">${c.n}. ${esc(c.t)}</a><div class="map">${c.scenes.map(i => `<a class="${S.done[i] ? 'v' + S.done[i].v : ''} ${SC[i].lv === 2 ? 'nd' : ''}" href="#/s/${i}" aria-label="第 ${i} 课 ${S.done[i] ? V[S.done[i].v - 1] : '未学'}">${+i}</a>`).join('')}</div>`).join('')}
  <h2 class="h2">语音篇 <span class="sub sm num">${Object.keys(S.ph).length}/71</span></h2>${G.chap.map(c => { const a = G.ph.filter(e => e.p >= c[3] && e.p <= c[4]), d = a.filter(e => S.ph[e.p]).length; return `<a class="li" href="#/c/ph"><span class="no">${c[0]}</span><span class="grow"><b>${esc(c[1])}</b>${meter(d, a.length)}</span><span class="st num">${d}/${a.length}</span></a>` }).join('')}
  <h2 class="h2">长对话 <span class="sub sm num">${Object.keys(S.long).length}/42</span></h2>${meter(Object.keys(S.long).length, 42)}
  <h2 class="h2">辞典进度 <span class="sub sm num">${Object.keys(S.learned).length}/275</span></h2>${CATS().map(([k, t]) => { const x = D.entries.filter(e => e.id.startsWith(k + '-')), d = x.filter(e => S.learned[e.id]).length; return `<a class="li" href="#/g/${k}"><span class="no">${k}</span><span class="grow"><b>${esc(t)}</b>${meter(d, x.length)}</span><span class="st num">${d}/${x.length}</span></a>` }).join('')}
  <h2 class="h2">最近练过</h2>${S.hist.length ? S.hist.slice(0, 30).map(([t, u, v]) => li(href(u), '', esc(title(u)), when(t), v ? V[v - 1] : '学完')).join('') : '<p class="sub">还没有记录，从今日页开始第一课吧。</p>'}
  <h2 class="h2">设置</h2>
  <div class="set"><span>每日目标</span><select data-c="goal">${[10, 15, 20, 30, 45, 60].map(v => `<option value="${v}" ${S.goal === v ? 'selected' : ''}>${v} 分钟</option>`).join('')}</select></div>
  <div class="set"><span>学习顺序</span><select data-c="order">${[['need', '必学课优先'], ['book', '按书的顺序']].map(([v, t]) => `<option value="${v}" ${S.order === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
  <div class="set"><span>每天新课</span><select data-c="plan">${[1, 2, 3, 5, 10].map(v => `<option value="${v}" ${S.plan === v ? 'selected' : ''}>${v} 课</option>`).join('')}</select></div>
  <div class="set"><span>播放速度</span><select data-c="rate">${RATES.map(v => `<option value="${v}" ${S.opt.rate === v ? 'selected' : ''}>${v}×</option>`).join('')}</select></div>
  <div class="set"><span>大字</span><button class="chip ${S.opt.big ? 'on' : ''}" data-opt="big">${S.opt.big ? '已开' : '开启'}</button></div>
  <div class="set"><span class="grow">备份<br><span class="sub sm">记录只存在这台手机，换手机或清除网站数据前先导出</span></span><button class="btn" data-x="out">导出</button><label class="btn">导入<input type="file" accept="application/json,.json" hidden data-in></label></div>
  <button class="sub sm" style="padding:14px 0;text-decoration:underline" data-x="reset">清空学习记录</button>`
  app.onchange = async e => {
    const k = e.target.dataset.c; if (k === 'rate') S.opt.rate = +e.target.value; else if (k) S[k] = k === 'order' ? e.target.value : +e.target.value; if (k) { save(); toast('已保存'); if (k === 'goal') { const y = scrollY; await route(); scrollTo(0, y) } }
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
