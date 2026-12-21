// 异常报告：五个栏目、常用句和参考例。报告语言与界面语言分开选择，默认日语。
import { PROCTX, FTX } from './text.js'
import { FAULT } from './sim.js'
import { L } from './i18n.js'
export const UN = (p, u) => u === '*' ? ['全号機', '全部', 'All tools'] : { cvd: [`${u} チャンバー`, `${u} 腔体`, `Chamber ${u}`], etch: [`${u} チャンバー`, `${u} 腔体`, `Chamber ${u}`], cmp: [`${u} 号機`, `${u} 号机`, `Tool ${u}`], ox: [`${u} 炉`, `${u} 炉`, `Furnace ${u}`] }[p]
export const SEC = [['発生状況', '发生情况', 'What happened'], ['影響範囲', '影响范围', 'Affected range'], ['原因', '原因', 'Cause'], ['処置', '处置', 'Action taken'], ['再発防止', '防止再发', 'Prevention']]
export const PHRASE = [
  [['L○○ 以降、〜の膜厚が低下しています。', 'L○○ 以后，〜的膜厚在下降。', 'Thickness on 〜 has been falling since L○○.'], ['管理下限を外れました。', '低于管制下限。', 'It fell below the lower control limit.'], ['規格内ですが、低下傾向が続いています。', '还在规格内，但下降趋势还在持续。', 'It is within spec, but the downward trend continues.']],
  [['対象は L○○〜L○○ です。', '对象是 L○○ 到 L○○。', 'The affected lots are L○○ to L○○.'], ['該当ロットは保留にしています。', '相关批次已扣留。', 'These lots are on hold.'], ['他の号機への影響はありません。', '对其他机台没有影响。', 'No other tool is affected.']],
  [['〜が原因と判断しました。', '判断原因是〜。', 'We concluded that the cause is 〜.'], ['〜は正常だったため、除外しました。', '〜正常，所以排除了。', 'We ruled out 〜 because it was normal.'], ['〜の可能性が高いと考えています。', '我们认为很可能是〜。', 'We think 〜 is the most likely cause.']],
  [['暫定対策として、〜を停止しました。', '作为临时对策，停了〜。', 'As an interim action, we stopped 〜.'], ['交換後、モニターウェーハで確認します。', '更换后用监控片确认。', 'We will confirm with a monitor wafer after replacement.']],
  [['〜を監視項目に追加します。', '把〜加进监控项目。', 'We will add 〜 to the monitored items.'], ['他の号機にも横展開します。', '也推广到其他机台。', 'We will roll this out to the other tools.']]
]
for (const g of PHRASE) for (const p of g) { p[1] = p[1].replace(/〜/g, '……').replace(/L○○/g, 'L___'); p[2] = p[2].replace(/〜/g, '…').replace(/L○○/g, 'L___') }
const pl = s => s.replace(/\*\*/g, '')
export function sample(g, lg) {
  const p = g.def.proc, D = g.done, fs = D.fs, multi = fs.length > 1, f0 = fs[0], hist = g.lots.slice(0, D.before), mainU = multi || FAULT[f0.id].all ? '*' : f0.unit
  const aff = hist.filter(l => l.i >= D.first.i && (mainU === '*' || l.unit === mainU)), dev = l => Math.abs(l.avg - g.p.target), w = aff.reduce((a, b) => dev(b) > dev(a) ? b : a, aff[0]), low = w.avg < g.p.target, out = w.avg < g.lim.lcl || w.avg > g.lim.ucl, d = g.p.dec + 1, m = L(PROCTX[p].metric, lg), u = L(UN(p, mainU), lg), met = fs.some(f => f.id === 'metro')
  const lim = (low ? g.lim.lcl : g.lim.ucl).toFixed(d), v = w.avg.toFixed(d), T = g.p.target, a = D.first.id, z = aff.at(-1).id, n = aff.length, all = mainU === '*'
  const s1 = lg === 'ja' ? (out ? `${a} 以降、${u}の${m}${met ? 'の測定値' : ''}が目標 ${T} nm に対し、最も${low ? '低い' : '高い'}ロットで ${v} nm まで${low ? '低下' : '上昇'}し、管理${low ? '下限' : '上限'}（${lim} nm）を外れました。` : `${a} 以降、${u}の${m}の面内均一性が悪化し、上限（${g.lim.ucl2.toFixed(2)} %）を超えました。平均値は ${v} nm です。`)
    : lg === 'zh' ? (out ? `${a} 以后，${all ? '所有机台' : u}的${m}${met ? '读数' : ''}偏离目标 ${T} nm，最${low ? '低' : '高'}的一批是 ${v} nm，超出管制${low ? '下限' : '上限'}（${lim} nm）。` : `${a} 以后，${u}的${m}面内均匀性变差，超过上限（${g.lim.ucl2.toFixed(2)} %）。平均值为 ${v} nm。`)
      : (out ? `Since ${a}, ${m.toLowerCase()}${met ? ' readings' : ''} on ${all ? 'all tools' : u.toLowerCase().replace(/ (\w)$/, x => x.toUpperCase())} moved away from the ${T} nm target. The ${low ? 'lowest' : 'highest'} lot was ${v} nm, ${low ? 'below the lower' : 'above the upper'} control limit (${lim} nm).` : `Since ${a}, within-wafer uniformity on ${u} got worse and exceeded its limit (${g.lim.ucl2.toFixed(2)} %). The mean was ${v} nm.`)
  if (f0.id === 'none') { // 误报：只写事实，不写成异常
    const x = D.first, y = x.avg.toFixed(d), lo = x.avg < T, q = (lo ? g.lim.lcl : g.lim.ucl).toFixed(d), k = L(UN(p, x.unit), lg), f = FTX.none
    return [{ ja: `${x.id}（${k}）の${m}が ${y} nm となり、管理${lo ? '下限' : '上限'}（${q} nm）を 1 回だけ外れました。その後のロットは、管理限界の中に収まっています。`, zh: `${x.id}（${k}）的${m}为 ${y} nm，只有这一次超出管制${lo ? '下限' : '上限'}（${q} nm）。之后的批次都在管制界限内。`, en: `${x.id} (${k}) measured ${y} nm in ${m.toLowerCase()}, ${lo ? 'below the lower' : 'above the upper'} control limit (${q} nm). It was the only one; later lots stayed within limits.` }[lg],
      { ja: `対象は ${x.id} の 1 ロットだけです。規格内であることを確認するまで保留にします。`, zh: `对象只有 ${x.id} 这 1 批。确认在规格内之前先扣留。`, en: `Only ${x.id} is involved. It is on hold until we confirm it is within spec.` }[lg], pl(L(f.why, lg)), pl(L(f.fix, lg)), pl(L(f.prev, lg))]
  }
  const act = met && !multi
  const s2 = lg === 'ja' ? `対象は ${n === 1 ? `${a} の 1 ロットです。` : `${a}〜${z} の${all ? ' ' : `うち、${u}で処理した `}${n} ロットです。`}該当ロットは保留にし、${act ? '再測定します。' : '測定結果を確認してから処置を決めます。'}`
    : lg === 'zh' ? `对象是 ${n === 1 ? `${a} 这 1 批。` : `${a}〜${z} ${all ? '' : `中由 ${u} 处理`}的 ${n} 批。`}相关批次先扣留，${act ? '重新测量。' : '确认测量结果后再决定处置。'}`
      : `${n === 1 ? `One lot is affected: ${a}.` : `${n} lots are affected, from ${a} to ${z}${all ? '' : `, processed on ${u}`}.`} ${n === 1 ? 'It is' : 'They are'} on hold ${act ? 'and will be re-measured.' : 'until we have checked the measurements.'}`
  const li = k => fs.map(f => (lg === 'ja' ? '・' : '- ') + pl(L(FTX[f.id][k], lg))).join('\n')
  return [s1, s2, fs.map((f, i) => (multi ? `${i + 1}) ` : '') + pl(L(FTX[f.id].why, lg))).join('\n'), li('fix'), li('prev')]
}
const SUBJ = { ja: (t, m) => `件名：【報告】${t} ${m}異常の件`, zh: (t, m) => `主题：【报告】${t} ${m}异常`, en: (t, m) => `Subject: [Report] ${m} abnormality on ${t}` }
export const compose = (g, v, lg) => SUBJ[lg](PROCTX[g.def.proc].tool, L(PROCTX[g.def.proc].metric, lg)) + '\n\n' + SEC.map((s, i) => `■ ${L(s, lg)}\n${v[i] || ''}`).join('\n\n')
