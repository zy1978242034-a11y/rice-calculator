// 学习路线、练习、图鉴、小实验的页面
import { $, b, P, Pa, Pt, H2, spk, sgn, esc } from './ui.js'
import { L, t, lang, LANGS, HTML_LANG, UI } from './i18n.js'
import { PROC, FAULT, CAUSES, mean } from './sim.js'
import { PROCTX, PARAM, FTX, TERMS } from './text.js'
import { CASES, ORDER } from './cases.js'
import { ALL } from './theory.js'
import { LABS, initial } from './lab.js'
import { UNITS, ITEMS, done, nextItem } from './route.js'
import { signature, confusable } from './atlas.js'
import { makeSet } from './drill.js'
import { trend, waferMap, mark, ctxOf } from './chart.js'
import { UN } from './report.js'
import { store } from './store.js'
import { UNIT_COLOR } from './world.js'
export const D = id => ALL.find(x => x.id === id), caseNo = id => ORDER.findIndex(c => c.id === id) + 1
const PIN = { heater: 3, tc: 4, mfc: 5, gauge: 7, shower: 0, fring: 1, rf: 5, egas: 6, season: 2, dresser: 4, slurry: 6, retainer: 1, tcb: 3, leak: 5, typhoon: 6 }
const arrow = s => s > 0 ? '↑' : s < 0 ? '↓' : '→'
export function pages(C) { // C：主程序提供的状态和动作
  const { S } = C, V = {}, A = {}
  // ───── 学习路线 ─────
  const name = ([k, id]) => k === 'th' || k === 'lab' ? L(D(id).n) : k === 'tool' ? L(C.nameOf(id)) : k === 'case' ? `${caseNo(id)}. ${L(CASES.find(c => c.id === id).title)}` : k === 'drill' ? t('dr_' + id) : t('rand3')
  const row = x => { const ok = done(x), g = x[0] === 'case' && store.get().best[x[1]], again = x[0] === 'th' && store.get().know[x[1]] === 0; return `<button class="li ${ok ? 'ok' : ''}" data-a="go" data-v="${x.join('|')}"><i>${ok ? '✓' : ''}</i><span>${name(x)}</span><small>${again ? t('again2') : g ? g.grade + ' ' + g.total : t('k_' + x[0])}</small></button>` }
  V['home.path'] = () => {
    const nx = nextItem(), n = ITEMS.filter(done).length, run = C.runDef(), cu = UNITS.findIndex(u => u.i.includes(nx))
    return `<h1>${t('title')}<small>${t('sub')}</small></h1>${n ? '' : `${Pt('intro')}<p class="note">${t('start0')}</p>`}
    ${run ? `<div class="card run"><small>${t('resume')}</small><strong>${L(run.title)}</strong><div class="two"><button class="btn sec" data-a="drop">${t('drop')}</button><button class="btn" data-a="resume">${t('resumeB')}</button></div></div>` : ''}
    ${nx ? `<button class="btn nx" data-a="go" data-v="${nx.join('|')}"><small>${t('upNext')} · ${t('k_' + nx[0])}</small>${name(nx)}</button>` : `<p class="note">${t('allDone')}</p>`}
    <div class="pg"><span>${t('prog')}</span><b>${n} / ${ITEMS.length}</b><div><i style="width:${n / ITEMS.length * 100}%"></i></div></div>
    ${H2('pathH', t('path2'))}${UNITS.map((u, i) => { const k = u.i.filter(done).length; return `<details class="unit" ${(S.unit ?? (cu < 0 ? 0 : cu)) === i ? 'open' : ''} data-u="${i}"><summary><span class="no ${k === u.i.length ? 'full' : ''}">${k === u.i.length ? '✓' : i + 1}</span><span><strong>${L(u.n)}</strong><small>${L(u.d)}</small></span><em>${k}/${u.i.length}</em></summary><div class="lis">${u.i.map(row).join('')}</div></details>` }).join('')}`
  }
  // ───── 实战 ─────
  V['home.duty'] = () => {
    if (S.q) return S.q.end ? drillEnd() : drillQ()
    const m = store.get(), run = C.runDef()
    return `<h1>${t('t_duty')}</h1>${run ? `<div class="card run"><small>${t('resume')}</small><strong>${L(run.title)}</strong><div class="two"><button class="btn sec" data-a="drop">${t('drop')}</button><button class="btn" data-a="resume">${t('resumeB')}</button></div></div>` : ''}
    ${H2('drillH', t('drill2'))}<div class="grid2">${['map', 'spc', 'resp', 'calc', 'term', 'mix'].map(k => `<button class="tile" data-a="drill" data-v="${k}"><strong>${t('dr_' + k)}</strong><small>${m.drill[k] ? `${t('best')} ${m.drill[k].best}` : t('undone')}</small></button>`).join('')}</div>
    ${H2('cases')}${[1, 2, 3].map(lv => `<h3 class="lv">${t('lv' + lv)}</h3><div class="list">${ORDER.filter(c => c.star === lv).map(c => { const g = m.best[c.id]; return `<button class="row" data-a="start" data-v="${c.id}"><span class="no">${caseNo(c.id)}</span><div><strong>${L(c.title)}</strong><small>${L(PROCTX[c.proc].name)}</small></div>${g ? `<span class="g">${g.grade}<small>${g.total}</small></span>` : `<span class="g no0">${t('undone')}</span>`}</button>` }).join('')}</div>`).join('')}
    <button class="btn" data-a="random">${t('random')}<small>${t('random2')}</small></button>
    ${H2('how')}<ol class="steps">${[1, 2, 3, 4].map(i => `<li>${b(t('how' + i))}</li>`).join('')}</ol><p class="muted">${t('disclaimer')}</p>`
  }
  const legend = proc => `<div class="lg">${PROC[proc].units.map((u, i) => `<span><i class="s${i}" style="background:${UNIT_COLOR[u]}"></i>${/^[ABC]$/.test(u) ? u : L(UN(proc, u))}</span>`).join('')}</div>`
  function drillQ() {
    const Q = S.q, q = Q.qs[Q.i], f = q.fig, pk = Q.pick, ans = pk !== null, dir = f && f.t === 'map' ? L(PROCTX[f.proc].metric) : ''
    return `<div class="qh"><span>${t('dr_' + Q.set)}</span><span>${t('qOf', { a: Q.i + 1, b: Q.qs.length })}</span></div><div class="pg thin"><div><i style="width:${(Q.i + (ans ? 1 : 0)) / Q.qs.length * 100}%"></i></div></div>
    ${q.big ? `<p class="bigw" ${q.rd ? 'lang="ja"' : ''}>${L(q.big)}</p>` : ''}<p class="qt">${L(q.q)}</p>
    ${f && f.t === 'map' ? `<div class="box"><p class="muted">${L(PROCTX[f.proc].name)} · ${dir}</p><div class="maps ctr">${f.all && f.all.length > 1 ? UI.pos.map((n, i) => `<figure><canvas id="dm${i}"></canvas><figcaption>${L(n)}</figcaption></figure>`).join('') : '<canvas id="dm0"></canvas>'}</div><div class="bar"></div><div class="scale"><span>${(PROC[f.proc].target - f.range).toFixed(1)}</span><span>${t('target')} ${PROC[f.proc].target}</span><span>${(PROC[f.proc].target + f.range).toFixed(1)} nm</span></div></div>` : ''}
    ${f && f.t === 'trend' ? `<p class="muted">${L(PROCTX[f.proc].name)}</p>${legend(f.proc)}${f.keys.map((k, i) => `<div class="plot"><h3>${k === 'avg' ? L(PROCTX[f.proc].metric) + ' nm' : `${L(PARAM[f.proc][k])} ${PARAM[f.proc][k][2]}`}</h3><canvas id="dt${i}"></canvas></div>`).join('')}` : ''}
    <div class="opts" ${q.jo ? `lang="${lang() === 'ja' && !q.rd ? 'en' : 'ja'}"` : ''}>${q.o.map((o, i) => `<button data-a="ans" data-v="${i}" ${ans ? 'disabled' : ''} class="${ans ? i === q.a ? 'y' : i === pk ? 'n' : '' : ''}">${L(o)}</button>`).join('')}</div>
    ${ans ? `<div class="box ${pk === q.a ? 'good' : 'warn'}" id="ex"><strong>${t(pk === q.a ? 'right' : 'wrong')}</strong><p>${b(L(q.x))}${q.say ? spk(q.say, true) : ''}</p></div><button class="btn" data-a="nextQ">${t(Q.i + 1 < Q.qs.length ? 'nextQ' : 'result')}</button>` : ''}<button class="link" data-a="endD">${t('endD')}</button>`
  }
  function drillEnd() {
    const Q = S.q, k = Q.ok.filter(Boolean).length, sc = Math.round(k / Q.qs.length * 100)
    return `<div class="grade"><b>${sc}</b><div><strong>${t('dr_' + Q.set)}</strong><p class="muted">${t('drDone', { n: Q.qs.length, k })}</p></div></div><p class="muted">${t('drPass')}</p>${k < Q.qs.length ? `${H2('missed')}${Q.qs.map((q, i) => Q.ok[i] ? '' : `<div class="box"><p>${q.big ? `<strong ${q.rd ? 'lang="ja"' : ''}>${L(q.big)}</strong>　` : ''}${L(q.q)}</p><p><b ${q.jo ? `lang="${lang() === 'ja' && !q.rd ? 'en' : 'ja'}"` : ''}>${L(q.o[q.a])}</b></p><p class="muted">${b(L(q.x))}</p>${FTX[q.tag] ? `<button class="link" data-a="atlas" data-v="${q.tag}">${t('atlasH')} ›</button>` : ''}</div>`).join('')}` : ''}<button class="btn" data-a="drill" data-v="${Q.set}">${t('moreD')}</button><button class="btn sec" data-a="endD">${t('endD')}</button>`
  }
  function drawDrill() {
    const Q = S.q; if (!Q || Q.end) return; const f = Q.qs[Q.i].fig; if (!f) return
    if (f.t === 'map') { const m = f.all && f.all.length > 1 ? f.all : [f.v]; m.forEach((v, i) => waferMap($('#dm' + i), v, PROC[f.proc].target, f.range, m.length > 1 ? 94 : 168)) }
    else f.keys.forEach((k, i) => { const p = PARAM[f.proc][k], lm = C.limits(f.proc), l = f.L.lots, set = k === 'avg' ? null : p[4]; trend($('#dt' + i), { lots: l, units: PROC[f.proc].units, t0: l.at(-1).t, get: x => k === 'avg' ? x.avg : x.log[k], h: k === 'avg' ? 170 : 130, bad: k === 'avg' ? x => x.avg > lm.ucl || x.avg < lm.lcl : null, lines: k === 'avg' ? [{ v: lm.ucl, c: '#c93326', dash: [5, 4], t: t('ucl') }, { v: lm.lcl, c: '#c93326', dash: [5, 4], t: t('lcl'), low: 1 }, { v: lm.cl, c: '#8d99a1' }] : set !== undefined ? [{ v: set, c: '#8d99a1' }] : [], minSpan: k === 'avg' ? 0 : Math.abs(set || mean(l.map(x => x.log[k]))) * 0.004 }) })
  }
  A.drill = v => { S.q = { set: v, qs: makeSet(v, 1 + Math.floor(Math.random() * 1e9), store.weak()), i: 0, pick: null, ok: [], end: false }; Object.assign(S, { tab: 'duty', th: null, tool: null }); C.world(); C.sheetUp(); C.render() }
  A.ans = v => { const Q = S.q, q = Q.qs[Q.i]; Q.pick = +v; const ok = Q.pick === q.a; Q.ok[Q.i] = ok; store.skill(q.tag, ok); C.render(true); const e = $('#ex'); if (e) e.scrollIntoView({ block: 'center' }) }
  A.nextQ = () => { const Q = S.q; if (Q.i + 1 < Q.qs.length) { Q.i++; Q.pick = null } else { Q.end = true; store.drill(Q.set, Math.round(Q.ok.filter(Boolean).length / Q.qs.length * 100)) } C.render() }
  A.endD = () => { S.q = null; C.sheetHalf(); C.render() }
  // ───── 资料：图鉴、术语、记录 ─────
  const REF = ['atlas', 'terms', 'log']
  V['home.ref'] = () => `<div class="seg top">${REF.map(k => `<button data-a="ref" data-v="${k}" class="${S.ref === k ? 'on' : ''}">${t('ref_' + k)}</button>`).join('')}</div>${S.ref === 'atlas' ? atlas() : S.ref === 'terms' ? terms() : log()}`
  A.ref = v => { S.ref = v; S.at = null; C.world(); C.render() }
  function atlas() {
    const p = S.ap || 'cvd'
    return `<h1>${t('atlasH')}<small>${t('atlas2')}</small></h1><div class="seg">${Object.keys(PROC).map(k => `<button data-a="ap" data-v="${k}" class="${p === k ? 'on' : ''}">${L(C.SHORT[k])}</button>`).join('')}</div><div class="list">${CAUSES[p].map(id => { const g = signature(p, id), on = S.at === id; return `<div class="at ${on ? 'on' : ''}" id="at-${id}"><button data-a="atlas" data-v="${id}" aria-expanded="${on}"><canvas id="am-${id}"></canvas><div><strong>${L(FTX[id].n)}</strong><span class="chips"><i>${t('p_' + g.pat)}${g.dir ? ' · ' + t(g.dir > 0 ? 'thick' : 'thin') : ''}</i>${id === 'none' ? '' : `<i>${t(g.all ? 'sc_all' : 'sc_one')}</i>`}<i>${t('o_' + g.onset)}</i></span></div></button>${on ? detail(p, id, g) : ''}</div>` }).join('')}</div>`
  }
  const pn = (p, k) => L(PARAM[p][k]), wr = w => `${t(w[1] === 'long' ? 'longU' : 'justPM')}`
  function detail(p, id, g) {
    const cf = confusable(p, id), cs = CASES.filter(c => c.faults.some(f => f.id === id))
    return `<div class="ad">${P(FTX[id].why)}<h3>${t('respH')}</h3>${g.resp.length || g.wear ? `<ul class="rs">${g.resp.map(r => `<li>${pn(p, r.k)}<b>${arrow(r.s)}</b></li>`).join('')}${g.wear ? `<li>${pn(p, g.wear[0])}<b>${wr(g.wear)}</b></li>` : ''}</ul>` : `<p>${t('noResp')}</p>`}
    ${cf.length ? `<h3>${t('confH')}</h3>${cf.map(c => `<p><strong>${L(FTX[c.id].n)}</strong><br>${c.diff.map(d => t('vs', { k: pn(p, d[0]), a: arrow(d[1]), b: arrow(d[2]) })).join('<br>')}</p>`).join('')}` : ''}<h3>${t('fixH')}</h3>${P(FTX[id].fix)}<h3>${t('prevH')}</h3>${P(FTX[id].prev)}${cs.map(c => `<button class="link" data-a="start" data-v="${c.id}">${t('k_case')} ${caseNo(c.id)}　${L(c.title)} ›</button>`).join('')}</div>`
  }
  function drawAtlas() { const p = S.ap || 'cvd'; for (const id of CAUSES[p]) { const g = signature(p, id), c = $('#am-' + id); if (c) waferMap(c, g.pat === 'vert' ? g.maps[2] : g.maps[g.maps.length > 1 ? 1 : 0], PROC[p].target, g.range, 60) } }
  A.ap = v => { S.ap = v; S.at = null; C.world(); C.render(true) }
  A.atlas = v => { const p = CAUSES[S.ap || 'cvd'].includes(v) && S.tab === 'ref' ? S.ap || 'cvd' : FAULT[v].proc === '*' ? 'cvd' : FAULT[v].proc; const same = S.at === v && S.tab === 'ref'; Object.assign(S, { tab: 'ref', ref: 'atlas', ap: p, at: same ? null : v, q: null }); if (S.at) C.showFault(p, v, signature(p, v), PIN[v]); else C.world(); C.render(true); const e = $('#at-' + v); if (e && S.at) e.scrollIntoView({ block: 'start' }) }
  function terms() {
    const i0 = { ja: 0, zh: 2, en: 3 }[lang()]
    return `<h1>${t('termsH')}<small>${t('terms2')}</small></h1><input type="search" id="find" placeholder="${t('find')}" aria-label="${t('find')}" value="${esc(S.find || '')}"><p class="muted" id="nof" hidden>${t('nofind')}</p>${['tq', 'tp'].map(k => `<div class="tg">${H2(k)}<div class="terms">${TERMS[k].map((x, i) => { const id = k + i, on = S.term === id; return `<div class="tm" data-s="${esc([x[0], x[1], x[2], x[3]].join(' ').toLowerCase())}"><button data-a="term" data-v="${id}" aria-expanded="${on}"><strong>${x[i0]}</strong>${lang() === 'ja' ? `<span class="muted">${x[1]}</span>` : ''}<p>${L(x[4])}</p></button>${lang() === 'ja' ? spk(x[4][0]) : ''}${on ? `<dl>${[['ja', 0], ['zh', 2], ['en', 3]].filter(q => q[0] !== lang()).map(([l, n]) => `<dt>${LANGS.find(q => q[0] === l)[1]}</dt><dd lang="${HTML_LANG[l]}">${x[n]}${l === 'ja' ? `（${x[1]}）${spk(x[0], true)}` : ''}<br><span>${L(x[4], l)}</span>${l === 'ja' ? spk(x[4][0], true) : ''}</dd>`).join('')}</dl>` : ''}</div>` }).join('')}</div></div>`).join('')}`
  }
  const filter = () => { const f = $('#find'); if (!f) return; S.find = f.value; const q = f.value.trim().toLowerCase(); let n = 0; for (const g of document.querySelectorAll('.tg')) { let k = 0; for (const e of g.querySelectorAll('.tm')) { const ok = !q || e.dataset.s.includes(q); e.hidden = !ok; if (ok) k++ } g.hidden = !k; n += k } $('#nof').hidden = n > 0 }
  function log() {
    const m = store.get(), n = m.hist.length, w = store.weak(), wn = k => FTX[k] ? L(FTX[k].n) : k === 'shape' ? t('dr_map') : k === 'read' ? t('dr_spc') : t('dr_' + k)
    return `<h1>${t('logH')}<small>${t('log2')}</small></h1><table>${[['l_th', `${ALL.filter(x => m.know[x.id] === 1).length} / ${ALL.length}`], ['l_lab', `${Object.keys(LABS).filter(x => m.labs[x]).length} / ${Object.keys(LABS).length}`], ['l_done', `${CASES.filter(c => (m.best[c.id] || {}).total >= 50).length} / ${CASES.length}`], ['l_n', n], ['l_avg', n ? Math.round(mean(m.hist.map(h => h.total))) : '—']].map(r => `<tr><td>${t(r[0])}</td><td>${r[1]}</td></tr>`).join('')}</table>
    ${w.length ? `${H2('weakH', t('weak2'))}<div class="chips big">${w.map(k => `<i>${wn(k)}</i>`).join('')}</div><button class="btn sec" data-a="drill" data-v="mix">${t('weakGo')}</button>` : ''}
    ${n ? `${H2('l_recent')}<table>${m.hist.slice(0, 15).map(h => { const c = CASES.find(x => x.id === h.id); return `<tr><td>${c ? L(c.title) : t('random') + (PROCTX[h.proc] ? ' · ' + L(PROCTX[h.proc].name) : '')}<br><span class="muted">${h.at ? new Date(h.at).toLocaleDateString(HTML_LANG[lang()]) : ''}</span></td><td>${h.grade} · ${h.total}</td></tr>` }).join('')}</table>` : `<p class="muted">${t('l_none')}</p>`}
    ${H2('setH')}<button class="row" data-a="eco" aria-pressed="${!!m.set.eco}"><div><strong>${t('eco')}</strong><small>${t('eco2')}</small></div><span class="tag ${m.set.eco ? 'ok' : ''}">${t(m.set.eco ? 'on' : 'offS')}</span></button>
    ${H2('backup')}<p class="muted">${t('backup2')}</p><div class="two"><button class="btn sec" data-a="export">${t('exp')}</button><button class="btn sec" data-a="import">${t('imp')}</button></div><input type="file" id="file" accept="application/json,.json" hidden><p class="muted">${t('credit')}</p>`
  }
  // ───── 小实验 ─────
  const stOf = id => (S.labs ||= {})[id] ||= initial(id)
  function labHtml(id) {
    const l = LABS[id]; if (!l) return ''; const s = stOf(id)
    return `${H2('s_lab', '', 'lab')}<div class="card lab" data-lab="${id}"><p class="goal" id="lg"><span>${t('goal')}</span>${L(l.goal[0])}</p><canvas id="lc"></canvas><div class="lout" id="lo"></div>${l.c.map(c => c.o ? `<div class="kn"><span>${L(c.n)}</span></div><div class="seg">${c.o.map(([v, n]) => `<button data-a="labc" data-v="${c.k}|${v}" class="${s[c.k] === v ? 'on' : ''}">${L(n)}</button>`).join('')}</div>` : `<div class="kn"><span>${L(c.n)}</span><b id="lv-${c.k}"></b></div><input type="range" data-l="${c.k}" min="${c.lo}" max="${c.hi}" step="${c.step}" value="${s[c.k]}" aria-label="${L(c.n)}">`).join('')}<p class="muted">${L(l.note)}</p></div>`
  }
  function labRun() {
    const id = S.th, l = LABS[id], c = $('#lc'); if (!l || !c) return; const s = stOf(id), r = l.run(s), g = $('#lg'), ok = l.goal[1](s, r)
    for (const q of l.c) { const e = $('#lv-' + q.k); if (e) e.textContent = `${q.f ? q.f(s[q.k]) : +(+s[q.k]).toFixed(2)}${q.u ? ' ' + q.u : ''}` }
    $('#lo').innerHTML = r.out.map(([n, v]) => `<div><span>${L(n)}</span><strong>${v}</strong></div>`).join(''); r.draw(c); if (ok && !store.get().labs[id]) store.mark('labs', id); g.classList.toggle('ok', ok); g.firstElementChild.textContent = t(ok ? 'goalOk' : 'goal')
  }
  A.labc = v => { const [k, x] = v.split('|'); stOf(S.th)[k] = x; for (const e of document.querySelectorAll('.lab .seg button')) if (e.dataset.v.startsWith(k + '|')) e.classList.toggle('on', e.dataset.v === v); labRun() }
  const onInput = e => { const k = e.target.dataset.l; if (k) { stOf(S.th)[k] = +e.target.value; labRun() } else if (e.target.id === 'find') filter() }
  A.go = v => { const [k, id] = v.split('|'); if (k === 'th' || k === 'lab') { C.openTh(id); if (k === 'lab') setTimeout(() => C.toLab(), 60) } else if (k === 'tool') C.openTool(id); else if (k === 'case') C.start(id); else if (k === 'drill') A.drill(id); else C.random() }
  // ───── 结论页：已经查到的事实；报告：漏写检查 ─────
  function facts() {
    const g = S.g, Q = PARAM[g.def.proc], ks = [...new Set(g.acts.filter(a => a.k === 'view').map(a => a.v))].filter(k => Q[k]); if (!ks.length) return `${H2('factsH')}<p class="muted">${t('nofacts')}</p>`
    return `${H2('factsH', t('facts2'))}<table class="cmp fx"><tr><th></th>${g.p.units.map(u => `<th>${/^[ABC]$/.test(u) ? u : L(UN(g.def.proc, u))}</th>`).join('')}</tr>${ks.map(k => `<tr><td>${L(Q[k])}<span class="muted"> ${Q[k][2]}</span></td>${g.p.units.map(u => { const l = g.lots.filter(x => x.unit === u); return `<td>${sgn(mean(l.slice(-2).map(x => x.log[k])) - mean(l.slice(0, 6).map(x => x.log[k])), Q[k][3])}</td>` }).join('')}</tr>`).join('')}</table>`
  }
  const HOLD = /保留|扣留|on hold|\bhold\b|held/i
  const check = v => { const s = i => v[i] || '', a = s(0) + s(1); return { lot: /L\d{3,4}/.test(a), tool: /[A-C]\s?(チャンバー|腔)|Chamber\s?[A-C]|F\s?[12]|[12]\s?(号機|号机)|Tool\s?[12]|全号機|所有机台|全部|all tools|METRO/i.test(v.join(' ')), val: /\d\s?(nm|%)/.test(a), ref: /目標|目标|target|管理(上|下)?限|管制|control limit|上限|下限/i.test(a), hold: HOLD.test(v.join(' ')), cause: s(2).trim().length > 5, act: s(3).trim().length > 5, prev: s(4).trim().length > 5 } }
  const checkHtml = v => { const c = check(v); return `${H2('chkH')}<div class="chips big" id="ck">${Object.keys(c).map(k => `<i class="${c[k] ? 'y' : ''}">${c[k] ? '✓' : '–'} ${L(UI.chk[k])}</i>`).join('')}</div>` }
  return { V, A, labHtml, labRun, drawDrill, drawAtlas, filter, onInput, facts, checkHtml }
}
