// 异常图鉴：每种故障的“样子”由模型直接算出，不靠手写，避免和案例不一致
import { PROC, FAULT, CAUSES, SITES, limits, mean, unif, rng } from './sim.js'
const WEAR = { fring: ['ringh', 'long'], dresser: ['dressh', 'long'], retainer: ['reth', 'long'], season: ['rfh', 'reset'] }
const cache = {}, sds = {}
const noise = proc => sds[proc] || (sds[proc] = (() => { const P = PROC[proc], r = rng(7), a = Array.from({ length: 80 }, () => P.log(P.base(), {}, s => r.g(s), {})), o = {}; for (const k in a[0]) { const v = a.map(x => x[k]).filter(Number.isFinite); if (v.length) { const m = mean(v); o[k] = Math.sqrt(mean(v.map(x => (x - m) ** 2))) } } return o })())
export function signature(proc, id) {
  const key = proc + id; if (cache[key]) return cache[key]
  const P = PROC[proc], F = FAULT[id], n = P.batch ? [0, 1, 2] : [1], s0 = P.base(), s = P.base(), e = {}; F.f(s, e, { h: 22, n: 0, m: 1.1, th: 0.7 })
  const mk = (st, q) => n.map(k => SITES.map(([r, t]) => P.value(st, r, t, k) * q)), M0 = mk(s0, 1), M = mk(s, 1 + (e.metro || 0)), z = () => 0, a = P.log(s0, {}, z, {}), c = P.log(s, e, z, {}), sd = noise(proc), lim = limits(proc)
  const resp = Object.keys(a).filter(k => Number.isFinite(a[k]) && Math.abs(c[k] - a[k]) > 4 * (sd[k] || 1e-9)).map(k => ({ k, s: Math.sign(c[k] - a[k]), d: c[k] - a[k] }))
  const av = mean(M.flat()), sh = av - mean(M0.flat()), ring = M[M.length > 1 ? 1 : 0].slice(9, 25), rs = (Math.max(...ring) - Math.min(...ring)) / P.target, du = unif(M[M.length > 1 ? 1 : 0]) - unif(M0[M.length > 1 ? 1 : 0]), v = P.batch ? Math.abs(mean(M[2]) - mean(M[0])) / P.target : 0
  const pat = F.none ? 'ok' : v > 0.004 ? 'vert' : rs > 0.01 ? 'asym' : du > 0.5 ? 'edge' : 'all', edge = M[0][30] - M0[0][30]
  return cache[key] = { proc, id, maps: M, s, e, pat, dir: F.none ? 0 : Math.sign(pat === 'edge' ? edge : pat === 'vert' ? mean(M[2]) - mean(M0[2]) : sh), all: !!F.all && !F.none, onset: F.none ? 'once' : id === 'season' ? 'rec' : F.step ? 'step' : 'slow', resp, wear: WEAR[id], range: lim.s * 6 }
}
// 样子相同、要靠别的值才能分开的故障
export function confusable(proc, id) {
  const a = signature(proc, id); if (a.pat === 'ok') return []
  return CAUSES[proc].filter(x => x !== id && x !== 'none').map(x => signature(proc, x)).filter(b => b.pat === a.pat && b.dir === a.dir && b.all === a.all).map(b => { const ks = [...new Set([...a.resp, ...b.resp].map(r => r.k))], g = (q, k) => (q.resp.find(r => r.k === k) || { s: 0 }).s; return { id: b.id, diff: ks.map(k => [k, g(a, k), g(b, k)]).filter(q => q[1] !== q[2]), wear: a.wear !== b.wear ? [a.wear, b.wear] : null } })
}
