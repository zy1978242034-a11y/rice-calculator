// 2D 图：SPC、趋势、晶圆图
import { siteInterp, mean } from './sim.js'
import { ramp } from './kit.js'
import { UNIT_COLOR } from './world.js'
const INK = '#1c262c', SUB = '#5d6b73', LINE = '#d9dfe1', RED = '#c93326'
export function ctxOf(cv, h) { const w = cv.clientWidth || cv.parentElement.clientWidth, d = Math.min(3, devicePixelRatio || 1); cv.style.height = h + 'px'; cv.width = w * d; cv.height = h * d; const x = cv.getContext('2d'); x.scale(d, d); x.clearRect(0, 0, w, h); x.font = '11px system-ui'; return [x, w] }
export function mark(x, px, py, u, units, r = 3.4, hollow) { const i = units.indexOf(u); x.beginPath(); if (i === 0) x.arc(px, py, r, 0, 7); else if (i === 1) x.rect(px - r * 0.9, py - r * 0.9, r * 1.8, r * 1.8); else { x.moveTo(px, py - r * 1.25); x.lineTo(px + r * 1.15, py + r * 0.85); x.lineTo(px - r * 1.15, py + r * 0.85); x.closePath() } x.fillStyle = hollow ? '#fff' : UNIT_COLOR[u]; x.strokeStyle = UNIT_COLOR[u]; x.lineWidth = 1.5; x.fill(); if (hollow) x.stroke() }
const nice = r => { const p = 10 ** Math.floor(Math.log10(r)), m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p }
// o: { lots, get, units, show:Set, lines:[{v,c,dash,t}], sel, alarmAt, t0, fixAt, first, h, dec, minSpan }
export function trend(cv, o) {
  const [x, w] = ctxOf(cv, o.h || 190), h = o.h || 190, L = 40, R = 10, T0 = 12, B = 22, vis = o.lots.filter(l => !o.show || o.show.has(l.unit))
  let vals = vis.map(o.get).concat((o.lines || []).filter(l => !l.soft).map(l => l.v)); let lo = Math.min(...vals), hi = Math.max(...vals); const span = Math.max(hi - lo, o.minSpan || 0), mid = (lo + hi) / 2; lo = mid - span * 0.58; hi = mid + span * 0.58
  const t1 = o.lots[0].t, t2 = o.lots.at(-1).t, X = t => L + (t - t1) / Math.max(1e-6, t2 - t1) * (w - L - R), Y = v => T0 + (hi - v) / (hi - lo) * (h - T0 - B)
  const st = nice((hi - lo) / 4), dec = Math.max(0, -Math.floor(Math.log10(st) + 1e-9)); x.textAlign = 'right'; x.textBaseline = 'middle'
  for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { x.strokeStyle = '#eceff0'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(w - R, Y(v)); x.stroke(); x.fillStyle = SUB; x.fillText(v.toFixed(dec), L - 5, Y(v)) }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const ts = nice((t2 - t1) / 5); for (let t = Math.ceil((t1 - o.t0) / ts) * ts; t <= t2 - o.t0; t += ts) { x.fillStyle = SUB; const a = X(t + o.t0); if (a > L + 8 && a < w - 14) x.fillText(Math.abs(t) < 1e-9 ? '0 h' : (t > 0 ? '+' : '−') + Math.abs(+t.toFixed(1)), a, h - 6) }
  const vline = (t, c, dash) => { x.strokeStyle = c; x.lineWidth = 1.2; x.setLineDash(dash || []); x.beginPath(); x.moveTo(X(t), T0 - 4); x.lineTo(X(t), h - B); x.stroke(); x.setLineDash([]) }
  x.fillStyle = 'rgba(28,38,44,.05)'; if (t2 > o.t0) x.fillRect(X(o.t0), T0 - 4, w - R - X(o.t0), h - B - T0 + 4)
  for (const l of o.lines || []) { if (l.v < lo || l.v > hi) continue; x.strokeStyle = l.c || RED; x.lineWidth = 1.2; x.setLineDash(l.dash || []); x.beginPath(); x.moveTo(L, Y(l.v)); x.lineTo(w - R, Y(l.v)); x.stroke(); x.setLineDash([]); if (l.t) { x.fillStyle = l.c || RED; x.textAlign = 'left'; x.fillText(l.t, L + 3, Y(l.v) + (l.low ? 12 : -4)) } }
  if (o.first) vline(o.first.t, INK, [4, 3]); if (o.fixAt) vline(o.fixAt, '#14866a')
  for (const u of o.units) { if (o.show && !o.show.has(u)) continue; const s = o.lots.filter(l => l.unit === u); x.strokeStyle = UNIT_COLOR[u]; x.globalAlpha = 0.45; x.lineWidth = 1.4; x.beginPath(); s.forEach((l, i) => x[i ? 'lineTo' : 'moveTo'](X(l.t), Y(o.get(l)))); x.stroke(); x.globalAlpha = 1 }
  const pt = vis.map(l => { const p = [X(l.t), Y(o.get(l)), l]; mark(x, p[0], p[1], l.unit, o.units, 3.3, l.tool === 2); if (o.bad && o.bad(l)) { x.strokeStyle = RED; x.lineWidth = 1.8; x.beginPath(); x.arc(p[0], p[1], 7, 0, 7); x.stroke() } return p })
  if (o.sel) { const p = pt.find(q => q[2] === o.sel); if (p) { x.strokeStyle = INK; x.lineWidth = 2; x.beginPath(); x.arc(p[0], p[1], 10, 0, 7); x.stroke() } }
  cv.onclick = o.tap ? e => { const b = cv.getBoundingClientRect(), a = e.clientX - b.left, c = e.clientY - b.top; let best = null, bd = 1e9; for (const p of pt) { const d = (p[0] - a) ** 2 * 1.6 + (p[1] - c) ** 2 * 0.35; if (d < bd) { bd = d; best = p[2] } } if (best) o.tap(best) } : null
}
export function waferMap(cv, vals, target, range, size = 128) {
  const d = Math.min(2, devicePixelRatio || 1), n = Math.round(size * d); cv.width = cv.height = n; cv.style.width = cv.style.height = size + 'px'; const x = cv.getContext('2d'), im = x.createImageData(n, n), f = siteInterp(vals), R = n / 2 - 2
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (i - n / 2) / R, b = (n / 2 - j) / R, r = Math.hypot(a, b); if (r > 1) continue; const c = ramp((f(r, Math.atan2(b, a)) - target) / range), k = (j * n + i) * 4; im.data[k] = c[0]; im.data[k + 1] = c[1]; im.data[k + 2] = c[2]; im.data[k + 3] = 255 }
  x.putImageData(im, 0, 0); x.strokeStyle = '#7d8a91'; x.lineWidth = 1.2 * d; x.beginPath(); x.arc(n / 2, n / 2, R, 0, 7); x.stroke()
}
