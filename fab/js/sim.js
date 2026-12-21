// 工艺模型、故障、量测和生产线推进。纯计算，不依赖页面，可用 node 直接测试。
// 模型形式来自公开教科书（Grove 模型、Deal-Grove、Preston 式）；设备参数、管制界限和故障大小都是虚构的。
export const KB = 8.617e-5            // eV/K
export const K0 = 273.15

export function rng(seed) {           // mulberry32
  let a = seed >>> 0
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  f.g = (sd = 1) => { let u = 0; while (!u) u = f(); return sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * f()) }
  f.pick = a => a[Math.floor(f() * a.length)]
  f.range = (lo, hi) => lo + (hi - lo) * f()
  return f
}

// 49 点：中心 1、内圈 8、中圈 16、外圈 24
export const RINGS = [[0, 1], [0.33, 8], [0.66, 16], [0.97, 24]]
export const SITES = RINGS.flatMap(([r, n]) => Array.from({ length: n }, (_, i) => [r, i / n * 2 * Math.PI]))
export function siteInterp(v) {       // 49 个测量值 → 任意 (r, θ) 的插值
  const start = [0, 1, 9, 25]
  const ring = (k, th) => { const n = RINGS[k][1]; if (n === 1) return v[0]; const x = ((th / (2 * Math.PI)) % 1 + 1) % 1 * n, i = Math.floor(x), f = x - i; return v[start[k] + i % n] * (1 - f) + v[start[k] + (i + 1) % n] * f }
  return (r, th) => { let k = 0; while (k < 2 && r > RINGS[k + 1][0]) k++; const a = RINGS[k][0], b = RINGS[k + 1][0], f = Math.min(1.05, (r - a) / (b - a)); return ring(k, th) * (1 - f) + ring(k + 1, th) * f }
}
export const mean = a => a.reduce((s, x) => s + x, 0) / a.length
export const unif = a => (Math.max(...a) - Math.min(...a)) / (2 * mean(a)) * 100   // 面内均匀性 %
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const rad = (T, Tw) => T ** 4 - Tw ** 4      // 辐射散热

// ───────── 各工序 ─────────
// true state s：腔体里真实的状态；log：设备屏幕显示的值。两者可以不一致，这正是要找的东西。
export const PROC = {
  cvd: {
    units: ['A', 'B', 'C'], dt: 0.5, target: 100, spec: 6, dec: 1,
    base: () => ({ Tin: 640, Tout: 640, P: 20, Fs: 500, Fc: 500, time: 60, cap: 1, clog: 0, clogTh: 0 }),
    knobs: { T: [-10, 10, 1, '℃'], Fs: [400, 600, 10, 'sccm'], P: [16, 24, 0.5, 'Torr'], time: [40, 80, 1, 's'] },
    tweak: { T: s => { s.Tin += 5; s.Tout += 5 }, Fs: s => { s.Fs *= 1.1 }, P: s => { s.P *= 1.1 } },
    rate(s, r, th) {                  // nm/min
      const w = smooth(r, 0.35, 1), T = s.Tin + (s.Tout - s.Tin) * w + K0
      const ks = Math.exp(-1.6 / KB * (1 / T - 1 / (640 + K0)))           // 表面反应 Ea = 1.6 eV
      const Q = s.Fs + s.Fc, hg = 4 * Math.sqrt(Q / 1000) * (1 + 0.02 * r * r)   // 气相传质
      const C = (s.P / 20) * (s.Fs / Q) / 0.5
      const local = 1 - s.clog * Math.exp(-(((r * Math.cos(th) - 0.55 * Math.cos(s.clogTh)) ** 2 + (r * Math.sin(th) - 0.55 * Math.sin(s.clogTh)) ** 2) / 0.12))
      return 100 * C * ks * hg / (ks + hg) * 5 / 4 * local
    },
    value(s, r, th) { return this.rate(s, r, th) * s.time / 60 },
    log(s, e, g) {                    // e：显示误差
      const pw = (T, b) => b * rad(T + K0, 600) / rad(640 + K0, 600)
      return { Tin: s.Tin + (e.tc || 0) + g(0.12), Tout: s.Tout + (e.tc || 0) + g(0.12), pwIn: pw(s.Tin, 62) + g(0.1), pwOut: Math.min(100, pw(s.Tout, 78) / s.cap) + g(0.1),
        Fs: s.Fs * (1 + (e.fs || 0)) + g(0.6), Fc: s.Fc + g(0.6), P: s.P * (1 + (e.p || 0)) + g(0.015), apc: 35 * ((s.Fs + s.Fc) / 1000) / (s.P / 20) + g(0.1) }
    }
  },
  ox: {
    units: ['F1', 'F2'], dt: 1, target: 50, spec: 2.5, dec: 2, batch: true,
    base: () => ({ Tt: 1000, Tc: 1000, Tb: 1000, atm: 1013, h2o: 1, time: 33, O2: 10 }),
    knobs: { T: [-30, 30, 1, '℃'], atm: [940, 1040, 1, 'hPa'], time: [10, 90, 1, 'min'], h2o: [0, 100, 1, 'ppm'] },
    tweak: { T: s => { s.Tt += 5; s.Tc += 5; s.Tb += 5 }, time: s => { s.time *= 1.1 } },
    // Deal-Grove：x² + A x = B (t + τ)。干氧 1000 ℃：A = 0.165 µm，B = 0.0117 µm²/h，τ = 0.37 h
    dg(TC, atm, h2o, min) {
      const T = TC + K0, T0 = 1273.15, p = atm / 1013, w = 1 + 0.004 * (h2o - 1)
      const B = 0.0117 * Math.exp(-1.23 / KB * (1 / T - 1 / T0)) * p * w, BA = 0.0117 / 0.165 * Math.exp(-2.0 / KB * (1 / T - 1 / T0)) * p * w, A = B / BA
      const xi = 0.0230, c = xi * xi + A * xi + B * min / 60   // τ 换成等效初始膜厚 23 nm
      return (-A + Math.sqrt(A * A + 4 * c)) / 2 * 1000
    },
    value(s, r, th, pos = 1) { const k = this.k || (this.k = 50 / this.dg(1000, 1013, 1, 33)); return k * this.dg([s.Tt, s.Tc, s.Tb][pos], s.atm, s.h2o, s.time) * (1 + 0.004 * r * r) },
    log(s, e, g) { const pw = T => 55 * rad(T + K0, 500) / rad(1273.15, 500); return { Tt: s.Tt + g(0.15), Tc: s.Tc + g(0.15), Tb: s.Tb + (e.tcb || 0) + g(0.15), pwT: pw(s.Tt) + g(0.08), pwB: pw(s.Tb) + 6 + g(0.08), O2: s.O2 + g(0.02), atm: s.atm + g(0.4), h2o: s.h2o + g(0.15) } }
  },
  etch: {
    units: ['A', 'B'], dt: 0.5, target: 300, spec: 15, dec: 1,
    base: () => ({ RF: 1500, gas: 100, P: 30, time: 60, wall: 1, ring: 0 }),
    knobs: { RF: [1000, 2000, 20, 'W'], gas: [60, 140, 2, 'sccm'], time: [40, 80, 1, 's'], ring: [0, 1, 0.05, ''] },
    tweak: { RF: s => { s.RF *= 1.1 }, gas: s => { s.gas *= 1.1 } },
    value(s, r) { return 300 * (s.RF / 1500) ** 0.7 * (s.gas / 100) ** 0.3 * s.wall * (1 - 0.012 * r * r) * 1.006 * (1 + 0.09 * s.ring * smooth(r, 0.72, 1)) * s.time / 60 },
    log(s, e, g, x) { return { RF: s.RF * (1 + (e.rf || 0)) + g(1.2), Vpp: 820 * (s.RF / 1500) ** 0.5 + g(2), gas: s.gas * (1 + (e.gas || 0)) + g(0.12), P: s.P + g(0.03), apc: 42 * (0.35 + 0.65 * s.gas / 100) + g(0.1), oes: 100 * s.wall * (s.RF / 1500) ** 0.6 * (s.gas / 100) ** 0.4 + g(0.5), rfh: x.rfh, ringh: x.ringh } }
  },
  cmp: {
    units: ['1', '2'], dt: 0.5, target: 200, spec: 14, dec: 1,
    base: () => ({ pre: 500, P: 3.0, V: 1.0, kp: 1, slurry: 200, ret: 0, time: 60 }),
    knobs: { P: [2, 4, 0.1, 'psi'], V: [0.6, 1.4, 0.05, 'm/s'], slurry: [80, 300, 10, 'mL/min'], time: [30, 90, 1, 's'] },
    tweak: { P: s => { s.P *= 1.1 }, time: s => { s.time *= 1.1 } },
    rr(s, r) { return 300 * (s.P / 3) * s.V * s.kp * Math.min(1.05, (s.slurry / 200) ** 0.4) * (1 + 0.010 * r * r) * 0.995 * (1 + 0.09 * s.ret * smooth(r, 0.75, 1)) },  // Preston：RR = Kp·P·V
    value(s, r) { return Math.max(0, s.pre - this.rr(s, r) * s.time / 60) },
    log(s, e, g, x) { return { P: s.P + g(0.006), rpm: 90 * s.V + g(0.1), slurry: s.slurry + g(0.8), padT: 38 * (0.45 + 0.55 * s.kp * s.P / 3 * s.V) + (200 - s.slurry) * 0.05 + g(0.12), amp: 24 * (0.3 + 0.7 * s.kp * s.P / 3) + g(0.08), pre: s.pre * (1 + (e.metro || 0)) + g(0.6), dressh: x.dressh, reth: x.reth } }
  }
}

// ───────── 故障 ─────────
// f(s, e, c)：改真实状态 s 和显示误差 e。c.h 故障开始后的小时数，c.n 该腔体故障后的批数，c.m 大小
const ramp = (h, T) => Math.min(1, Math.max(0, h / T))
export const FAULT = {
  heater: { proc: 'cvd', part: 'heater', growth: 'slow', f(s, e, c) {
    s.cap = 1 - 0.216 * ramp(c.h, 12) - 0.0026 * c.m * Math.min(16, Math.max(0, c.h - 12)); const need = 0.78 * 1; if (need / s.cap > 1) { const q = s.cap / need * rad(640 + K0, 600) + 600 ** 4; s.Tout = Math.min(s.Tout, q ** 0.25 - K0) } } },
  tc: { proc: 'cvd', part: 'tc', f(s, e, c) { const d = 2.6 * c.m * ramp(c.h, 10); s.Tin -= d; s.Tout -= d; e.tc = d } },
  mfc: { proc: 'cvd', part: 'mfc', f(s, e, c) { const d = 0.075 * c.m * ramp(c.h, 10); s.Fs *= 1 - d; e.fs = 1 / (1 - d) - 1 } },
  gauge: { proc: 'cvd', part: 'gauge', f(s, e, c) { const d = 0.045 * c.m * ramp(c.h, 8); s.P *= 1 - d; e.p = 1 / (1 - d) - 1 } },
  shower: { proc: 'cvd', part: 'shower', f(s, e, c) { s.clog = 0.075 * c.m * ramp(c.h, 10); s.clogTh = c.th } },
  season: { proc: 'etch', part: 'wall', step: true, f(s, e, c) { s.wall = 1 - 0.045 * c.m * Math.exp(-c.n / 4) } },
  fring: { proc: 'etch', part: 'fring', f(s, e, c) { s.ring = 0.75 * c.m * ramp(c.h, 12) } },
  rf: { proc: 'etch', part: 'rf', f(s, e, c) { const d = 0.065 * c.m * ramp(c.h, 9); s.RF *= 1 - d; e.rf = 1 / (1 - d) - 1 } },
  egas: { proc: 'etch', part: 'mfc', f(s, e, c) { const d = 0.15 * c.m * ramp(c.h, 9); s.gas *= 1 - d; e.gas = 1 / (1 - d) - 1 } },
  dresser: { proc: 'cmp', part: 'dresser', f(s, e, c) { s.kp = 1 - 0.055 * c.m * ramp(c.h, 11) } },
  slurry: { proc: 'cmp', part: 'slurry', f(s, e, c) { s.slurry *= 1 - 0.16 * c.m * ramp(c.h, 9) } },
  retainer: { proc: 'cmp', part: 'retainer', f(s, e, c) { s.ret = 0.65 * c.m * ramp(c.h, 11) } },
  pre: { proc: 'cmp', part: 'pre', all: true, step: true, f(s, e, c) { s.pre *= 1 + 0.022 * c.m } },
  typhoon: { proc: 'ox', part: 'atm', all: true, env: true, f(s, e, c) { s.atm -= 50 * c.m * Math.sin(Math.PI / 2 * ramp(c.h, 14)) } },
  tcb: { proc: 'ox', part: 'tcb', step: true, f(s, e, c) { const d = 6.5 * c.m; s.Tb -= d; e.tcb = d } },
  leak: { proc: 'ox', part: 'leak', f(s, e, c) { s.h2o += 9 * c.m * ramp(c.h, 10) } },
  metro: { proc: '*', part: 'metro', all: true, step: true, f(s, e, c) { e.metro = -0.016 * c.m } },
  none: { proc: '*', part: 'none', all: true, step: true, none: true, f() { } }   // 没有故障：只是偶然跳出 3σ 一次
}
// 每道工序可选的原因（下结论时的选项）
export const CAUSES = { cvd: ['heater', 'tc', 'mfc', 'gauge', 'shower', 'metro', 'none'], ox: ['typhoon', 'tcb', 'leak', 'metro', 'none'], etch: ['season', 'fring', 'rf', 'egas', 'metro', 'none'], cmp: ['dresser', 'slurry', 'retainer', 'pre', 'metro', 'none'] }

// ───────── 产线 ─────────
export class Line {
  // cfg: { proc, faults: [{ id, unit, m, on(h) , th }], seed, startLot }
  constructor(cfg) {
    this.cfg = cfg; this.p = PROC[cfg.proc]; this.r = rng(cfg.seed); this.lots = []; this.stopped = new Set(); this.metro2 = false; this.fixed = new Set()
    this.off = Object.fromEntries(this.p.units.map(u => [u, this.r.g(0.0022)]))   // 腔体之间本来就有的小差别
    this.count = Object.fromEntries(cfg.faults.map((f, i) => [i, 0])); this.ptr = 0; this.next = 0
    this.x0 = { rfh: { A: 60, B: 212 }, ringh: { A: 310, B: 268 }, dressh: { 1: 14, 2: 9 }, reth: { 1: 52, 2: 40 } }
    for (const [k, v] of Object.entries(cfg.hours || {})) Object.assign(this.x0[k], v)
  }
  hits(f, unit) { return FAULT[f.id].all || f.unit === unit }
  state(unit, t, tweak) {             // 真实状态 + 显示误差
    const s = this.p.base(), e = {}
    if (tweak && this.p.tweak[tweak]) this.p.tweak[tweak](s)
    this.cfg.faults.forEach((f, i) => { if (this.fixed.has(i) || !this.hits(f, unit) || t < f.on) return; FAULT[f.id].f(s, e, { h: t - f.on, n: this.count[i], m: f.m, th: f.th || 0 }) })
    return { s, e }
  }
  hoursOf(unit, t) { const o = {}; for (const k in this.x0) { const b = this.x0[k][unit]; if (b === undefined) continue; const pm = (this.cfg.pm || []).find(p => p.unit === unit && p.reset === k && t >= p.t); o[k] = +(pm ? (t - pm.t) * 0.7 : b + t * 0.7).toFixed(1) } return o }
  wafer(unit, t, tweak) {             // 真实膜厚（不含量测误差）
    const { s, e } = this.state(unit, t, tweak), lot = 1 + this.off[unit] + this.r.g(0.0040), n = this.p.batch ? 3 : 1
    // CMP 的批间波动来自研磨量，其他工序来自膜厚本身
    const maps = Array.from({ length: n }, (_, k) => SITES.map(([r, th]) => this.p.value(s, r, th, n === 1 ? 1 : k) * lot * (1 + this.r.g(0.0012))))
    return { maps, s, e, log: this.p.log(s, e, sd => this.r.g(sd), this.hoursOf(unit, t)) }
  }
  measure(maps, tool, t) {            // METRO-1 可能有偏差
    let b = 0; if (tool === 1) this.cfg.faults.forEach((f, i) => { if (f.id === 'metro' && t >= f.on && !this.fixed.has(i)) { const e = {}; FAULT.metro.f({}, e, { m: f.m }); b = e.metro } })
    const rep = this.r.g(0.0004); return maps.map(m => m.map(v => v * (1 + b + rep) * (1 + this.r.g(0.0004))))
  }
  run(unit, t) {
    const w = this.wafer(unit, t), tool = this.metro2 ? 2 : 1, meas = this.measure(w.maps, tool, t), all = meas.flat()
    this.cfg.faults.forEach((f, i) => { if (t >= f.on && this.hits(f, unit)) this.count[i]++ })
    const tr = w.maps.flat()
    const lot = { i: this.lots.length, id: 'L' + String(this.cfg.startLot + this.lots.length), unit, t, tool, meas, true: w.maps, avg: mean(all), u: this.p.batch ? posRange(meas) : unif(all), tAvg: mean(tr), tU: this.p.batch ? posRange(w.maps) : unif(tr), log: w.log }
    this.lots.push(lot); return lot
  }
  step() { // 下一批；所有腔体都停时返回 null
    const u = this.p.units.filter(x => !this.stopped.has(x)), t = this.next; this.next += this.p.dt * (u.length ? this.p.units.length / u.length : 1)
    if (!u.length) return null
    const unit = u[this.ptr++ % u.length]; return this.run(unit, t)
  }
  until(t) { const out = []; while (this.next <= t + 1e-9) { const l = this.step(); if (l) out.push(l) } return out }
}
export const posRange = maps => { const a = maps.map(mean); return (Math.max(...a) - Math.min(...a)) / (2 * mean(a)) * 100 }

// 管制界限：用没有故障的 600 批算
const LIM = {}
export function limits(proc) {
  if (LIM[proc]) return LIM[proc]
  const a = [], u = []
  for (let k = 0; k < 6; k++) { const L = new Line({ proc, faults: [], seed: 9000 + k, startLot: 1 }); for (let i = 0; i < 100; i++) { const l = L.step(); a.push(l.avg); u.push(l.u) } }
  const sd = v => { const m = mean(v); return Math.sqrt(mean(v.map(x => (x - m) ** 2))) }
  const ca = PROC[proc].target, sa = sd(a), cu = mean(u), su = sd(u)
  return LIM[proc] = { cl: ca, s: sa, ucl: ca + 3 * sa, lcl: ca - 3 * sa, ucl2: cu + 3.5 * su, cl2: cu, s2: su }
}
// 判异：① 超出 3σ；② 同一腔体连续 7 点在中心线同侧且最后 3 点都超过 1σ；③ 均匀性超上限
export function alarmOf(lots, i, lim, from = 0) {   // from：对策之后只看新的点
  const l = lots[i]
  if (l.avg > lim.ucl || l.avg < lim.lcl) return 'r1'
  if (l.u > lim.ucl2) return 'u'
  const same = []; for (let k = i; k >= from && same.length < 7; k--) if (lots[k].unit === l.unit) same.push(lots[k].avg - lim.cl)
  if (same.length === 7 && same.every(d => Math.sign(d) === Math.sign(same[0])) && same.slice(0, 3).every(d => Math.abs(d) > lim.s)) return 'r2'
  return null
}
// 造一条“刚好报警”的产线：故障前至少 20 批正常，报警那一批是最后一批
export function buildLine(cfg) {
  const lim = limits(cfg.proc)
  for (let k = 0; k < 400; k++) {
    const L = new Line({ ...cfg, seed: cfg.seed + k * 7919 }), on = Math.min(...cfg.faults.map(f => f.on)); let ok = true, al = null
    while (L.lots.length < 110) {
      const l = L.step(), a = alarmOf(L.lots, l.i, lim)
      if (a && l.t < on) { ok = false; break }
      if (a) { if (!cfg.faults.some(f => l.t >= f.on && L.hits(f, l.unit))) ok = false; al = a; break }
    }
    if (ok && al && (!cfg.accept || cfg.accept(L, al))) { L.alarm = al; L.alarmLot = L.lots.length - 1; for (let j = 0; j < (cfg.extra ?? 1); j++) L.step(); L.t0 = L.lots.at(-1).t; if (cfg.faults[0].id === 'none' && (al !== 'r1' || L.lots.length > 62 || L.lots.slice(L.alarmLot + 1).some(q => alarmOf(L.lots, q.i, lim)))) continue; L.seedUsed = L.cfg.seed; return L }
  }
  throw new Error('no line for ' + JSON.stringify(cfg.faults))
}
// 真正受影响的第一批（真实值或测量值偏移超过 1σ）
export function firstAffected(L, fi) {
  const f = L.cfg.faults[fi], lim = limits(L.cfg.proc)
  if (FAULT[f.id].none) return L.lots[L.alarmLot]
  if (FAULT[f.id].step) return L.lots.find(l => l.t >= f.on && L.hits(f, l.unit))
  const clean = L.p.base(), v0 = SITES.map(([r, th]) => L.p.value(clean, r, th))
  for (const l of L.lots) { if (l.t < f.on || !L.hits(f, l.unit)) continue
    const s = L.p.base(), e = {}; FAULT[f.id].f(s, e, { h: l.t - f.on, n: 0, m: f.m, th: f.th || 0 }); const v = SITES.map(([r, th]) => L.p.value(s, r, th))
    if (Math.abs(mean(v) - mean(v0)) > lim.s || unif(v) - unif(v0) > 2 * lim.s2) return l }
  return L.lots.at(-1)
}
