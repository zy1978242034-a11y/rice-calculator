// 3D 断面：同一块芯片随工艺步骤逐步变化。厚度比例做了夸张。
import { T } from './kit.js'
const V = (x, y, z) => new T.Vector3(x, y, z), D = 3, G = 0.65, S = 3   // D 深度，G 栅极半宽，S 半宽
const C = { si: '#7f8d96', ox: '#5fa8d3', poly: '#c65a3a', resist: '#e3b23c', exp: '#a98ad8', sd: '#3f9d74', dmg: '#93b9a5', ild: '#a9d3e8', sti: '#5fa8d3', hole: '#2a3237', plug: '#aab4ba', metal: '#c98a4b' }
const L = [-S, -G], R = [G, S], M = [-G, G], A = [-S, S]
// 元素：[颜色, x 范围, 深度外扩]
const W = 2.55, TB = -0.85   // 浅沟槽的内侧位置和底部
const EL = { si: ['si', A, 0], siM: ['si', [-W, W], 0], siL: ['si', [-S, -W], 0], siR: ['si', [W, S], 0], oxL: ['ox', L, 0], oxC: ['ox', M, 0], oxR: ['ox', R, 0], poL: ['poly', L, 0], poC: ['poly', M, 0], poR: ['poly', R, 0], reL: ['resist', L, 0], reC: ['resist', M, 0], reR: ['resist', R, 0], sdL: ['dmg', [-2.5, -0.6], 0.02], sdR: ['dmg', [0.6, 2.5], 0.02], ild: ['ild', A, 0.004], bump: ['ild', [-1.15, 1.15], 0.004], stL: ['sti', [-S, -W], 0], stR: ['sti', [W, S], 0], hoL: ['hole', [-1.85, -1.35], 0.03], hoR: ['hole', [1.35, 1.85], 0.03], plL: ['plug', [-1.858, -1.342], 0.035], plR: ['plug', [1.342, 1.858], 0.035], meL: ['metal', [-2.1, -1.1], 0.03], meR: ['metal', [1.1, 2.1], 0.03] }
const X = { si: [-1.5, TB], siM: [TB, 0] }, corner = { siL: [TB, 0], siR: [TB, 0] }, all = (p, y) => ({ [p + 'L']: y, [p + 'C']: y, [p + 'R']: y }), ox = [0, 0.14], po = [0.14, 0.84], re = [0.84, 1.46]
const ST = {}
ST.dirty = { ...X, ...corner, dust: 1 }; ST.bare = { ...X, ...corner }; ST.trench = { ...X }; Object.assign(X, { stL: [TB, 0], stR: [TB, 0] }); ST.sti = { ...X }; ST.oxide = { ...X, ...all('ox', ox) }; ST.poly = { ...ST.oxide, ...all('po', po) }; ST.resist = { ...ST.poly, ...all('re', re) }; ST.exposed = { ...ST.resist, exp: 1 }
ST.developed = { ...ST.poly, reC: re }; ST.etched = { ...X, oxC: ox, poC: po, reC: re }; ST.stripped = { ...X, oxC: ox, poC: po }
ST.implanted = { ...ST.stripped, sdL: [-0.36, 0.006], sdR: [-0.36, 0.006] }; ST.annealed = { ...ST.stripped, sdL: [-0.52, 0.006], sdR: [-0.52, 0.006], act: 1 }
ST.ild = { ...ST.annealed, ild: [0, 1.4], bump: [1.4, 2.02] }; ST.cmp = { ...ST.annealed, ild: [0, 1.22] }; ST.holes = { ...ST.cmp, hoL: [0, 1.22], hoR: [0, 1.22] }; ST.plugs = { ...ST.holes, plL: [0, 1.225], plR: [0, 1.225] }; ST.metal = { ...ST.plugs, meL: [1.225, 1.62], meR: [1.225, 1.62] }
const FX = { bare: 'water', trench: 'ion', sti: 'gas', oxide: 'gas', poly: 'gas', resist: 'none', exposed: 'light', developed: 'water', etched: 'ion', stripped: 'gas', implanted: 'ion', annealed: 'heat', ild: 'gas', cmp: 'pad', holes: 'ion', plugs: 'gas', metal: 'gas' }
const LAB = { dirty: ['si', 'dust'], bare: ['si'], trench: ['si'], sti: ['si', 'sti'], oxide: ['si', 'ox'], poly: ['si', 'ox', 'poly'], resist: ['si', 'poly', 'resist'], exposed: ['poly', 'resist', 'exp'], developed: ['si', 'poly', 'resist'], etched: ['si', 'gate', 'resist'], stripped: ['si', 'gate'], implanted: ['si', 'gate', 'sd'], annealed: ['si', 'gate', 'sd'], ild: ['gate', 'sd', 'ild'], cmp: ['gate', 'sd', 'ild'], holes: ['gate', 'sd', 'ild'], plugs: ['gate', 'sd', 'plug', 'ild'], metal: ['gate', 'sd', 'plug', 'metal'] }
const LP = { si: [0, -1.05], ox: [1.6, 0.07], sti: [2.6, -0.5], poly: [-2.1, 0.5], gate: [0, 0.45], resist: [0, 1.2], exp: [2.0, 1.25], sd: [-1.5, -0.25], ild: [-2.5, 0.85], plug: [1.6, 0.6], metal: [-1.6, 1.45], dust: [-1.1, 0.25] }
export function buildSection(env) {
  const scene = new T.Scene(); scene.background = new T.Color('#d5dde1'); scene.environment = env; scene.environmentIntensity = 0.55; scene.add(new T.HemisphereLight('#fff', '#93a2aa', 0.9)); const sun = new T.DirectionalLight('#fff8ee', 1.5); sun.position.set(3, 6, 7); scene.add(sun)
  const unit = new T.BoxGeometry(1, 1, 1), edge = new T.EdgesGeometry(unit), el = {}, line = new T.LineBasicMaterial({ color: '#25323a', transparent: true, opacity: 0.45 })
  for (const [k, [c, [a, b], o]] of Object.entries(EL)) { const glass = c === 'ild', m = new T.Mesh(unit, new T.MeshStandardMaterial({ color: C[c], roughness: c === 'plug' || c === 'metal' ? 0.3 : 0.6, metalness: c === 'plug' || c === 'metal' ? 0.7 : 0.05, transparent: glass, opacity: glass ? 0.5 : 1, depthWrite: !glass })); if (c !== 'si') m.add(new T.LineSegments(edge, line)); m.visible = false; if (glass) m.renderOrder = 3; scene.add(m); const hole = k.startsWith('ho') || k.startsWith('pl'); el[k] = { m, x: (a + b) / 2, w: b - a - (glass || c === 'si' || c === 'sti' ? 0 : 0.002), d: hole ? 0.5 : D + o * 2, z: hole ? D / 2 - 0.25 + o : 0, y0: 0, h: 0, ty: 0, th: 0, base: C[c] } }
  const rim = q => { const v = [], z = D / 2; q.forEach(([x, y], i) => { const [a, b] = q[(i + 1) % q.length]; v.push(x, y, z, a, b, z, x, y, -z, a, b, -z, x, y, z, x, y, -z) }); const m = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)), line); scene.add(m); return m } // 硅的轮廓线
  const flat = rim([[-S, -1.5], [S, -1.5], [S, 0], [-S, 0]]), cut = rim([[-S, -1.5], [S, -1.5], [S, TB], [W, TB], [W, 0], [-W, 0], [-W, TB], [-S, TB]])
  const dust = new T.Group(); [[-1.7, 0.6, 0.13], [-0.9, 1.1, 0.1], [0.3, 0.2, 0.15], [1.3, 1.2, 0.09], [2.2, -0.3, 0.12], [-2.4, -0.6, 0.1], [0.9, -0.9, 0.11]].forEach(([x, z, r]) => { const m = new T.Mesh(new T.SphereGeometry(r, 14, 10), new T.MeshStandardMaterial({ color: '#4a3b30', roughness: 0.9 })); m.position.set(x, r * 0.8, z); dust.add(m) }); scene.add(dust)
  const N = 150, pos = new Float32Array(N * 3), pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); const pm = new T.PointsMaterial({ size: 0.09, color: '#5b2fc4', transparent: true, opacity: 0, depthWrite: false }), pts = new T.Points(pg, pm); pts.frustumCulled = false; scene.add(pts); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 6; pos[i * 3 + 1] = Math.random() * 3.4; pos[i * 3 + 2] = (Math.random() - 0.5) * 3 }
  const lm = new T.MeshBasicMaterial({ color: '#7a5cff', transparent: true, opacity: 0, depthWrite: false }), beams = [[-1.825, 2.35], [1.825, 2.35]].map(([x, w]) => { const m = new T.Mesh(new T.BoxGeometry(w, 2.2, D), lm); m.position.set(x, 2.55, 0); scene.add(m); return m })
  const pad = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 0.22, 56), new T.MeshStandardMaterial({ color: '#5f6f70', roughness: 0.95, transparent: true, opacity: 0, depthWrite: false })); pad.renderOrder = 4; pad.visible = false; scene.add(pad)
  const o = { scene, ext: [3.75, 2.75], cam: [V(3.2, 3.4, 7.4), V(0, 0.15, 0)], state: 'bare', fx: 'none', ft: 0, queue: [], pins: [], set() { }, onState: null }
  const top = () => Math.max(0, ...['ild', 'bump', 'reC', 'reL', 'poC', 'oxC', 'meL'].map(k => el[k].y0 + el[k].h))
  o.go = (s, now) => {
    const d = ST[s]; o.state = s; o.fx = now ? 'none' : FX[s] || 'none'; o.ft = 0
    for (const k in el) { const e = el[k], y = d[k]; if (y) { if (e.h < 0.001) e.y0 = y[0]; e.ty = y[0]; e.th = y[1] - y[0] } else e.th = 0; if (now) { if (y) e.y0 = e.ty; e.h = e.th } }
    for (const k of ['reL', 'reR']) el[k].m.material.color.set(d.exp ? C.exp : C.resist); for (const k of ['sdL', 'sdR']) el[k].m.material.color.set(d.act ? C.sd : C.dmg); o.dt = d.dust ? 1 : 0; flat.visible = !!d.siL; cut.visible = !d.siL; if (now) dust.scale.setScalar(o.dt || 0.001)
    o.pins = LAB[s].map(k => ({ key: k, p: [LP[k][0], LP[k][1], 1.55] })); if (o.onState) o.onState(s)
  }
  o.play = (seq, gap = 2.3) => { o.go(seq[0], true); o.queue = seq.slice(1).map((s, i) => ({ s, t: i ? gap : 0.9 })) }
  o.stop = () => { o.queue = [] }
  o.tick = (t, dt) => {
    if (o.queue.length) { o.queue[0].t -= dt; if (o.queue[0].t <= 0) { const q = o.queue.shift(); o.go(q.s); if (q.cb) q.cb() } }
    o.ft += dt; const k = Math.min(1, dt * 2.6)
    for (const n in el) { const e = el[n]; e.h += (e.th - e.h) * k; e.y0 += (e.ty - e.y0) * k; if (Math.abs(e.th - e.h) < 0.002) e.h = e.th; const vis = e.h > 0.003; e.m.visible = vis; if (vis) { e.m.scale.set(e.w, e.h, e.d); e.m.position.set(e.x, e.y0 + e.h / 2, e.z) } }
    const ds = dust.scale.x + (Math.max(0.001, o.dt) - dust.scale.x) * k; dust.scale.setScalar(ds); dust.visible = ds > 0.02
    const on = o.ft < 1.9, F = o.fx, y = top(); pm.opacity += ((on && ['ion', 'gas', 'water'].includes(F) ? 0.85 : 0) - pm.opacity) * k; pm.color.set(F === 'ion' ? '#5b2fc4' : F === 'water' ? '#2f8fd0' : '#d9702c')
    if (pm.opacity > 0.01) { const v = F === 'ion' ? 5.5 : 1.7; for (let i = 0; i < N; i++) { pos[i * 3 + 1] -= dt * v * (0.7 + (i % 7) / 12); if (F !== 'ion') pos[i * 3] += Math.sin(t * 2 + i) * dt * 0.5; const g = o.state === 'trench' ? (Math.abs(pos[i * 3]) > W ? TB : 0) : Math.abs(pos[i * 3]) < 0.65 ? y : F === 'ion' && ['etched', 'implanted', 'holes'].includes(o.state) ? (o.state === 'holes' ? 1.2 : 0) : y; if (pos[i * 3 + 1] < g) { pos[i * 3 + 1] = 3.4; pos[i * 3] = (Math.random() - 0.5) * 6 } } pg.attributes.position.needsUpdate = true }
    lm.opacity += ((on && F === 'light' ? 0.33 : 0) - lm.opacity) * k; beams.forEach(b => b.visible = lm.opacity > 0.01)
    const pa = on && F === 'pad' ? 0.8 : 0; pad.material.opacity += (pa - pad.material.opacity) * k; pad.visible = pad.material.opacity > 0.02; pad.position.set(Math.sin(t * 2) * 0.4, y + 0.13, -0.3); pad.rotation.y = t * 3
    const h = F === 'heat' && on ? Math.sin(Math.min(1, o.ft / 1.8) * Math.PI) : 0; for (const n of ['si', 'siM', 'siL', 'siR', 'sdL', 'sdR', 'poC']) { el[n].m.material.emissive.set('#ff4a10'); el[n].m.material.emissiveIntensity = h * 0.8 }
  }
  o.go('bare', true); return o
}
