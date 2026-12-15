/* 职场日语口语：25 课，每个说法分简单、标准、地道三档；示范对话可跟读、角色扮演；背诵卡间隔复习；学习计时与打卡。 */
'use strict'
const $ = s => document.querySelector(s)
const app = $('#app'), top_ = $('#top')
const KEY = 'speak-v1'
const LV = { 1: '简单', 2: '标准', 3: '地道' }
const ME = '王'

// ---------- 存储 ----------
const BLANK = { lv: 0, cards: {}, done: {}, log: {}, checkin: {}, goal: 20, last: null, hidezh: false, seen: {} }
let S = { ...BLANK }
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) {} }

// ---------- 数据 ----------
let BOOK, AUD
const load = async () => {
  if (!BOOK) BOOK = await fetch('data/book.json').then(r => r.json())
  if (!AUD) AUD = await fetch('audio/index.json').then(r => r.json()).then(a => new Set(a)).catch(() => new Set())
  return BOOK
}
const unitOf = id => BOOK.units.find(u => u.id === id)
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// ---------- 小工具 ----------
const ICON = {
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  home: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h16M9 3v4M15 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
}
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`
function bar(title, sub, back) {
  top_.innerHTML = `<div class="bar">${back ? `<a class="ib" href="${back}" aria-label="返回">${icon('back')}</a>` : `<span class="ib"><img src="icon.svg" width="26" height="26" alt=""></span>`}<h1>${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}</h1><a class="ib" href="#/me" aria-label="学习记录">${icon('cal')}</a>${back ? `<a class="ib" href="#/" aria-label="首页">${icon('home')}</a>` : ''}</div>`
}
let toastT
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200) }
function ring(p, color = 'var(--teal)', size = 26) { const r = 10, c = 2 * Math.PI * r; return `<svg class="ring" style="width:${size}px;height:${size}px" viewBox="0 0 26 26"><circle cx="13" cy="13" r="${r}" fill="none" stroke="var(--line)" stroke-width="3.5"/><circle cx="13" cy="13" r="${r}" fill="none" stroke="${color}" stroke-width="3.5" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 13 13)" stroke-linecap="round"/></svg>` }

// ---------- 音频 ----------
const player = new Audio()
let seq = 0
const say = t => t.replace(/〇〇/g, 'まるまる')
function speak(text, rate = 0.95) {
  return new Promise(res => {
    try {
      const u = new SpeechSynthesisUtterance(say(text)); u.lang = 'ja-JP'; u.rate = rate
      const v = speechSynthesis.getVoices().find(v => /ja/i.test(v.lang)); if (v) u.voice = v
      u.onend = u.onerror = () => res(text.length * 0.17)
      speechSynthesis.cancel(); speechSynthesis.speak(u)
    } catch (e) { res(0) }
  })
}
// 播放一条：有 VOICEVOX 录音就放录音，否则用系统语音。返回时长（秒），供跟读留空
function play1(rel, text) {
  const my = seq
  return new Promise(res => {
    if (AUD.has(rel)) {
      player.src = 'audio/' + rel
      player.onended = () => res(player.duration || 2)
      player.onerror = () => speak(text).then(res)
      player.play().catch(err => { if (err.name !== 'AbortError') { toast('无法播放：请调大音量或关闭静音'); res(0) } })
    } else speak(text).then(res)
  }).then(d => (my === seq ? d : null))
}
function stopAll() { seq++; player.pause(); try { speechSynthesis.cancel() } catch (e) {} document.querySelectorAll('.playing').forEach(x => x.classList.remove('playing')) }
const wait = ms => new Promise(r => setTimeout(r, ms))
let warned = false
function noteTTS() { if (!warned && AUD.size === 0) { warned = true; toast('录音还没生成，暂用手机系统语音') } }

// ---------- 计时与打卡 ----------
const dayKey = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10)
const dayLog = (d = dayKey()) => (S.log[d] = S.log[d] || { sec: 0, items: 0 })
let lastAct = Date.now(), ticks = 0
;['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now() }, { passive: true }))
const studying = () => /^#\/(u|r)\//.test(location.hash) && document.visibilityState === 'visible' && (Date.now() - lastAct < 180e3 || !player.paused)
setInterval(() => {
  if (!studying()) return
  dayLog().sec += 5
  if (++ticks % 3 === 0) save()
  const live = document.querySelector('[data-live]'); if (live) live.textContent = fmtMin(dayLog().sec)
}, 5000)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); else lastAct = Date.now() })
const fmtMin = sec => { const m = Math.floor(sec / 60); return m < 60 ? `${m} 分钟` : `${Math.floor(m / 60)} 小时 ${m % 60} 分` }
function streak() { let n = 0, t = Date.now(); if (!S.checkin[dayKey(t)]) t -= 86400e3; while (S.checkin[dayKey(t)]) { n++; t -= 86400e3 } return n }
const canCheckin = () => { const l = dayLog(); return l.sec >= 60 || l.items > 0 }

// ---------- 背诵卡（间隔复习） ----------
const BOX = [0, 1, 3, 7, 14, 30]
const today = () => Math.floor((Date.now() + 9 * 3600e3) / 86400e3)
const lvList = () => S.lv ? [S.lv] : [1, 2, 3]
function cardsOf(u) { return u.ph.flatMap((p, i) => lvList().map(lv => ({ key: `${u.id}:${i}:${lv}`, u, i, lv, p }))) }
const mastered = c => S.cards[c.key] && S.cards[c.key].box >= 3
function unitProgress(u) { const cs = cardsOf(u); return { m: cs.filter(mastered).length, n: cs.length, done: !!S.done[u.id] } }
function grade(key, v) {
  const s = S.cards[key] || { box: 0, due: 0 }
  s.box = v === 0 ? 0 : v === 1 ? Math.max(1, s.box) : Math.min(BOX.length - 1, s.box + 1)
  s.due = today() + BOX[s.box]; S.cards[key] = s; dayLog().items++; save()
}

// ---------- 路由 ----------
const routes = []
const on = (re, fn) => routes.push([re, fn])
async function route() {
  stopAll()
  app.onclick = null; app.onchange = null
  await load()
  const h = location.hash.slice(1) || '/'
  window.scrollTo(0, 0)
  for (const [re, fn] of routes) { const m = h.match(re); if (m) { try { await fn(...m.slice(1)) } catch (e) { console.error(e); app.innerHTML = `<div class="card">出错了：${esc(e.message)}</div>` } return } }
  location.hash = '#/'
}
addEventListener('hashchange', route)

const lvSeg = () => `<div class="lvbar"><span class="small muted">显示档位</span><div class="seg">${[[0, '全部'], [1, '简单'], [2, '标准'], [3, '地道']].map(([v, t]) => `<button class="${S.lv === v ? 'on' : ''}" data-lv="${v}">${t}</button>`).join('')}</div></div>`
function lvClick(e) { const b = e.target.closest('[data-lv]'); if (b) { S.lv = +b.dataset.lv; save(); route(); return true } }

// ---------- 首页 ----------
on(/^\/$/, async () => {
  bar('职场日语口语', '入职前要背熟的 25 个场景')
  const tl = dayLog(), ck = S.checkin[dayKey()]
  const due = BOOK.units.flatMap(cardsOf).filter(c => S.cards[c.key] && S.cards[c.key].due <= today()).length
  const last = S.last && unitOf(S.last)
  const nextU = BOOK.units.find(u => !S.done[u.id])
  app.innerHTML = `
  <a class="card today" href="#/me">${ring(Math.min(1, tl.sec / 60 / S.goal), 'var(--teal)', 40)}<div class="grow"><b>今天 ${fmtMin(tl.sec)}</b><span class="small muted"> / 目标 ${S.goal} 分钟 · 练了 ${tl.items} 张卡</span><br><span class="small">${ck ? '✅ 今天已打卡' : '今天还没打卡'} · 连续 ${streak()} 天</span></div><span class="small muted">记录 ›</span></a>
  <div class="row" style="margin:4px 0 6px">
    <a class="btn pri grow" href="#/u/${(last && !S.done[last.id] ? last : nextU || BOOK.units[0]).id}">${last && !S.done[last.id] ? '继续：' + esc(last.t) : nextU ? '学下一课：' + esc(nextU.t) : '复习第一课'}</a>
    <a class="btn" href="#/r/all">今日复习 ${due ? `<span class="pill">${due}</span>` : ''}</a>
  </div>
  ${lvSeg()}
  <p class="note" style="margin-top:0">每个说法有三档：<b>简单</b>（先能开口）、<b>标准</b>（职场通用）、<b>地道</b>（更自然、更有礼貌）。可以先只练一档，熟了再往上。</p>
  ${BOOK.parts.map(p => `<div class="part">${esc(p.name)}</div>${p.units.map(id => {
    const u = unitOf(id), g = unitProgress(u), n = BOOK.units.indexOf(u) + 1
    return `<a class="sec" href="#/u/${id}">${ring(g.done ? 1 : g.m / g.n)}<div class="t"><b>${n}. ${esc(u.t)}</b><small class="ja" lang="ja">${esc(u.jt)}</small></div><span class="p">${g.done ? '✓ ' : ''}${g.m}/${g.n}</span></a>`
  }).join('')}`).join('')}
  <p class="note">课程内容为面向半导体工厂 PE 的通用职场日语，公司名、人名均为示例。录音：VOICEVOX:青山龍星、VOICEVOX:玄野武宏、VOICEVOX:冥鳴ひまり。</p>`
  app.onclick = e => lvClick(e)
})

// ---------- 单元页 ----------
const TABS = [['in', '场景'], ['ph', '句型'], ['dl', '对话'], ['fc', '背诵'], ['ng', '易错']]
on(/^\/u\/(u\d\d)(?:\/(in|ph|dl|fc|ng))?$/, async (id, tab = 'in') => {
  const u = unitOf(id); if (!u) { location.hash = '#/'; return }
  const n = BOOK.units.indexOf(u) + 1
  S.last = id; S.seen[id + ':' + tab] = 1; save()
  bar(`${n}. ${u.t}`, u.jt, '#/')
  const tabs = `<div class="tabs">${TABS.map(([k, t]) => `<a class="${tab === k ? 'on' : ''}" href="#/u/${id}/${k}">${t}</a>`).join('')}</div>`
  const nextTab = TABS[TABS.findIndex(t => t[0] === tab) + 1]
  const foot = nextTab ? `<a class="btn pri" style="width:100%;margin-top:14px" href="#/u/${id}/${nextTab[0]}">下一步：${nextTab[1]} ›</a>` : ''
  if (tab === 'in') {
    app.innerHTML = `${tabs}<div class="card"><b>场景</b><p style="margin:4px 0 0">${esc(u.scene)}</p></div><div class="card"><b>要点</b><ul class="pts">${u.pts.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>${foot}`
    return
  }
  if (tab === 'ph') {
    const lvs = lvList()
    app.innerHTML = `${tabs}${lvSeg()}<div class="row"><button class="btn pri" data-act="all">${icon('play')} 连续播放</button><button class="btn" data-act="stop">${icon('stop')} 停止</button></div>
    ${u.ph.map((p, i) => `<div class="ph"><div class="zh">${i + 1}. ${esc(p[0])}</div>${lvs.map(lv => `<div class="lvl" data-rel="${id}/p${i}_${lv}.m4a" data-text="${esc(p[lv])}"><span class="tagl t${lv}">${LV[lv]}</span><span class="jp ja" lang="ja">${esc(p[lv])}</span><button class="ib" data-play aria-label="播放">${icon('play')}</button></div>`).join('')}${p[4] ? `<div class="nt">${esc(p[4])}</div>` : ''}</div>`).join('')}${foot}`
    const rows = [...app.querySelectorAll('.lvl')]
    const playRow = async r => { stopAll(); noteTTS(); r.classList.add('playing'); const d = await play1(r.dataset.rel, r.dataset.text); r.classList.remove('playing'); return d }
    app.onclick = async e => {
      if (lvClick(e)) return
      const b = e.target.closest('[data-play],[data-act]'); if (!b) return
      if (b.dataset.act === 'stop') return stopAll()
      if (b.dataset.act === 'all') { stopAll(); const my = seq; for (const r of rows) { if (my !== seq) return; r.scrollIntoView({ behavior: 'smooth', block: 'center' }); r.classList.add('playing'); noteTTS(); const d = await play1(r.dataset.rel, r.dataset.text); r.classList.remove('playing'); if (d === null || my !== seq) return; await wait(800) } return }
      if (b.hasAttribute('data-play')) playRow(b.closest('.lvl'))
    }
    return
  }
  if (tab === 'dl') {
    const mode = S.dlmode || 'listen'
    app.innerHTML = `${tabs}<p class="small muted" style="margin:0 0 4px">场景：${esc(u.dlgt)}</p>
    <div class="modes">${[['listen', '听全文'], ['shadow', '跟读'], ['role', `扮演${ME}`]].map(([k, t]) => `<button class="btn ${mode === k ? 'on' : ''}" data-mode="${k}">${t}</button>`).join('')}</div>
    <p class="note">${mode === 'listen' ? '点一句单独听，或点「开始」从头播放。' : mode === 'shadow' ? '每句播放后留出同样长的空白，跟着说一遍。' : `轮到${ME}时只显示中文：先自己用日语说出来，再点气泡看答案、听录音。`}</p>
    <div class="row"><button class="btn pri" data-act="start">${icon('play')} 开始</button><button class="btn" data-act="stop">${icon('stop')} 停止</button><label class="small muted" style="margin-left:auto"><input type="checkbox" data-zh ${S.hidezh ? 'checked' : ''}> 隐藏中文</label></div>
    <div class="${S.hidezh ? 'hidezh' : ''}" data-dlg>${u.dlg.map((d, i) => {
      const me = d[0] === ME, hide = mode === 'role' && me
      return `<div class="dl ${me ? 'me' : ''}" data-i="${i}" data-rel="${id}/d${i}.m4a" data-text="${esc(d[1])}"><div class="who ja" lang="ja">${esc(d[0])}</div><div class="bub">${hide ? `<div class="hidden-jp" data-hide>（轮到你：${esc(d[2])}）</div><div class="jp ja" lang="ja" hidden>${esc(d[1])}</div>` : `<div class="jp ja" lang="ja">${esc(d[1])}</div><div class="zh">${esc(d[2])}</div>`}</div></div>`
    }).join('')}</div>${foot}`
    const rows = [...app.querySelectorAll('.dl')]
    const reveal = r => { const h = r.querySelector('[data-hide]'); if (h) { h.remove(); r.querySelector('.jp').hidden = false } }
    app.onchange = e => { if (e.target.matches('[data-zh]')) { S.hidezh = e.target.checked; save(); app.querySelector('[data-dlg]').classList.toggle('hidezh', S.hidezh) } }
    app.onclick = async e => {
      const m = e.target.closest('[data-mode]'); if (m) { S.dlmode = m.dataset.mode; save(); route(); return }
      const b = e.target.closest('[data-act]')
      if (b && b.dataset.act === 'stop') return stopAll()
      if (b && b.dataset.act === 'start') {
        stopAll(); const my = seq; noteTTS()
        for (const r of rows) {
          if (my !== seq) return
          r.scrollIntoView({ behavior: 'smooth', block: 'center' }); r.classList.add('playing')
          const mine = r.classList.contains('me')
          if (mode === 'role' && mine && r.querySelector('[data-hide]')) {
            const est = Math.max(2500, r.dataset.text.length * 230)
            toast('轮到你说'); await wait(est); if (my !== seq) return; reveal(r)
          }
          const d = await play1(r.dataset.rel, r.dataset.text); r.classList.remove('playing')
          if (d === null || my !== seq) return
          await wait(mode === 'shadow' ? Math.max(1200, d * 1000 + 600) : 500)
        }
        S.seen[id + ':dlg-done'] = 1; save(); return
      }
      const r = e.target.closest('.dl'); if (!r) return
      if (r.querySelector('[data-hide]')) { reveal(r); return }
      stopAll(); r.classList.add('playing'); noteTTS(); await play1(r.dataset.rel, r.dataset.text); r.classList.remove('playing')
    }
    return
  }
  if (tab === 'fc') return flash([u], `#/u/${id}/fc`, tabs, nextTab ? `#/u/${id}/${nextTab[0]}` : null)
  if (tab === 'ng') {
    const done = !!S.done[id], nxt = BOOK.units[n]
    app.innerHTML = `${tabs}${u.ng.map((g, i) => `<div class="ngi"><div class="bad ja" lang="ja">✗ ${esc(g[0])}</div><div class="good"><span class="jp ja" lang="ja">✓ ${esc(g[1])}</span>${g[1].startsWith('（') ? '' : `<button class="ib" data-play="${id}/g${i}.m4a" data-text="${esc(g[1])}" aria-label="播放">${icon('play')}</button>`}</div><div class="why">${esc(g[2])}</div></div>`).join('')}
    <button class="btn pri" style="width:100%;margin-top:14px" data-act="done">${done ? '✓ 本课已学完' : '学完本课'}</button>
    ${nxt ? `<a class="btn" style="width:100%;margin-top:8px" href="#/u/${nxt.id}">下一课：${esc(nxt.t)} ›</a>` : ''}`
    app.onclick = async e => {
      const p = e.target.closest('[data-play]'); if (p) { stopAll(); noteTTS(); return play1(p.dataset.play, p.dataset.text) }
      const b = e.target.closest('[data-act="done"]'); if (b) { if (!S.done[id]) { S.done[id] = dayKey(); dayLog().items++; save() } toast('本课已学完'); if (nxt) location.hash = `#/u/${nxt.id}`; else location.hash = '#/' }
    }
  }
})

// ---------- 背诵卡 ----------
function flash(units, back, tabs = '', after = null) {
  const all = units.flatMap(cardsOf)
  const due = all.filter(c => S.cards[c.key] && S.cards[c.key].due <= today())
  const fresh = all.filter(c => !S.cards[c.key])
  const one = units.length === 1
  const queue = one ? [...due, ...fresh] : [...due, ...fresh.slice(0, Math.max(0, 20 - due.length))].slice(0, 40)
  let i = 0, shown = false
  const draw = () => {
    if (!queue.length || i >= queue.length) {
      app.innerHTML = `${tabs}<div class="card"><b>${queue.length ? '这一组背完了。' : '现在没有要背的卡。'}</b><p class="muted small">「记住了」的句子会在 1、3、7、14、30 天后再出现。</p>${one ? lvSeg() : ''}${after ? `<a class="btn pri" href="${after}">下一步 ›</a>` : `<a class="btn pri" href="#/">回首页</a>`}</div>`
      return
    }
    const c = queue[i], p = c.p
    app.innerHTML = `${tabs}${one && i === 0 ? lvSeg() : ''}<p class="small muted">${i + 1} / ${queue.length} · ${one ? '' : esc(c.u.t) + ' · '}<span class="tagl t${c.lv}" style="color:#fff;border-radius:8px;padding:0 6px">${LV[c.lv]}</span></p>
    <div class="flash" data-flip><div class="q">${esc(p[0])}</div>
    ${shown ? `<div class="ans"><div class="j ja" lang="ja">${esc(p[c.lv])}</div>${p[4] ? `<div class="small muted" style="margin-top:6px">${esc(p[4])}</div>` : ''}</div>` : `<p class="muted small" style="margin-top:18px">先用「${LV[c.lv]}」档的日语<b>说出声</b>，再点卡片看答案</p>`}</div>
    ${shown ? `<div class="row" style="justify-content:center;margin-bottom:10px"><button class="btn" data-act="play">${icon('play')} 听录音</button></div><div class="grade"><button class="btn" data-g="0">没说出来</button><button class="btn" data-g="1">说得不全</button><button class="btn pri" data-g="2">说对了</button></div>` : ''}`
  }
  app.onclick = e => {
    if (one && lvClick(e)) return
    if (e.target.closest('[data-act="play"]')) { const c = queue[i]; noteTTS(); return play1(`${c.u.id}/p${c.i}_${c.lv}.m4a`, c.p[c.lv]) }
    const g = e.target.closest('[data-g]')
    if (g) { const c = queue[i], v = +g.dataset.g; grade(c.key, v); if (v === 0) queue.push(c); i++; shown = false; draw(); return }
    if (e.target.closest('[data-flip]') && !shown) { shown = true; draw(); const c = queue[i]; noteTTS(); play1(`${c.u.id}/p${c.i}_${c.lv}.m4a`, c.p[c.lv]) }
  }
  draw()
}
on(/^\/r\/all$/, async () => { bar('今日复习', '到期的卡 + 每天最多 20 张新卡', '#/'); flash(BOOK.units.filter(u => S.done[u.id] || cardsOf(u).some(c => S.cards[c.key])), '#/') })

// ---------- 学习记录 ----------
on(/^\/me$/, async () => {
  bar('学习记录', '学到哪、学了多久、打卡', '#/')
  const tl = dayLog(), ck = S.checkin[dayKey()]
  const days = Object.entries(S.log).filter(([, l]) => l.sec > 0 || l.items > 0)
  const totalSec = days.reduce((a, [, l]) => a + l.sec, 0)
  const doneN = Object.keys(S.done).length, nextU = BOOK.units.find(u => !S.done[u.id])
  const allCards = BOOK.units.flatMap(u => u.ph.flatMap((p, i) => [1, 2, 3].map(lv => `${u.id}:${i}:${lv}`)))
  const m3 = allCards.filter(k => S.cards[k] && S.cards[k].box >= 3).length
  const week = [...Array(7)].map((_, i) => { const t = Date.now() - (6 - i) * 86400e3, k = dayKey(t); return { sec: (S.log[k] || {}).sec || 0, wd: '日一二三四五六'[new Date(t + 9 * 3600e3).getUTCDay()], ck: !!S.checkin[k] } })
  const maxSec = Math.max(S.goal * 60, ...week.map(w => w.sec))
  const endDow = new Date(Date.now() + 9 * 3600e3).getUTCDay(), cells = []
  for (let i = 12 * 7 - 1 + (6 - endDow); i >= 0; i--) { const t = Date.now() - (i - (6 - endDow)) * 86400e3, k = dayKey(t); cells.push({ k, sec: (S.log[k] || {}).sec || 0, ck: !!S.checkin[k], f: i < 6 - endDow }) }
  const lvl = s => s <= 0 ? 0 : s < S.goal * 30 ? 1 : s < S.goal * 60 ? 2 : s < S.goal * 120 ? 3 : 4
  app.innerHTML = `
  <div class="card"><div class="row"><div class="grow"><b style="font-size:17px">今天</b> <span class="small muted">${dayKey()}</span></div>${ck ? '<span class="pill">✅ 已打卡</span>' : ''}</div>
    <div class="stat3"><div><b data-live>${fmtMin(tl.sec)}</b><span>学习时长</span></div><div><b>${tl.items}</b><span>练卡与学完</span></div><div><b>${streak()}</b><span>连续打卡天</span></div></div>
    <div class="meter"><i style="width:${Math.min(100, tl.sec / 60 / S.goal * 100).toFixed(0)}%"></i></div><div class="mrow"><span>每日目标 ${S.goal} 分钟</span><span>${Math.min(100, Math.round(tl.sec / 60 / S.goal * 100))}%</span></div>
    ${ck ? '' : `<button class="btn pri" style="width:100%;margin-top:10px" data-act="checkin" ${canCheckin() ? '' : 'disabled'}>${canCheckin() ? '今日打卡' : '先练一会儿再来打卡（至少 1 分钟或 1 张卡）'}</button>`}</div>
  <div class="card"><b style="font-size:17px">学到哪了</b>
    <p style="margin:6px 0">${nextU ? `下一课：<a href="#/u/${nextU.id}">${BOOK.units.indexOf(nextU) + 1}. ${esc(nextU.t)}</a>` : '25 课全部学完了，接下来每天复习即可。'}</p>
    <div class="meter"><i style="width:${(100 * doneN / BOOK.units.length).toFixed(0)}%"></i></div><div class="mrow"><span>学完 ${doneN} / ${BOOK.units.length} 课</span><span>${Math.round(100 * doneN / BOOK.units.length)}%</span></div>
    <div class="units">${BOOK.units.map((u, k) => { const done = (u.ph.length * 3), got = u.ph.flatMap((p, i) => [1, 2, 3].map(lv => `${u.id}:${i}:${lv}`)).filter(x => S.cards[x] && S.cards[x].box >= 3).length; return `<a href="#/u/${u.id}" class="${S.done[u.id] ? 'full' : got ? 'part' : ''} ${nextU && nextU.id === u.id ? 'cur' : ''}"><span>${k + 1}. ${esc(u.t)}</span><i style="width:${(100 * got / done).toFixed(0)}%"></i><em>${S.done[u.id] ? '✓ ' : ''}${got}/${done}</em></a>` }).join('')}</div>
    <p class="note">右边是该课已背熟的句子数（三档合计 24 句）。</p></div>
  <div class="card"><b style="font-size:17px">累计</b>
    <div class="stat3"><div><b>${fmtMin(totalSec)}</b><span>总学习时长</span></div><div><b>${days.length}</b><span>学习天数</span></div><div><b>${Object.keys(S.checkin).length}</b><span>打卡天数</span></div></div>
    <div class="small muted">已背熟 ${m3} / ${allCards.length} 句</div></div>
  <div class="card"><b style="font-size:17px">最近 7 天</b>
    <div class="week">${week.map(w => `<div><i style="height:${(100 * w.sec / maxSec).toFixed(0)}%" class="${w.sec >= S.goal * 60 ? 'hit' : ''}"></i><b>${Math.round(w.sec / 60)}</b><span>${w.wd}${w.ck ? '✓' : ''}</span></div>`).join('')}<hr style="bottom:calc(34px + 116px * ${(S.goal * 60 / maxSec).toFixed(3)})"></div>
    <p class="note">柱子是每天的学习分钟数，虚线是每日目标，✓ 表示已打卡。</p></div>
  <div class="card"><b style="font-size:17px">打卡日历</b> <span class="small muted">最近 12 周</span>
    <div class="cal">${cells.map(x => `<i class="l${x.f ? 'f' : lvl(x.sec)} ${x.ck ? 'ck' : ''} ${x.k === dayKey() ? 'td' : ''}" title="${x.k}"></i>`).join('')}</div>
    <div class="mrow"><span>颜色越深学得越久，带圆点的是打卡日</span></div></div>
  <div class="card"><b style="font-size:17px">设置</b>
    <div class="row" style="margin-top:8px"><span class="grow">每日目标</span><div class="seg">${[10, 20, 30, 45, 60].map(m => `<button class="${S.goal === m ? 'on' : ''}" data-goal="${m}">${m}</button>`).join('')}</div><span class="small muted">分钟</span></div>
    <p class="note">只在打开课程或复习时计时；播放录音时也算。切到后台或 3 分钟没有操作会自动暂停。</p>
    <p class="note">记录只保存在这台手机的浏览器里。换手机或清除 Safari 网站数据前，先导出备份。</p>
    <div class="row"><button class="btn" data-act="export">导出备份</button><label class="btn">导入备份<input type="file" accept="application/json" hidden data-import></label></div></div>`
  app.onclick = e => {
    const b = e.target.closest('[data-act],[data-goal]'); if (!b) return
    if (b.dataset.goal) { S.goal = +b.dataset.goal; save(); route(); return }
    if (b.dataset.act === 'checkin' && canCheckin()) { S.checkin[dayKey()] = Date.now(); save(); toast(`打卡成功，连续 ${streak()} 天`); route() }
    if (b.dataset.act === 'export') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'speak', at: new Date().toISOString(), data: S })], { type: 'application/json' })); a.download = `职场口语备份-${dayKey()}.json`; a.click() }
  }
  app.querySelector('[data-import]').onchange = async e => {
    const f = e.target.files[0]; if (!f) return
    try { const j = JSON.parse(await f.text()); if (j.app !== 'speak' || !j.data) throw Error('不是职场口语的备份文件'); if (!confirm(`用 ${j.at.slice(0, 10)} 的备份覆盖现在的记录？`)) return; S = { ...BLANK, ...j.data }; save(); toast('已导入'); route() } catch (err) { toast('导入失败：' + err.message) }
  }
})

route()
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {})
