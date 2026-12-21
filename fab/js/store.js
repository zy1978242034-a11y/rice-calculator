// 成绩和报告存在当前浏览器；可导出、导入
const KEY = 'fab-pe-v1', empty = () => ({ best: {}, hist: [], rep: {}, read: {}, know: {}, labs: {}, tools: {}, skill: {}, drill: {}, run: null, set: {} })
let mem = empty(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.best) mem = { ...empty(), ...s } } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true } catch { return false } }
export const store = {
  get: () => mem,
  result(id, r) { const o = mem.best[id]; if (!o || r.total > o.total) mem.best[id] = r; mem.hist.unshift({ id, ...r }); mem.hist = mem.hist.slice(0, 200); save() },
  report(id, v) { mem.rep[id] = v; return save() },
  read(id) { mem.read[id] = 1; save() },
  mark(k, id, v = 1) { if (mem[k][id] !== v) { mem[k][id] = v; save() } },
  skill(tag, ok) { const q = mem.skill[tag] || (mem.skill[tag] = { n: 0, ok: 0, r: [] }); q.n++; if (ok) q.ok++; q.r = [...q.r, ok ? 1 : 0].slice(-6); save() },
  weak() { return Object.entries(mem.skill).filter(([, q]) => q.r.length && q.r.slice(-3).includes(0) && q.r.reduce((a, b) => a + b, 0) / q.r.length < 0.75).map(q => q[0]) },
  drill(id, score) { const q = mem.drill[id] || { best: 0, n: 0 }; mem.drill[id] = { best: Math.max(q.best, score), n: q.n + 1, last: score }; save() },
  run(v) { mem.run = v; save() }, set(k, v) { mem.set[k] = v; save() },
  dump: () => JSON.stringify(mem, null, 1),
  load(t) { const s = JSON.parse(t); if (!s || typeof s.best !== 'object' || !Array.isArray(s.hist)) throw new Error('format'); const ok = r => r && typeof r === 'object' && Number.isFinite(r.total) && /^[SABC]$/.test(r.grade) && (r.title === undefined || typeof r.title === 'string'); const cl = r => ({ total: r.total, grade: r.grade, proc: String(r.proc || '').replace(/[^\w]/g, ''), at: Number(r.at) || 0, id: String(r.id || '').replace(/[^\w]/g, '') }); mem = empty(); for (const [k, v] of Object.entries(s.best)) if (/^\w+$/.test(k) && ok(v)) mem.best[k] = cl(v); mem.hist = s.hist.filter(ok).map(cl); if (s.rep && typeof s.rep === 'object') for (const [k, v] of Object.entries(s.rep)) if (/^\w+$/.test(k) && Array.isArray(v)) mem.rep[k] = v.map(String); const W = /^\w+$/, num = v => Number.isFinite(v) && v >= 0; for (const k of ['read', 'labs', 'tools']) if (s[k] && typeof s[k] === 'object') for (const n of Object.keys(s[k])) if (W.test(n)) mem[k][n] = 1; if (s.know && typeof s.know === 'object') for (const [n, v] of Object.entries(s.know)) if (W.test(n) && (v === 0 || v === 1)) mem.know[n] = v
    if (s.skill && typeof s.skill === 'object') for (const [n, v] of Object.entries(s.skill)) if (W.test(n) && v && num(v.n) && num(v.ok) && Array.isArray(v.r)) mem.skill[n] = { n: v.n, ok: v.ok, r: v.r.map(x => x ? 1 : 0).slice(-6) }
    if (s.drill && typeof s.drill === 'object') for (const [n, v] of Object.entries(s.drill)) if (W.test(n) && v && num(v.best) && num(v.n)) mem.drill[n] = { best: Math.min(100, v.best), n: v.n, last: num(v.last) ? v.last : 0 }
    save() }
}
