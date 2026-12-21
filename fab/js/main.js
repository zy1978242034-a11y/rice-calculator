import { Stage } from './stage.js'
import { Game, COST } from './game.js'
import { CASES, randomCase } from './cases.js'
import { PROC, SITES, CAUSES, FAULT, mean, unif, siteInterp, posRange } from './sim.js'
import { PROCTX, VISIT, PARAM, KNOB, TWEAK, PARTS, FTX, ALARM, TERMS } from './text.js'
import { trend, waferMap } from './chart.js'
import { ramp } from './kit.js'
import { UNIT_COLOR } from './world.js'
import { store } from './store.js'
import { sample, compose, SEC, PHRASE, UN } from './report.js'
const $ = s => document.querySelector(s), body = $('#body'), wide = () => innerWidth >= 900
const b = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), bi = ([j, z]) => `<p class="ja" lang="ja">${b(j)}</p><p class="zh">${b(z)}</p>`, plain = s => s.replace(/\*\*/g, '')
const S = { page: 'home', tab: 'duty', g: null, lot: null, show: null, met: 'avg', par: null, in3: null, first: null, picks: [], mon: {}, ins: {}, knob: {}, part: -1, tool: null, sheet: 1 }
let st
const HM = h => `${Math.floor(h)}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`
const un = u => UN(S.g.def.proc, u)
function toast(t, ms = 2200) { const e = $('#toast'); e.innerHTML = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms) }

// ───── 面板高度 ─────
const LV = [0, 0.5, 0.86]
function sheet(l) { S.sheet = l; const H = innerHeight, nav = 58, px = wide() ? 0 : l === 0 ? 92 : Math.round((H - nav) * LV[l]); $('#sheet').style.height = px + 'px'; const inset = wide() ? 0 : px + nav; st.setInset(l === 2 ? Math.round(H * 0.5) : inset, wide() ? 440 : 0); st.paused = l === 2 && !wide(); $('#joy').style.bottom = inset + 24 + 'px'; setTimeout(draw, 20) }
{ const g = $('#grab'); let y0 = null, h0; g.addEventListener('pointerdown', e => { y0 = e.clientY; h0 = $('#sheet').offsetHeight; g.setPointerCapture(e.pointerId); $('#sheet').style.transition = 'none' }); g.addEventListener('pointermove', e => { if (y0 !== null) $('#sheet').style.height = Math.max(80, Math.min(innerHeight * 0.88, h0 + y0 - e.clientY)) + 'px' })
  const end = e => { if (y0 === null) return; const d = y0 - e.clientY; y0 = null; $('#sheet').style.transition = ''; if (Math.abs(d) < 8) return sheet(S.sheet === 1 ? 2 : 1); const f = $('#sheet').offsetHeight / (innerHeight - 58); sheet(f < 0.3 ? 0 : f < 0.68 ? 1 : 2) }; g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end) }

// ───── 导航 ─────
const TABS = { home: [['duty', '当直', '值班'], ['tour', '工場見学', '参观'], ['terms', '用語', '术语'], ['log', '記録', '记录']], game: [['now', '状況', '现状'], ['spc', 'SPC', '管制图'], ['par', 'ログ', '设备记录'], ['inv', '調査', '动手查'], ['end', '結論', '下结论']], done: [['rev', '振り返り', '复盘'], ['spc', 'SPC', '管制图'], ['rep', '報告書', '日语报告']] }
function tabs() { $('#tabs').innerHTML = TABS[S.page].map(([k, j, z]) => `<button data-a="tab" data-v="${k}" class="${k === S.tab ? 'on' : ''}" ${k === S.tab ? 'aria-current="page"' : ''}><span lang="ja">${j}</span><small>${z}</small></button>`).join('') }
function render(keep) { const y = body.scrollTop; tabs(); hud(); body.innerHTML = VIEW[S.page + '.' + S.tab](); body.scrollTop = keep ? y : 0; draw() }
function hud() {
  const g = S.g; if (S.page === 'home') $('#hud').innerHTML = S.tool || st.mode === 'walk' ? '<button class="chip" data-a="out">‹ 工場全体<small>回到全景</small></button>' : ''
  else $('#hud').innerHTML = `<button class="chip" data-a="quit">‹ 終了<small>${S.page === 'done' ? '回主页' : '退出'}</small></button><div class="chip stats"><span>${HM(g.hours)}<small>経過 用时</small></span><span>${Math.round(g.cost)} 万円<small>費用 花费</small></span><span class="${g.risk ? 'r' : ''}">${g.risk} ロット<small>影響増 新增受影响</small></span></div>`
  $('#tools').innerHTML = S.page === 'home' ? (S.tool || st.mode === 'walk' ? '' : '<button class="chip" data-a="walk">歩く<small>走进去看</small></button>') : `<button class="chip" data-a="io">${st.mode === 'in' ? '外を見る<small>看厂房</small>' : '中を見る<small>看腔体内部</small>'}</button>`
}
const STAR = n => '★'.repeat(n) + '☆'.repeat(3 - n)
const dots = (units, on, a) => `<div class="seg">${units.map((u, i) => `<button data-a="${a}" data-v="${u}" class="${on(u) ? 'on' : ''}" aria-pressed="${!!on(u)}"><i class="s${i}" style="background:${on(u) ? '#fff' : UNIT_COLOR[u]}"></i>${u.length > 1 || +u ? UN(S.g.def.proc, u)[0] : u}</button>`).join('')}</div>`
const cost = ([m, y]) => `<small>${m} 分 · ${y} 万円</small>`

const VIEW = {
  'home.duty': () => { const B = store.get().best; return `<h1>虚拟晶圆厂 <small>值班工艺工程师（PE）· 架空の工場です</small></h1>${bi(['アラームが鳴ったら、**原因を突き止める**のがあなたの仕事です。調べている間も、ロットは流れ続けます。', '报警一响，**找出原因**就是你的工作。你调查的时候，货还在继续跑。'])}
    <div class="list">${CASES.map((c, i) => `<button class="row" data-a="start" data-v="${c.id}"><div><strong lang="ja">${i + 1}. ${c.title[0]}</strong><small>${c.title[1]} · ${PROCTX[c.proc].name[1]} <span class="lv" aria-label="难度 ${c.star}">${STAR(c.star)}</span></small></div><span class="g">${B[c.id] ? B[c.id].grade : ''}</span></button>`).join('')}</div>
    <button class="btn" data-a="random">ランダム当直を始める<small>随机值班：工序、故障、腔体每次都不同</small></button>
    <h2>進め方 <small>怎么玩</small></h2><div class="box">${[['「**状況**」で話を聞き、怪しい号機は先に**止める**。', '在“现状”里听情况，可疑的腔体先**停掉**。'], ['「**SPC**」でいつから、どの号機がずれたかを見る。', '在 SPC 里看从什么时候、哪个腔体开始偏。'], ['「**ログ**」と「**調査**」で候補を一つずつ消す。', '用设备记录和实验，把候选原因逐个排除。'], ['「**結論**」で原因・号機・影響の始まりを決める。', '最后定下原因、腔体和受影响的第一批。']].map(bi).join('')}</div>
    <p class="muted">工艺公式来自公开教科书（Deal-Grove、Preston 等）。设备参数、管制界限、费用和故障大小都是为练习设定的虚构值，不代表任何真实工厂。</p>` },
  'home.tour': () => S.tool ? toolPage(S.tool) : `<h1 lang="ja">工場見学 <small>点开设备看内部，也可以自己改配方</small></h1><div class="list">${[['ox', 'ox1'], ['cvd', 'cvd'], ['litho', 'litho'], ['etch', 'etch'], ['cmp', 'cmp1'], ['metro', 'metro1']].map(([k]) => { const t = PROCTX[k] || VISIT[k]; return `<button class="row" data-a="tool" data-v="${k}"><div><strong lang="ja">${t.name[0]}</strong><small>${t.name[1]} · ${t.tool}${PROCTX[k] ? ' · 可调配方' : ''}</small></div></button>` }).join('')}</div><p class="muted">单指拖动旋转，双指缩放和平移。点“歩く”可以用左下角的摇杆在厂房里走。</p>`,
  'home.terms': () => `<h1 lang="ja">現場の言葉 <small>${TERMS.length} 个现场常用词</small></h1>${TERMS.map(t => `<div class="term"><strong lang="ja">${t[0]}</strong><span class="muted">${t[1]} · ${t[2]}</span>${bi([t[3], t[4]])}</div>`).join('')}`,
  'home.log': () => { const m = store.get(), n = m.hist.length, d = CASES.filter(c => m.best[c.id]).length; return `<h1 lang="ja">記録 <small>成绩存在这台设备的浏览器里</small></h1><table><tr><td>完成的固定案例</td><td>${d} / ${CASES.length}</td></tr><tr><td>总值班次数</td><td>${n}</td></tr><tr><td>平均分</td><td>${n ? Math.round(mean(m.hist.map(h => h.total))) : '—'}</td></tr></table>
    ${n ? `<h2>最近的值班</h2><table>${m.hist.slice(0, 15).map(h => `<tr><td>${h.title}<br><span class="muted">${h.at ? new Date(h.at).toLocaleDateString('zh-CN') : ''}</span></td><td>${h.grade} · ${h.total}</td></tr>`).join('')}</table>` : '<p class="muted">还没有记录。完成一个案例后会显示在这里。</p>'}
    <h2>备份</h2><p class="muted">手机和电脑的记录不会自动同步。换设备时，先导出，再到另一台导入。导入会替换那台设备上的记录。</p><div class="two"><button class="btn sec" data-a="export">导出记录</button><button class="btn sec" data-a="import">导入记录</button></div><input type="file" id="file" accept="application/json,.json" hidden>` },
  'game.now': () => { const g = S.g, tx = PROCTX[g.def.proc], al = g.lots[g.L.alarmLot]; return `<h1 lang="ja">${g.def.title[0]} <small>${g.def.title[1]} · ${tx.name[1]} ${tx.tool}</small></h1>
    ${g.def.brief.map(([who, j, z]) => `<div class="box"><p class="muted" lang="ja">${who}</p>${bi([j, z])}</div>`).join('')}
    <div class="box warn">${bi([`${al.id}（${un(al.unit)[0]}）：${ALARM[g.L.alarm][0]}`, `${al.id}（${un(al.unit)[1]}）：${ALARM[g.L.alarm][1]}`])}</div>
    <h2 lang="ja">止める・動かす <small>停机可以防止更多货受影响，每停一台每小时 ${COST.stop} 万円</small></h2>
    <div class="list">${g.p.units.map(u => { const s = g.L.stopped.has(u); return `<button class="row" data-a="stop" data-v="${u}" aria-pressed="${s}"><div><strong lang="ja">${un(u)[0]}：${s ? '停止中' : '稼働中'}</strong><small>${s ? '已停机，点一下恢复生产' : '正在跑货，点一下停机'}</small></div><span class="g" style="color:${s ? '#6c7a82' : 'var(--ok)'}">${s ? '■' : '▶'}</span></button>` }).join('')}
    <button class="row" data-a="metro2" aria-pressed="${g.L.metro2}"><div><strong lang="ja">測定機：${g.L.metro2 ? 'METRO-2 に切替中' : 'METRO-1 を使用中'}</strong><small>${g.L.metro2 ? '点一下换回 METRO-1' : `点一下改用 METRO-2（较慢，每小时多花 ${COST.metro2} 万円）`}</small></div></button></div>
    <h2 lang="ja">保全履歴 <small>保养和作业记录</small></h2>${S.ev ? `<div class="box">${[...g.def.events].sort((a, c) => a.t - c.t).map(e => { const h = g.t0 - e.t; return `<p class="ja" lang="ja">${h.toFixed(1)} 時間前　${e.ja}</p><p class="zh">${h.toFixed(1)} 小时前　${e.zh}</p>` }).join('')}</div>` : '<button class="btn sec" data-a="events">履歴を開く<small>打开记录</small></button>'}
    <button class="btn sec" data-a="hint">先輩にヒントをもらう<small>向前辈要提示，每次扣 5 分</small></button>${feed(x => x.k === 'hint')}` },
  'game.spc': () => spcPage(), 'done.spc': () => spcPage(),
  'game.par': () => { const g = S.g, P = PARAM[g.def.proc]; if (S.par) { const p = P[S.par]; return `<button class="link" data-a="par" data-v="">‹ 一覧に戻る　返回列表</button><h1 lang="ja">${p[0]} <small>${p[1]}</small></h1>${dots(g.p.units, u => S.show.has(u), 'show')}<div class="plot"><canvas id="c1"></canvas></div><p class="muted">${p[4] !== undefined ? '灰线是设定值。' : ''}右侧浅灰区是你接班之后。横轴是相对接班时刻的小时数。</p><table>${g.p.units.map(u => { const l = g.lots.filter(x => x.unit === u), a = l.slice(0, 6), z = l.slice(-2); return `<tr><td lang="ja">${un(u)[0]}</td><td>${mean(a.map(x => x.log[S.par])).toFixed(p[3])} → ${mean(z.map(x => x.log[S.par])).toFixed(p[3])} ${p[2]}</td></tr>` }).join('')}</table><p class="muted">左边是最早 6 批的平均，右边是最近 2 批的平均。</p>` }
    return `<h1 lang="ja">設備ログ <small>点一项看趋势，每项第一次打开花 3 分钟</small></h1><div class="kv" style="display:block">${Object.entries(P).map(([k, p]) => `<button class="par" data-a="par" data-v="${k}"><div lang="ja">${p[0]}<small>${p[1]}${p[4] !== undefined ? `　設定 ${p[4]} ${p[2]}` : ''}</small></div>${g.acts.some(a => a.k === 'view' && a.v === k) ? '<span class="seen">确认过</span>' : ''}<em>›</em></button>`).join('')}</div>` },
  'game.inv': () => { const g = S.g, P = PARTS[g.def.proc], m = S.mon, i = S.ins, tw = ['', ...Object.keys(g.p.tweak)]; m.unit ||= g.p.units[0]; m.tweak ||= ''; m.tool ||= 1; i.unit ||= g.p.units[0]; i.part ||= Object.keys(P)[0]; const stop = g.L.stopped.has(i.unit)
    return `<h1 lang="ja">調査 <small>每个动作都花时间和钱，期间没停的腔体继续跑货</small></h1>
    <button class="btn sec" data-a="std">標準ウェーハを METRO-1 で測る<small>测标准片（已知 ${g.p.target.toFixed(g.p.dec)} nm），检查量测机本身 · ${COST.std[0]} 分 · ${COST.std[1]} 万円</small></button>
    <h2 lang="ja">モニターウェーハ <small>跑一片监控片，看设备现在的真实状态</small></h2>
    ${sel('号機', '腔体', 'mon.unit', g.p.units.map(u => [u, un(u)[0]]), m.unit)}${sel('条件', '条件', 'mon.tweak', tw.map(t => [t, TWEAK[t][0] + '　' + TWEAK[t][1]]), m.tweak)}${sel('測定機', '量测机', 'mon.tool', [[1, 'METRO-1'], [2, 'METRO-2']], m.tool)}
    <button class="btn" data-a="mon">流す<small>开始 · ${COST.mon[0]} 分 · ${COST.mon[1]} 万円</small></button>
    <h2 lang="ja">部品の点検 <small>停机打开检查，结果最确定，也最花时间</small></h2>
    ${sel('号機', '腔体', 'ins.unit', g.p.units.map(u => [u, un(u)[0] + (g.L.stopped.has(u) ? '（停止中）' : '')]), i.unit)}${sel('点検項目', '检查项目', 'ins.part', Object.entries(P).map(([k, p]) => [k, `${p[0]}　${p[1]}`]), i.part)}
    <button class="btn" data-a="insp">${stop ? '点検する' : `${un(i.unit)[0]}を止めて点検する`}<small>${stop ? '检查' : '停机并检查'} · ${P[i.part][2]} 分 · ${P[i.part][3]} 万円</small></button>
    <h2 lang="ja">調査記録 <small>重测批次请在 SPC 页点选批次</small></h2>${feed(x => x.k !== 'hint') || '<p class="muted">还没有调查结果。</p>'}` },
  'game.end': () => { const g = S.g; return `<h1 lang="ja">結論 <small>最多选两个原因，大多数案例只有一个</small></h1><div class="list">${CAUSES[g.def.proc].map(c => { const p = S.picks.find(x => x.id === c); return `<div><button class="row" data-a="pick" data-v="${c}" aria-pressed="${!!p}" style="${p ? 'border-color:var(--act);background:#fdf3ee' : ''}"><div><strong lang="ja">${FTX[c].ja}</strong><small>${FTX[c].zh}</small></div><span class="g">${p ? '✓' : ''}</span></button>${p ? `<div class="seg">${[...g.p.units, '*'].map(u => `<button data-a="punit" data-v="${c}|${u}" class="${p.unit === u ? 'on' : ''}">${u === '*' ? '全体<small>全部</small>' : un(u)[0]}</button>`).join('')}</div>` : ''}</div>` }).join('')}</div>
    <h2 lang="ja">影響が始まったロット <small>从哪一批开始要扣留或重测</small></h2><p class="muted">在 SPC 页点选批次后按“ここから影響”，或在这里直接选。</p><select data-s="first" aria-label="受影响的第一批"><option value="">选择批次</option>${g.lots.map(l => `<option value="${l.i}" ${S.first === l ? 'selected' : ''}>${l.id}　${un(l.unit)[0]}　${l.avg.toFixed(g.p.dec)} nm</option>`).join('')}</select>
    <button class="btn" data-a="finish" ${S.picks.length && S.picks.every(p => p.unit) && S.first ? '' : 'disabled'}>この結論で対策する<small>${S.picks.length ? S.picks.every(p => p.unit) ? S.first ? '按这个结论处理，不能再改' : '还没选受影响的第一批' : '还没选是哪个腔体' : '还没选原因'}</small></button>` },
  'done.rev': () => { const g = S.g, D = g.done, R = [['cause', '原因', '原因判断', 40], ['unit', '号機', '找对腔体', 10], ['hold', '拡大防止', '没让更多货受影响', 15], ['scope', '影響範囲', '受影响起点', 15], ['ev', '証拠', '关键证据', 10], ['eff', '時間と費用', '时间和花费', 10], ['hint', 'ヒント', '用提示扣分', 0]]
    return `<div class="grade"><b>${D.grade}</b><div><strong style="font-size:22px">${D.total} 点</strong><p class="muted">用时 ${HM(D.hours)} · 花费 ${Math.round(D.cost)} 万円 · 新增受影响 ${D.risk} 批</p></div></div>
    <div class="box ${D.solved ? 'good' : 'warn'}">${bi(D.solved ? ['対策のあと、値は**正常に戻りました**。', '处理之后，数值**恢复正常**了。'] : D.ok.some(Boolean) ? ['原因の**一部だけ**当たりました。残りはまだ直っていません。', '只找对了**一部分**，剩下的问题还在。'] : ['対策のあとも、**ずれは続いています**。', '处理之后，**偏差还在继续**。'])}</div><div class="plot"><h3 lang="ja">対策前後<small>绿线是采取对策的时刻</small></h3><canvas id="c1"></canvas></div>
    ${D.fs.map((f, i) => `<h2 lang="ja">本当の原因：${FTX[f.id].ja} <small>${FTX[f.id].zh} · ${FAULT[f.id].all ? '所有腔体' : un(f.unit)[1]}${D.ok[i] ? ' · 你判断对了' : ''}</small></h2>${bi(FTX[f.id].why)}<h2 lang="ja">決め手になる証拠 <small>能定位的关键证据</small></h2>${D.evs[i].map(e => `<div class="chk ${e.got ? 'y' : 'n'}"><i>${e.got ? '✓' : '–'}</i><div>${bi([e.ja, e.zh])}</div></div>`).join('')}<p class="muted">✓ 你查过；– 这次没有查。</p><h2 lang="ja">対策と再発防止 <small>处理和预防</small></h2>${bi(FTX[f.id].fix)}${bi(FTX[f.id].prev)}`).join('')}
    <h2 lang="ja">採点 <small>评分明细</small></h2><table>${R.filter(r => r[3] || D.S.hint).map(r => `<tr><td><span lang="ja">${r[1]}</span> <span class="muted">${r[2]}${r[0] === 'scope' ? `（正解 ${D.first.id}，你选 ${D.firstLot ? D.firstLot.id : '—'}）` : ''}</span></td><td>${D.S[r[0]]}${r[3] ? ' / ' + r[3] : ''}</td></tr>`).join('')}</table>
    <button class="btn" data-a="tab" data-v="rep">日本語の報告書を書く<small>用日语写异常报告</small></button><button class="btn sec" data-a="again">もう一度やる<small>重做这一题</small></button>` },
  'done.rep': () => { const g = S.g, v = S.rep, sm = sample(g); return `<h1 lang="ja">異常報告書 <small>先自己写，再看参考例</small></h1>${SEC.map((s, i) => `<label class="f" for="r${i}" lang="ja">${s[0]}<small>${s[1]}</small></label><textarea id="r${i}" data-r="${i}" lang="ja" placeholder="日语">${esc(v[i] || '')}</textarea><div class="seg">${PHRASE[i].map((p, k) => `<button data-a="phr" data-v="${i}|${k}"><span lang="ja">${p[0]}</span><small>${p[1]}</small></button>`).join('')}</div>${S.sm.has(i) ? `<div class="box">${sm[i][0].split('\n').map(x => `<p class="ja" lang="ja">${x}</p>`).join('')}${sm[i][1].split('\n').map(x => `<p class="zh">${x}</p>`).join('')}</div>` : `<button class="link" data-a="smp" data-v="${i}">看参考例</button>`}`).join('')}
    <button class="btn" data-a="copy">報告書をコピー<small>复制全文，可以发给 Claude 或老师修改</small></button><p class="muted">参考例用的是这次案例的真实数字。这里不会自动批改你的日语。内容会存在本机。</p>` }
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const sel = (j, z, k, o, v) => `<label class="f" lang="ja">${j}<small>${z}</small><select data-s="${k}">${o.map(([a, t]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`
function toolPage(k) {
  const t = PROCTX[k] || VISIT[k], o = st.cur, P = PROC[k]
  return `<h1 lang="ja">${t.name[0]} <small>${t.name[1]} · ${t.tool}</small></h1>${bi(t.about)}<div class="law">${t.law[0]}<small>${t.law[1]}</small></div>${bi(t.rule)}
  <h2 lang="ja">部品 <small>点编号看说明，画面里的编号也能点</small></h2><div class="parts">${o.pins.map((p, i) => `<button data-a="part" data-v="${i}" class="${S.part === i ? 'on' : ''}"><i>${i + 1}</i><span lang="ja">${p[1]}　<small>${p[2]}</small></span></button>${S.part === i ? `<div style="padding:2px 14px 10px 48px;background:#fdf3ee;border-bottom:1px solid var(--line)">${bi([p[3], p[4]])}</div>` : ''}`).join('')}</div>
  ${P ? `<h2 lang="ja">レシピを変えてみる <small>改配方，上面的晶圆会跟着变</small></h2><div class="box" id="kres"></div>${Object.entries(P.knobs).map(([q, [lo, hi, sp, u]]) => `<div class="kn"><span lang="ja">${KNOB[q][0]} <span class="muted">${KNOB[q][1]}</span></span><b id="kv-${q}"></b></div><input type="range" data-k="${q}" min="${lo}" max="${hi}" step="${sp}" value="${knobVal(k, q)}" aria-label="${KNOB[q][1]}">`).join('')}<button class="btn sec" data-a="kreset">標準に戻す<small>恢复标准配方</small></button>` : ''}`
}
const kbase = (k, q) => { const s = PROC[k].base(); return q === 'T' ? 0 : s[q] }
const knobVal = (k, q) => (S.knob[k] || {})[q] ?? kbase(k, q)
function applyKnob(k) {
  const P = PROC[k], s = P.base(); for (const q in P.knobs) { const v = +knobVal(k, q); if (q === 'T') { for (const n of k === 'ox' ? ['Tt', 'Tc', 'Tb'] : ['Tin', 'Tout']) s[n] += v } else s[q] = v; const e = $('#kv-' + q); if (e) e.textContent = (q === 'T' && v > 0 ? '+' : '') + (q === 'ring' ? Math.round(v * 100) + ' %' : `${+v.toFixed(2)} ${P.knobs[q][3]}`) }
  const maps = (P.batch ? [0, 1, 2] : [1]).map(n => SITES.map(([r, t]) => P.value(s, r, t, n))); st.cur.set(s); show3(k, maps, P.target * 0.1); const a = maps.flat(), av = mean(a), d = (av / P.target - 1) * 100, e = $('#kres')
  if (e) e.innerHTML = `<div class="lotc"><div style="flex:1"><span class="muted" lang="ja">${PROCTX[k].metric[0]}</span><div class="big">${av.toFixed(P.dec)} <small>nm</small></div></div><div style="flex:1"><span class="muted">与目标相差</span><div class="big">${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} <small>%</small></div></div><div style="flex:1"><span class="muted" lang="ja">面内均一性</span><div class="big">${unif(maps[P.batch ? 1 : 0]).toFixed(2)} <small>%</small></div></div></div>`
}
function show3(k, maps, range) { // 把膜厚画到 3D 晶圆上
  const o = st.cur, T = PROC[k].target; if (!o || o.id !== k) return
  if (o.setSlots) { const m = [...maps].reverse().map(mean); o.setSlots(u => { const x = u * 2, i = Math.min(1, Math.floor(x)); return ramp((m[i] * (1 - x + i) + m[i + 1] * (x - i) - T) / range) }) } else if (o.wafer) { const f = siteInterp(maps[0]); o.wafer.set((r, t) => (f(r, t) - T) / range) }
}
const rng3 = g => g.lim.s * 6
function spcPage() {
  const g = S.g, l = S.lot, D = g.done, live = !D
  return `<h1 lang="ja">SPC チャート <small>点图上的点，选中那一批</small></h1><div class="seg"><button data-a="met" data-v="avg" class="${S.met === 'avg' ? 'on' : ''}">平均${PROCTX[g.def.proc].metric[0]}<small>平均值</small></button><button data-a="met" data-v="u" class="${S.met === 'u' ? 'on' : ''}">${g.p.batch ? '上中下の差' : '面内均一性'}<small>${g.p.batch ? '炉内上中下差' : '面内均匀性'}</small></button></div>${dots(g.p.units, u => S.show.has(u), 'show')}<div class="plot"><canvas id="c1"></canvas></div><p class="muted">红圈是报警点，黑圈是选中的批次${D ? '' : '，空心点是用 METRO-2 测的'}。浅灰区是你接班之后。</p>
  <div class="box"><div class="lotc">${g.p.batch ? '' : '<canvas id="wm"></canvas>'}<div><span class="muted" lang="ja">${l.id} · ${un(l.unit)[0]} · METRO-${l.tool}</span><div class="big">${l.avg.toFixed(g.p.dec)} <small>nm</small></div><span class="muted">${g.p.batch ? '上中下差' : '均匀性'} ±${l.u.toFixed(2)} %</span></div></div>${g.p.batch ? `<div class="maps">${['上段', '中段', '下段'].map((n, i) => `<figure><canvas id="wm${i}"></canvas><figcaption lang="ja">${n} ${mean(l.meas[i]).toFixed(2)}</figcaption></figure>`).join('')}</div>` : ''}<div class="bar"></div><div class="scale"><span>${(g.p.target - rng3(g)).toFixed(g.p.dec)}</span><span>目标 ${g.p.target}</span><span>${(g.p.target + rng3(g)).toFixed(g.p.dec)} nm</span></div></div>
  ${live ? `<div class="two"><button class="btn sec" data-a="re" data-v="1">METRO-1 で再測定<small>重测 · ${COST.re[0]} 分 · ${COST.re[1]} 万円</small></button><button class="btn sec" data-a="re" data-v="2">METRO-2 で測る<small>换机测 · ${COST.m2[0]} 分 · ${COST.m2[1]} 万円</small></button></div><button class="btn ${S.first === l ? 'sec' : ''}" data-a="first">${S.first === l ? `${l.id} を影響の始まりに設定済み` : 'ここから影響'}<small>${S.first === l ? '已设为受影响的第一批' : '把这一批设为受影响的第一批'}</small></button>${feed(x => ['re', 'm2'].includes(x.k))}` : ''}`
}
function feed(f) {
  const g = S.g, d = g.p.dec, it = g.feed.filter(f); if (!it.length) return ''; const side = a => a && (a.nl.length ? `<p class="muted">这段时间又跑了 ${a.nl.length} 批。</p>` : '')
  return `<div class="feed">${it.map(x => { const hd = (j, z) => `<div class="hd"><span lang="ja">${j}　${z}</span><span>${HM(x.h)}</span></div>`; if (x.k === 'hint') return `<div class="box">${hd('先輩 PE・岡田', '提示')}${bi(x.t)}</div>`
    if (x.k === 're' || x.k === 'm2') { const df = x.avg - x.was; return `<div class="box">${hd(`${x.lot.id} を METRO-${x.k === 'm2' ? 2 : 1} で測定`, '重测')}${bi([`前回 ${x.was.toFixed(d)} → 今回 **${x.avg.toFixed(d)} nm**（差 ${df >= 0 ? '+' : '−'}${Math.abs(df).toFixed(d === 2 ? 2 : 1)}）`, `上次 ${x.was.toFixed(d)}，这次 **${x.avg.toFixed(d)} nm**`])}${side(x.a)}</div>` }
    if (x.k === 'std') { const df = (x.avg / x.ref - 1) * 100; return `<div class="box">${hd('標準ウェーハ', '标准片 · METRO-1')}${bi([`基準 ${x.ref.toFixed(d)} nm に対して、測定値は **${x.avg.toFixed(d)} nm**（${df >= 0 ? '+' : '−'}${Math.abs(df).toFixed(2)} %）`, `基准值 ${x.ref.toFixed(d)} nm，测得 **${x.avg.toFixed(d)} nm**`])}<p class="muted">METRO-1 的重复性约 ±0.1 %。</p>${side(x.a)}</div>` }
    if (x.k === 'mon') { const df = (x.avg / x.ex - 1) * 100; return `<div class="box">${hd(`モニター：${un(x.unit)[0]}・${TWEAK[x.tweak][0]}・METRO-${x.tool}`, '')}${bi([`測定 **${x.avg.toFixed(d)} nm**、正常なら ${x.ex.toFixed(d)} nm（差 ${df >= 0 ? '+' : '−'}${Math.abs(df).toFixed(1)} %）`, `测得 **${x.avg.toFixed(d)} nm**，正常时应为 ${x.ex.toFixed(d)} nm；均匀性 ±${x.u.toFixed(2)} %`])}${side(x.a)}</div>` }
    const p = PARTS[g.def.proc][x.part]; return `<div class="box ${x.find ? 'warn' : ''}">${hd(`${un(x.unit)[0]}：${p[0]}`, '')}${bi(x.find || ['**異常なし**。', '**没有异常**。'])}${side(x.a)}</div>` }).join('')}</div>`
}

// ───── 画图和 3D 同步 ─────
function draw() {
  const g = S.g, c = $('#c1')
  if (S.page === 'home' && S.tool && PROC[S.tool] && st.mode === 'in') applyKnob(S.tool)
  if (!g) return
  const q = { lots: g.lots, units: g.p.units, t0: g.t0, first: S.first, fixAt: g.done && g.done.fixAt }
  if (c && S.tab === 'par') { const p = PARAM[g.def.proc][S.par]; trend(c, { ...q, first: null, get: l => l.log[S.par], show: S.show, h: 230, lines: p[4] !== undefined ? [{ v: p[4], c: '#8d99a1', soft: false }] : [], minSpan: (p[4] || Math.abs(mean(g.lots.map(l => l.log[S.par])))) * 0.004 }) }
  else if (c) { const a = S.met === 'avg' || S.tab === 'rev', L = g.lim, main = g.done && S.tab === 'rev' && g.done.fs.every(f => ['fring', 'retainer', 'shower', 'tcb'].includes(f.id)); const u = main || !a; trend(c, { ...q, get: l => u ? l.u : l.avg, show: S.tab === 'rev' ? null : S.show, h: S.tab === 'rev' ? 190 : 230, sel: S.tab === 'spc' ? S.lot : null, bad: l => { const k = g.bad(l); return u ? k === 'u' : k && k !== 'u' }, lines: u ? [{ v: L.ucl2, c: '#c93326', dash: [5, 4], t: '上限' }] : [{ v: L.ucl, c: '#c93326', dash: [5, 4], t: '上限 UCL' }, { v: L.lcl, c: '#c93326', dash: [5, 4], t: '下限 LCL', low: 1 }, { v: L.cl, c: '#8d99a1' }], tap: S.tab === 'spc' ? l => { S.lot = l; g.act({ k: 'map' }); sync(); render(true) } : null }) }
  if (S.tab === 'spc') { const l = S.lot; if (g.p.batch) l.meas.forEach((m, i) => waferMap($('#wm' + i), m, g.p.target, rng3(g), 88)); else waferMap($('#wm'), l.meas[0], g.p.target, rng3(g), 112) }
}
function sync() { // 3D 里显示什么
  const g = S.g
  if (!g) { st.w.status(null); return }
  st.w.status({ proc: g.def.proc, units: g.p.units, alarm: g.done ? [] : g.alarmUnits(), stopped: g.L.stopped, metro2: g.L.metro2 })
  const want = S.in3 ?? !['now', 'rev'].includes(S.tab)
  if (want) { const k = g.def.proc, o = st.inside(k), l = S.lot; o.set({ ...g.p.base(), ...Object.fromEntries(Object.entries(l.log).filter(([q]) => q in g.p.base())) }); show3(k, l.meas, rng3(g)); st.setPins(o.pins.map((p, i) => ({ p: p[0], t: i + 1, cls: 'num', label: p[2], tap: () => toast(`<span lang="ja">${p[1]}</span> ${p[2]}<br>${plain(p[4])}`, 5000) }))) }
  else { if (st.mode !== 'over' || S.foc !== S.g) { S.foc = g; const id = { cvd: 'cvd', etch: 'etch', ox: 'ox' + (g.lots[g.L.alarmLot].unit === 'F2' ? 2 : 1), cmp: 'cmp' + g.lots[g.L.alarmLot].unit }[g.def.proc]; st.focus(id) } pinsWorld() }
  hud()
}
const SITE = { ox1: 'ox', ox2: 'ox', cvd: 'cvd', etch: 'etch', litho: 'litho', cmp1: 'cmp', cmp2: 'cmp', metro1: 'metro', metro2: 'metro' }
function pinsWorld() { // 同类设备合成一个标签，避免手机上重叠
  const al = S.g && !S.g.done ? S.g.alarmUnits() : [], N = [[['ox1', 'ox2'], '酸化炉'], [['cvd'], 'CVD'], [['etch'], 'エッチング'], [['litho'], '露光'], [['cmp1', 'cmp2'], 'CMP'], [['metro1', 'metro2'], '膜厚測定']]
  st.setPins(N.map(([ids, t]) => { const q = ids.map(i => st.w.sites[i]), hot = al.length && SITE[ids[0]] === S.g.def.proc; return { p: [mean(q.map(s => s.x)), q[0].h + 0.75, mean(q.map(s => s.z))], t: hot ? t + '　異常' : t, cls: hot ? 'al' : '', tap: () => tapSite(ids[0]) } }))
}
function tapSite(id) { if (S.g) { if (SITE[id] === S.g.def.proc) { S.in3 = true; sync() } else toast(`<span lang="ja">${id.toUpperCase()}</span> 不在这次的调查范围内`); return } if (SITE[id]) openTool(SITE[id]) }
function openTool(k) { S.tab = 'tour'; S.tool = k; S.part = -1; const o = st.inside(k); toolPins(o); if (S.sheet === 0) sheet(1); render(); st.frameIn(true) }
const toolPins = o => st.setPins(o.pins.map((p, i) => ({ p: p[0], t: i + 1, cls: 'num' + (S.part === i ? ' on' : ''), label: p[2], tap: () => A.part(i) })))
function goHome() { S.g = null; S.page = 'home'; S.tab = 'duty'; S.tool = null; S.in3 = null; st.home(); pinsWorld(); st.w.status(null); sheet(1); render() }
function begin(def) { try { S.g = new Game(def) } catch (e) { console.error(e); toast('这个案例没生成成功，请再试一次'); return } const g = S.g; Object.assign(S, { page: 'game', tab: 'now', lot: g.lots[g.L.alarmLot], show: new Set(g.p.units), met: g.L.alarm === 'u' ? 'u' : 'avg', par: null, in3: null, first: null, picks: [], mon: {}, ins: {}, ev: false, foc: null, sm: new Set(), rep: [] }); sheet(1); sync(); render() }
const after = () => { sync(); render(true) }
const said = r => { if (r && r.a && r.a.bad) toast(`这段时间有 ${r.a.bad} 批新货受影响。可疑的腔体可以先停机。`, 3600) }

const A = {
  tab(v) { $('#toast').classList.remove('on'); S.tab = v; if (S.page === 'home') { if (S.tool || st.mode === 'walk') { S.tool = null; st.home() } pinsWorld() } else { if (v === 'spc' && !S.g.done) S.g.act({ k: 'spc' }); if (v === 'par') S.par = null; S.in3 = null; sync() } if (S.sheet === 0) sheet(1); render() },
  start: v => begin(CASES.find(c => c.id === v)), random: () => begin(randomCase(1 + Math.floor(Math.random() * 1e6))), again: () => begin(S.g.def),
  quit() { if (S.page === 'game' && S.g.acts.length && !confirm('退出后，这次值班的进度不会保留。要退出吗？')) return; goHome() },
  out() { S.tool = null; st.home(); pinsWorld(); sheet(1); render() },
  walk() { S.tab = 'tour'; S.tool = null; st.walk(); pinsWorld(); sheet(0); render(); toast('左下角摇杆走动，拖动画面转头。点设备看内部。', 4200) },
  io() { S.in3 = st.mode !== 'in'; sync() },
  tool: openTool, part(v) { v = +v; S.part = S.part === v ? -1 : v; toolPins(st.cur); render(true); if (S.part >= 0) { const e = body.querySelector('.parts .on'); if (e) e.scrollIntoView({ block: 'nearest' }) } },
  kreset() { delete S.knob[S.tool]; render(true) },
  stop(u) { S.g.stop(u); after() }, metro2() { S.g.switchMetro(); after() }, events() { S.ev = true; S.g.act({ k: 'events' }); render(true) },
  hint() { if (!S.g.hint()) toast('没有更多提示了'); render(true) },
  met(v) { S.met = v; render(true) }, show(u) { S.show.has(u) ? S.show.size > 1 && S.show.delete(u) : S.show.add(u); render(true) },
  par(v) { S.par = v || null; if (v) S.g.view(v); sync(); render() },
  re(v) { const r = S.g.re(S.lot, +v); said(r); after(); toast(`${S.lot.id}：${r.was.toFixed(S.g.p.dec)} → ${r.avg.toFixed(S.g.p.dec)} nm`, 3000) },
  first() { S.first = S.lot; render(true) }, std() { said(S.g.std()); after(); toFeed() },
  mon() { said(S.g.mon(S.mon.unit, S.mon.tweak, +S.mon.tool)); after(); toFeed() },
  insp() { if (!S.g.L.stopped.has(S.ins.unit)) S.g.stop(S.ins.unit); said(S.g.insp(S.ins.unit, S.ins.part)); after(); toFeed() },
  pick(v) { const i = S.picks.findIndex(p => p.id === v); if (i >= 0) S.picks.splice(i, 1); else { if (S.picks.length > 1) return toast('最多选两个原因'); S.picks.push({ id: v, unit: FAULT[v].all ? '*' : null }) } render(true) },
  punit(v) { const [c, u] = v.split('|'); S.picks.find(p => p.id === c).unit = u; render(true) },
  finish() { const D = S.g.conclude(S.picks, S.first); store.result(S.g.def.random ? 'random' : S.g.def.id, { total: D.total, grade: D.grade, title: S.g.def.random ? `随机值班 · ${PROCTX[S.g.def.proc].name[1]}` : S.g.def.title[1], at: Date.now() }); S.page = 'done'; S.tab = 'rev'; S.in3 = null; S.rep = (!S.g.def.random && store.get().rep[S.g.def.id]) || []; S.met = 'avg'; S.lot = S.g.lots.at(-1); sync(); render() },
  phr(v) { const [i, k] = v.split('|').map(Number), t = $('#r' + i); t.value = (t.value ? t.value.trimEnd() + '\n' : '') + PHRASE[i][k][0]; saveRep(t); t.focus() },
  smp(v) { S.sm.add(+v); render(true) },
  async copy() { const t = compose(S.g, S.rep); try { await navigator.clipboard.writeText(t); toast('已复制') } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); toast(ok ? '已复制' : '复制失败，请长按文字手动复制') } },
  export() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.dump()], { type: 'application/json' })); a.download = 'fab-record.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) },
  import() { const f = $('#file'); f.onchange = async () => { try { store.load(await f.files[0].text()); render(); toast('已导入') } catch { toast('这个文件不是本 App 导出的记录，没有导入') } }; f.click() }
}
const toFeed = () => { const f = body.querySelector('.feed'); if (f) f.previousElementSibling.scrollIntoView({ block: 'start', behavior: 'smooth' }) }
function saveRep(t) { S.rep[+t.dataset.r] = t.value; if (!S.g.def.random) store.report(S.g.def.id, Array.from({ length: 5 }, (_, i) => S.rep[i] || '')) }
document.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t && !t.disabled) A[t.dataset.a](t.dataset.v) })
body.addEventListener('change', e => { const k = e.target.dataset.s; if (!k) return; if (k === 'first') S.first = e.target.value === '' ? null : S.g.lots[+e.target.value]; else { const [o, f] = k.split('.'); S[o][f] = e.target.value } render(true) })
body.addEventListener('input', e => { const t = e.target; if (t.dataset.k) { (S.knob[S.tool] ||= {})[t.dataset.k] = +t.value; applyKnob(S.tool) } if (t.dataset.r) saveRep(t) })
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (st) { sheet(S.sheet); if (S.page === 'home' && !S.tool && st.mode === 'over') st.home() } }, 150) })

try { st = await Stage.make($('#gl')); st.onPick = tapSite; sheet(1); st.home(true); pinsWorld(); render(); $('#boot').style.opacity = 0; setTimeout(() => $('#boot').remove(), 450) } catch (e) { console.error(e); let gl = null; try { gl = document.createElement('canvas').getContext('webgl2') } catch { } $('#boot').style.padding = '24px'; $('#boot').textContent = gl ? '页面启动出错：' + e.message + '。请刷新重试。' : '这台设备或浏览器不支持 3D 画面（WebGL 2）。请更新系统，或换一个浏览器再试。' }
window.__fab = { S, A, get st() { return st } }
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { })
