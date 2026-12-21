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
// 第二批案例：三语直接写在一起。w 为说话人
const W = { s: '班長・佐々木', o: '先輩 PE・岡田', m: '夜勤・森' }
const NEW = [
  { id: 'c9', star: 1, proc: 'cvd', seed: 101, startLot: 1210, faults: [{ id: 'shower', unit: 'C', m: 1.1, on: 13, th: 0.7 }], extra: 3, title: ['片側だけが薄い', '只有一侧变薄', 'Thin on one side'],
    b: ['s', '「C の平均はほとんど変わっていないのに、アラームが出ました。**何のアラームか**から見てもらえますか。」', '“C 腔的平均值几乎没变，却报警了。能不能先看看**是什么报警**？”', '“The mean on C has hardly moved, yet it alarmed. Could you start with **which alarm it is**?”'],
    e: [[5, 'A：熱電対の定期校正', 'A：热电偶定期校准', 'A: routine thermocouple calibration'], [9, 'B：O リング交換', 'B：更换 O 型圈', 'B: O-ring replaced']] },
  { id: 'c10', star: 1, proc: 'ox', seed: 113, startLot: 3310, faults: [{ id: 'tcb', unit: 'F2', m: 1.0, on: 28 }], extra: 3, title: ['下の段だけ違う', '只有下段不一样', 'Only the bottom differs'],
    b: ['s', '「F2 で酸化膜のアラームです。**昨日 PM** をして、温度の表示はどのゾーンも 1000 ℃ です。」', '“F2 炉的氧化膜报警了。**昨天刚做过保养**，各区温度显示都是 1000 ℃。”', '“F2 raised an oxide alarm. It had **PM yesterday**, and every zone reads 1000 °C.”'],
    e: [[27.4, 'F2：定期 PM（下部熱電対の交換）', 'F2：定期保养（更换下区热电偶）', 'F2: scheduled PM (bottom thermocouple replaced)', 1], [11, 'F1：炉口シール点検、異常なし', 'F1：检查炉口密封，无异常', 'F1: tube seal checked, no problem']] },
  { id: 'c11', star: 2, proc: 'cvd', seed: 127, startLot: 1530, faults: [{ id: 'gauge', unit: 'B', m: 1.1, on: 13 }], extra: 3, title: ['開いていく弁', '越开越大的阀门', 'The valve that keeps opening'],
    b: ['o', '「B が薄くなっています。**ガスが足りない**のだと思って MFC の交換を手配しましたが、その前に確かめてくれますか。」', '“B 腔在变薄。我以为是**气体不够**，已经安排换 MFC 了。换之前你能确认一下吗？”', '“B is getting thin. I assumed **a gas shortage** and booked an MFC swap. Can you check before we do it?”'],
    e: [[6.5, 'B：真空ポンプのオイル交換', 'B：更换真空泵油', 'B: vacuum pump oil changed'], [10, 'A：定期クリーニング', 'A：定期清洗', 'A: routine cleaning']] },
  { id: 'c12', star: 2, proc: 'etch', seed: 139, startLot: 1405, faults: [{ id: 'fring', unit: 'B', m: 1.1, on: 13 }], hours: { ringh: { A: 150, B: 462 }, rfh: { A: 88, B: 130 } }, extra: 3, title: ['深すぎる外周', '边缘刻得太深', 'Too deep at the edge'],
    b: ['s', '「B のエッチングが深めに出ています。**時間を短くすれば**規格に入りそうですが、それでいいですか。」', '“B 腔刻得偏深。**把时间缩短一点**应该就能进规格，这样可以吗？”', '“Etch on B runs a bit deep. **Cutting the time** should bring it into spec. Is that all right?”'],
    e: [[4, 'A：RF ケーブル点検、異常なし', 'A：检查 RF 电缆，无异常', 'A: RF cable checked, no problem']] },
  { id: 'c13', star: 2, proc: 'cmp', seed: 151, startLot: 2604, faults: [{ id: 'slurry', unit: '1', m: 1.1, on: 13 }], hours: { dressh: { 1: 27, 2: 14 }, reth: { 1: 44, 2: 31 } }, extra: 3, title: ['熱くなるパッド', '越来越热的抛光垫', 'The pad that heats up'],
    b: ['s', '「1 号機の残膜が厚くなってきました。**ドレッサーは 27 時間**使っています。替え時でしょうか。」', '“1 号机的剩余膜在变厚。**修整器用了 27 小时**，是不是该换了？”', '“Tool 1 is leaving more film. Its **conditioner has 27 hours** on it. Is it time to replace it?”'],
    e: [[8, '2 号機：パッド交換', '2 号机：更换抛光垫', 'Tool 2: pad replaced'], [11.5, '施設：スラリー供給タンクを切替', '厂务：切换研磨液供应罐', 'Facilities: slurry supply tank switched', 1]] },
  { id: 'c14', star: 2, proc: 'ox', seed: 163, startLot: 3488, faults: [{ id: 'leak', unit: 'F1', m: 1.1, on: 27 }], extra: 3, title: ['厚くなる酸化膜', '变厚的氧化膜', 'Oxide getting thicker'],
    b: ['m', '「F1 の膜が**厚く**なっています。温度は変わっていません。時間を短くして合わせておきましょうか。」', '“F1 炉的膜在**变厚**，温度没有变。要不要先缩短时间，把它调回来？”', '“The film on F1 is getting **thicker**. Temperature has not changed. Shall I shorten the time to compensate?”'],
    e: [[14, 'F2：ヒーター点検、異常なし', 'F2：检查加热器，无异常', 'F2: heater checked, no problem'], [20, 'F1：石英ボート交換', 'F1：更换石英舟', 'F1: quartz boat replaced']] },
  { id: 'c15', star: 2, proc: 'cmp', seed: 177, startLot: 2790, faults: [{ id: 'none', m: 1, on: 12 }], hours: { dressh: { 1: 19, 2: 12 } }, extra: 4, title: ['一度だけの赤い点', '只红了一次的点', 'One red point'],
    b: ['s', '「CMP で限界を外れました。上から**早く直せ**と言われています。圧力を少し変えておきましょうか。」', '“CMP 出界了。上面催着**赶紧修好**。要不要先把压力调一点？”', '“CMP went out of limits, and management wants it **fixed fast**. Shall I nudge the pressure?”'],
    e: [[7, '1 号機：スラリーフィルター交換', '1 号机：更换研磨液过滤器', 'Tool 1: slurry filter replaced'], [3, '2 号機：定期点検、異常なし', '2 号机：定期点检，无异常', 'Tool 2: routine check, no problem']] },
  { id: 'c16', star: 3, proc: 'etch', seed: 191, startLot: 1602, faults: [{ id: 'rf', unit: 'A', m: 1.1, on: 13 }], hours: { rfh: { A: 205, B: 96 } }, extra: 3, title: ['1500 W は本当か', '1500 W 是真的吗', 'Is it really 1500 W?'],
    b: ['o', '「A が浅い。**三日前にガスの MFC を替えた**ので、まずそこが怪しいと思っています。RF の表示は 1500 W ちょうどです。」', '“A 腔偏浅。**三天前换过气体 MFC**，我先怀疑那里。RF 显示正好 1500 W。”', '“A is shallow. We **replaced its gas MFC three days ago**, so I suspect that first. RF reads exactly 1500 W.”'],
    e: [[2, 'A：エッチングガス MFC の動作確認、合格', 'A：刻蚀气体 MFC 动作确认，合格', 'A: etch gas MFC verified, passed'], [8, 'B：定期点検、異常なし', 'B：定期点检，无异常', 'B: routine check, no problem']] },
  { id: 'c17', star: 3, proc: 'etch', seed: 207, startLot: 1745, faults: [{ id: 'season', unit: 'A', m: 0.95, on: 14 }, { id: 'egas', unit: 'B', m: 0.95, on: 11 }], hours: { rfh: { A: 240, B: 110 } }, pm: [{ unit: 'A', reset: 'rfh', t: 14 }], extra: 6, accept: L => L.lots.at(-1).t >= 14 && L.lots.at(-1).unit === 'A', title: ['二つの「浅い」', '两个“偏浅”', 'Two kinds of shallow'],
    b: ['o', '「A も B も浅い。共通の原因で、**測定機**だと思うんだけど、どうかな。」', '“A 和 B 都偏浅。有共同原因的话，我觉得是**量测机**，你怎么看？”', '“A and B are both shallow. A shared cause points to **metrology**, I think. What do you say?”'],
    e: [[13.6, 'A：定期 PM 完了、ダミー 3 枚で復帰', 'A：定期保养完成，跑 3 片假片后复机', 'A: scheduled PM done, released after 3 dummy wafers', 1], [5, 'METRO-1：標準ウェーハ測定、合格', 'METRO-1：测标准片，合格', 'METRO-1: reference wafer passed']] },
  { id: 'c18', star: 3, proc: 'cmp', seed: 223, startLot: 2911, faults: [{ id: 'retainer', unit: '2', m: 1.2, on: 14 }, { id: 'pre', m: 0.75, on: 15 }], hours: { reth: { 1: 38, 2: 96 }, dressh: { 1: 16, 2: 20 } }, extra: 7, accept: L => L.lots.at(-1).t >= 15, title: ['平均と端、別々の話', '平均和边缘是两回事', 'The mean and the edge disagree'],
    b: ['o', '「二台とも残膜が厚い。それは分かるんだけど、**2 号機だけ端が薄い**のはなぜだろう。」', '“两台的剩余膜都偏厚，这个能理解。可是**为什么只有 2 号机边缘偏薄**？”', '“Both tools leave too much film, which I can follow. But **why is only tool 2 thin at the edge**?”'],
    e: [[14.6, '前工程：成膜装置を 2 号機に切替', '前工序：成膜切换到 2 号设备', 'Previous step: deposition moved to its second tool', 1], [6, '1 号機：ドレッサー交換', '1 号机：更换修整器', 'Tool 1: conditioner replaced']] }
]
for (const c of NEW) { const [w, ...t] = c.b, x = [EN.WHO[W[w]]]; x.t3 = t; c.brief = [x]; c.events = c.e.map(([t, a, z, n, key]) => ({ t, t3: [a, z, n], key })); c.hours ||= {}; CASES.push(c) }
export const ORDER = [1, 2, 3].flatMap(s => CASES.filter(c => c.star === s))   // 显示顺序和编号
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
