import { PROC, FAULT, CAUSES, rng } from './sim.js'
import { EN } from './en.js'
// 固定案例。on 为故障开始的小时数（从记录开头算）；pm/events 为保养履历，t 为相对时间
export const CASES = [
  { id: 'c1', star: 1, title: ['端だけが薄い', '只有边缘变薄'], proc: 'cvd', seed: 11, startLot: 401, faults: [{ id: 'heater', unit: 'B', m: 1.1, on: 13 }], hours: {},
    accept: L => L.lots.length >= 34, extra: 3,
    brief: [['班長・佐々木', '「CVD で膜厚アラームが出ました。**対象は B チャンバー**です。原因を調べてください。ロットはまだ流れています。」', '“CVD 出了膜厚报警，**是 B 腔体**。请查原因。货还在继续跑。”']],
    events: [{ t: 3.2, ja: 'A：定期クリーニング実施', zh: 'A：做了定期清洗' }] },
  { id: 'c2', star: 1, title: ['PM 明けのロット', '保养后的头几批'], proc: 'etch', seed: 23, startLot: 1102, faults: [{ id: 'season', unit: 'A', m: 1.0, on: 14 }], hours: { rfh: { A: 230, B: 120 } }, pm: [{ unit: 'A', reset: 'rfh', t: 14 }], extra: 5,
    brief: [['班長・佐々木', '「エッチングの A が浅いです。**PM は予定どおり終わって**、もう製品を流しています。」', '“刻蚀 A 腔偏浅。**保养已经按计划做完**，现在在跑产品。”']],
    events: [{ t: 13.6, ja: 'A：定期 PM 完了（内壁洗浄）。ダミー 3 枚で復帰', zh: 'A：定期保养完成（清洗腔壁），跑 3 片假片后复机', key: 1 }, { t: 6, ja: 'B：O リング点検、異常なし', zh: 'B：检查 O 型圈，无异常' }] },
  { id: 'c3', star: 2, title: ['三つ同時に', '三个腔体同时偏'], proc: 'cvd', seed: 37, startLot: 655, faults: [{ id: 'metro', m: 1.0, on: 15 }], hours: {}, extra: 2,
    brief: [['班長・佐々木', '「A の膜厚が外れました。A は **さっき PM をしたばかり** なので、たぶん PM が原因だと思います。」', '“A 腔膜厚出界了。A **刚做过保养**，我觉得多半是保养造成的。”']],
    events: [{ t: 14.2, ja: 'A：O リング交換、リーク検査合格', zh: 'A：更换 O 型圈，检漏合格' }, { t: 14.8, ja: 'METRO-1：ランプ交換', zh: 'METRO-1：更换光源', key: 1 }] },
  { id: 'c4', star: 2, title: ['表示はすべて正常', '显示值全部正常'], proc: 'cvd', seed: 41, startLot: 812, faults: [{ id: 'tc', unit: 'A', m: 1.1, on: 14 }], hours: {}, extra: 3,
    brief: [['先輩 PE・岡田', '「A だけ薄くなっています。温度も流量も圧力も **表示は設定どおり** です。どう切り分けますか。」', '“只有 A 变薄。温度、流量、压力**显示的都是设定值**。你打算怎么排查？”']],
    events: [{ t: 9, ja: 'C：シャワーヘッド洗浄', zh: 'C：清洗喷淋头' }] },
  { id: 'c5', star: 2, title: ['磨けないパッド', '磨不动的抛光垫'], proc: 'cmp', seed: 53, startLot: 2040, faults: [{ id: 'dresser', unit: '2', m: 1.1, on: 14 }], hours: { dressh: { 1: 6, 2: 34 }, reth: { 1: 58, 2: 22 } }, extra: 3,
    brief: [['班長・佐々木', '「CMP の 2 号機で残膜が厚くなってきました。**圧力も回転数も変えていません**。」', '“CMP 2 号机的剩余膜越来越厚。**压力和转速都没动过**。”']],
    events: [{ t: 5, ja: '2 号機：リテーナリング交換', zh: '2 号机：更换保持环' }] },
  { id: 'c6', star: 2, title: ['犯人は手前にいる', '问题出在前面'], proc: 'cmp', seed: 61, startLot: 2310, faults: [{ id: 'pre', m: 0.9, on: 15 }], hours: { dressh: { 1: 28, 2: 12 } }, extra: 2,
    brief: [['班長・佐々木', '「CMP の残膜が急に厚くなりました。1 号機は **ドレッサーが古い** ので、交換の準備をしています。」', '“CMP 剩余膜突然变厚。1 号机的**修整器比较旧**，正准备换。”']],
    events: [{ t: 14.1, ja: '1 号機：パッド交換', zh: '1 号机：更换抛光垫' }, { t: 14.6, ja: '前工程：成膜レシピを Rev.7 に更新', zh: '前工序：成膜配方更新到 Rev.7', key: 1 }] },
  { id: 'c7', star: 3, title: ['嵐の夜の酸化炉', '台风夜的氧化炉'], proc: 'ox', seed: 71, startLot: 3105, faults: [{ id: 'typhoon', m: 1.0, on: 28 }], hours: {}, extra: 2,
    brief: [['夜勤・森', '「酸化膜が薄くなっています。**外は台風で大荒れ** です。F1 の PM が近いので、温度を上げて様子を見ますか。」', '“氧化膜在变薄。**外面台风很大**。F1 快到保养时间了，要不要先升点温度看看？”']],
    events: [{ t: 12, ja: 'F2：石英ボート交換', zh: 'F2：更换石英舟' }, { t: 26, ja: '施設：台風接近、屋外作業中止', zh: '厂务：台风接近，停止室外作业', key: 1 }] },
  { id: 'c8', star: 3, title: ['一つ直しても終わらない', '修好一个还没完'], proc: 'cvd', seed: 83, startLot: 940, faults: [{ id: 'mfc', unit: 'C', m: 0.9, on: 12 }, { id: 'metro', m: 0.75, on: 15 }], hours: {}, extra: 3, accept: L => L.lots.at(-1).t >= 15.5,
    brief: [['先輩 PE・岡田', '「全部のチャンバーが少し下がって、**C だけ余計に下がって** います。原因は一つとは限りません。」', '“所有腔体都低了一点，**只有 C 低得更多**。原因不一定只有一个。”']],
    events: [{ t: 8, ja: 'B：ヒーター点検、異常なし', zh: 'B：检查加热器，无异常' }] }
]
for (const x of CASES) { const o = EN.CASES[x.id]; x.title.en = o.title; x.brief.forEach((b, i) => { b[0] = EN.WHO[b[0]]; b.t3 = [b[1], b[2], o.brief[i]] }); x.events.forEach((e, i) => { e.t3 = [e.ja, e.zh, o.ev[i]] }) }
export function randomCase(seed) {
  const r = rng(seed), proc = r.pick(['cvd', 'cvd', 'etch', 'cmp', 'ox']), P = PROC[proc]
  const id = r.pick(CAUSES[proc]), unit = r.pick(P.units), on = (24 + Math.floor(r() * 10)) * P.dt, all = FAULT[id].all
  const faults = [{ id, unit: all ? undefined : unit, m: r.range(0.9, 1.2), on, th: r.range(0, 6.28) }]
  const hours = { rfh: { A: 180, B: 90 }, ringh: { A: 210, B: 240 }, dressh: { 1: 11, 2: 15 }, reth: { 1: 35, 2: 41 } }
  if (id === 'fring') hours.ringh[unit] = 470; if (id === 'dresser') hours.dressh[unit] = 36; if (id === 'retainer') hours.reth[unit] = 92
  const pm = id === 'season' ? [{ unit, reset: 'rfh', t: on }] : [], n = { cvd: ['', ' チャンバー'], etch: ['', ' チャンバー'], cmp: ['', ' 号機'], ox: ['', ''] }[proc][1], other = r.pick(P.units)
  const E = EN.EVR, events = [{ t: on * r.range(0.3, 0.9), en: E.chk(other), ja: `${other}${n}：定期点検、異常なし`, zh: `${other}：定期点检，无异常` }]
  if (id === 'season') events.push({ t: on - 0.3, en: E.pm(unit), ja: `${unit}${n}：定期 PM 完了、ダミー 3 枚で復帰`, zh: `${unit}：保养完成，跑 3 片假片后复机`, key: 1 })
  if (id === 'tcb') events.push({ t: on - 0.5, en: E.tcb(unit), ja: `${unit}：下部熱電対の交換`, zh: `${unit}：更换下区热电偶`, key: 1 })
  if (id === 'metro') events.push({ t: on - 0.3, en: E.metro(), ja: 'METRO-1：定期点検', zh: 'METRO-1：定期点检', key: 1 })
  events.forEach(e => { e.t3 = [e.ja, e.zh, e.en] })
  const brief = [[EN.WHO['班長・佐々木']]]; brief[0].t3 = ['「アラームが出ました。**まだ原因は分かりません**。確認をお願いします。」', '“出报警了，**还不知道原因**。请确认一下。”', '“We have an alarm and **do not know the cause yet**. Please look into it.”']
  return { id: 'r' + seed, random: true, star: 2, title: ['ランダム当直', '随机值班', 'Random shift'], proc, seed: seed * 13 + 7, startLot: 5000 + Math.floor(r() * 3000), faults, hours, pm, extra: 2,
    brief, events }
}
