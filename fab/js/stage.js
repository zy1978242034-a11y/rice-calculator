// 渲染、相机、拾取、步行、标记点
import { T } from './kit.js'
import { buildWorld, HALL } from './world.js'
import { buildInside } from './inside.js'
const $ = s => document.querySelector(s)
export class Stage {
  constructor(cv) {
    this.cv = cv; const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.0; this.pr = Math.min(2, devicePixelRatio || 1)
    this.w = buildWorld(r); this.ins = {}; this.mode = 'over'; this.t = 0; this.inset = 0; this.side = 0; this.pins = []
    this.cam = new T.PerspectiveCamera(36, 1, 0.1, 320); this.camI = new T.PerspectiveCamera(36, 1, 0.1, 100)
    this.ray = new T.Raycaster(); this.fly = null; this.key = {}; this.joy = [0, 0]; this.yaw = 0; this.pitch = 0; this.slow = 0
    addEventListener('resize', () => this.size()); this.bind(); this.hot = this.last = performance.now(); for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchmove']) addEventListener(e, () => { this.hot = performance.now() }, { passive: true }); this.r.setAnimationLoop(n => this.frame(n))
  }
  static async make(cv) { const m = await import('../vendor/three.js'); const s = new Stage(cv); s.oc = new m.OrbitControls(s.cam, cv); Object.assign(s.oc, { enableDamping: true, dampingFactor: 0.12, maxPolarAngle: 1.45, minPolarAngle: 0.15, minDistance: 4, maxDistance: 180, screenSpacePanning: false }); s.oi = new m.OrbitControls(s.camI, cv); Object.assign(s.oi, { enableDamping: true, dampingFactor: 0.12, enablePan: false, minDistance: 3, maxDistance: 26, maxPolarAngle: 1.75, enabled: false }); s.size(); s.home(true); return s }
  eco(v) { this.low = !!v; this.pr = v ? Math.min(1.25, devicePixelRatio || 1) : Math.min(2, devicePixelRatio || 1); this.size() }
  get W() { return innerWidth } get H() { return innerHeight }
  size() { const W = this.W, H = this.H; this.r.setPixelRatio(this.pr); this.r.setSize(W, H, false); this.off() }
  setInset(px, side = 0) { this.inset = px; this.side = side; this.off(); if (this.mode === 'in') this.frameIn(); }
  off() { const { W, H } = this; for (const c of [this.cam, this.camI]) { c.aspect = W / H; const top = 50; c.setViewOffset(W, H, this.side / 2, this.mode === 'walk' ? 0 : (this.inset - (this.side ? 0 : top)) / 2, W, H); c.updateProjectionMatrix() } }
  vis() { const t = Math.tan(this.cam.fov * Math.PI / 360), H = this.H; return [t * (this.W - this.side) / H, t * Math.max(180, H - this.inset - 60) / H] }   // 单位距离处可见的半宽、半高
  home(now) { this.go('over'); this.w.oht.visible = true; const [hw, hh] = this.vis(), tall = hh > hw * 0.95, dir = (tall ? new T.Vector3(0.62, 0.72, 0.34) : new T.Vector3(0.42, 0.66, 0.7)).normalize(), tar = new T.Vector3(0, 0, tall ? 0 : 0.5), up = new T.Vector3(0, 1, 0), z = dir.clone(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x); let d = 10
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const h of [0, 3.6]) { const p = new T.Vector3(sx * 21.6, h, sz * 9.8).sub(tar), D = p.dot(z); d = Math.max(d, D + Math.abs(p.dot(x)) / hw, D + Math.abs(p.dot(y)) / hh) }
    this.flyTo(tar.clone().addScaledVector(dir, d * 1.06), tar, now) }
  focus(id) { this.go('over'); this.w.oht.visible = false; const s = this.w.sites[id]; if (!s) return; const f = new T.Vector3(...s.focus).applyAxisAngle(new T.Vector3(0, 1, 0), s.ry).add(new T.Vector3(s.x, 0, s.z)), [hw, hh] = this.vis(), d = Math.max(s.w * 0.62 / hw, s.h * 0.75 / hh, s.dist), a = s.ry + 0.45; this.flyTo(f.clone().add(new T.Vector3(Math.sin(a) * 0.8, 0.62, Math.cos(a) * 0.8).normalize().multiplyScalar(d)), f) }
  flyTo(p, t, now) { if (now) { this.cam.position.copy(p); this.oc.target.copy(t); this.oc.update(); return } this.fly = { p0: this.cam.position.clone(), t0: this.oc.target.clone(), p, t, k: 0 } }
  go(m) { if (this.mode === 'walk' && m !== 'walk') { this.cam.fov = 36; this.oc.target.set(this.cam.position.x, 1, this.cam.position.z - 2) } this.mode = m; this.oc.enabled = m === 'over'; this.oi.enabled = m === 'in'; $('#joy').hidden = m !== 'walk'; this.off() }
  walk() { this.go('walk'); this.w.oht.visible = true; this.fly = null; this.cam.fov = 68; this.cam.position.set(15, 1.62, 0.4); this.yaw = Math.PI / 2; this.pitch = -0.12; this.off() }
  inside(id) { const o = this.ins[id] || (this.ins[id] = buildInside(id, this.w.scene.environment)), ch = this.mode !== 'in' || this.cur !== o; this.cur = o; this.go('in'); if (ch) this.frameIn(true); return o }
  frameIn(reset) { const o = this.cur; if (!o) return; const [hw, hh] = this.vis(), d = Math.max(o.ext[0] / hw, o.ext[1] / hh) + 1.2, dir = reset ? o.cam[0].clone().sub(o.cam[1]) : this.camI.position.clone().sub(this.oi.target); if (reset) this.oi.target.copy(o.cam[1]); this.camI.position.copy(this.oi.target).addScaledVector(dir.normalize(), Math.min(25, d)); this.oi.update() }
  setPins(a) { const h = $('#pins'); h.innerHTML = ''; this.pins = a.map(p => { const b = document.createElement('button'); b.className = 'pin ' + (p.cls || ''); b.innerHTML = `<b>${p.t}</b>`; b.setAttribute('aria-label', p.label || p.t); b.onclick = p.tap; h.append(b); return { ...p, b, v: new T.Vector3(...p.p) } }) }
  bind() {
    let d = null; const cv = this.cv
    cv.addEventListener('pointerdown', e => { d = [e.clientX, e.clientY, performance.now(), e.pointerId]; if (this.mode === 'walk') this.look = [e.clientX, e.clientY, e.pointerId]; this.fly = null })
    addEventListener('pointermove', e => { if (this.mode === 'walk' && this.look && e.pointerId === this.look[2]) { this.yaw += (e.clientX - this.look[0]) * 0.005; this.pitch = Math.max(-0.9, Math.min(0.9, this.pitch + (e.clientY - this.look[1]) * 0.004)); this.look = [e.clientX, e.clientY, e.pointerId] } })
    addEventListener('pointerup', e => { this.look = null; if (d && e.target === cv && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 7 && performance.now() - d[2] < 450) this.pick(e.clientX, e.clientY); d = null })
    const j = $('#joy'), k = j.firstElementChild, mv = e => { const b = j.getBoundingClientRect(); let x = (e.clientX - b.left - 56) / 44, y = (e.clientY - b.top - 56) / 44; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m } this.joy = [x, y]; k.style.transform = `translate(${x * 34}px,${y * 34}px)` }
    j.addEventListener('pointerdown', e => { j.setPointerCapture(e.pointerId); mv(e) }); j.addEventListener('pointermove', e => { if (j.hasPointerCapture(e.pointerId)) mv(e) }); const up = () => { this.joy = [0, 0]; k.style.transform = '' }; j.addEventListener('pointerup', up); j.addEventListener('pointercancel', up)
    addEventListener('keydown', e => { if (!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) this.key[e.key.toLowerCase()] = 1 }); addEventListener('keyup', e => { this.key[e.key.toLowerCase()] = 0 })
  }
  pick(x, y) { if (this.mode === 'in' || !this.onPick) return; this.ray.setFromCamera({ x: x / this.W * 2 - 1, y: 1 - y / this.H * 2 }, this.cam); const h = this.ray.intersectObjects(this.w.hits)[0]; if (h) this.onPick(h.object.userData.id) }
  step(dt) {
    if (this.mode === 'walk') { const K = this.key, f = -this.joy[1] + (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), s = this.joy[0] + (K.d ? 1 : 0) - (K.a ? 1 : 0); this.yaw -= ((K.arrowright ? 1 : 0) - (K.arrowleft ? 1 : 0)) * dt * 1.8
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), p = this.cam.position, v = 3.2 * dt; const tryMove = (nx, nz) => { nx = Math.max(-HALL.x + 0.5, Math.min(HALL.x - 0.5, nx)); nz = Math.max(-HALL.z + 0.5, Math.min(HALL.z - 0.5, nz)); if (!this.w.blocks.some(([x, z, a, b]) => Math.abs(nx - x) < a && Math.abs(nz - z) < b)) { p.x = nx; p.z = nz } }
      tryMove(p.x + (fx * f - fz * s) * v, p.z); tryMove(p.x, p.z + (fz * f + fx * s) * v); this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ') }
    else if (this.mode === 'over') { if (this.fly) { const F = this.fly; F.k = Math.min(1, F.k + dt * 1.25); const e = F.k * F.k * (3 - 2 * F.k); this.cam.position.lerpVectors(F.p0, F.p, e); this.oc.target.lerpVectors(F.t0, F.t, e); if (F.k >= 1) this.fly = null } this.oc.target.x = Math.max(-HALL.x, Math.min(HALL.x, this.oc.target.x)); this.oc.target.z = Math.max(-HALL.z, Math.min(HALL.z, this.oc.target.z)); this.oc.update(); this.cam.position.y = Math.max(0.6, this.cam.position.y) }
    else { this.oi.update(); this.cur.tick(this.t, dt) }
    if (this.mode !== 'in') this.w.update(this.t, dt)
  }
  frame(n, force) {
    const gap = this.low ? 48 : n - this.hot < 1600 || this.fly || this.mode === 'walk' ? 0 : 30; if (!force && n - this.last < gap) return   // 没在操作时降到约 30 帧，省电模式约 20 帧
    const raw = Math.max(0, (n - this.last) / 1000), dt = Math.min(0.06, raw); this.last = n; if ((document.hidden || this.paused) && !force) return; this.t += dt; this.step(dt)
    if (!this.shadowed && this.mode !== 'in') { this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = true; this.shadowed = true }   // 设备不动，阴影只算一次
    const cam = this.mode === 'in' ? this.camI : this.cam; this.r.render(this.mode === 'in' ? this.cur.scene : this.w.scene, cam)
    // 手机跟不上就降分辨率
    if (raw > 0.034 + gap / 1000 && raw < 0.25) this.slow++; else this.slow = Math.max(0, this.slow - 1); if (this.slow > 45 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.35); this.slow = 0; this.size() }
    const v = new T.Vector3(), lim = this.side ? this.H : this.H - this.inset - 6, put = []
    for (const p of this.pins) { v.copy(p.v).project(cam); const x = (v.x + 1) / 2 * this.W, y = (1 - v.y) / 2 * this.H, num = p.cls && p.cls.includes('num'); p.w ||= num ? 28 : p.b.offsetWidth - 12; const ok = v.z < 1 && x > 4 && x < this.W - this.side - 4 && y > 62 && y < lim; if (!ok) { if (p.on !== 0) { p.b.style.display = 'none'; p.on = 0 } continue } put.push([p, Math.max(p.w / 2 + 4, Math.min(this.W - this.side - p.w / 2 - 4, x)), y, num]) }
    put.sort((a, b) => b[2] - a[2]); const box = []
    for (const [p, x, y0, num] of put) { let y = y0; if (!num) for (let k = 0; k < 4; k++) { const c = box.find(b => Math.abs(b[0] - x) < (b[2] + p.w) / 2 + 3 && Math.abs(b[1] - y) < 27); if (!c) break; y = c[1] - 28 } if (!num) box.push([x, y, p.w]); if (p.on !== 1) { p.b.style.display = ''; p.on = 1; p.w = 0 } p.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)` }
  }
}
