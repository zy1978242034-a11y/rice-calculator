/* 实操训练：控制图、判异规则、Cp/Cpk、2³ DOE、量具 R&R、工艺计算。
   计算函数为纯函数（PX.calc），tools/test_practice.mjs 用 Python 结果核对。 */
(function (root) {
'use strict'

// ---------- 随机数（可复现） ----------
function rng(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
function normal(r) {
  let u = 0, v = 0
  while (u === 0) u = r()
  while (v === 0) v = r()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
const rnd = (x, d) => Math.round(x * 10 ** d) / 10 ** d

// ---------- 常数（NIST/SEMATECH 6.3.2.1；AIAG MSA 第4版） ----------
const K = {
  A2: { 2: 1.880, 3: 1.023, 4: 0.729, 5: 0.577 },
  D3: { 2: 0, 3: 0, 4: 0, 5: 0 },
  D4: { 2: 3.267, 3: 2.575, 4: 2.282, 5: 2.115 },
  d2: { 2: 1.128, 3: 1.693, 4: 2.059, 5: 2.326 },
  K1: { 2: 0.8862, 3: 0.5908 },
  K2: { 2: 0.7071, 3: 0.5231 },
  K3: { 2: 0.7071, 3: 0.5231, 4: 0.4467, 5: 0.4030, 6: 0.3742, 7: 0.3534, 8: 0.3375, 9: 0.3249, 10: 0.3146 },
  t975: { 1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228, 12: 2.179, 16: 2.120 }
}

// ---------- 纯计算 ----------
const mean = a => a.reduce((s, x) => s + x, 0) / a.length
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)) }
const range = a => Math.max(...a) - Math.min(...a)

function imr(x) {
  const mr = x.slice(1).map((v, i) => Math.abs(v - x[i]))
  const xbar = mean(x), mrbar = mean(mr)
  const sigma = mrbar / K.d2[2]
  return { xbar, mrbar, sigma, mr, ucl: xbar + 2.66 * mrbar, lcl: xbar - 2.66 * mrbar, mrucl: K.D4[2] * mrbar }
}
function xbarR(groups) {
  const n = groups[0].length
  const means = groups.map(mean), ranges = groups.map(range)
  const xbb = mean(means), rbar = mean(ranges)
  return { n, means, ranges, xbb, rbar, ucl: xbb + K.A2[n] * rbar, lcl: xbb - K.A2[n] * rbar, rucl: K.D4[n] * rbar, rlcl: K.D3[n] * rbar, sigma: rbar / K.d2[n] }
}
// 判异规则（ISO 7870-2 / JIS Z 9020-2 附录的常用 8 条中的 5 条）。返回每条规则第一次触发的位置
const RULES = {
  1: '规则 1：1 点落在 ±3σ（控制限）之外',
  2: '规则 2：连续 9 点落在中心线同一侧',
  3: '规则 3：连续 6 点持续上升或下降',
  5: '规则 5：连续 3 点中有 2 点落在同侧 2σ 之外',
  6: '规则 6：连续 5 点中有 4 点落在同侧 1σ 之外'
}
function rules(x, cl, s) {
  const hits = []
  const z = x.map(v => (v - cl) / s)
  for (let i = 0; i < z.length; i++) {
    if (Math.abs(z[i]) > 3) hits.push({ rule: 1, end: i, pts: [i] })
    if (i >= 8) {
      const w = z.slice(i - 8, i + 1)
      if (w.every(v => v > 0) || w.every(v => v < 0)) hits.push({ rule: 2, end: i, pts: [...Array(9)].map((_, k) => i - 8 + k) })
    }
    if (i >= 5) {
      const w = x.slice(i - 5, i + 1)
      let up = true, dn = true
      for (let k = 1; k < w.length; k++) { if (!(w[k] > w[k - 1])) up = false; if (!(w[k] < w[k - 1])) dn = false }
      if (up || dn) hits.push({ rule: 3, end: i, pts: [...Array(6)].map((_, k) => i - 5 + k) })
    }
    if (i >= 2) {
      for (const sg of [1, -1]) {
        const idx = [i - 2, i - 1, i].filter(k => sg * z[k] > 2)
        if (idx.length >= 2 && idx.includes(i)) hits.push({ rule: 5, end: i, pts: idx })
      }
    }
    if (i >= 4) {
      for (const sg of [1, -1]) {
        const idx = [i - 4, i - 3, i - 2, i - 1, i].filter(k => sg * z[k] > 1)
        if (idx.length >= 4 && idx.includes(i)) hits.push({ rule: 6, end: i, pts: idx })
      }
    }
  }
  return hits
}
function capability(usl, lsl, mu, s) {
  const cpu = (usl - mu) / (3 * s), cpl = (mu - lsl) / (3 * s)
  return { cp: (usl - lsl) / (6 * s), cpu, cpl, cpk: Math.min(cpu, cpl) }
}
// 2³ 全因子（标准顺序），y[run][rep]
const DOE_COLS = { A: [-1, 1, -1, 1, -1, 1, -1, 1], B: [-1, -1, 1, 1, -1, -1, 1, 1], C: [-1, -1, -1, -1, 1, 1, 1, 1] }
function doe(y) {
  const A = DOE_COLS.A, B = DOE_COLS.B, C = DOE_COLS.C
  const cols = { A, B, C, AB: A.map((a, i) => a * B[i]), AC: A.map((a, i) => a * C[i]), BC: B.map((b, i) => b * C[i]), ABC: A.map((a, i) => a * B[i] * C[i]) }
  const ybar = y.map(mean)
  const eff = {}
  for (const [k, c] of Object.entries(cols)) {
    const hi = ybar.filter((_, i) => c[i] > 0), lo = ybar.filter((_, i) => c[i] < 0)
    eff[k] = mean(hi) - mean(lo)
  }
  const r = y[0].length, N = 8 * r
  const s2 = mean(y.map(rep => sd(rep) ** 2))        // 各组内方差的平均（每组 r 次重复）
  const df = 8 * (r - 1)
  const se = 2 * Math.sqrt(s2) / Math.sqrt(N)        // 效应 = 两个均值之差，各含 N/2 个观测
  const t = {}
  for (const k in eff) t[k] = eff[k] / se
  return { ybar, eff, s: Math.sqrt(s2), df, se, t, tcrit: K.t975[df] }
}
// 量具 R&R（平均值–极差法，AIAG MSA 第4版）。d[op][part][trial]
function grr(d) {
  const ops = d.length, parts = d[0].length, trials = d[0][0].length
  const opMeans = d.map(o => mean(o.flat()))
  const opRbar = d.map(o => mean(o.map(range)))
  const rbb = mean(opRbar)
  const xdiff = Math.max(...opMeans) - Math.min(...opMeans)
  const partMeans = [...Array(parts)].map((_, p) => mean(d.flatMap(o => o[p])))
  const rp = range(partMeans)
  const EV = rbb * K.K1[trials]
  const av2 = (xdiff * K.K2[ops]) ** 2 - EV ** 2 / (parts * trials)
  const AV = av2 > 0 ? Math.sqrt(av2) : 0
  const GRR = Math.sqrt(EV ** 2 + AV ** 2)
  const PV = rp * K.K3[parts]
  const TV = Math.sqrt(GRR ** 2 + PV ** 2)
  return { ops, parts, trials, opMeans, opRbar, rbb, xdiff, partMeans, rp, EV, AV, GRR, PV, TV, pct: 100 * GRR / TV, ndc: Math.floor(1.41 * PV / GRR) }
}
const proc = {
  dealGrove: (A, B, x1, x2) => (x2 * x2 - x1 * x1 + A * (x2 - x1)) / B,
  siConsumed: x => x * (28.09 / 2.33) / (60.08 / 2.20),
  etchWindow: (t1, t2, rT, rS, maxLoss) => { const a = t1 / rT, b = t2 / rT; const first = Math.min(a, b), last = Math.max(a, b); return { first, last, tmin: last, tmax: first + maxLoss / rS } },
  poisson: (A, D0) => Math.exp(-A * D0),
  retention: (C_fF, dV, I_fA) => C_fF * dV / I_fA * 1000, // ms：fF·V/fA = s，再 ×1000
  series: (cb, hm, ks) => cb / (1 / hm + 1 / ks)
}

// ---------- 题目生成 ----------
function genIMR(seed) {
  const r = rng(seed)
  const mu = rnd(45 + r() * 10, 1), s = rnd(0.15 + r() * 0.2, 2)
  const x = [...Array(20)].map(() => rnd(mu + s * normal(r), 2))
  return { mu, s, x, unit: 'nm', what: '刻蚀后 CD' }
}
function genXbar(seed) {
  const r = rng(seed)
  const n = r() < 0.5 ? 4 : 5
  const mu = rnd(95 + r() * 10, 1), s = rnd(0.4 + r() * 0.6, 2)
  const g = [...Array(20)].map(() => [...Array(n)].map(() => rnd(mu + s * normal(r), 1)))
  return { n, mu, s, g, unit: 'nm', what: '膜厚（每批 ' + n + ' 片）' }
}
function genRules(seed) {
  // 生成一列只触发一条规则（或不触发）的数据
  for (let k = 0; k < 400; k++) {
    const r = rng(seed * 977 + k)
    const kind = [1, 2, 3, 5, 6, 0][Math.floor(r() * 6)]
    const cl = 50, s = 0.5, N = 25
    const x = [...Array(N)].map(() => cl + s * 0.8 * normal(r))
    const at = 10 + Math.floor(r() * 10)
    if (kind === 1) x[at] = cl + (r() < .5 ? 1 : -1) * s * (3.2 + r() * 0.6)
    if (kind === 2) { const sg = r() < .5 ? 1 : -1; for (let i = at - 8; i <= at; i++) x[i] = cl + sg * s * (0.25 + r() * 1.0) }
    if (kind === 3) { const sg = r() < .5 ? 1 : -1, b = cl - sg * s * 1.0; for (let i = 0; i < 6; i++) x[at - 5 + i] = b + sg * s * (0.38 * i + r() * 0.1) }
    if (kind === 5) { const sg = r() < .5 ? 1 : -1; x[at - 1] = cl + sg * s * (2.2 + r() * 0.6); x[at] = cl + sg * s * (2.2 + r() * 0.6) }
    if (kind === 6) { const sg = r() < .5 ? 1 : -1; for (let i = at - 3; i <= at; i++) x[i] = cl + sg * s * (1.15 + r() * 0.7) }
    const xr = x.map(v => rnd(v, 2))
    const h = rules(xr, cl, s)
    const kinds = [...new Set(h.map(q => q.rule))]
    if (kind === 0 ? kinds.length === 0 : (kinds.length === 1 && kinds[0] === kind)) return { cl, s, x: xr, kind, hits: h }
  }
  return null
}
function genCpk(seed) {
  const r = rng(seed)
  const target = rnd(50 + r() * 50, 0), tol = rnd(2 + r() * 4, 1)
  const lsl = target - tol, usl = target + tol
  const s = rnd(tol / (3 * (0.9 + r() * 0.9)), 3)
  const mu = rnd(target + (r() - 0.5) * tol * 0.9, 2)
  const x = [...Array(30)].map(() => rnd(mu + s * normal(r), 2))
  return { target, lsl, usl, x }
}
function genDoe(seed) {
  const r = rng(seed)
  const b0 = rnd(90 + r() * 20, 1)
  const pick = () => rnd((r() < 0.35 ? 0 : 1) * (r() < .5 ? -1 : 1) * (2 + r() * 6), 1)
  const coef = { A: pick(), B: pick(), C: pick(), AB: rnd((r() < .5 ? 0 : 1) * (r() < .5 ? -1 : 1) * (1.5 + r() * 3), 1) }
  const sig = rnd(0.8 + r() * 1.2, 2)
  const A = DOE_COLS.A, B = DOE_COLS.B, C = DOE_COLS.C
  const y = [...Array(8)].map((_, i) => [0, 1].map(() => rnd(b0 + coef.A * A[i] + coef.B * B[i] + coef.C * C[i] + coef.AB * A[i] * B[i] + sig * normal(r), 1)))
  return { y, factors: [['A', 'RF 功率', '400 W', '600 W'], ['B', '腔压', '20 mTorr', '40 mTorr'], ['C', 'O₂ 流量', '10 sccm', '20 sccm']], resp: '刻蚀速率 (nm/min)' }
}
function genGrr(seed) {
  const r = rng(seed)
  const parts = 10, ops = 3, trials = r() < 0.5 ? 2 : 3
  const pm = [...Array(parts)].map(() => rnd(20 + 1.2 * normal(r), 2))
  const ob = [...Array(ops)].map(() => (0.02 + r() * 0.12) * normal(r))
  const e = 0.05 + r() * 0.15
  const d = ob.map(b => pm.map(p => [...Array(trials)].map(() => rnd(p + b + e * normal(r), 2))))
  return { d, parts, ops, trials, unit: 'nm' }
}

// ---------- 小工具 ----------
const f = (x, d = 3) => (Math.abs(x) >= 1000 || (Math.abs(x) < 0.001 && x !== 0)) ? x.toExponential(d - 1) : (+x.toFixed(d)).toString()
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const close = (u, t, rel, abs) => Number.isFinite(u) && Math.abs(u - t) <= Math.max(abs || 0, rel * Math.abs(t))
function numIn(key, label, unit) { return `<div class="q"><label>${label}</label><input class="num" inputmode="decimal" data-k="${key}" autocomplete="off">${unit ? `<span class="small muted">${unit}</span>` : ''}<span class="res" data-r="${key}"></span></div>` }
function lk(list) { return `<div class="links">对照教材：${list.map(([b, p, t]) => `<a href="#/r/${b}/${p}">${({ b1: '《从硅到一位数据》', b2: '《晶圆上的化学》', b3: '《从电压到良率》', pe: '晶圆研习' })[b]} ${typeof p === 'number' ? 'p' + p : ''}${t ? ' ' + t : ''}</a>`).join('')}</div>` }
function lkPe(list) { return list.map(([id, t]) => `<a href="#/p4/${id}">晶圆研习 ${id} ${t}</a>`).join('') }

function chartSVG(x, lines, opts = {}) {
  const W = 680, H = 300, L = 46, R = 74, T = 14, B = 28
  const lo = Math.min(...x, ...lines.map(l => l.y)), hi = Math.max(...x, ...lines.map(l => l.y))
  const pad = (hi - lo) * 0.08 || 1
  const y0 = lo - pad, y1 = hi + pad
  const X = i => L + (W - L - R) * (x.length === 1 ? 0.5 : i / (x.length - 1))
  const Y = v => T + (H - T - B) * (1 - (v - y0) / (y1 - y0))
  let g = ''
  for (const l of lines) g += `<line x1="${L}" x2="${W - R}" y1="${Y(l.y)}" y2="${Y(l.y)}" stroke="${l.c}" stroke-width="${l.w || 1.2}" ${l.dash ? 'stroke-dasharray="5 4"' : ''}/><text x="${W - R + 4}" y="${Y(l.y) + 4}" font-size="12" fill="${l.c}">${esc(l.t)}</text>`
  g += `<polyline fill="none" stroke="#7c8c8f" stroke-width="1.3" points="${x.map((v, i) => X(i) + ',' + Y(v)).join(' ')}"/>`
  x.forEach((v, i) => {
    const hl = opts.hl && opts.hl.includes(i), sel = opts.sel && opts.sel.includes(i)
    g += `<circle data-pt="${i}" cx="${X(i)}" cy="${Y(v)}" r="${sel || hl ? 6 : 4.2}" fill="${hl ? '#c0392b' : sel ? '#e6a23c' : '#1f6f8b'}" stroke="#fff" stroke-width="1.2" style="cursor:pointer"/>`
    if (i % 5 === 4 || i === 0) g += `<text x="${X(i)}" y="${H - 8}" font-size="11" text-anchor="middle" fill="#7c8c8f">${i + 1}</text>`
  })
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || '控制图')}">${g}</svg>`
}

// ---------- 页面 ----------
const LIST = [
  ['imr', 'I–MR 控制图', '每次只有一个值时，算中心线、控制限和移动极差'],
  ['xbar', 'X̄–R 控制图', '每批多片组成子组，用 A₂、D₄ 算控制限'],
  ['rules', '判异规则', '看图找出最先触发的规则和位置'],
  ['cpk', 'Cp / Cpk', '从 30 个测值估计能力，判断离哪一侧更近'],
  ['doe', '2³ 全因子 DOE', '算主效应、交互作用，并用重复判断是否显著'],
  ['grr', '量具 R&R', '平均值–极差法：EV、AV、%GRR、ndc'],
  ['calc', '工艺计算', '氧化时间、硅消耗、过刻窗口、良率、保持时间、串联速率']
]
const state = { seed: {} }
const seedOf = id => state.seed[id] || (state.seed[id] = 1 + Math.floor(Math.random() * 1e6))

function index() {
  return `<p class="muted small">每题数据随机生成，可点「换一组数据」反复练。先自己算，再核对；答案给出逐步过程，并链接回三本书和晶圆研习的对应页。</p>
  ${LIST.map(([id, t, d]) => `<a class="sec" href="#/x/${id}"><div class="t"><b>${t}</b><small>${d}</small></div><span class="p">${(root.PXdone || {})[id] ? '已练 ' + root.PXdone[id] + ' 次' : ''}</span></a>`).join('')}
  <p class="note">常数来源：控制图系数 A₂、D₃、D₄ 取自 NIST/SEMATECH e-Handbook 6.3.2.1；d₂ 为正态极差均值；量具 R&R 的 K₁、K₂、K₃ 按 AIAG MSA 第 4 版平均值–极差法。现场以所属部门批准的方法与规则为准。</p>`
}

function page(id) {
  const seed = seedOf(id)
  const head = `<div class="row" style="margin-bottom:4px"><span class="grow small muted">数据编号 ${seed}</span><button class="btn small" data-x="new">换一组数据</button></div>`
  return `<div class="ex" data-ex="${id}">${head}${(EX[id] || (() => '未知练习'))(seed)}</div>`
}

const EX = {}
const SOL = {}

EX.imr = seed => {
  const g = genIMR(seed), m = imr(g.x)
  SOL.imr = { xbar: m.xbar, mrbar: m.mrbar, ucl: m.ucl, lcl: m.lcl, mrucl: m.mrucl, _m: m, _g: g }
  return `<p>某刻蚀站每批只量一片监控片的 ${g.what}，按生产顺序得到 20 个值（${g.unit}）。用 I–MR 图建立控制限。</p>
  <div class="data"><table><tr><th>#</th>${g.x.map((_, i) => `<th>${i + 1}</th>`).join('')}</tr><tr><th>x</th>${g.x.map(v => `<td>${v.toFixed(2)}</td>`).join('')}</tr><tr><th>MR</th><td>—</td>${m.mr.map(v => `<td>${v.toFixed(2)}</td>`).join('')}</tr></table></div>
  <h3>1. 先算两个平均</h3>${numIn('xbar', 'x̄（20 个值的平均）', 'nm')}${numIn('mrbar', 'MR̄（19 个移动极差的平均）', 'nm')}
  <h3>2. 控制限</h3>
  <p class="small muted">I 图：UCL/LCL = x̄ ± 2.66·MR̄（2.66 = 3/d₂，n = 2 时 d₂ = 1.128）。MR 图：UCL = D₄·MR̄ = 3.267·MR̄，LCL = 0。</p>
  ${numIn('ucl', 'I 图 UCL', 'nm')}${numIn('lcl', 'I 图 LCL', 'nm')}${numIn('mrucl', 'MR 图 UCL', 'nm')}
  <div class="row"><button class="btn pri" data-x="check">核对</button><button class="btn" data-x="show">看答案</button></div>
  <div data-sol hidden></div>
  ${lk([['b3', 71, '每次只有一片时怎么算控制限'], ['b1', 118, '控制图在问过程有没有变化'], ['b3', 70, '规格与控制限分别回答什么']])}`
}
SOL.imrText = () => {
  const { _m: m } = SOL.imr
  return `<ol><li>x̄ = Σx / 20 = <b>${f(m.xbar, 4)}</b> nm；MR̄ = Σ|xᵢ − xᵢ₋₁| / 19 = <b>${f(m.mrbar, 4)}</b> nm。</li>
  <li>I 图：UCL = ${f(m.xbar, 4)} + 2.66 × ${f(m.mrbar, 4)} = <b>${f(m.ucl, 4)}</b>；LCL = <b>${f(m.lcl, 4)}</b> nm。</li>
  <li>MR 图：UCL = 3.267 × ${f(m.mrbar, 4)} = <b>${f(m.mrucl, 4)}</b> nm。</li>
  <li>由 MR̄ 估计的短期 σ = MR̄/1.128 = ${f(m.sigma, 4)} nm。</li></ol>
  <div class="chart">${chartSVG(SOL.imr._g.x, [{ y: m.ucl, c: '#c0392b', t: 'UCL' }, { y: m.xbar, c: '#0b6b61', t: 'CL' }, { y: m.lcl, c: '#c0392b', t: 'LCL' }], { label: 'I 图' })}</div>
  <p class="note">这里用同一批数据算限并判断（第一阶段）。若图上已有点越限，应先调查并剔除有可归属原因的点，再重算限。</p>`
}
EX.xbar = seed => {
  const g = genXbar(seed), m = xbarR(g.g)
  SOL.xbar = { xbb: m.xbb, rbar: m.rbar, ucl: m.ucl, lcl: m.lcl, rucl: m.rucl, _m: m, _g: g }
  return `<p>每批取 ${g.n} 片测 ${g.what}，共 20 批（${g.unit}）。表中已算出每批的均值 X̄ᵢ 和极差 Rᵢ。</p>
  <div class="data"><table><tr><th>批</th>${g.g[0].map((_, j) => `<th>x${j + 1}</th>`).join('')}<th>X̄ᵢ</th><th>Rᵢ</th></tr>${g.g.map((row, i) => `<tr><td>${i + 1}</td>${row.map(v => `<td>${v.toFixed(1)}</td>`).join('')}<td>${m.means[i].toFixed(3)}</td><td>${m.ranges[i].toFixed(1)}</td></tr>`).join('')}</table></div>
  <p class="small muted">n = ${g.n} 时：A₂ = ${K.A2[g.n]}，D₃ = 0，D₄ = ${K.D4[g.n]}。</p>
  ${numIn('xbb', 'X̿（总均值）', 'nm')}${numIn('rbar', 'R̄（平均极差）', 'nm')}${numIn('ucl', 'X̄ 图 UCL', 'nm')}${numIn('lcl', 'X̄ 图 LCL', 'nm')}${numIn('rucl', 'R 图 UCL', 'nm')}
  <div class="row"><button class="btn pri" data-x="check">核对</button><button class="btn" data-x="show">看答案</button></div>
  <div data-sol hidden></div>
  ${lk([['b3', 72, '同批多片可以用子组均值与极差'], ['b1', 118, '合理子组怎样选']])}`
}
SOL.xbarText = () => {
  const { _m: m, _g: g } = SOL.xbar
  return `<ol><li>X̿ = ΣX̄ᵢ/20 = <b>${f(m.xbb, 4)}</b>；R̄ = ΣRᵢ/20 = <b>${f(m.rbar, 4)}</b>。</li>
  <li>X̄ 图：X̿ ± A₂R̄ = ${f(m.xbb, 4)} ± ${K.A2[g.n]} × ${f(m.rbar, 4)} → UCL <b>${f(m.ucl, 4)}</b>，LCL <b>${f(m.lcl, 4)}</b>。</li>
  <li>R 图：UCL = D₄R̄ = ${K.D4[g.n]} × ${f(m.rbar, 4)} = <b>${f(m.rucl, 4)}</b>，LCL = 0。</li>
  <li>组内 σ 估计 = R̄/d₂ = ${f(m.rbar, 4)}/${K.d2[g.n]} = ${f(m.sigma, 4)}。</li></ol>
  <div class="chart">${chartSVG(m.means, [{ y: m.ucl, c: '#c0392b', t: 'UCL' }, { y: m.xbb, c: '#0b6b61', t: 'CL' }, { y: m.lcl, c: '#c0392b', t: 'LCL' }], { label: 'X̄ 图' })}</div>
  <div class="chart">${chartSVG(m.ranges, [{ y: m.rucl, c: '#c0392b', t: 'UCL' }, { y: m.rbar, c: '#0b6b61', t: 'R̄' }], { label: 'R 图' })}</div>`
}
EX.rules = seed => {
  const g = genRules(seed)
  if (!g) return '<p>生成失败，请换一组数据。</p>'
  SOL.rules = g
  const s = g.s, cl = g.cl
  const lines = [3, 2, 1, 0, -1, -2, -3].map(k => ({ y: cl + k * s, c: k === 0 ? '#0b6b61' : Math.abs(k) === 3 ? '#c0392b' : '#b7c3bf', t: k === 0 ? 'CL' : (k > 0 ? '+' : '−') + Math.abs(k) + 'σ', dash: Math.abs(k) < 3 && k !== 0 }))
  SOL.rules._lines = lines
  return `<p>中心线 CL = ${cl}，σ = ${s}（来自稳定基准期）。下图是之后 25 批的值。先判断是否有异常；有的话，点出最先触发的那个点（触发规则所需的最后一点）。</p>
  <div class="chart" data-pick>${chartSVG(g.x, lines, { label: '判异练习' })}</div>
  <p class="small muted">点图上的点可以选中/取消。已选：<span data-picked>无</span></p>
  <div class="choice">${[0, 1, 2, 3, 5, 6].map(k => `<button data-rule="${k}">${k ? RULES[k] : '没有触发任何规则'}</button>`).join('')}</div>
  <div class="row"><button class="btn pri" data-x="check">核对</button><button class="btn" data-x="show">看答案</button></div>
  <div data-sol hidden></div>
  <p class="note">规则编号沿用 ISO 7870-2 / JIS Z 9020-2 附录的常用 8 条（这里练其中 5 条）。实际报警以厂内批准的规则为准。</p>
  ${lk([['b3', 72, '为什么规则要预先约定'], ['b1', 118]])}`
}
SOL.rulesText = () => {
  const g = SOL.rules
  if (g.kind === 0) return `<p><b>没有触发。</b>所有点都在 ±3σ 内，也没有满足连续点规则的排列。</p><div class="chart">${chartSVG(g.x, g._lines)}</div>`
  const first = g.hits.filter(h => h.rule === g.kind).sort((a, b) => a.end - b.end)[0]
  return `<p><b>${RULES[g.kind]}</b>。最先在第 <b>${first.end + 1}</b> 点触发，相关的点：${first.pts.map(i => i + 1).join('、')}（红色）。</p><div class="chart">${chartSVG(g.x, g._lines, { hl: first.pts })}</div>
  <p class="note">触发后要做的是：确认量测与数据完整，查同一时间段的设备事件、配方和来料，再决定是否需要停站或扩大影响范围。</p>`
}
EX.cpk = seed => {
  const g = genCpk(seed)
  const mu = mean(g.x), s = sd(g.x), c = capability(g.usl, g.lsl, mu, s)
  SOL.cpk = { mu, s, cp: c.cp, cpk: c.cpk, need: g.lsl + 3 * 1.33 * s, _c: c, _g: g }
  return `<p>某膜厚规格为 ${g.lsl.toFixed(1)}–${g.usl.toFixed(1)} nm（目标 ${g.target}）。过程已确认稳定，连续 30 片测值如下。</p>
  <div class="data"><table><tr>${g.x.slice(0, 10).map(v => `<td>${v.toFixed(2)}</td>`).join('')}</tr><tr>${g.x.slice(10, 20).map(v => `<td>${v.toFixed(2)}</td>`).join('')}</tr><tr>${g.x.slice(20).map(v => `<td>${v.toFixed(2)}</td>`).join('')}</tr></table></div>
  ${numIn('mu', '均值 μ', 'nm')}${numIn('s', '样本标准差 s（n − 1）', 'nm')}${numIn('cp', 'Cp', '')}${numIn('cpk', 'Cpk', '')}
  <div class="choice" data-side>${['离上限更近', '离下限更近'].map((t, i) => `<button data-side="${i}">${t}</button>`).join('')}</div>
  <div class="row"><button class="btn pri" data-x="check">核对</button><button class="btn" data-x="show">看答案</button></div>
  <div data-sol hidden></div>
  ${lk([['b1', 119, 'Cₚ 和 Cₚₖ 说的是余量'], ['b3', 73, 'Cp 与 Cpk 怎样变成工艺余量']])}`
}
SOL.cpkText = () => {
  const { _c: c, _g: g, mu, s } = SOL.cpk
  const side = c.cpu < c.cpl ? '上限' : '下限'
  const tgtMu = c.cpu < c.cpl ? g.usl - 3 * 1.33 * s : g.lsl + 3 * 1.33 * s
  return `<ol><li>μ = <b>${f(mu, 4)}</b>，s = <b>${f(s, 4)}</b> nm。</li>
  <li>Cp = (USL − LSL)/(6s) = ${f(g.usl - g.lsl, 3)}/(6 × ${f(s, 4)}) = <b>${f(c.cp, 3)}</b>。</li>
  <li>Cpu = (USL − μ)/(3s) = ${f(c.cpu, 3)}；Cpl = (μ − LSL)/(3s) = ${f(c.cpl, 3)}；Cpk = min = <b>${f(c.cpk, 3)}</b>，离<b>${side}</b>更近。</li>
  <li>${c.cp < 1.33 ? `Cp 只有 ${f(c.cp, 3)}，即使均值完全居中 Cpk 也到不了 1.33，需要先降波动。` : `σ 不变时，把均值移到 ${f(tgtMu, 3)} nm 一侧以内即可让该侧达到 1.33；最理想是回到目标 ${g.target}。`}</li></ol>
  <p class="note">这里用 30 个连续值的总体标准差，严格说算出来的是 Pp/Ppk 一类的整体能力；若用控制图的 R̄/d₂ 估计组内 σ，结果会不同。汇报时写清 σ 的估计方法。</p>`
}
EX.doe = seed => {
  const g = genDoe(seed), m = doe(g.y)
  SOL.doe = { A: m.eff.A, B: m.eff.B, C: m.eff.C, AB: m.eff.AB, _m: m, _g: g }
  const sig = Object.keys(m.eff).filter(k => Math.abs(m.t[k]) > m.tcrit)
  SOL.doe._sig = sig
  return `<p>刻蚀条件 2³ 全因子实验，每个条件两片独立重复（标准顺序）。响应：${g.resp}。</p>
  <div class="data"><table><tr><th>No.</th><th>A</th><th>B</th><th>C</th><th>y₁</th><th>y₂</th><th>ȳ</th></tr>${g.y.map((rep, i) => `<tr><td>${i + 1}</td><td>${DOE_COLS.A[i] > 0 ? '+' : '−'}</td><td>${DOE_COLS.B[i] > 0 ? '+' : '−'}</td><td>${DOE_COLS.C[i] > 0 ? '+' : '−'}</td><td>${rep[0].toFixed(1)}</td><td>${rep[1].toFixed(1)}</td><td>${m.ybar[i].toFixed(2)}</td></tr>`).join('')}</table></div>
  <p class="small muted">${g.factors.map(([k, n, lo, hi]) => `${k} = ${n}（− ${lo} / + ${hi}）`).join('；')}</p>
  <h3>1. 效应 = 高水平平均 − 低水平平均</h3>
  ${numIn('A', 'A 主效应', 'nm/min')}${numIn('B', 'B 主效应', 'nm/min')}${numIn('C', 'C 主效应', 'nm/min')}${numIn('AB', 'AB 交互作用', 'nm/min')}
  <h3>2. 哪些效应显著（α = 0.05）？</h3>
  <p class="small muted">用 8 组重复估计误差：s² = 各组方差的平均，自由度 8；效应的标准误 SE = 2s/√16 = s/2；|效应/SE| &gt; t₀.₉₇₅(8) = 2.306 记为显著。</p>
  <div class="choice" data-multi>${['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC'].map(k => `<button data-eff="${k}">${k}</button>`).join('')}</div>
  <div class="row"><button class="btn pri" data-x="check">核对</button><button class="btn" data-x="show">看答案</button></div>
  <div data-sol hidden></div>
  ${lk([['b1', 124, '只改一个参数容易漏掉交互作用'], ['b3', 75, '在四个格子里看到交互'], ['b3', 76, '用几个独立重复检查信号'], ['b1', 125, '怎样把一个分片试验设计对']])}`
}
SOL.doeText = () => {
  const { _m: m, _sig: sig } = SOL.doe
  const rows = Object.keys(m.eff).map(k => `<tr><td>${k}</td><td>${f(m.eff[k], 3)}</td><td>${f(m.t[k], 3)}</td><td>${sig.includes(k) ? '显著' : '—'}</td></tr>`).join('')
  return `<ol><li>例如 A：No.2、4、6、8 的 ȳ 平均减去 No.1、3、5、7 的 ȳ 平均。交互 AB 用 A×B 列的符号（+：No.1、4、5、8）。</li>
  <li>s² = ${f(m.s ** 2, 4)}，s = ${f(m.s, 4)}，SE = ${f(m.se, 4)}，临界 t = ${m.tcrit}。</li></ol>
  <div class="data"><table><tr><th>效应</th><th>估计值</th><th>t</th><th>判断</th></tr>${rows}</table></div>
  <p>显著：<b>${sig.length ? sig.join('、') : '没有'}</b>。${sig.includes('AB') ? 'AB 显著时，A 的影响取决于 B 的水平，不能只看 A 的主效应下结论；画 A×B 的交互图看四个格子。' : ''}</p>
  <p class="note">显著只说明信号大于这组重复的噪声。导入前还要确认选择比、轮廓、缺陷和下游电性这些护栏指标，并在独立批次上复验。</p>`
}
EX.grr = seed => {
  const g = genGrr(seed), m = grr(g.d)
  SOL.grr = { EV: m.EV, AV: m.AV, GRR: m.GRR, PV: m.PV, pct: m.pct, ndc: m.ndc, _m: m, _g: g }
  const L = ['A', 'B', 'C']
  return `<p>CD-SEM 量具研究：10 个部位 × ${g.ops} 名测量者 × 各测 ${g.trials} 次（${g.unit}）。下表已汇总每名测量者的平均和平均极差，以及部位平均。</p>
  <details><summary class="small">展开原始数据</summary><div class="data"><table><tr><th>测量者</th><th>次</th>${[...Array(10)].map((_, i) => `<th>P${i + 1}</th>`).join('')}</tr>${g.d.map((o, oi) => [...Array(g.trials)].map((_, t) => `<tr><td>${L[oi]}</td><td>${t + 1}</td>${o.map(p => `<td>${p[t].toFixed(2)}</td>`).join('')}</tr>`).join('')).join('')}</table></div></details>
  <div class="data"><table><tr><th></th>${L.map(x => `<th>${x}</th>`).join('')}</tr><tr><td>测量者平均 x̄</td>${m.opMeans.map(v => `<td>${v.toFixed(4)}</td>`).join('')}</tr><tr><td>平均极差 R̄</td>${m.opRbar.map(v => `<td>${v.toFixed(4)}</td>`).join('')}</tr></table></div>
  <div class="data"><table><tr><th>部位</th>${m.partMeans.map((_, i) => `<th>P${i + 1}</th>`).join('')}</tr><tr><td>平均</td>${m.partMeans.map(v => `<td>${v.toFixed(3)}</td>`).join('')}</tr></table></div>
  <p class="small muted">常数：K₁ = ${K.K1[g.trials]}（${g.trials} 次），K₂ = ${K.K2[g.ops]}（${g.ops} 人），K₃ = ${K.K3[10]}（10 个部位）。</p>
  ${numIn('EV', '重复性 EV = R̿·K₁', 'nm')}${numIn('AV', '再现性 AV', 'nm')}${numIn('GRR', 'GRR = √(EV² + AV²)', 'nm')}${numIn('PV', '部位变差 PV = Rp·K₃', 'nm')}${numIn('pct', '%GRR = 100·GRR/TV', '%')}${numIn('ndc', 'ndc（取整数）', '')}
  <div class="row"><button class="btn pri" data-x="check">核对</button><button class="btn" data-x="show">看答案</button></div>
  <div data-sol hidden></div>
  ${lk([['b1', 115, '先知道测量系统能分辨多小'], ['b3', 65, '如何知道 0.3 nm 的差别有多可信']])}`
}
SOL.grrText = () => {
  const { _m: m } = SOL.grr
  const judge = m.pct < 10 ? '可接受（< 10%）' : m.pct <= 30 ? '视用途可能可接受（10–30%）' : '需要改进（> 30%）'
  return `<ol><li>R̿ = 三名测量者 R̄ 的平均 = ${f(m.rbb, 4)}；EV = ${f(m.rbb, 4)} × ${K.K1[m.trials]} = <b>${f(m.EV, 4)}</b>。</li>
  <li>x̄diff = 最大 − 最小测量者平均 = ${f(m.xdiff, 4)}；AV = √[(x̄diff·K₂)² − EV²/(n·r)] = √[(${f(m.xdiff, 4)}×${K.K2[m.ops]})² − ${f(m.EV, 4)}²/(10×${m.trials})] = <b>${f(m.AV, 4)}</b>（根号内为负时取 0）。</li>
  <li>GRR = √(EV² + AV²) = <b>${f(m.GRR, 4)}</b>。</li>
  <li>Rp = 部位平均的极差 = ${f(m.rp, 4)}；PV = Rp × ${K.K3[10]} = <b>${f(m.PV, 4)}</b>。</li>
  <li>TV = √(GRR² + PV²) = ${f(m.TV, 4)}；%GRR = <b>${f(m.pct, 3)}%</b>，${judge}。</li>
  <li>ndc = 1.41 × PV/GRR = ${f(1.41 * m.PV / m.GRR, 3)} → <b>${m.ndc}</b>（AIAG 建议 ≥ 5）。</li></ol>
  <p class="note">%GRR 以总变差为分母时，取样的部位必须覆盖实际工艺范围；部位挑得太接近，PV 偏小会让量具看起来更差。也可以改用规格宽度做分母，结论要写清用的是哪一种。</p>`
}
EX.calc = seed => {
  const r = rng(seed)
  const A = rnd(80 + r() * 60, 0), B = rnd(1800 + r() * 1200, 0), x1 = rnd(10 + r() * 30, 0), x2 = x1 + rnd(15 + r() * 25, 0)
  const ox = rnd(8 + r() * 20, 1)
  const t1 = rnd(45 + r() * 15, 0), t2 = t1 + rnd(5 + r() * 12, 0), rT = rnd(18 + r() * 12, 0), rS = rnd(0.8 + r() * 1.2, 1), maxL = rnd(0.8 + r() * 0.8, 1)
  const Ar = rnd(0.5 + r() * 1.5, 2), D0 = rnd(0.05 + r() * 0.25, 2)
  const C = rnd(18 + r() * 10, 0), dV = rnd(0.12 + r() * 0.15, 2), I = rnd(60 + r() * 120, 0)
  const cb = 1.0, hm = 0.010, ks = rnd(0.002 + r() * 0.1, 3)
  const w = proc.etchWindow(t1, t2, rT, rS, maxL)
  SOL.calc = { dt: proc.dealGrove(A, B, x1, x2), si: proc.siConsumed(ox), rise: ox - proc.siConsumed(ox), tmin: w.tmin, tmax: w.tmax, Y: 100 * proc.poisson(Ar, D0), tr: proc.retention(C, dV, I), J: proc.series(cb, hm, ks) * 1000,
    _p: { A, B, x1, x2, ox, t1, t2, rT, rS, maxL, Ar, D0, C, dV, I, cb, hm, ks, w } }
  return `<h3>1. Deal–Grove 氧化时间</h3><p>用教学常数 A = ${A} nm、B = ${B} nm²/h，同一外部条件下把氧化层从 ${x1} nm 长到 ${x2} nm 要多久？</p>${numIn('dt', 'Δt', 'h')}
  <h3>2. 热氧化的硅消耗</h3><p>平坦裸硅长出 ${ox} nm 致密热氧化层（ρSi = 2.33、ρox = 2.20 g/cm³，M = 28.09、60.08 g/mol）。</p>${numIn('si', '消耗的硅厚度', 'nm')}${numIn('rise', '顶面相对原表面升高', 'nm')}
  <h3>3. 湿刻过刻窗口</h3><p>两处目标氧化膜 ${t1} 与 ${t2} nm，目标层速率 ${rT} nm/min，停止层速率 ${rS} nm/min。要两处都刻通，且最先刻通处停止层损失 ≤ ${maxL} nm。</p>${numIn('tmin', '总时间下限', 'min')}${numIn('tmax', '总时间上限', 'min')}
  <h3>4. Poisson 良率</h3><p>有效敏感面积 A = ${Ar} cm²，随机致命缺陷密度 D₀ = ${D0} /cm²。</p>${numIn('Y', '预计良率 Y', '%')}
  <h3>5. 保持时间</h3><p>C = ${C} fF，允许电压差 ΔV = ${dV} V，净漏电 ${I} fA（视为常数）。</p>${numIn('tr', '保持时间 t', 'ms')}
  <h3>6. 串联速率</h3><p>cᵦ = 1.0 mol/m³，hₘ = 0.010 m/s，kₛ = ${ks} m/s。</p>${numIn('J', '通量 J', 'mmol/(m²·s)')}
  <div class="row"><button class="btn pri" data-x="check">核对</button><button class="btn" data-x="show">看答案</button></div>
  <div data-sol hidden></div>
  ${lk([['b2', 30, '同样增长 20 nm，耗时一样吗'], ['b2', 28, '长出 10 nm 氧化层消耗多少硅'], ['b2', 84, '练习 C 解答'], ['b1', 122, '良率是分子和分母的比'], ['b2', 72, '容量、漏电和写入初值'], ['b2', 22, '串联速率推导']])}`
}
SOL.calcText = () => {
  const s = SOL.calc, p = s._p
  return `<ol>
  <li>Δt = (x₂² − x₁² + A(x₂ − x₁))/B = (${p.x2}² − ${p.x1}² + ${p.A}×${p.x2 - p.x1})/${p.B} = <b>${f(s.dt, 3)} h</b>。</li>
  <li>y/x = (28.09/2.33)/(60.08/2.20) ≈ 0.441，硅消耗 <b>${f(s.si, 3)} nm</b>，顶面升高 <b>${f(s.rise, 3)} nm</b>。</li>
  <li>两处分别在 ${f(p.w.first, 3)} 与 ${f(p.w.last, 3)} min 刻通。下限 = 最晚刻通 = <b>${f(s.tmin, 3)}</b> min；上限 = 最先刻通 + ${p.maxL}/${p.rS} = <b>${f(s.tmax, 3)}</b> min${s.tmax < s.tmin ? '。上限小于下限：没有可行窗口，要先改善膜厚均匀性或提高选择比' : ''}。</li>
  <li>Y = exp(−A·D₀) = exp(−${p.Ar}×${p.D0}) = <b>${f(s.Y, 3)}%</b>。只在缺陷随机、独立且没有冗余修复时适用。</li>
  <li>t = C·ΔV/I = ${p.C} fF × ${p.dV} V / ${p.I} fA = <b>${f(s.tr, 3)} ms</b>。</li>
  <li>J = cᵦ/(1/hₘ + 1/kₛ) = 1/(100 + ${f(1 / p.ks, 4)}) = <b>${f(s.J, 3)}</b> mmol/(m²·s)。${1 / p.ks > 100 ? '表面反应阻力更大，升温更有效。' : '传质阻力更大，改善供给更有效。'}</li></ol>`
}

// ---------- 核对 ----------
const TOL = {
  imr: { xbar: [0.0005, 0.005], mrbar: [0.01, 0.005], ucl: [0.0005, 0.01], lcl: [0.0005, 0.01], mrucl: [0.01, 0.01] },
  xbar: { xbb: [0.0005, 0.01], rbar: [0.01, 0.01], ucl: [0.0005, 0.02], lcl: [0.0005, 0.02], rucl: [0.01, 0.02] },
  cpk: { mu: [0.0005, 0.01], s: [0.01, 0.005], cp: [0.01, 0.01], cpk: [0.01, 0.01] },
  doe: { A: [0.02, 0.06], B: [0.02, 0.06], C: [0.02, 0.06], AB: [0.02, 0.06] },
  grr: { EV: [0.02, 0.002], AV: [0.03, 0.003], GRR: [0.02, 0.002], PV: [0.02, 0.003], pct: [0.03, 0.3], ndc: [0, 0] },
  calc: { dt: [0.01, 0.005], si: [0.01, 0.01], rise: [0.01, 0.01], tmin: [0.01, 0.005], tmax: [0.01, 0.005], Y: [0.01, 0.1], tr: [0.01, 0.1], J: [0.01, 0.005] }
}
function check(el, id, nav) {
  let all = 0, ok = 0
  el.querySelectorAll('input[data-k]').forEach(inp => {
    const k = inp.dataset.k, t = SOL[id][k], [rel, abs] = TOL[id][k]
    const u = parseFloat(inp.value.replace(/[，,]/g, '.').replace(/[^\d.eE+\-]/g, ''))
    const res = el.querySelector(`[data-r="${k}"]`)
    all++
    if (inp.value.trim() === '') { res.innerHTML = ''; return }
    const good = k === 'ndc' ? u === t : close(u, t, rel, abs)
    if (good) ok++
    res.innerHTML = good ? '<span class="ok">✓</span>' : '<span class="ng">✗</span>'
  })
  let msg = ''
  if (id === 'rules') {
    const g = SOL.rules, pick = el._rule, sel = el._sel || []
    const first = g.kind ? g.hits.filter(h => h.rule === g.kind).sort((a, b) => a.end - b.end)[0] : null
    const ruleOk = pick === g.kind
    const ptOk = g.kind === 0 ? sel.length === 0 : sel.includes(first.end)
    el.querySelectorAll('[data-rule]').forEach(b => { b.classList.remove('ok', 'ng'); if (+b.dataset.rule === pick) b.classList.add(ruleOk ? 'ok' : 'ng') })
    msg = `规则${ruleOk ? '<span class="ok">正确</span>' : '<span class="ng">不对</span>'}，位置${ptOk ? '<span class="ok">正确</span>' : '<span class="ng">不对</span>'}。`
    all = 2; ok = (ruleOk ? 1 : 0) + (ptOk ? 1 : 0)
  }
  if (id === 'cpk') {
    const c = SOL.cpk._c, want = c.cpu < c.cpl ? 0 : 1, pick = el._side
    el.querySelectorAll('[data-side]').forEach(b => { b.classList.remove('ok', 'ng'); if (+b.dataset.side === pick) b.classList.add(pick === want ? 'ok' : 'ng') })
    all++; if (pick === want) ok++
  }
  if (id === 'doe') {
    const sig = SOL.doe._sig, pick = el._eff || []
    const good = sig.length === pick.length && sig.every(k => pick.includes(k))
    el.querySelectorAll('[data-eff]').forEach(b => { b.classList.remove('ok', 'ng'); if (pick.includes(b.dataset.eff)) b.classList.add(sig.includes(b.dataset.eff) ? 'ok' : 'ng') })
    all++; if (good) ok++
    msg = good ? '' : '显著项的选择不完全对。'
  }
  nav.toast(`${ok}/${all} 正确。${msg.replace(/<[^>]+>/g, '')}`)
  if (ok === all) { root.PXdone = root.PXdone || {}; root.PXdone[id] = (root.PXdone[id] || 0) + 1; nav.saveDone && nav.saveDone() }
}
function bind(el, id, nav) {
  el.addEventListener('click', e => {
    const b = e.target.closest('button, circle[data-pt]')
    if (!b) return
    if (b.dataset.x === 'new') { state.seed[id] = 1 + Math.floor(Math.random() * 1e6); nav.rerender(); return }
    if (b.dataset.x === 'check') return check(el, id, nav)
    if (b.dataset.x === 'show') { const s = el.querySelector('[data-sol]'); s.hidden = false; s.innerHTML = `<div class="steps">${SOL[id + 'Text']()}</div>`; s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
    if (b.dataset.rule !== undefined) { el._rule = +b.dataset.rule; el.querySelectorAll('[data-rule]').forEach(x => x.style.fontWeight = x === b ? '700' : ''); return }
    if (b.dataset.side !== undefined) { el._side = +b.dataset.side; el.querySelectorAll('[data-side]').forEach(x => x.style.fontWeight = x === b ? '700' : ''); return }
    if (b.dataset.eff) { el._eff = el._eff || []; const k = b.dataset.eff; el._eff = el._eff.includes(k) ? el._eff.filter(x => x !== k) : [...el._eff, k]; b.style.fontWeight = el._eff.includes(k) ? '700' : ''; b.style.outline = el._eff.includes(k) ? '2px solid var(--cc)' : ''; return }
    if (b.dataset.pt !== undefined && el.querySelector('[data-pick]') && el.querySelector('[data-pick]').contains(b)) {
      const i = +b.dataset.pt; el._sel = el._sel || []
      el._sel = el._sel.includes(i) ? el._sel.filter(x => x !== i) : [...el._sel, i]
      const g = SOL.rules
      el.querySelector('[data-pick]').innerHTML = chartSVG(g.x, g._lines, { sel: el._sel })
      el.querySelector('[data-picked]').textContent = el._sel.length ? el._sel.map(x => '第 ' + (x + 1) + ' 点').join('、') : '无'
    }
  })
}

root.PX = { LIST, index, page, bind, calc: { mean, sd, range, imr, xbarR, rules, capability, doe, grr, proc, rng, normal }, gen: { genIMR, genXbar, genRules, genCpk, genDoe, genGrr }, K }
})(typeof window !== 'undefined' ? window : globalThis)
