// 3D 小工具：发光材质、快捷添加、粒子
import { T } from './kit.js'
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const glow = c => { const m = new T.MeshBasicMaterial({ color: c, toneMapped: false }); return m }
export const add = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m }
let dotT; const dot = () => { if (dotT) return dotT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#ffffffdd'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return dotT = new T.CanvasTexture(c) }
export class Dust { // 粒子：step(i, p, dt) 更新位置
  constructor(g, n, size, color, opt = {}) { this.n = n; this.p = Array.from({ length: n }, () => ({ x: 0, y: -99, z: 0, a: 0 })); this.b = new T.BufferGeometry(); this.b.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); this.m = new T.Points(this.b, new T.PointsMaterial({ size, map: dot(), color, transparent: true, depthWrite: false, opacity: 0.9, ...opt })); this.m.frustumCulled = false; g.add(this.m) }
  tick(f, dt) { const a = this.b.attributes.position; for (let i = 0; i < this.n; i++) { f(this.p[i], i, dt); a.setXYZ(i, this.p[i].x, this.p[i].y, this.p[i].z) } a.needsUpdate = true }
}
export const tempColor = d => new T.Color().setHSL(0.035 + Math.max(-0.03, Math.min(0.06, d * 0.004)), 1, 0.52)

