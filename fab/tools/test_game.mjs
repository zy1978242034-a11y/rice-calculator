// 按“标准解法”和“瞎猜”各打一遍，检查评分是否合理
import { CASES, randomCase } from '../js/cases.js'
import { Game } from '../js/game.js'
import { FAULT, CAUSES } from '../js/sim.js'
import { PARTS } from '../js/text.js'
const views = { none: ['P', 'T', 'x'], heater: ['pwOut', 'Tout'], tc: ['pwIn', 'apc'], mfc: ['apc', 'pwIn'], gauge: ['apc', 'pwIn'], shower: ['Tin', 'Fs', 'P'], metro: ['Tin', 'P'], season: ['oes', 'Vpp'], fring: ['ringh'], rf: ['Vpp', 'apc'], egas: ['apc', 'Vpp'], dresser: ['amp', 'dressh'], slurry: ['slurry', 'padT'], retainer: ['reth'], pre: ['pre', 'amp'], typhoon: ['atm'], tcb: ['pwB'], leak: ['h2o'] }
let bad = 0; const out = []
for (const c of [...CASES, ...Array.from({ length: 60 }, (_, i) => randomCase(i + 1))]) {
  const g = new Game(c); g.act({ k: 'spc' }); g.act({ k: 'map' }); g.act({ k: 'events' })
  for (const f of c.faults) { if (f.id === 'none') g.mon(g.p.units[0], '', 2); else if (f.id === 'metro') g.switchMetro(); else (FAULT[f.id].all ? g.p.units : [f.unit]).forEach(u => { if (!g.L.stopped.has(u)) g.stop(u) }); for (const v of views[f.id]) g.act({ k: 'view', v }) }
  if (c.faults.some(f => ['metro', 'typhoon'].includes(f.id))) g.std(); for (const f of c.faults) if (!FAULT[f.id].all && PARTS[c.proc][FAULT[f.id].part]) { const r = g.insp(f.unit, FAULT[f.id].part); if (!r.find) { bad++; console.log('✗ 点检没发现', c.id, f.id) } }
  const h2 = Game.restore(c, JSON.parse(JSON.stringify(g.log))); if (h2.now !== g.now || h2.cost !== g.cost || h2.lots.length !== g.lots.length || h2.lots.at(-1).avg !== g.lots.at(-1).avg) { bad++; console.log('✗ 重放不一致', c.id) }
  const { first } = g.truth(), r = g.conclude(c.faults.map(f => ({ id: f.id, unit: FAULT[f.id].all ? '*' : f.unit })), first), af = g.lots.slice(r.before), al = af.filter(l => g.bad(l)).length
  const h = new Game(c), w = CAUSES[c.proc].find(x => !c.faults.some(f => f.id === x)); h.insp(h.p.units[0], Object.keys(PARTS[c.proc])[0]); const q = h.conclude([{ id: w, unit: h.p.units[0] }], h.lots[2])
  if (r.total < 80 || q.total > 45 || al > 3) { bad++; console.log('✗', c.id, c.faults.map(f => f.id).join(), r.total, JSON.stringify(r.S), 'after alarms', al, 'wrong', q.total) }
  if (!c.random) console.log(c.id, r.total, r.grade, JSON.stringify(r.S), '时', r.hours.toFixed(1), '费', r.cost.toFixed(0), '对策后报警', al, '| 猜错', q.total)
}
console.log(bad ? bad + ' 处问题' : '全部通过'); process.exit(bad ? 1 : 0)
