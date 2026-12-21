// 日语异常报告：五个栏目、常用句和参考例（用本次案例的真实数字生成）
import { PROCTX, FTX } from './text.js'
import { FAULT } from './sim.js'
export const UN = (p, u) => u === '*' ? ['全号機', '全部'] : { cvd: [`${u} チャンバー`, `${u} 腔`], etch: [`${u} チャンバー`, `${u} 腔`], cmp: [`${u} 号機`, `${u} 号机`], ox: [`${u} 炉`, `${u} 炉`] }[p]
export const SEC = [['発生状況', '发生了什么'], ['影響範囲', '影响范围'], ['原因', '原因'], ['処置', '处置'], ['再発防止', '防止再发']]
export const PHRASE = [
  [['L○○ 以降、〜の膜厚が低下しています。', 'L○○ 以后，〜的膜厚在下降。'], ['管理下限を外れました。', '低于管制下限。'], ['規格内ですが、低下傾向が続いています。', '在规格内，但下降趋势还在持续。']],
  [['対象は L○○〜L○○ です。', '对象是 L○○ 到 L○○。'], ['該当ロットは保留にしています。', '相关批次已扣留。'], ['他の号機への影響はありません。', '对其他机台没有影响。']],
  [['〜が原因と判断しました。', '判断原因是〜。'], ['〜は正常だったため、除外しました。', '〜正常，所以排除了。'], ['〜の可能性が高いと考えています。', '我认为很可能是〜。']],
  [['暫定対策として、〜を停止しました。', '作为临时对策，停了〜。'], ['交換後、モニターウェーハで確認します。', '更换后用监控片确认。']],
  [['〜を監視項目に追加します。', '把〜加进监控项目。'], ['他の号機にも横展開します。', '也推广到其他机台。']]
]
const pl = s => s.replace(/\*\*/g, '')
export function sample(g) {
  const p = g.def.proc, D = g.done, tx = PROCTX[p], fs = D.fs, multi = fs.length > 1, f0 = fs[0], hist = g.lots.slice(0, D.before), unitF = f => FAULT[f.id].all ? '*' : f.unit
  const mainU = multi ? '*' : unitF(f0), aff = hist.filter(l => l.i >= D.first.i && (mainU === '*' || l.unit === mainU)), dev = l => Math.abs(l.avg - g.p.target), w = aff.reduce((a, b) => dev(b) > dev(a) ? b : a, aff[0]), low = w.avg < g.p.target, out = w.avg < g.lim.lcl || w.avg > g.lim.ucl, d = g.p.dec
  const [uj, uz] = mainU === '*' ? (p === 'ox' ? ['F1・F2', 'F1 和 F2'] : ['全号機', '所有机台']) : UN(p, mainU), mj = tx.metric[0], mz = tx.metric[1], met = fs.some(f => f.id === 'metro')
  const j1 = out ? `${D.first.id} 以降、${uj}の${mj}${met ? 'の測定値' : ''}が目標 ${g.p.target} nm に対し、最も${low ? '低い' : '高い'}ロットで ${w.avg.toFixed(d + 1)} nm まで${low ? '低下' : '上昇'}し、管理${low ? '下限' : '上限'}（${(low ? g.lim.lcl : g.lim.ucl).toFixed(d + 1)} nm）を外れました。` : `${D.first.id} 以降、${uj}の${mj}の面内均一性が悪化し、上限（${g.lim.ucl2.toFixed(2)} %）を超えました。平均値は ${w.avg.toFixed(d)} nm です。`
  const z1 = out ? `${D.first.id} 以后，${uz}的${mz}${met ? '读数' : ''}偏离目标 ${g.p.target} nm，最${low ? '低' : '高'}的一批是 ${w.avg.toFixed(d + 1)} nm，超出管制${low ? '下限' : '上限'}（${(low ? g.lim.lcl : g.lim.ucl).toFixed(d + 1)} nm）。` : `${D.first.id} 以后，${uz}的${mz}面内均匀性变差，超过上限（${g.lim.ucl2.toFixed(2)} %）。平均值 ${w.avg.toFixed(d)} nm。`
  const last = aff.at(-1), n = aff.length
  return [[j1, z1],
    [`対象は ${n === 1 ? `${D.first.id} の 1 ロットです。` : `${D.first.id}〜${last.id} の${mainU === '*' ? ' ' : `うち、${uj}で処理した `}${n} ロットです。`}該当ロットは保留にし、${met && !multi ? '再測定します。' : '測定結果を確認してから処置を決めます。'}`, `对象是 ${n === 1 ? `${D.first.id} 这 1 批。` : `${D.first.id}〜${last.id} ${mainU === '*' ? '' : `中由 ${uz} 处理`}的 ${n} 批。`}相关批次先扣留，${met && !multi ? '重新测量。' : '确认测量结果后再决定处置。'}`],
    [fs.map((f, i) => (multi ? `${i + 1}）` : '') + pl(FTX[f.id].why[0])).join('\n'), fs.map((f, i) => (multi ? `${i + 1}）` : '') + pl(FTX[f.id].why[1])).join('\n')],
    [fs.map(f => '・' + pl(FTX[f.id].fix[0])).join('\n'), fs.map(f => '・' + pl(FTX[f.id].fix[1])).join('\n')],
    [fs.map(f => '・' + pl(FTX[f.id].prev[0])).join('\n'), fs.map(f => '・' + pl(FTX[f.id].prev[1])).join('\n')]]
}
export const compose = (g, v) => `件名：【報告】${PROCTX[g.def.proc].tool} ${PROCTX[g.def.proc].metric[0]}異常の件\n\n` + SEC.map((s, i) => `■ ${s[0]}\n${v[i] || ''}`).join('\n\n')
