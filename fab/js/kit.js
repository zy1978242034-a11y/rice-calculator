// 3D 公用零件：材质、合并网格、剖切壳体、晶圆
import * as T from '../vendor/three.js'
export { T }
const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o })
export const M = {
  body: std('#e6e8e4', { roughness: 0.5 }), panel: std('#b7c1c7'), dark: std('#3a444c', { roughness: 0.5 }), frame: std('#8d99a1', { metalness: 0.4, roughness: 0.45 }),
  steel: std('#c6ccd0', { metalness: 0.95, roughness: 0.28 }), brush: std('#aab2b8', { metalness: 0.9, roughness: 0.42 }), copper: std('#c4784a', { metalness: 0.9, roughness: 0.35 }),
  cut: std('#3b7f86', { roughness: 0.8, side: T.DoubleSide }), ceramic: std('#ece7dc', { roughness: 0.65 }), black: std('#1d2327', { roughness: 0.35 }), foup: std('#d98a3a', { roughness: 0.3, transparent: true, opacity: 0.92 }), blue: std('#2f6fb3'),
  screen: new T.MeshBasicMaterial({ color: '#7fd0e8' }), amber: std('#f0b429', { transparent: true, opacity: 0.3, roughness: 0.2, depthWrite: false, side: T.DoubleSide }), glass: std('#cfe6ee', { transparent: true, opacity: 0.22, roughness: 0.08, depthWrite: false, side: T.DoubleSide }),
  quartz: std('#d9eef5', { transparent: true, opacity: 0.26, roughness: 0.05, depthWrite: false, side: T.DoubleSide }), suit: std('#fbfcfc', { roughness: 0.85 }), visor: std('#5b7f94', { roughness: 0.2, metalness: 0.3 }), yellow: std('#e9b824'), pad: std('#5f6f70', { roughness: 0.95 })
}
const geoCache = new Map()
const memo = (k, f) => { if (!geoCache.has(k)) geoCache.set(k, f()); return geoCache.get(k) }
export const box = (w, h, d, r = 0.04) => memo(`b${w},${h},${d},${r}`, () => r ? new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d))
export const cyl = (r, h, n = 32, r2 = r) => memo(`c${r},${h},${n},${r2}`, () => new T.CylinderGeometry(r2, r, h, n))
export const torus = (r, t, n = 48) => memo(`t${r},${t},${n}`, () => new T.TorusGeometry(r, t, 8, n))
const strip = g => { g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g }
// 收集零件，按材质合并成少量网格
export class Kit {
  constructor() { this.by = new Map() }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const g = strip(geo), m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s))
    g.applyMatrix4(m); if (!this.by.has(mat)) this.by.set(mat, []); this.by.get(mat).push(g); return this
  }
  pipe(mat, pts, r = 0.05) { return this.add(mat, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, 'catmullrom', 0.12), pts.length * 8, r, 8)) }
  done(group, shadow = true) { for (const [mat, gs] of this.by) { const m = new T.Mesh(T.mergeGeometries(gs), mat); m.castShadow = shadow && !mat.transparent; m.receiveShadow = true; group.add(m) } return group }
}
// 剖切的回转壳体：profile 为闭合的 (r, y) 轮廓，gap 为切掉的角度（朝向 +z）
const dbl = new Map(), two = m => { if (m.side === T.DoubleSide) return m; if (!dbl.has(m)) { const c = m.clone(); c.side = T.DoubleSide; dbl.set(m, c) } return dbl.get(m) }
export function shell(kit, mat0, profile, gap = 2.0, seg = 56, cutMat = M.cut) {
  const mat = two(mat0)
  const pts = [...profile, profile[0]].map(p => new T.Vector2(...p)), a = gap / 2, len = Math.PI * 2 - gap
  const lathe = new T.LatheGeometry(pts, seg, a, len), flat = lathe.toNonIndexed(); flat.computeVertexNormals(); kit.add(mat, flat)
  const shape = new T.Shape(profile.map(p => new T.Vector2(...p))), cap = new T.ShapeGeometry(shape)
  for (const [phi, flip] of [[a, 1], [a + len, 0]]) { const g = cap.clone(); if (flip) { const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 2)); ix.setX(i + 2, t) } g.computeVertexNormals() } kit.add(cutMat, g, 0, 0, 0, 0, phi - Math.PI / 2, 0) }
}
const LO = [31, 95, 191], MID = [240, 238, 231], HI = [208, 92, 34]
export function ramp(d) { const t = Math.max(-1, Math.min(1, d)), c = t < 0 ? LO : HI, k = Math.abs(t) ** 0.85; return MID.map((m, i) => Math.round(m + (c[i] - m) * k)) }
// 晶圆：颜色和高度都表示膜厚偏离目标的程度（高度夸张）
export class Wafer extends T.Group {
  constructor(R = 1.2, lift = 0.16) {
    super(); this.R = R; this.lift = lift
    const NR = 22, NT = 72, pos = [], idx = []; this.rt = []
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NT; j++) { const r = i / NR, th = j / NT * Math.PI * 2; this.rt.push([r, th]); pos.push(R * r * Math.cos(th), 0, -R * r * Math.sin(th)) }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) { const a = i * NT + j, b = i * NT + (j + 1) % NT, c = a + NT, d = b + NT; idx.push(a, c, b, b, c, d) }
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx)
    this.film = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.15, side: T.DoubleSide })); this.film.position.y = 0.03
    const base = new T.Mesh(cyl(R * 1.005, 0.035, 72), std('#59646c', { metalness: 0.7, roughness: 0.25 })); this.add(base, this.film); this.set(() => 0)
  }
  set(fn) { // fn(r, θ) → 偏差，±1 为满色
    const p = this.g.attributes.position, c = this.g.attributes.color, col = new T.Color()
    this.rt.forEach(([r, th], i) => { const d = fn(r, th), [a, b, e] = ramp(d); p.setY(i, Math.max(-0.028, Math.max(-1.6, Math.min(1.6, d)) * this.lift + this.lift * 0)); col.setRGB(a / 255, b / 255, e / 255, T.SRGBColorSpace); c.setXYZ(i, col.r, col.g, col.b) })
    let mn = 0; for (let i = 0; i < p.count; i++) mn = Math.min(mn, p.getY(i)); this.film.position.y = 0.03 - Math.min(0, mn)
    p.needsUpdate = c.needsUpdate = true; this.g.computeVertexNormals()
  }
}
export function textTex(txt, { size = 128, color = '#fff', bg = null, font = 'bold 84px system-ui' } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, 7); x.fill() } x.fillStyle = color; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, size / 2, size / 2 + 5); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t
}
