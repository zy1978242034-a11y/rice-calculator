// node fab/tools/test_cases.mjs：检查每个案例都能生成，报警合理，文字齐全
import { CASES, randomCase } from '../js/cases.js'
import { buildLine, firstAffected, FAULT, CAUSES, PROC } from '../js/sim.js'
import { FTX, PARTS, PARAM } from '../js/text.js'
let bad = 0; const ck = (c, m) => { if (!c) { bad++; console.log('✗', m) } }
for (const c of [...CASES, ...Array.from({ length: 200 }, (_, i) => randomCase(i + 1))]) {
  let L; try { L = buildLine(c) } catch (e) { ck(0, c.id + ' ' + e.message); continue }
  for (const f of c.faults) { ck(CAUSES[c.proc].includes(f.id), c.id + ' cause'); ck(FTX[f.id], c.id + ' text'); const p = FAULT[f.id].part; if (!FAULT[f.id].all) ck(PARTS[c.proc][p], c.id + ' part ' + p) }
  const l = L.lots.at(-1); ck(L.lots.length >= 20, c.id + ' short'); for (const k in l.log) ck(PARAM[c.proc][k], c.id + ' param ' + k)
  if (!c.random) console.log(c.id, c.proc, 'lots', L.lots.length, 'alarm', L.alarm, l.id, l.unit, l.avg.toFixed(1), 'first', c.faults.map((_, i) => firstAffected(L, i).id).join())
}
console.log(bad ? bad + ' 处问题' : '全部通过'); process.exit(bad ? 1 : 0)
