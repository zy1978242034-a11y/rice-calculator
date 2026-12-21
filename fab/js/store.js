// 成绩和报告存在当前浏览器；可导出、导入
const KEY = 'fab-pe-v1', empty = () => ({ best: {}, hist: [], rep: {}, read: {} })
let mem = empty(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.best) mem = { ...empty(), ...s } } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true } catch { return false } }
export const store = {
  get: () => mem,
  result(id, r) { const o = mem.best[id]; if (!o || r.total > o.total) mem.best[id] = r; mem.hist.unshift({ id, ...r }); mem.hist = mem.hist.slice(0, 200); save() },
  report(id, v) { mem.rep[id] = v; return save() },
  read(id) { mem.read[id] = 1; save() },
  dump: () => JSON.stringify(mem, null, 1),
  load(t) { const s = JSON.parse(t); if (!s || typeof s.best !== 'object' || !Array.isArray(s.hist)) throw new Error('format'); const ok = r => r && typeof r === 'object' && Number.isFinite(r.total) && /^[SABC]$/.test(r.grade) && (r.title === undefined || typeof r.title === 'string'); const cl = r => ({ total: r.total, grade: r.grade, proc: String(r.proc || '').replace(/[^\w]/g, ''), at: Number(r.at) || 0, id: String(r.id || '').replace(/[^\w]/g, '') }); mem = empty(); for (const [k, v] of Object.entries(s.best)) if (/^\w+$/.test(k) && ok(v)) mem.best[k] = cl(v); mem.hist = s.hist.filter(ok).map(cl); if (s.rep && typeof s.rep === 'object') for (const [k, v] of Object.entries(s.rep)) if (/^\w+$/.test(k) && Array.isArray(v)) mem.rep[k] = v.map(String); if (s.read && typeof s.read === 'object') for (const k of Object.keys(s.read)) if (/^\w+$/.test(k)) mem.read[k] = 1; save() }
}
