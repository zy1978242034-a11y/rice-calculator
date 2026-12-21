import { Stage } from './stage.js'
import { Game, COST } from './game.js'
import { CASES, randomCase } from './cases.js'
import { PROC, SITES, CAUSES, FAULT, mean, unif, siteInterp, limits } from './sim.js'
import { PROCTX, VISIT, PARAM, KNOB, TWEAK, PARTS, FTX, ALARM } from './text.js'
import { STEPS, ALL, CHAPTERS, LAYER, EXTRA, SHORT, TH_OF } from './theory.js'
import { $, b, P, Pa, Pt, H2, plain, esc, sgn, spk } from './ui.js'
import { pages, D, caseNo } from './pages.js'
import { LABS } from './lab.js'
import { loadAudio, clip, play, stop as hushA, playing, plainJa } from './audio.js'
import { trend, waferMap } from './chart.js'
import { ramp } from './kit.js'
import { UNIT_COLOR } from './world.js'
import { store } from './store.js'
import { sample, compose, SEC, PHRASE, UN } from './report.js'
import { L, t, tx, lang, setLang, LANGS, HTML_LANG, money, mins, lotsN, UI } from './i18n.js'
const body = $('#body'), wide = () => innerWidth >= 900
const S = { page: 'home', tab: 'path', ref: 'atlas', q: null, at: null, g: null, lot: null, show: null, met: 'avg', par: null, in3: null, first: null, marks: {}, mon: {}, ins: {}, knob: {}, part: -1, tool: null, th: null, thv: 'sec', all: false, sheet: 1, rl: 'ja', term: null }
let st
const HM = h => `${Math.floor(h + 1e-6)}:${String(Math.floor((h % 1) * 60 + 1e-6)).padStart(2, '0')}`, un = u => L(UN(S.g.def.proc, u))
function toast(s, ms = 2400) { const e = $('#toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms) }
const hush = () => $('#toast').classList.remove('on')

// ───── 面板 ─────
const LV = [0, 0.5, 0.86]
function sheet(l) { S.sheet = l; S.up = false; const H = innerHeight, nav = 58, px = wide() ? 0 : l === 0 ? 92 : Math.round((H - nav) * LV[l]); $('#sheet').style.height = px + 'px'; const inset = wide() ? 0 : px + nav; st.setInset(l === 2 && !wide() ? Math.round(H * 0.5) : inset, wide() ? 440 : 0); clearTimeout(S.pz); if (l === 2 && !wide()) S.pz = setTimeout(() => { st.paused = true }, 700); else st.paused = false; $('#pins').hidden = l === 2 && !wide(); $('#joy').style.bottom = inset + 24 + 'px'; $('#cap').style.bottom = (wide() ? 20 : (l === 2 ? -200 : inset + 10)) + 'px'; setTimeout(draw, 20) }
{ const g = $('#grab'); let y0 = null, h0; g.addEventListener('pointerdown', e => { y0 = e.clientY; h0 = $('#sheet').offsetHeight; g.setPointerCapture(e.pointerId); $('#sheet').style.transition = 'none' }); g.addEventListener('pointermove', e => { if (y0 !== null) $('#sheet').style.height = Math.max(80, Math.min(innerHeight * 0.88, h0 + y0 - e.clientY)) + 'px' })
  const end = e => { if (y0 === null) return; const d = y0 - e.clientY; y0 = null; $('#sheet').style.transition = ''; if (Math.abs(d) < 8) return sheet(S.sheet === 1 ? 2 : 1); const f = $('#sheet').offsetHeight / (innerHeight - 58); sheet(f < 0.3 ? 0 : f < 0.68 ? 1 : 2) }; g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end) }

// ───── 导航 ─────
const TABS = { home: ['path', 'theory', 'tour', 'duty', 'ref'], game: ['now', 'spc', 'par', 'inv', 'end'], done: ['rev', 'spc', 'rep'] }
const ICON = { path: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4M18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4M8 17h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7', ref: 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.6-.9 3.4 15-3.6.9z', duty: 'M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6M10 19a2 2 0 0 0 4 0', theory: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13', tour: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', terms: 'M5 4h14v16H5zM9 9h6M9 13h6', log: 'M5 20V11M12 20V5M19 20v-6', now: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v5M12 16v.5', spc: 'M3 16l5-6 4 4 5-8 4 5M3 20h18', par: 'M4 6h16M4 12h16M4 18h16M8 4v4M15 10v4M10 16v4', inv: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12M15 15l5 5', end: 'M5 12l5 5 9-10', rev: 'M4 12a8 8 0 1 1 3 6M4 19v-5h5', rep: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3' }
function tabs() { $('#tabs').innerHTML = TABS[S.page].map(k => `<button data-a="tab" data-v="${k}" class="${k === S.tab ? 'on' : ''}" ${k === S.tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg><span>${t('t_' + k)}</span></button>`).join('') }
function render(keep) { const y = body.scrollTop; document.documentElement.lang = HTML_LANG[lang()]; document.title = t('title'); $('#grab').setAttribute('aria-label', t('grab')); tabs(); hud(); body.innerHTML = VIEW[S.page + '.' + S.tab](); body.scrollTop = keep ? y : 0; if (S.page === 'game') saveRun(); draw() }
const langSel = () => `<select class="chip" id="lang" aria-label="${t('lang')}">${LANGS.map(([k, n]) => `<option value="${k}" ${k === lang() ? 'selected' : ''}>${n}</option>`).join('')}</select>`
const back = () => S.page === 'home' && (S.tool || S.th || S.at || st.mode === 'walk')
function hud() {
  const g = S.g
  if (S.page === 'home') $('#hud').innerHTML = `${back() ? `<button class="chip" data-a="out">‹ ${t(S.th ? 'thIndex' : 'back_all')}</button>` : ''}<span class="sp"></span>${langSel()}`
  else $('#hud').innerHTML = `<button class="chip" data-a="quit">‹ ${t(S.page === 'done' ? 'home' : 'quit')}</button><div class="chip stats"><span>${HM(g.hours)}<small>${t('elapsed')}</small></span><span>${money(g.cost)}<small>${t('spent')}</small></span><span class="${g.risk ? 'r' : ''}">${lotsN(g.risk)}<small>${t('hurt')}</small></span></div>`
  $('#tools').innerHTML = S.page === 'home' ? (S.th && canTool(S.th) ? `<div class="sw">${['sec', 'tool'].map(k => `<button data-a="thv" data-v="${k}" class="${S.thv === k ? 'on' : ''}">${t(k === 'sec' ? 'vSec' : 'vTool')}</button>`).join('')}</div>` : back() || S.tab === 'theory' || S.q ? '' : `<button class="chip" data-a="walk">${t('walk')}</button>`) : `${langSel()}<button class="chip" data-a="io">${t(st.mode === 'in' ? 'outside' : 'inside')}</button>`
}
const dots = () => { const g = S.g; return `<div class="seg">${g.p.units.map((u, i) => `<button data-a="show" data-v="${u}" class="${S.show.has(u) ? 'on' : ''}" aria-pressed="${S.show.has(u)}"><i class="s${i}" style="background:${S.show.has(u) ? '#fff' : UNIT_COLOR[u]}"></i>${/^[ABC]$/.test(u) ? u : un(u)}</button>`).join('')}</div>` }
const cost = ([m, y]) => `<small>${mins(m)} · ${money(y)}</small>`, canTool = id => STEPS.some(s => s.id === id && s.sec)
const nameOf = k => (PROCTX[k] || VISIT[k] || EXTRA[k]).name, codeOf = k => (PROCTX[k] || VISIT[k] || EXTRA[k]).tool
const TOUR = ['wet', 'ox', 'cvd', 'litho', 'etch', 'implant', 'rtp', 'cmp', 'pvd', 'metro']

const VIEW = {
  'home.theory': () => S.th ? thPage(D(S.th)) : thIndex(),
  'home.tour': () => S.tool ? toolPage(S.tool) : `<h1>${t('toolsH')}<small>${t('tools2')}</small></h1><div class="list">${TOUR.map((k, i) => `<button class="row" data-a="tool" data-v="${k}"><span class="no">${i + 1}</span><div><strong>${L(nameOf(k))}</strong><small>${codeOf(k)}</small></div>${PROC[k] ? `<span class="tag">${t('tune')}</span>` : ''}</button>`).join('')}</div><p class="muted">${t('ctl')}</p>`,
  'game.now': () => { const g = S.g, al = g.lots[g.L.alarmLot]; return `<h1>${L(g.def.title)}<small>${L(PROCTX[g.def.proc].name)} · ${PROCTX[g.def.proc].tool}</small></h1>
    ${g.def.brief.map(q => `<div class="box"><p class="who">${L(q[0])}${spk(q.t3[0], true)}</p>${P(q.t3)}</div>`).join('')}<div class="box warn"><p><strong>${al.id} · ${un(al.unit)}</strong></p>${P(ALARM[g.L.alarm])}</div>
    ${H2('stopH', t('stop2', { c: money(COST.stop) }))}<div class="list">${g.p.units.map(u => { const s = g.L.stopped.has(u); return `<button class="row" data-a="stop" data-v="${u}" aria-pressed="${s}"><div><strong>${un(u)}</strong><small>${t(s ? 'tapRun' : 'tapStop')}</small></div><span class="tag ${s ? 'off' : 'ok'}">${t(s ? 'stopped' : 'running')}</span></button>` }).join('')}<button class="row" data-a="metro2" aria-pressed="${g.L.metro2}"><div><strong>${t('meter')}</strong><small>${g.L.metro2 ? t('toM1') : t('toM2', { c: money(COST.metro2) })}</small></div><span class="tag">METRO-${g.L.metro2 ? 2 : 1}</span></button></div>
    ${H2('hist')}${S.ev ? `<div class="box tl">${[...g.def.events].sort((a, c) => a.t - c.t).map(e => `<div><span>${t('ago', { h: (g.t0 - e.t).toFixed(1) })}</span><p>${L(e.t3)}</p></div>`).join('')}</div>` : `<button class="btn sec" data-a="events">${t('open')}</button>`}
    <button class="btn sec" data-a="hint">${t('hint')}<small>${t('hint2')}</small></button>${feed(x => x.k === 'hint')}` },
  'game.spc': () => spcPage(), 'done.spc': () => spcPage(),
  'game.par': () => { const g = S.g, Q = PARAM[g.def.proc]; if (S.par) { const p = Q[S.par]; return `<button class="link" data-a="par" data-v="">‹ ${t('backList')}</button><h1>${L(p)}</h1>${dots()}<div class="plot"><canvas id="c1"></canvas></div><p class="muted">${p[4] !== undefined ? t('setline') : ''}${t('axis')}</p><table class="cmp"><tr><th></th><th>${t('early')}</th><th>${t('late')}</th><th>${t('chg')}</th></tr>${g.p.units.map(u => { const l = g.lots.filter(x => x.unit === u), a = mean(l.slice(0, 6).map(x => x.log[S.par])), z = mean(l.slice(-2).map(x => x.log[S.par])); return `<tr><td>${un(u)}</td><td>${a.toFixed(p[3])}</td><td>${z.toFixed(p[3])}</td><td>${sgn(z - a, p[3])}</td></tr>` }).join('')}</table><p class="muted">${p[2]}</p>` }
    return `<h1>${t('t_par')}<small>${t('par2')}</small></h1><div class="pars">${Object.entries(Q).map(([k, p]) => `<button class="par" data-a="par" data-v="${k}"><div>${L(p)}${p[4] !== undefined ? `<small>${t('setv')} ${p[4]} ${p[2]}</small>` : ''}</div>${g.acts.some(a => a.k === 'view' && a.v === k) ? `<span class="seen">${t('seen')}</span>` : ''}<em>›</em></button>`).join('')}</div>` },
  'game.inv': () => { const g = S.g, Q = PARTS[g.def.proc], m = S.mon, i = S.ins, tw = ['', ...Object.keys(g.p.tweak)]; m.unit ||= g.p.units[0]; m.tweak ||= ''; m.tool ||= 1; i.unit ||= g.p.units[0]; i.part ||= Object.keys(Q)[0]
    return `<h1>${t('t_inv')}<small>${t('inv2')}</small></h1><div class="card"><h3>${t('stdH')}</h3><p class="muted">${t('std2')}</p><button class="btn sec" data-a="std">${t('doMeas')}${cost(COST.std)}</button></div>
    <div class="card"><h3>${t('monH')}</h3><p class="muted">${t('mon2')}</p>${sel('unit', 'mon.unit', g.p.units.map(u => [u, un(u)]), m.unit)}${sel('cond', 'mon.tweak', tw.map(q => [q, L(TWEAK[q])]), m.tweak)}${sel('meterS', 'mon.tool', [[1, 'METRO-1'], [2, 'METRO-2']], m.tool)}<button class="btn sec" data-a="mon">${t('run')}${cost(COST.mon)}</button></div>
    <div class="card"><h3>${t('insH')}</h3><p class="muted">${t('ins2')}</p>${sel('unit', 'ins.unit', g.p.units.map(u => [u, un(u)]), i.unit)}${sel('item', 'ins.part', Object.entries(Q).map(([k, p]) => [k, L(p)]), i.part)}<button class="btn sec" data-a="insp">${t(g.L.stopped.has(i.unit) ? 'insp' : 'inspStop')}${cost([Q[i.part][2], Q[i.part][3]])}</button></div>
    ${H2('results')}${feed(x => x.k !== 'hint') || `<p class="muted">${t('nores')}</p>`}` },
  'game.end': () => { const g = S.g, pk = picks(), need = !pk.length ? 'need1' : pk.some(p => !p.unit) ? 'need2' : !S.first ? 'need3' : ''; return `<h1>${t('t_end')}<small>${t('end2')}</small></h1><div class="list">${CAUSES[g.def.proc].map(c => { const m = S.marks[c]; return `<div class="sus ${m ? (m.no ? 'out' : 'yes') : ''}"><strong>${L(FTX[c].n)}</strong><div class="act"><button data-a="mark" data-v="${c}|no" aria-pressed="${!!(m && m.no)}">${t('notIt')}</button><button data-a="mark" data-v="${c}|yes" aria-pressed="${!!(m && !m.no)}">${t('isIt')}</button></div>${m && !m.no ? `<div class="seg">${[...g.p.units, '*'].map(u => `<button data-a="punit" data-v="${c}|${u}" class="${m.unit === u ? 'on' : ''}">${u === '*' ? t('whole') : un(u)}</button>`).join('')}</div>` : ''}</div>` }).join('')}</div>
    ${H2('firstH', t('first2'))}<select data-s="first" aria-label="${t('firstH')}"><option value="">${t('choose')}</option>${g.lots.map(l => `<option value="${l.i}" ${S.first === l ? 'selected' : ''}>${l.id} · ${un(l.unit)} · ${l.avg.toFixed(g.p.dec)} nm</option>`).join('')}</select>
    <button class="btn" data-a="finish" ${need ? 'disabled' : ''}>${t('go')}<small>${t(need || 'final')}</small></button>${PG.facts()}` },
  'done.rev': () => { const g = S.g, d = g.done, M = { cause: 40, unit: 10, hold: 15, scope: 15, ev: 10, eff: 10 }
    return `<div class="grade"><b>${d.grade}</b><div><strong>${d.total} ${t('pts')}</strong><p class="muted">${t('elapsed')} ${HM(d.hours)} · ${t('spent')} ${money(d.cost)} · ${t('hurt')} ${lotsN(d.risk)}</p></div></div><div class="box ${d.solved ? 'good' : 'warn'}">${Pt(d.fs[0].id === 'none' ? (d.solved ? 'fixedN' : 'missN') : d.solved ? 'fixed' : d.ok.some(Boolean) ? 'half' : 'miss')}</div>${H2('ba', t('ba2'))}<div class="plot"><canvas id="c1"></canvas></div>
    ${d.fs.map((f, i) => `<h2>${t('trueC')}<small>${FAULT[f.id].all ? t('whole') : un(f.unit)}${d.ok[i] ? ' · ' + t('youOk') : ''}</small></h2><p class="lead">${L(FTX[f.id].n)}</p>${Pa(FTX[f.id].why)}${H2('evH')}${d.evs[i].map(e => `<div class="chk ${e.got ? 'y' : 'n'}"><i>${e.got ? '✓' : '–'}</i><p>${L(e.t3)}</p></div>`).join('')}<p class="muted">${t('ev2')}</p>${H2('fixH')}${Pa(FTX[f.id].fix)}${H2('prevH')}${Pa(FTX[f.id].prev)}<button class="link" data-a="atlas" data-v="${f.id}">${t('atlasH')} ›</button>`).join('')}
    ${H2('scoreH')}<table>${Object.keys(M).map(k => `<tr><td>${L(UI.sc[k])}${k === 'scope' ? `<br><span class="muted">${t('scopeN', { a: d.first.id, b: d.firstLot ? d.firstLot.id : '—' })}</span>` : ''}</td><td>${d.S[k]} / ${M[k]}</td></tr>`).join('')}${d.S.hint ? `<tr><td>${L(UI.sc.hint)}</td><td>${d.S.hint}</td></tr>` : ''}</table>
    <button class="btn" data-a="tab" data-v="rep">${t('toRep')}</button><button class="btn sec" data-a="again">${t('again')}</button>${thLink(TH_OF[g.def.proc])}` },
  'done.rep': () => { const g = S.g, v = S.rep, sm = sample(g, S.rl), hl = HTML_LANG[S.rl]; return `<h1>${t('repH')}<small>${t('rep2')}</small></h1><label class="f">${t('repL')}<select data-s="rl">${LANGS.map(([k, n]) => `<option value="${k}" ${k === S.rl ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${SEC.map((s, i) => `<label class="f" for="r${i}">${L(s)}</label><textarea id="r${i}" data-r="${i}" lang="${hl}">${esc(v[i] || '')}</textarea><details ${S.po.has(i) ? 'open' : ''} data-i="${i}"><summary>${t('phr')}</summary><div class="seg col" lang="${hl}">${PHRASE[i].map((p, k) => `<button data-a="phr" data-v="${i}|${k}">${L(p, S.rl)}</button>`).join('')}</div></details><button class="link" data-a="smp" data-v="${i}">${t(S.sm.has(i) ? 'hideS' : 'smp')}</button>${S.sm.has(i) ? `<div class="box" lang="${hl}">${sm[i].split('\n').map(x => `<p>${x}</p>`).join('')}</div>` : ''}`).join('')}${PG.checkHtml(v)}<button class="btn" data-a="copy">${t('copy')}</button><p class="muted">${t('rep3')}</p>` }
}
const sel = (k, s, o, v) => `<label class="f">${t(k)}<select data-s="${s}">${o.map(([a, n]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`
const PG = pages({ S, nameOf, SHORT, limits, runDef, render: k => render(k), start: v => A.start(v), random: () => A.random(), openTh: v => openTh(v), openTool: v => openTool(v), world: () => { cap(''); if (st.mode !== 'over') st.home(); pinsWorld() }, sheetUp: () => { if (!wide()) sheet(2) }, sheetHalf: () => { if (!wide()) sheet(1) }, showFault, toLab: () => A.toLab() })
Object.assign(VIEW, PG.V)
const picks = () => Object.entries(S.marks).filter(([, m]) => !m.no).map(([id, m]) => ({ id, unit: m.unit }))
const thLink = id => `<button class="btn sec" data-a="th" data-v="${id}">${t('toTheory')}<small>${L(D(id).n)}</small></button>`

// ───── 理论 ─────
function thIndex() {
  const m = store.get(), li = (x, i) => { const k = m.know[x.id]; return `<button class="row" data-a="th" data-v="${x.id}">${i === null ? '' : `<span class="no">${i + 1}</span>`}<div><strong>${L(x.n)}</strong><small>${L(x.one)}</small></div>${k === 1 ? `<span class="seen">✓ ${t('mastered')}</span>` : k === 0 ? `<span class="seen no2">${t('again2')}</span>` : m.read[x.id] ? `<span class="seen dim">${t('read')}</span>` : ''}</button>` }
  return `<h1>${t('thH')}<small>${t('th2')}</small></h1><button class="btn sec" data-a="playAll">${t(S.all ? 'stopAll' : 'playAll')}</button>${CHAPTERS.map(([c, a]) => `${H2(c)}<div class="list">${a.map((x, i) => li(x, c === 'ch1' ? i : null)).join('')}</div>`).join('')}`
}
const partsOf = x => [x.n, x.one, x.what, x.why, ...x.how, x.pe], clipsOf = x => partsOf(x).map(a => clip(a[0])).filter(Boolean), dc = a => ` data-c="${clip(a[0]) || ''}"`
function thPage(x) {
  const i = ALL.indexOf(x), si = STEPS.indexOf(x), nx = ALL[i + 1], pv = ALL[i - 1], kase = x.case && CASES.find(c => c.id === x.case), k = store.get().know[x.id], ch = CHAPTERS.find(c => c[1].includes(x))[0]
  return `<h1><span class="step">${t(ch)}${si >= 0 ? ` · ${si + 1} / ${STEPS.length}` : ''}</span><span${dc(x.n)}>${L(x.n)}</span><small${dc(x.one)}>${L(x.one)}</small></h1><div class="acts">${clipsOf(x).length ? `<button data-a="listen">${t(playing() ? 'stopA' : 'listen')}</button>` : ''}${x.sec ? `<button data-a="replay">${t('replay')}</button>` : ''}${LABS[x.id] ? `<button data-a="toLab">${t('s_lab')}</button>` : ''}</div>
  ${H2('s_what')}<div${dc(x.what)}>${Pa(x.what)}</div>${H2('s_why')}<div${dc(x.why)}>${Pa(x.why)}</div>${H2('s_how')}<ol class="steps">${x.how.map(h => `<li${dc(h)}>${b(L(h))}${spk(h[0])}</li>`).join('')}</ol>${x.law ? `${H2('s_law')}<div class="law">${x.law[0]}<small>${L(x.law[1])}</small></div>` : ''}${PG.labHtml(x.id)}
  ${H2(x.key ? 's_key' : 's_knob')}<dl class="kn2">${x.knob.map(k => `<dt>${L(k[0])}</dt><dd>${L(k[1])}</dd>`).join('')}</dl>${H2('s_ng')}<ul class="ng">${x.ng.map(n => `<li>${L(n)}</li>`).join('')}</ul>${x.meas ? `${H2('s_meas')}${P(x.meas)}` : ''}
  ${H2('s_pe')}<div class="box good"${dc(x.pe)}>${Pa(x.pe)}</div>${H2('s_q')}<div class="box"><p>${L(x.q)}${spk(x.q[0])}</p><details><summary>${t('answer')}</summary><p>${L(x.a)}${spk(x.a[0])}</p></details><p class="muted">${t('knowQ')}</p><div class="two kq"><button data-a="know" data-v="0" class="${k === 0 ? 'on' : ''}">${t('knowN')}</button><button data-a="know" data-v="1" class="${k === 1 ? 'on' : ''}">${t('knowY')}</button></div></div>
  ${x.tool ? `<button class="btn sec" data-a="tool" data-v="${x.tool}">${t('toTool')}<small>${L(nameOf(x.tool))}</small></button>` : ''}${kase ? `<button class="btn sec" data-a="start" data-v="${kase.id}">${t('doCase')}<small>${caseNo(kase.id)}. ${L(kase.title)}</small></button>` : ''}
  <div class="two">${pv ? `<button class="btn sec" data-a="th" data-v="${pv.id}">‹ ${t('prev')}<small>${L(pv.n)}</small></button>` : '<span></span>'}${nx ? `<button class="btn" data-a="th" data-v="${nx.id}">${t('next')} ›<small>${L(nx.n)}</small></button>` : ''}</div>${x.sec ? `<p class="muted">${t('secNote')}</p>` : ''}`
}
const cap = (s, sub) => { if (S.sub && !sub) return; const e = $('#cap'); e.lang = sub ? 'ja' : ''; if (e.textContent !== (s || '')) e.textContent = s || ''; e.hidden = !s }
function secPins() { const o = st.ins.section; if (o && st.cur === o && st.mode === 'in') st.setPins(o.pins.map(p => ({ p: p.p, t: L(LAYER[p.key]), cls: 'lbl' }))) }
const CAPS = {}; for (const x of STEPS) for (const [s, c] of x.sec || []) CAPS[x.id + s] = c
function showSec(x, states) { const o = st.inside('section'); o.onState = s => { S.capK = x.id + s; cap(L(CAPS[S.capK])); secPins() }; o.play(states || x.sec.map(q => q[0])); if (x.sec.length === 1) o.fx = 'none' }
function thView() { // 理论页上方的 3D
  const x = D(S.th); cap(''); S.fl = 0
  if (x.sec && S.thv === 'sec') return showSec(x)
  const v = x.sec ? x.tool : x.view; if (!v || v === 'over') { st.home(); pinsWorld(); return }
  const o = st.inside(v); S.part = -1; toolPins(o); if (PROC[o.id]) { o.set(PROC[o.id].base()); flat3(o.id) }
}
setInterval(() => { // 有分阶段动作的场景：底部说明跟着走；总览页依次点亮各道工序
  if (!st || !S.th || document.hidden) return; const x = D(S.th), o = st.cur
  if (st.mode === 'in' && o && o.caps && x.view === o.id) cap(L(o.caps[o.phase]))
  else if (x.id === 'flow' && st.mode === 'over') { S.fl = (S.fl || 0) + 1; const i = Math.floor(S.fl / 5) % TOUR.length; st.pins.forEach((p, j) => p.b.classList.toggle('hot', j === i)); cap(`${i + 1}. ${L(nameOf(TOUR[i]))}`) }
}, 260)
function showFault(p, id, g, pin) { cap(''); const o = st.inside(p); o.set(g.s); show3(p, g.maps, g.range); st.setPins(o.pins.map((q, i) => ({ p: q.p, t: i + 1, cls: 'num' + (i === pin ? ' on' : ''), label: L(q.n), tap: notePin(q) }))) }
const flat3 = k => { const q = PROC[k], s = q.base(); show3(k, (q.batch ? [0, 1, 2] : [1]).map(n => SITES.map(([r, a]) => q.value(s, r, a, n))), q.target * 0.1) }
function playAll() { // 11 步连续播放
  S.all = true; const o = st.inside('section'); const seq = []; for (const x of STEPS.slice(0, -1)) (x.sec || []).forEach(([s], i) => { if ((i || x === STEPS[0]) && !(x.id === 'sti' && s === 'bare')) seq.push([x, s]) })
  const put = ([x, s]) => { S.capK = x.id + s; cap(`${L(x.n)} · ${L(CAPS[S.capK])}`); secPins() }; let n = 0; o.onState = () => { put(seq[Math.min(n++, seq.length - 1)]) }; o.play(seq.map(q => q[1]), 2.5); o.queue.at(-1).cb = () => { S.all = false; if (S.tab === 'theory' && !S.th) render(true) }
}

// ───── 设备 ─────
function toolPage(k) {
  const x = PROCTX[k] || VISIT[k], th = D(TH_OF[k]), o = st.cur, q = PROC[k]
  return `<h1>${L(nameOf(k))}<small>${codeOf(k)}</small></h1>${P(x ? x.about : th.what)}${x ? `<div class="law">${x.law[0]}<small>${L(x.lawNote)}</small></div>${P(x.rule)}` : P(th.why)}
  ${H2('parts', t('parts2'))}<div class="parts">${o.pins.map((p, i) => `<button data-a="part" data-v="${i}" class="${S.part === i ? 'on' : ''}" aria-expanded="${S.part === i}"><i>${i + 1}</i><span>${L(p.n)}</span></button>${S.part === i ? `<div class="pd">${P(p.d)}</div>` : ''}`).join('')}</div>
  ${q ? `${H2('recipe', t('recipe2'))}<div class="box" id="kres"></div>${Object.entries(q.knobs).map(([n, [lo, hi, sp]]) => `<div class="kn"><span>${L(KNOB[n])}</span><b id="kv-${n}"></b></div><input type="range" data-k="${n}" min="${lo}" max="${hi}" step="${sp}" value="${knobVal(k, n)}" aria-label="${L(KNOB[n])}">`).join('')}<button class="btn sec" data-a="kreset">${t('reset')}</button>` : ''}${thLink(TH_OF[k])}`
}
const knobVal = (k, q) => (S.knob[k] || {})[q] ?? (q === 'T' ? 0 : PROC[k].base()[q])
function applyKnob(k) {
  const q = PROC[k], s = q.base(); for (const n in q.knobs) { const v = +knobVal(k, n); if (n === 'T') { for (const m of k === 'ox' ? ['Tt', 'Tc', 'Tb'] : ['Tin', 'Tout']) s[m] += v } else s[n] = v; const e = $('#kv-' + n); if (e) e.textContent = (n === 'T' && v > 0 ? '+' : '') + (n === 'ring' ? Math.round(v * 100) + ' %' : `${+v.toFixed(2)} ${q.knobs[n][3]}`) }
  const maps = (q.batch ? [0, 1, 2] : [1]).map(n => SITES.map(([r, a]) => q.value(s, r, a, n))); st.cur.set(s); show3(k, maps, q.target * 0.1); const av = mean(maps.flat()), e = $('#kres')
  if (e) e.innerHTML = `<div class="tri"><div><span>${L(PROCTX[k].metric)}</span><strong>${av.toFixed(q.dec)}<small>nm</small></strong></div><div><span>${t('off')}</span><strong>${sgn((av / q.target - 1) * 100, 1)}<small>%</small></strong></div><div><span>${t('unif')}</span><strong>${unif(maps[q.batch ? 1 : 0]).toFixed(2)}<small>%</small></strong></div></div>`
}
function show3(k, maps, range) { const o = st.cur, T = PROC[k].target; if (!o || o.id !== k) return; if (o.setSlots) { const m = [...maps].reverse().map(mean); o.setSlots(u => { const x = u * 2, i = Math.min(1, Math.floor(x)); return ramp((m[i] * (1 - x + i) + m[i + 1] * (x - i) - T) / range) }) } else if (o.wafer) { const f = siteInterp(maps[0]); o.wafer.set((r, a) => (f(r, a) - T) / range) } }
const rng3 = g => g.lim.s * 6

function spcPage() {
  const g = S.g, l = S.lot, live = !g.done, ps = UI.pos
  return `<h1>${t('t_spc')}<small>${t('spc2')}</small></h1><div class="seg">${['avg', 'u'].map(k => `<button data-a="met" data-v="${k}" class="${S.met === k ? 'on' : ''}">${t(k === 'avg' ? 'meanV' : g.p.batch ? 'tcb' : 'unif')}</button>`).join('')}</div>${dots()}<div class="plot"><canvas id="c1"></canvas></div><p class="muted">${t('legend')}${live ? t('legend2') : ''}</p>
  <div class="box"><div class="lotc">${g.p.batch ? '' : '<canvas id="wm"></canvas>'}<div><span class="muted">${l.id} · ${un(l.unit)} · METRO-${l.tool}</span><div class="big">${l.avg.toFixed(g.p.dec)}<small>nm</small></div><span class="muted">${t(g.p.batch ? 'tcb' : 'unif')} ±${l.u.toFixed(2)} %</span></div></div>${g.p.batch ? `<div class="maps">${ps.map((n, i) => `<figure><canvas id="wm${i}"></canvas><figcaption>${L(n)} ${mean(l.meas[i]).toFixed(2)}</figcaption></figure>`).join('')}</div>` : ''}<div class="bar"></div><div class="scale"><span>${(g.p.target - rng3(g)).toFixed(g.p.dec)}</span><span>${t('target')} ${g.p.target}</span><span>${(g.p.target + rng3(g)).toFixed(g.p.dec)} nm</span></div></div>
  ${live ? `<div class="two"><button class="btn sec" data-a="re" data-v="1">${t('re1')}${cost(COST.re)}</button><button class="btn sec" data-a="re" data-v="2">${t('re2')}${cost(COST.m2)}</button></div><button class="btn ${S.first === l ? 'sec' : ''}" data-a="first">${t(S.first === l ? 'isFirst' : 'setFirst')}</button>${feed(x => ['re', 'm2'].includes(x.k))}` : ''}`
}
function feed(f) {
  const g = S.g, d = g.p.dec, it = g.feed.filter(f); if (!it.length) return ''
  return `<div class="feed">${it.map(x => { const bx = (h, p, c = '') => `<div class="box ${c}"><div class="hd"><span>${h}</span><span>${HM(x.h)}</span></div>${p}${x.a && x.a.nl.length ? `<p class="muted">${t('ran', { n: x.a.nl.length })}</p>` : ''}</div>`
    if (x.k === 'hint') return bx(t('hintH'), P(x.t)); if (x.k === 're' || x.k === 'm2') return bx(t('r_re', { l: x.lot.id }) + ` · METRO-${x.k === 'm2' ? 2 : 1}`, Pt('r_re2', { a: x.was.toFixed(d), b: x.avg.toFixed(d), d: sgn(x.avg - x.was, d) }))
    if (x.k === 'std') return bx(`${t('stdH')} · METRO-1`, Pt('r_std', { a: x.ref.toFixed(d), b: x.avg.toFixed(d), d: sgn((x.avg / x.ref - 1) * 100, 2) })); if (x.k === 'mon') return bx(`${t('monH')} · ${un(x.unit)} · ${L(TWEAK[x.tweak])} · METRO-${x.tool}`, Pt('r_mon', { a: x.ex.toFixed(d), b: x.avg.toFixed(d), d: sgn((x.avg / x.ex - 1) * 100, 1), u: x.u.toFixed(2) }))
    return bx(`${un(x.unit)} · ${L(PARTS[g.def.proc][x.part])}`, x.find ? P(x.find) : Pt('r_ok'), x.find ? 'warn' : '') }).join('')}</div>`
}

// ───── 画图和 3D 同步 ─────
function draw() {
  const g = S.g, c = $('#c1'); if (S.page === 'home') { if (S.tab === 'duty' && S.q) PG.drawDrill(); if (S.tab === 'ref') { if (S.ref === 'atlas') PG.drawAtlas(); if (S.ref === 'terms') PG.filter() } if (S.tab === 'theory' && S.th) PG.labRun() } if (S.page === 'home' && S.tab === 'tour' && S.tool && PROC[S.tool] && st.mode === 'in') applyKnob(S.tool); if (!g) return
  const q = { lots: g.lots, units: g.p.units, t0: g.t0, first: S.first, fixAt: g.done && g.done.fixAt }
  if (c && S.tab === 'par') { const p = PARAM[g.def.proc][S.par]; trend(c, { ...q, first: null, get: l => l.log[S.par], show: S.show, h: 230, lines: p[4] !== undefined ? [{ v: p[4], c: '#8d99a1' }] : [], minSpan: (p[4] || Math.abs(mean(g.lots.map(l => l.log[S.par])))) * 0.004 }) }
  else if (c) { const rv = S.tab === 'rev', lm = g.lim, u = rv ? g.done.fs.every(f => ['fring', 'retainer', 'shower', 'tcb'].includes(f.id)) : S.met !== 'avg'; trend(c, { ...q, get: l => u ? l.u : l.avg, show: rv ? null : S.show, h: rv ? 190 : 230, sel: rv ? null : S.lot, bad: l => { const k = g.bad(l); return u ? k === 'u' : k && k !== 'u' }, lines: u ? [{ v: lm.ucl2, c: '#c93326', dash: [5, 4], t: t('ucl') }] : [{ v: lm.ucl, c: '#c93326', dash: [5, 4], t: t('ucl') }, { v: lm.lcl, c: '#c93326', dash: [5, 4], t: t('lcl'), low: 1 }, { v: lm.cl, c: '#8d99a1' }], tap: rv ? null : l => { S.lot = l; g.act({ k: 'map' }); sync(); render(true) } }) }
  if (S.tab === 'spc') { const l = S.lot; if (g.p.batch) l.meas.forEach((m, i) => waferMap($('#wm' + i), m, g.p.target, rng3(g), 88)); else waferMap($('#wm'), l.meas[0], g.p.target, rng3(g), 112) }
}
const notePin = p => () => toast(`${L(p.n)}\n${plain(L(p.d))}`, 5500)
function sync() {
  const g = S.g; if (!g) { st.w.status(null); return } cap('')
  st.w.status({ proc: g.def.proc, units: g.p.units, alarm: g.done ? [] : g.alarmUnits(), stopped: g.L.stopped, metro2: g.L.metro2 })
  if (S.in3 ?? !['now', 'rev'].includes(S.tab)) { const o = st.inside(g.def.proc), l = S.lot; o.set({ ...g.p.base(), ...Object.fromEntries(Object.entries(l.log).filter(([q]) => q in g.p.base())) }); show3(g.def.proc, l.meas, rng3(g)); st.setPins(o.pins.map((p, i) => ({ p: p.p, t: i + 1, cls: 'num', label: L(p.n), tap: notePin(p) }))) }
  else { if (st.mode !== 'over' || S.foc !== g) { S.foc = g; const u = g.lots[g.L.alarmLot].unit; st.focus({ cvd: 'cvd', etch: 'etch', ox: 'ox' + (u === 'F2' ? 2 : 1), cmp: 'cmp' + u }[g.def.proc]) } pinsWorld() }
  hud()
}
const SITE = { ox1: 'ox', ox2: 'ox', cvd: 'cvd', etch: 'etch', litho: 'litho', cmp1: 'cmp', cmp2: 'cmp', metro1: 'metro', metro2: 'metro', wet: 'wet', implant: 'implant', rtp: 'rtp', pvd: 'pvd' }
function pinsWorld() { const al = S.g && !S.g.done ? S.g.alarmUnits() : []; st.setPins(TOUR.map(k => { const q = Object.keys(SITE).filter(i => SITE[i] === k), s = q.map(i => st.w.sites[i]), hot = al.length && k === S.g.def.proc; return { p: [mean(s.map(x => x.x)), s[0].h + 0.75, mean(s.map(x => x.z))], t: L(SHORT[k]) + (hot ? ' · ' + t('abn') : ''), cls: 'lbl' + (hot ? ' al' : ''), tap: () => tapSite(q[0]) } })) }
function tapSite(id) { const k = SITE[id]; if (!k) return; if (S.g) { if (k === S.g.def.proc) { S.in3 = true; sync() } else toast(t('notHere')); return } openTool(k) }
function openTool(k) { hushA(); down(); store.mark('tools', k); Object.assign(S, { page: 'home', tab: 'tour', tool: k, th: null, part: -1, all: false, q: null, at: null }); cap(''); const o = st.inside(k); toolPins(o); if (S.sheet === 0) sheet(1); render(); if (PROC[k]) applyKnob(k); st.frameIn(true) }
const toolPins = o => st.setPins(o.pins.map((p, i) => ({ p: p.p, t: i + 1, cls: 'num' + (S.part === i && S.tool ? ' on' : ''), label: L(p.n), tap: () => S.tool ? A.part(i) : notePin(p)() })))
const down = () => { if (S.up) sheet(1) } // 从小实验离开时，把 3D 露出来
function openTh(id) { hushA(); down(); if (S.g) st.w.status(null); Object.assign(S, { page: 'home', g: null, tab: 'theory', th: id, tool: null, all: false, q: null, at: null, thv: 'sec' }); if (!canTool(id)) S.thv = 'sec'; store.read(id); if (S.sheet === 0) sheet(1); thView(); render() }
function goHome(tab = 'path') { hushA(); Object.assign(S, { g: null, q: null, at: null, page: 'home', tab, tool: null, th: null, in3: null, all: false }); cap(''); st.home(); pinsWorld(); st.w.status(null); sheet(1); render() }
const SIMV = 3, defOf = id => /^r\d+$/.test(id) ? randomCase(+id.slice(1)) : CASES.find(c => c.id === id)
function runDef() { const q = store.get().run; return q && q.v === SIMV ? defOf(q.id) : null }
const saveRun = () => { const g = S.g; if (g && !g.done && g.log.length) store.run({ v: SIMV, id: g.def.id, log: g.log, marks: S.marks, first: S.first ? S.first.i : null, ev: S.ev }) }
function begin(def, q) { hushA(); try { S.g = q ? Game.restore(def, q.log) : new Game(def) } catch (e) { console.error(e); S.g = null; toast(t('genErr')); return } const g = S.g; Object.assign(S, { page: 'game', tab: 'now', tool: null, th: null, q: null, at: null, all: false, lot: g.lots[g.L.alarmLot], show: new Set(g.p.units), met: g.L.alarm === 'u' ? 'u' : 'avg', par: null, in3: null, first: q && q.first !== null ? g.lots[q.first] : null, marks: q ? q.marks : {}, mon: {}, ins: {}, ev: q ? q.ev : false, foc: null, sm: new Set(), po: new Set(), rep: [] }); sheet(1); sync(); render() }
const after = () => { sync(); render(true) }, said = r => { if (r && r.a && r.a.bad) toast(t('hurtN', { n: r.a.bad }), 3800) }
function thTop() { const o = st.inside('section'); o.onState = secPins; if (!S.all) { o.stop(); o.go('metal', true) } cap(''); secPins() }

const A = {
  tab(v) { hush(); hushA(); down(); if (S.page === 'home') { const same = S.tab === v; Object.assign(S, { tab: v, tool: null, th: null, all: false, q: null, at: null }); cap(''); if (v === 'theory') thTop(); else { if (st.mode !== 'over' || same) st.home(); pinsWorld() } } else { S.tab = v; if (v === 'spc' && !S.g.done) S.g.act({ k: 'spc' }); if (v === 'par') S.par = null; S.in3 = null; sync() } if (S.sheet === 0) sheet(1); render() },
  start: v => begin(CASES.find(c => c.id === v)), random: () => begin(randomCase(1 + Math.floor(Math.random() * 1e6))), again: () => begin(S.g.def),
  quit() { const k = S.page === 'game' && S.g.log.length; saveRun(); goHome(S.page === 'done' ? 'path' : 'duty'); if (k) toast(t('saved')) }, resume() { const q = store.get().run, d = runDef(); if (d) begin(d, q) }, drop() { store.run(null); render(true) },
  say(v) { play([v]) }, listen() { if (playing()) { hushA(); return render(true) } const x = D(S.th); const T = Object.fromEntries(partsOf(x).map(a => [clip(a[0]), plainJa(a[0])]))
    play(clipsOf(x), () => { S.sub = false; cap(x.sec && S.thv === 'sec' && S.capK ? L(CAPS[S.capK]) : ''); if (S.th === x.id) render(true) }, id => { // 正在读的那一段加底色；界面不是日语时，画面下方显示日语原文
      for (const e of document.querySelectorAll('[data-c]')) e.classList.toggle('now', e.dataset.c === id); const e = $('.now'); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (lang() !== 'ja') { S.sub = true; cap(T[id], true) } }); render(true); const e = document.querySelector(`[data-c="${clip(x.n[0])}"]`); if (e) e.classList.add('now') }, know(v) { store.mark('know', S.th, +v); render(true) }, toLab() { sheet(2); S.up = true; const e = $('#lab'); if (e) e.scrollIntoView({ block: 'start' }) },
  eco() { store.set('eco', !store.get().set.eco); st.eco(store.get().set.eco); render(true) },
  out() { hush(); hushA(); if (S.at) { S.at = null; st.home(); pinsWorld(); return render(true) } if (S.th) { S.th = null; down(); thTop(); return render() } S.tool = null; st.home(); pinsWorld(); sheet(1); render() },
  walk() { Object.assign(S, { tab: 'tour', tool: null, th: null, q: null, at: null }); st.walk(); pinsWorld(); sheet(0); render(); toast(t('walkT'), 4500) },
  io() { S.in3 = st.mode !== 'in'; sync() }, tool: openTool, th: openTh, replay() { S.thv = 'sec'; thView(); hud() }, thv(v) { S.thv = v; thView(); hud() },
  playAll() { if (S.all) { S.all = false; st.ins.section.stop() } else playAll(); render(true) },
  part(v) { v = +v; S.part = S.part === v ? -1 : v; toolPins(st.cur); render(true); if (S.part >= 0) { const e = body.querySelector('.parts .on'); if (e) e.scrollIntoView({ block: 'nearest' }) } },
  kreset() { delete S.knob[S.tool]; render(true) }, term(v) { S.term = S.term === v ? null : v; render(true) },
  stop(u) { S.g.stop(u); after() }, metro2() { S.g.switchMetro(); after() }, events() { S.ev = true; S.g.act({ k: 'events' }); render(true) }, hint() { if (!S.g.hint()) toast(t('nohint')); render(true) },
  met(v) { S.met = v; render(true) }, show(u) { S.show.has(u) ? S.show.size > 1 && S.show.delete(u) : S.show.add(u); render(true) }, par(v) { S.par = v || null; if (v) S.g.view(v); sync(); render() },
  re(v) { const r = S.g.re(S.lot, +v); after(); toast(`${S.lot.id}: ${r.was.toFixed(S.g.p.dec)} → ${r.avg.toFixed(S.g.p.dec)} nm`, 3000); said(r) },
  first() { S.first = S.lot; render(true) }, std() { const r = S.g.std(); after(); toFeed(); said(r) }, mon() { const r = S.g.mon(S.mon.unit, S.mon.tweak, +S.mon.tool); after(); toFeed(); said(r) },
  insp() { if (!S.g.L.stopped.has(S.ins.unit)) S.g.stop(S.ins.unit); const r = S.g.insp(S.ins.unit, S.ins.part); after(); toFeed(); said(r) },
  mark(v) { const [c, k] = v.split('|'), m = S.marks[c]; if (k === 'no') { if (m && m.no) delete S.marks[c]; else S.marks[c] = { no: true } } else if (m && !m.no) delete S.marks[c]; else { if (picks().length > 1) return toast(t('max2')); S.marks[c] = { unit: FAULT[c].all ? '*' : null } } render(true) },
  punit(v) { const [c, u] = v.split('|'); S.marks[c].unit = u; render(true) },
  finish() { const d = S.g.conclude(picks(), S.first), q = S.g.def; store.run(null); store.result(q.random ? 'random' : q.id, { total: d.total, grade: d.grade, proc: q.proc, at: Date.now() }); Object.assign(S, { page: 'done', tab: 'rev', in3: null, met: 'avg', lot: S.g.lots.at(-1) }); S.rep = (!q.random && store.get().rep[q.id]) || []; sync(); render() },
  phr(v) { const [i, k] = v.split('|').map(Number), e = $('#r' + i); e.value = (e.value ? e.value.trimEnd() + '\n' : '') + L(PHRASE[i][k], S.rl); saveRep(e) }, smp(v) { v = +v; S.sm.has(v) ? S.sm.delete(v) : S.sm.add(v); render(true) },
  async copy() { const s = compose(S.g, S.rep, S.rl); try { await navigator.clipboard.writeText(s); toast(t('copied')) } catch { const a = document.createElement('textarea'); a.value = s; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); toast(t(ok ? 'copied' : 'nocopy')) } },
  export() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.dump()], { type: 'application/json' })); a.download = 'fab-record.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) },
  import() { const f = $('#file'); f.onchange = async () => { try { store.load(await f.files[0].text()); render(); toast(t('impOk')) } catch { toast(t('impNg')) } }; f.click() }
}
Object.assign(A, PG.A, { atlas(v) { if (S.page !== 'home') goHome('ref'); PG.A.atlas(v) } })
const toFeed = () => { const f = body.querySelector('.feed'); if (f) f.previousElementSibling.scrollIntoView({ block: 'start' }) }
const showCheck = () => { const e = $('#ck'); if (e) { const d = document.createElement('div'); d.innerHTML = PG.checkHtml(S.rep); e.replaceWith(d.querySelector('#ck')) } }
function saveRep(e) { setTimeout(showCheck); S.rep[+e.dataset.r] = e.value; if (!S.g.def.random) store.report(S.g.def.id, Array.from({ length: 5 }, (_, i) => S.rep[i] || '')) }
function relang(l) { setLang(l); if (S.g) sync(); else if (S.th) { const x = D(S.th); if (x.sec && S.thv === 'sec') { cap(L(CAPS[S.capK])); secPins() } else if (st.mode === 'in') toolPins(st.cur); else pinsWorld() } else if (S.tab === 'theory') { secPins(); if (S.all) cap(L(CAPS[S.capK])) } else if (S.tool) toolPins(st.cur); else if (S.at) { const v = S.at; S.at = null; PG.A.atlas(v) } else pinsWorld(); hush(); render(true) }
document.addEventListener('click', e => { const q = e.target.closest('[data-a]'); if (q && !q.disabled) A[q.dataset.a](q.dataset.v) })
document.addEventListener('change', e => { if (e.target.id === 'lang') return relang(e.target.value); const k = e.target.dataset.s; if (!k) return; if (k === 'first') S.first = e.target.value === '' ? null : S.g.lots[+e.target.value]; else if (k === 'rl') S.rl = e.target.value; else { const [o, f] = k.split('.'); S[o][f] = e.target.value } render(true) })
body.addEventListener('toggle', e => { const i = e.target.dataset && e.target.dataset.i; if (i !== undefined && S.po) e.target.open ? S.po.add(+i) : S.po.delete(+i); const u = e.target.dataset && e.target.dataset.u; if (u !== undefined && e.target.open) { S.unit = +u; for (const d of body.querySelectorAll('.unit[open]')) if (d !== e.target) d.open = false } }, true)
body.addEventListener('input', e => { const q = e.target; PG.onInput(e); if (q.dataset.k) { (S.knob[S.tool] ||= {})[q.dataset.k] = +q.value; applyKnob(S.tool) } if (q.dataset.r) saveRep(q) })
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (st) { sheet(S.sheet); if (S.page === 'home' && !S.tool && !S.th && st.mode === 'over') st.home() } }, 150) })

$('#boot').textContent = t('boot')
try { await Promise.race([loadAudio(), new Promise(r => setTimeout(r, 2500))]); st = await Stage.make($('#gl')); st.eco(store.get().set.eco); st.onPick = tapSite; sheet(1); st.home(true); pinsWorld(); render(); $('#boot').style.opacity = 0; setTimeout(() => $('#boot').remove(), 450) } catch (e) { console.error(e); let gl = null; try { gl = document.createElement('canvas').getContext('webgl2') } catch { } $('#boot').style.padding = '24px'; $('#boot').textContent = gl ? t('bootErr', { e: e.message }) : t('noGL') }
window.__fab = { S, A, get st() { return st } }
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { })
