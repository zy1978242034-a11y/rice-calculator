// 值班逻辑：时间、费用、调查动作、评分
import { buildLine, limits, alarmOf, firstAffected, FAULT, PROC, SITES, mean, unif, posRange } from './sim.js'
import { PARTS, FTX } from './text.js'
export const COST = { re: [10, 1], m2: [20, 2], std: [15, 1], mon: [45, 8], stop: 20, metro2: 5 }   // [分钟, 万円]；停机、换量测机为每小时
export class Game {
  constructor(def) { this.log = []; let d = 0; for (const n of ['stop', 'switchMetro', 'view', 're', 'std', 'mon', 'insp', 'hint', 'act']) { const f = Object.getPrototypeOf(this)[n]; this[n] = (...a) => { if (!d) this.log.push([n, a.map(x => x && x.meas ? { lot: x.i } : x)]); d++; try { return f.apply(this, a) } finally { d-- } } }
    this.def = def; this.L = buildLine(def); this.p = PROC[def.proc]; this.lim = limits(def.proc); this.now = this.t0 = this.L.t0 + 0.05; this.cost = 0; this.risk = 0; this.acts = []; this.feed = []; this.hints = 0; this.done = null; this.nHist = this.L.lots.length }
  get lots() { return this.L.lots }
  get hours() { return this.now - this.t0 }
  bad(l) { return alarmOf(this.lots, l.i, this.lim, this.done && l.i >= this.done.before ? this.done.before : 0) }
  alarmUnits() { const o = []; for (const u of this.p.units) { const s = this.lots.filter(l => l.unit === u).slice(-2); if (s.some(l => this.bad(l))) o.push(u) } return o }
  act(a) { this.acts.push({ ...a, h: this.hours }) }
  harmed(l) { // 这批货是否真的受影响（或量错）
    return this.def.faults.some((f, i) => { if (this.L.fixed.has(i) || l.t < f.on || !this.L.hits(f, l.unit)) return false; if (f.id === 'metro') return l.tool === 1; const s = this.p.base(), e = {}; FAULT[f.id].f(s, e, { h: l.t - f.on, n: this.L.count[i], m: f.m, th: f.th || 0 }); const v = SITES.map(([r, th]) => this.p.value(s, r, th)), v0 = SITES.map(([r, th]) => this.p.value(this.p.base(), r, th)); return Math.abs(mean(v) - mean(v0)) > this.lim.s || unif(v) - unif(v0) > 2 * this.lim.s2 || (f.id === 'tcb') })
  }
  advance(min) { const h = min / 60, nl = this.L.until(this.now + h); this.now += h; this.cost += h * (this.L.stopped.size * COST.stop + (this.L.metro2 ? COST.metro2 : 0)); const bad = nl.filter(l => this.harmed(l)).length; this.risk += bad; return { nl, bad } }
  spend(k, min, man) { this.cost += man; return this.advance(min) }
  push(o) { this.feed.unshift({ h: this.hours, ...o }); return this.feed[0] }
  stat(maps) { const a = maps.flat(); return { avg: mean(a), u: this.p.batch ? posRange(maps) : unif(a) } }
  stop(u) { const s = this.L.stopped; if (s.has(u)) { s.delete(u); this.L.next = Math.max(this.L.next, this.now + 0.1); this.act({ k: 'start', unit: u }) } else { s.add(u); this.act({ k: 'stop', unit: u }) } }
  switchMetro() { this.L.metro2 = !this.L.metro2; this.act({ k: 'metro2', on: this.L.metro2 }) }
  view(v) { if (!this.acts.some(a => a.k === 'view' && a.v === v)) this.advance(3); this.act({ k: 'view', v }) }   // 第一次打开一条趋势图花 3 分钟
  re(lot, tool) { const k = tool === 2 ? 'm2' : 're', m = this.L.measure(lot.true, tool, this.now), a = this.spend(k, ...COST[k]); this.act({ k, lot: lot.id }); return this.push({ k, lot, maps: m, ...this.stat(m), was: lot.avg, a }) }
  std() { const v = this.L.measure([[this.p.target, this.p.target, this.p.target]], 1, this.now)[0]; const a = this.spend('std', ...COST.std); this.act({ k: 'std' }); return this.push({ k: 'std', avg: mean(v), ref: this.p.target, a }) }
  mon(unit, tweak, tool) { const w = this.L.wafer(unit, this.now, tweak), m = this.L.measure(w.maps, tool, this.now), s = this.p.base(); if (tweak) this.p.tweak[tweak](s); const n = this.p.batch ? 3 : 1, ex = mean(Array.from({ length: n }, (_, k) => SITES.map(([r, th]) => this.p.value(s, r, th, n === 1 ? 1 : k))).flat()); const a = this.spend('mon', ...COST.mon); this.act({ k: 'mon', unit, tweak, tool }); return this.push({ k: 'mon', unit, tweak, tool, maps: m, ...this.stat(m), ex, a }) }
  insp(unit, part) {
    const [, , min, man] = PARTS[this.def.proc][part], i = this.def.faults.findIndex((f, j) => FAULT[f.id].part === part && this.L.hits(f, unit) && this.now >= f.on && !this.L.fixed.has(j)); let find = null
    if (i >= 0) { const f = this.def.faults[i], { s, e } = this.L.state(unit, this.now), b = this.p.base(), m = { tc: e.tc, mfc: (1 - s.Fs / b.Fs) * 100, gauge: e.p * 100, rf: (1 - s.RF / b.RF) * 100, egas: (1 - s.gas / b.gas) * 100, tcb: e.tcb }[f.id]; find = FTX[f.id].find(m === undefined ? '' : m.toFixed(1)) }
    const a = this.spend('insp', min, man); this.act({ k: 'insp', unit, part, hit: !!find }); return this.push({ k: 'insp', unit, part, find, a })
  }
  hint() { const f = this.def.faults[Math.min(this.def.faults.length - 1, this.hints >= 3 ? 1 : 0)], h = FTX[f.id].hints, i = this.def.faults.length > 1 ? this.hints % 3 : this.hints; if (i >= h.length || this.hints >= this.def.faults.length * 3) return null; this.hints++; return this.push({ k: 'hint', t: h[i], n: this.hints }) }
  truth() { const fs = this.def.faults, first = fs.map((_, i) => firstAffected(this.L, i)).sort((a, b) => a.i - b.i)[0]; return { fs, first } }
  conclude(picks, firstLot) { // picks: [{ id, unit }]，unit 为 '*' 表示全部
    const { fs, first } = this.truth(), ok = fs.map(f => picks.find(p => p.id === f.id)), nOk = ok.filter(Boolean).length, wrong = picks.length - nOk
    const uOk = fs.filter((f, i) => ok[i] && (FAULT[f.id].all ? ok[i].unit === '*' : ok[i].unit === f.unit)).length
    const str = this.lots.filter(l => fs.some(f => this.L.hits(f, l.unit))), d = firstLot ? firstLot.i - first.i : 99, steps = firstLot ? str.filter(l => l.i > Math.min(firstLot.i, first.i) && l.i <= Math.max(firstLot.i, first.i)).length : 99
    const evs = fs.map(f => FTX[f.id].ev.map(e => ({ ...e, got: e.t(this.acts, f.unit) }))), got = Math.min(...evs.map(e => e.filter(x => x.got).length))
    const S = { cause: Math.max(0, Math.round(40 * nOk / fs.length) - wrong * 10), unit: Math.round(10 * uOk / fs.length), hold: Math.max(0, 15 - Math.max(0, this.risk - 1) * 3), scope: steps <= 1 ? 15 : d < 0 && steps <= 6 ? 10 : steps === 2 ? 11 : steps <= 4 ? 7 : 0, ev: got >= 2 ? 10 : got === 1 ? 6 : 0, eff: (this.hours <= 2 ? 5 : this.hours <= 4 ? 3 : this.hours <= 6 ? 1 : 0) + (this.cost <= 60 ? 5 : this.cost <= 120 ? 3 : this.cost <= 200 ? 1 : 0), hint: -5 * this.hints }
    const total = Math.max(0, Object.values(S).reduce((a, b) => a + b, 0)), before = this.lots.length
    // 对策后继续跑：只有判断对的原因会被消除
    fs.forEach((f, i) => { if (ok[i]) this.L.fixed.add(i) }); this.L.stopped.clear(); this.L.metro2 = false; const fixAt = this.now; this.L.next = Math.max(this.L.next, this.now + this.p.dt); for (let i = 0; i < this.p.units.length * 5; i++) this.L.step()
    return this.done = { S, total, grade: total >= 85 ? 'S' : total >= 70 ? 'A' : total >= 50 ? 'B' : 'C', picks, firstLot, first, fs, ok: ok.map(Boolean), evs, fixAt, before, hours: this.hours, cost: this.cost, risk: this.risk, steps, solved: nOk === fs.length && !wrong }
  }
  // 中途退出后按操作记录重放，回到同一状态
  static restore(def, log) { const g = new Game(def); for (const [n, a] of log) g[n](...a.map(x => x && x.lot !== undefined && n === 're' ? g.lots[x.lot] : x)); return g }
}
