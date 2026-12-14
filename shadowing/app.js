'use strict'
/* 影子跟读 100 天 —— 每天按书里的顺序一步一屏带练 */
const $=s=>document.querySelector(s)
const main=$('#app'),tabs=$('#tabs')
const KEY='shadowing-v1',AV='?v=1'
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const I={
 today:'M4 5h16v15H4zM4 10h16M9 3v4m6-4v4',days:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
 log:'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h4',guide:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',check:'m5 12 5 5L20 7',play:'M7 4v16l13-8Z',stop:'M6 6h12v12H6Z',
 sound:'M4 9h4l5-4v14l-5-4H4ZM16.5 8.5a5 5 0 010 7',eye:'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 100-6 3 3 0 000 6Z',
 mic:'M9 5a3 3 0 016 0v7a3 3 0 01-6 0ZM5 11a7 7 0 0014 0m-7 7v4',loop:'M17 2l3 3-3 3M4 11V9a4 4 0 014-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 01-4 4H4',
 timer:'M12 8v5l3 2M9 2h6M12 22a8 8 0 100-16 8 8 0 000 16Z'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${I[k]}"/></svg>`
const todayStr=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

let state=(()=>{const base={cur:1,done:{},steps:{},rec:{},test:{},rate:1,log:{}};try{return {...base,...JSON.parse(localStorage.getItem(KEY))}}catch{return base}})()
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast('无法保存进度')}}
let db,toastTimer
function toast(t){clearTimeout(toastTimer);const el=$('#toast');el.textContent=t;el.hidden=false;toastTimer=setTimeout(()=>el.hidden=true,2400)}
const day=n=>db.days[n-1]
const STAGES=['音拍与声音重建','自然语调与节奏','意群与长句处理','真实口语缩略','交互与多角色','正式信息与播报','叙事与复述','论证与抽象理解','正式研究与工作语流','综合迁移与终测']

/* ---------- 步骤定义（与书中60分钟流程一致） ---------- */
function steps(D){
 const s=[]
 if(D.test)s.push(['test','独立测评',12])
 else s.push(['warm','热身复现',5])
 s.push(['A','A 盲听',D.test?7:8],['drill','练音切分',10],['shadow','A 影子跟读',D.test?12:15],['B','B 迁移',D.test?7:10],['out','无稿输出',D.test?4:8],['log','纠错记录',4])
 return s
}
const stepDone=(n,k)=>!!state.steps[n]?.[k]
function markStep(n,k){state.steps[n]=state.steps[n]||{};state.steps[n][k]=1;const d=todayStr();state.log[d]=1;save()}

/* ---------- 播放器 ---------- */
const au=new Audio();au.preload='auto'
let P=null,tok=0
function stopAll(){tok++;P=null;try{au.pause()}catch{}document.querySelectorAll('.on-play').forEach(e=>e.classList.remove('on-play'));document.querySelectorAll('[data-act=playlist].playing,[data-act=clip].playing').forEach(b=>{b.classList.remove('playing');if(b.dataset.label)b.innerHTML=icon('play')+b.dataset.label})}
/* items: [{src, el?, end?}]；mode: cont 连续 / gap 每句停顿跟读 / chain 接力累加 */
function playList(items,opt={}){
 stopAll();if(!items.length)return
 const t=++tok;P={items,i:0,loop:!!opt.loop,btn:opt.btn,gs:0,t}
 if(opt.btn){opt.btn.classList.add('playing');if(opt.btn.dataset.label)opt.btn.innerHTML=icon('stop')+'停止'}
 step()
}
function step(){
 const p=P;if(!p||p.t!==tok)return
 if(p.i>=p.items.length){if(p.loop){p.i=0}else{stopAll();return}}
 const it=p.items[p.i]
 if(!p.gs)p.gs=performance.now()
 document.querySelectorAll('.on-play').forEach(e=>e.classList.remove('on-play'))
 if(it.el){const el=document.getElementById(it.el);if(el){el.classList.add('on-play');if(!el.closest('.masked'))el.scrollIntoView({block:'center',behavior:'smooth'})}}
 au.onended=()=>{if(P!==p||p.t!==tok)return
  let wait=it.end==='gap'?Math.max(900,(performance.now()-p.gs)*1.1+500):it.end==='group'?1200:150
  if(it.end)p.gs=0
  p.i++;setTimeout(step,wait)}
 au.onerror=()=>{if(P===p){toast('音频加载失败，请联网后重试');stopAll()}}
 au.src='audio/'+it.src+AV;au.playbackRate=state.rate;au.defaultPlaybackRate=state.rate
 const pr=au.play();if(pr&&pr.catch)pr.catch(e=>{if(P===p&&e.name!=='AbortError'){toast('无法播放：请调大音量或关闭静音后重试');stopAll()}})
}
let REG={},regN=0
/* 注册播放列表，返回按钮 */
function plBtn(items,label,cls='btn primary',opt={}){const id='L'+(regN++);REG[id]={items,opt};return `<button class="${cls}" data-act="playlist" data-id="${id}" data-label="${esc(label)}">${icon('play')}${esc(label)}</button>`}
const clipBtn=(src,el='')=>src?`<button class="icon-btn" data-act="clip" data-src="${src}" data-el="${el}" aria-label="播放">${icon('sound')}</button>`:''

/* 文稿渲染：每句一个可点的 span */
function scriptHTML(turns,pre,masked=false){
 let k=0
 const body=turns.map(t=>`<div class="turn">${t.r?`<span class="role r${t.r}">${t.r}</span>`:''}<p class="ja" lang="ja">${t.s.map(([s,src])=>`<span class="sent" id="${pre}${k++}" data-act="clip" data-src="${src||''}" data-el="${pre}${k-1}">${esc(s)}</span>`).join('')}</p></div>`).join('')
 return `<div class="script ${masked?'masked':''}" id="${pre}box">${masked?`<button class="mask-cover" data-act="unmask" data-box="${pre}box">${icon('eye')}听完以后再点这里看原稿</button>`:''}<div class="script-body">${body}</div></div>`
}
const sentItems=(turns,pre,mode)=>{let k=0;const out=[];turns.forEach(t=>t.s.forEach(([s,src])=>{if(src)out.push({src,el:pre+k,end:mode==='gap'?'gap':''});k++}));return out}
function chainItems(chunks,pre){const out=[];for(let n=1;n<=chunks.length;n++)chunks.slice(0,n).forEach(([c,src],i)=>out.push({src,el:pre+i,end:i===n-1?'gap':''}));return out}

function rateBar(){return `<div class="rates"><small>语速</small>${[0.8,0.9,1,1.1].map(r=>`<button class="${state.rate===r?'on':''}" data-act="rate" data-v="${r}">${r}×</button>`).join('')}</div>`}
function scoreRow(n,key,max,label){const v=state.rec[n]?.[key];return `<div class="score"><span>${label}</span><div class="opts">${Array.from({length:max+1},(_,i)=>`<button class="${v===i?'on':''}" data-act="score" data-n="${n}" data-k="${key}" data-v="${i}">${i}</button>`).join('')}</div><small>/ ${max}</small></div>`}
function testScore(n,key,max,label){const v=state.test[n]?.[key];return `<div class="score"><span>${label}</span><div class="opts">${Array.from({length:max+1},(_,i)=>`<button class="${v===i?'on':''}" data-act="tscore" data-n="${n}" data-k="${key}" data-v="${i}">${i}</button>`).join('')}<button class="${v==='未测'?'on':''}" data-act="tscore" data-n="${n}" data-k="${key}" data-v="未测">未测</button></div></div>`}
const reveal=(label,inner)=>`<div class="hide" data-act="reveal"><div class="cover">${icon('eye')}${label}</div><div hidden>${inner}</div></div>`
const recBox=()=>`<div class="recbox"><button class="btn" data-act="rec">${icon('mic')}录下自己的跟读</button><div class="recout"></div><small>建议戴耳机：先点录音，再点播放，边听边跟。</small></div>`

/* ---------- 各步骤页面 ---------- */
function vStep(n,k){
 const D=day(n),S=steps(D),i=Math.max(0,S.findIndex(s=>s[0]===k)),[key,label,min]=S[i]
 const nav=`<div class="stepbar">${S.map((s,j)=>`<a href="#do/${n}/${s[0]}" class="${j===i?'cur':stepDone(n,s[0])?'ok':''}" aria-label="${s[1]}"></a>`).join('')}</div>`
 const top=`<div class="rhead"><div class="head"><a class="icon-btn" href="#day/${n}" aria-label="返回">${icon('back')}</a><h1>Day ${String(n).padStart(2,'0')} · ${label}</h1><span class="badge gray">${min} 分</span></div>${nav}</div>`
 const body={test:sTest,warm:sWarm,A:sA,drill:sDrill,shadow:sShadow,B:sB,out:sOut,log:sLog}[key](D,n)
 const next=S[i+1]
 const foot=`<div class="footer"><div>${i>0?`<a class="btn back" href="#do/${n}/${S[i-1][0]}" aria-label="上一步">${icon('back')}</a>`:''}<button class="btn primary" data-act="nextstep" data-n="${n}" data-k="${key}" data-next="${next?next[0]:''}">${next?'完成，下一步：'+next[1]:'完成今天 ✓'}</button></div></div>`
 main.classList.add('reader')
 return top+body+foot
}
function sTest(D,n){
 const items=D.testScript.filter(x=>x[2]).map(([i,t,src],k)=>({src,el:'t'+k,end:''}))
 return `<div class="tip"><b>锚测，不要先看原文。</b>首遍完整盲听 → 回答 3 题 → 同速二遍补答 → 再播一遍做无稿短滞后跟读（可录音）→ 45 秒无稿转述 → 核对并记分。</div>
 <div class="card"><div class="between"><h3>独立日语原稿</h3>${rateBar()}</div>
 <div class="row" style="margin:10px 0">${plBtn(items,'播放原稿','btn primary grow')}</div>
 <div class="script masked" id="tbox"><button class="mask-cover" data-act="unmask" data-box="tbox">${icon('eye')}三遍都听完后再看</button><div class="script-body">${D.testScript.map(([i,t],k)=>`<p class="ja" lang="ja"><span class="sent" id="t${k}" data-act="clip" data-src="${D.testScript[k][2]||''}" data-el="t${k}">${esc(t)}</span></p>`).join('')}</div></div></div>
 <div class="card"><h3>听后问题（听完再播放问题）</h3>${D.testQ.map(([i,t,src])=>`<div class="q"><span class="badge gray">${i}</span><p class="ja grow" lang="ja">${esc(t)}</p>${clipBtn(src)}</div>`).join('')}
 ${reveal('参考要点（先答后看）',D.testA.map(([i,t])=>`<p class="ja" lang="ja">${i}　${esc(t)}</p>`).join(''))}</div>
 <div class="card"><h3>无稿转述 · 45 秒</h3><p class="ja" lang="ja">${esc(D.testRetell)}</p>${timerBox(45)}${reveal('三项核对要点',`<p class="ja" lang="ja">${esc(D.testPoints)}</p>`)}</div>
 ${recBox()}
 <div class="card"><h3>记分</h3>${testScore(n,'L1',3,'L1 首听')}${testScore(n,'L2',3,'L2 二听')}${testScore(n,'Ca',5,'C-audio')}${testScore(n,'Rhy',2,'节奏 Rhy')}${testScore(n,'T',3,'转述 T')}
 <p class="note">本阶段专项观察：${esc(D.testObserve)}</p><textarea data-act="tnote" data-n="${n}" placeholder="专项与待改进">${esc(state.test[n]?.note||'')}</textarea></div>`
}
function sWarm(D,n){
 const back=[1,3,7,14].map(k=>[k,state.rec[n-k]]).filter(([,r])=>r&&(r.drop||r.e1||r.e2))
 const y=n>1?day(n-1):null
 return `<div class="tip">问自己：昨天哪一处真实漏听、哪个声音难点？用一个旧意群重说一遍。</div>
 ${y?`<div class="card"><h3>昨天的接力段 · Day ${String(n-1).padStart(2,'0')}</h3><div class="chips-x">${y.relay.map(([c,src],i)=>`<button class="chunk" id="w${i}" data-act="clip" data-src="${src}" data-el="w${i}">${esc(c)}</button>`).join('')}</div><div class="row">${plBtn(chainItems(y.relay,'w'),'接力跟读','btn primary grow')}${plBtn(y.relay.map(([c,src],i)=>({src,el:'w'+i})),'整句','btn grow')}</div></div>`:''}
 ${back.length?`<div class="card"><h3>到期复现（D+1 / 3 / 7 / 14）</h3>${back.map(([k,r])=>`<p><span class="badge gray">D+${k}</span> ${esc([r.drop,r.e1,r.e2].filter(Boolean).join('；'))}</p>`).join('')}</div>`:`<p class="note" style="margin:12px 4px">还没有往日记录。每天最后一步写下掉队的意群和错误，之后会在这里按 D+1/3/7/14 自动提醒。</p>`}`
}
function sA(D,n){
 return `<div class="tip"><b>先听，不看。</b>完整听一遍 → 先说主旨 → 回答 2 题记分 → 再听一遍补答 → 最后才看原稿。</div>
 <div class="card"><div class="between"><h3>A 主课文</h3>${rateBar()}</div><div class="row" style="margin:10px 0">${plBtn(sentItems(D.A,'a','cont'),'播放 A 全文','btn primary grow')}</div>${scriptHTML(D.A,'a',true)}</div>
 <div class="card"><h3>听后问题</h3>${D.q.filter(q=>q[0][0]==='A').map(([i,t,src])=>`<div class="q"><span class="badge gray">${i}</span><p class="ja grow" lang="ja">${esc(t)}</p>${clipBtn(src)}</div>`).join('')}
 ${reveal('参考要点（先答后看）',D.ans.filter(a=>a[0][0]==='A').map(([i,t])=>`<p class="ja" lang="ja">${i}　${esc(t)}</p>`).join(''))}
 ${scoreRow(n,'a1',2,'首听')}${scoreRow(n,'a2',2,'二听')}</div>
 <div class="card"><h3>词汇与读音 <small>听完再看</small></h3>${reveal('显示词汇',vocabHTML(D))}</div>`
}
const vocabHTML=D=>D.vocab.map(([w,m,src])=>`<div class="q"><p class="ja grow" lang="ja">${esc(w)}　<span class="zh-sub">${esc(m)}</span></p>${clipBtn(src)}</div>`).join('')
function sDrill(D,n){
 return `<div class="tip">每组：听辨 → 模仿 → 放回短语，做 2–3 次。点任意词块单独听。</div>
 ${D.drills.map((d,g)=>`<div class="card"><div class="between"><h3>0${g+1}</h3>${plBtn(d.toks.filter(t=>t[1]).map(([t,src],i)=>({src,el:`d${g}_${i}`,end:'gap'})),'逐个跟读','btn small')}</div><div class="chips-x">${d.toks.map(([t,src],i)=>`<button class="chunk" id="d${g}_${i}" data-act="clip" data-src="${src||''}" data-el="d${g}_${i}">${esc(t)}</button>`).join('')}</div><p class="note">${esc(d.note)}</p></div>`).join('')}
 <div class="card"><h3>主课文接力段 X</h3><div class="chips-x">${D.relay.map(([c,src],i)=>`<button class="chunk" id="x${i}" data-act="clip" data-src="${src}" data-el="x${i}">${esc(c)}</button>`).join('')}</div>
 <p class="note">先听完整句 → 按「／」短模仿 → 连二组、三组 → 回原声短滞后。「接力跟读」会依次播放 1 组、1–2 组、1–3 组……每次之后留出跟读时间。</p>
 <div class="row">${plBtn(chainItems(D.relay,'x'),'接力跟读','btn primary grow')}${plBtn(D.relay.map(([c,src],i)=>({src,el:'x'+i})),'整句','btn grow')}</div></div>`
}
function sShadow(D,n){
 return `<div class="tip">1 轮看稿同步 → 1 轮低声 → 2–3 轮<b>不看稿</b>短滞后跟读。每轮只注意一个重点。跟丢了就从下一块接回。</div>
 <div class="card"><div class="between"><h3>A 主课文</h3>${rateBar()}</div>
 <div class="grid3">${plBtn(sentItems(D.A,'s','cont'),'连续播放','btn primary')}${plBtn(sentItems(D.A,'s','gap'),'逐句停顿','btn')}${plBtn(sentItems(D.A,'s','cont'),'循环','btn',{loop:true})}</div>
 <div class="seg" style="margin:12px 0 4px"><button class="on" data-act="view" data-v="show">看稿同步</button><button data-act="view" data-v="hide">不看稿</button></div>
 ${scriptHTML(D.A,'s',false)}</div>
 ${recBox()}
 <div class="card"><h3>当日带练指令</h3><p class="note">${esc(D.coach)}</p></div>
 <div class="card"><h3>词汇与读音</h3>${vocabHTML(D)}</div>`
}
function sB(D,n){
 const qb=D.q.filter(q=>q[0][0]==='B'),ab=D.ans.filter(a=>a[0][0]==='B')
 return `<div class="tip"><b>新内容，先不看。</b>首听答 1 题 → 重听补答 → 看原稿 → 跟读 1–2 轮。</div>
 <div class="card"><div class="between"><h3>B 迁移课文</h3>${rateBar()}</div>
 <div class="grid3">${plBtn(sentItems(D.B,'b','cont'),'播放 B','btn primary')}${plBtn(sentItems(D.B,'b','gap'),'逐句停顿','btn')}${plBtn(sentItems(D.B,'b','cont'),'循环','btn',{loop:true})}</div>
 <div style="margin-top:12px">${scriptHTML(D.B,'b',true)}</div></div>
 <div class="card"><h3>听后问题</h3>${qb.map(([i,t,src])=>`<div class="q"><span class="badge gray">${i}</span><p class="ja grow" lang="ja">${esc(t)}</p>${clipBtn(src)}</div>`).join('')}
 ${reveal('参考要点（先答后看）',ab.map(([i,t])=>`<p class="ja" lang="ja">${i}　${esc(t)}</p>`).join(''))}
 ${scoreRow(n,'b1',1,'首听')}${scoreRow(n,'b2',1,'重听')}</div>`
}
function timerBox(sec){return `<div class="timer"><button class="btn" data-act="timer" data-s="${sec}">${icon('timer')}计时 ${sec} 秒</button><b class="tleft"></b></div>`}
function sOut(D,n){
 return `<div class="tip"><b>不看稿，用自己的话说。</b>不是背原稿。卡住时先想用途或关键词，再说一遍，最后换一个条件再说。</div>
 <div class="card"><h3>今天的任务 R</h3><p style="font-size:17px;line-height:1.8">${esc(D.task)}</p><div class="row" style="gap:8px;flex-wrap:wrap">${[30,60,90].map(s=>timerBox(s)).join('')}</div></div>
 ${recBox()}`
}
function sLog(D,n){
 const r=state.rec[n]||{}
 const f=(k,ph)=>`<input class="field" data-act="field" data-n="${n}" data-k="${k}" value="${esc(r[k]||'')}" placeholder="${ph}">`
 return `<div class="tip">只抓最重要的 2–3 处。写具体，比如「A 第二句在『駅から少し離れたところに』掉队」，而不是「节奏很差」。</div>
 <div class="card"><h3>成绩</h3>${scoreRow(n,'a1',2,'A 首听')}${scoreRow(n,'a2',2,'A 二听')}${scoreRow(n,'b1',1,'B 首听')}${scoreRow(n,'b2',1,'B 重听')}
 <div class="score"><span>训练模式</span><div class="opts">${[['S','影子'],['I','延迟模仿'],['T','纯文本']].map(([k,t])=>`<button class="${r.mode===k?'on':''}" data-act="mode" data-n="${n}" data-v="${k}">${k} ${t}</button>`).join('')}</div></div></div>
 <div class="card"><h3>纠错</h3>${f('drop','最易掉队的意群')}${f('e1','关键错误 1（听辨/声音/语流/自然度/表达）')}${f('e2','关键错误 2')}${f('next','明天热身重点')}</div>`
}

/* ---------- 主页面 ---------- */
function vToday(){
 const n=Math.min(100,state.cur),D=day(n),S=steps(D),done=S.filter(s=>stepDone(n,s[0])).length
 const total=Object.keys(state.done).length
 const standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches
 return `<div class="hello"><small>日语影子跟读 · 100 天</small><h1>今天</h1></div>
 ${!standalone&&!state.hideInstall?`<div class="card install"><b>添加到主屏幕</b><p class="note">Safari 底部分享按钮 →「添加到主屏幕」，之后从桌面图标打开。</p><button class="btn small" data-act="hideInstall" style="margin-top:8px">知道了</button></div>`:''}
 <div class="card hero"><div class="between"><span class="badge">${D.test?'测评日':'训练日'}</span><small>阶段 ${Math.ceil(n/10)} · ${esc(D.stage)}</small></div>
 <div class="dayno">Day ${String(n).padStart(2,'0')}</div><h2 class="ja-title">${esc(D.title)}</h2><p class="note">${esc(D.genre)} · ${esc(D.focus)}</p>
 <p class="goal">${esc(D.goal)}</p>
 <div class="bar" style="margin:12px 0 6px"><i style="width:${done/S.length*100}%"></i></div><small>${done} / ${S.length} 步 · 约 60 分钟</small>
 <a class="btn primary wide" style="margin-top:12px" href="#do/${n}/${(S.find(s=>!stepDone(n,s[0]))||S[0])[0]}">${done?'继续':'开始'} Day ${String(n).padStart(2,'0')}</a></div>
 <div class="list">${S.map(([k,l,m],j)=>`<a class="item" href="#do/${n}/${k}"><span class="num ${stepDone(n,k)?'done':''}">${stepDone(n,k)?icon('check'):j+1}</span><div class="grow"><b>${l}</b><small>${m} 分钟</small></div><span class="chev">${icon('next')}</span></a>`).join('')}</div>
 <div class="stats"><div class="stat"><b>${total}</b><small>已完成天数</small></div><div class="stat"><b>${streak()}</b><small>连续天数</small></div><div class="stat"><b>${Object.keys(state.test).length}</b><small>已做测评</small></div></div>`
}
function streak(){let c=0,d=new Date();const k=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');if(!state.log[k(d)])d=new Date(d-864e5);while(state.log[k(d)]){c++;d=new Date(d-864e5)}return c}
function vDays(){
 return `<div class="page-title"><h1>100 天</h1><small>10 个阶段 · 每 10 天一次测评。点任意一天都可以练。</small></div>`+
 STAGES.map((st,s)=>`<div class="stage"><h2>阶段 ${s+1} · ${st}</h2><small>Day ${s*10+1}–${s*10+10}</small></div><div class="list">`+
 db.days.slice(s*10,s*10+10).map(D=>{const n=D.day,dn=state.done[n],cur=n===state.cur
  return `<a class="item ${cur?'curday':''}" href="#day/${n}"><span class="num ${dn?'done':''}">${dn?icon('check'):n}</span><div class="grow"><b>${esc(D.title)}</b><small>${esc(D.genre)}${D.test?' · <span class="badge warn" style="font-size:11px">测评</span>':''}${cur?' · <span class="badge" style="font-size:11px">当前</span>':''}</small></div><span class="chev">${icon('next')}</span></a>`}).join('')+'</div>').join('')
}
function vDay(n){
 const D=day(n);if(!D)return vDays()
 const S=steps(D)
 return `<div class="head"><a class="icon-btn" href="#days" aria-label="返回">${icon('back')}</a><h1>Day ${String(n).padStart(2,'0')}</h1></div>
 <div class="card hero"><small>阶段 ${Math.ceil(n/10)} · ${esc(D.stage)}${D.test?' · 测评日':''}</small><h2 class="ja-title">${esc(D.title)}</h2><p class="note">${esc(D.genre)} · ${esc(D.focus)}</p><p class="goal">${esc(D.goal)}</p>
 <div class="row" style="margin-top:12px;gap:8px"><a class="btn primary grow" href="#do/${n}/${(S.find(s=>!stepDone(n,s[0]))||S[0])[0]}">开始练习</a>${n!==state.cur?`<button class="btn" data-act="setcur" data-n="${n}">设为当前</button>`:''}</div></div>
 <div class="list">${S.map(([k,l,m],j)=>`<a class="item" href="#do/${n}/${k}"><span class="num ${stepDone(n,k)?'done':''}">${stepDone(n,k)?icon('check'):j+1}</span><div class="grow"><b>${l}</b><small>${m} 分钟</small></div><span class="chev">${icon('next')}</span></a>`).join('')}</div>`
}
function vLog(){
 const tests=[1,10,20,30,40,50,60,70,80,90,100]
 const rows=Object.entries(state.rec).filter(([,r])=>Object.keys(r).length).sort((a,b)=>b[0]-a[0])
 return `<div class="page-title"><h1>记录</h1><small>测评每 10 天一次；同一音源、同一语速才好比较。</small></div>
 <h2>阶段测评</h2><div class="scroll"><table><tr><th>Day</th><th>L1/3</th><th>L2/3</th><th>C-a/5</th><th>Rhy/2</th><th>T/3</th></tr>${tests.map(n=>{const t=state.test[n]||{};return `<tr><td><a href="#do/${n}/test">${n}</a></td>${['L1','L2','Ca','Rhy','T'].map(k=>`<td>${t[k]??'—'}</td>`).join('')}</tr>`}).join('')}</table></div>
 <h2>每日记录</h2>${rows.length?rows.map(([n,r])=>`<a class="card" style="display:block" href="#do/${n}/log"><div class="between"><b>Day ${String(n).padStart(2,'0')}</b><small>A ${r.a1??'–'}/2 · ${r.a2??'–'}/2　B ${r.b1??'–'}/1 · ${r.b2??'–'}/1　${r.mode||''}</small></div>${[r.drop,r.e1,r.e2].filter(Boolean).map(x=>`<p class="note">· ${esc(x)}</p>`).join('')}</a>`).join(''):'<p class="empty">练完一天后，在最后一步填写的内容会显示在这里。</p>'}
 <h2>数据</h2><div class="card"><p class="note">记录只存在这台手机的浏览器里，建议偶尔导出备份。</p><div class="row" style="margin-top:10px;gap:8px"><button class="btn grow" data-act="export">导出备份</button><label class="btn grow">导入备份<input id="import" type="file" accept=".json,application/json" hidden></label></div></div>`
}
function vGuide(){
 const para=ls=>{const out=[];for(const l of ls){if(out.length&&out[out.length-1].length>=44&&!/[。：]$/.test(out[out.length-1]))out[out.length-1]+=l;else out.push(l)}return out}
 return `<div class="page-title"><h1>方法</h1><small>书中的使用说明、带练流程、测评规则与 100 天后的复训建议。</small></div>
 <div class="card"><h3>在这个 App 里怎么练</h3><p class="note">每天点「开始」，按步骤一屏一屏往下走，每步完成后点底部按钮。音频由 VOICEVOX 生成：独白和 A 角为青山龍星，B 角为冥鳴ひまり，C 角为玄野武宏。<b>A、B 原稿在听完之前是遮住的</b>，这是书里「先听再看」的要求。跟读时最好戴耳机，点「录下自己的跟读」可以回放对比。</p><div class="row" style="margin-top:10px">${rateBar()}</div></div>`+
 db.guide.map(g=>`<details class="card guide"><summary>${esc(g.lines[0])} · ${esc(g.lines[1]||'')}</summary>${para(g.lines.slice(2)).map(l=>`<p>${esc(l)}</p>`).join('')}</details>`).join('')+
 `<p class="sub" style="margin:18px 4px">音声：VOICEVOX:青山龍星、VOICEVOX:冥鳴ひまり、VOICEVOX:玄野武宏<br>《日语影子跟读 100天实训》个人学习版</p>`
}

/* ---------- 录音与计时 ---------- */
let rec=null,recURL=null,timerT=null
async function toggleRec(btn){
 if(rec&&rec.state==='recording'){rec.stop();return}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return toast('这个浏览器不支持录音')
 try{
  const s=await navigator.mediaDevices.getUserMedia({audio:true}),chunks=[]
  rec=new MediaRecorder(s);rec.ondataavailable=e=>e.data.size&&chunks.push(e.data)
  rec.onstop=()=>{s.getTracks().forEach(t=>t.stop());if(recURL)URL.revokeObjectURL(recURL);recURL=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType}));btn.innerHTML=icon('mic')+'重新录音';btn.classList.remove('recording');const o=btn.parentElement.querySelector('.recout');if(o)o.innerHTML=`<audio controls src="${recURL}"></audio>`}
  rec.start();btn.innerHTML=icon('stop')+'停止录音';btn.classList.add('recording')
 }catch{toast('没有麦克风权限')}
}
function startTimer(btn,sec){
 clearInterval(timerT);document.querySelectorAll('.tleft').forEach(e=>e.textContent='')
 const out=btn.parentElement.querySelector('.tleft'),end=Date.now()+sec*1000
 const tick=()=>{const l=Math.max(0,Math.ceil((end-Date.now())/1000));out.textContent=l?l+' 秒':'时间到';if(!l){clearInterval(timerT);navigator.vibrate?.(200)}}
 tick();timerT=setInterval(tick,250)
}

/* ---------- 路由与事件 ---------- */
function route(){
 stopAll();REG={};regN=0;clearInterval(timerT);main.classList.remove('reader')
 if(rec&&rec.state==='recording')rec.stop()
 const [tab='today',a,b]=(location.hash.slice(1)||'today').split('/')
 const grp={today:'today',days:'days',day:'days',do:'days',log:'log',guide:'guide'}[tab]||'today'
 tabs.hidden=tab==='do'
 tabs.innerHTML=[['today','今天'],['days','100天'],['log','记录'],['guide','方法']].map(([k,t])=>`<a href="#${k}" class="${grp===k?'on':''}">${icon(k)}${t}</a>`).join('')
 const n=+a
 main.innerHTML=tab==='do'&&day(n)?vStep(n,b):tab==='day'?vDay(n):({today:vToday,days:vDays,log:vLog,guide:vGuide}[tab]||vToday)()
 scrollTo(0,0)
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el)return
 const a=el.dataset.act,v=el.dataset.v
 if(a==='playlist'){if(el.classList.contains('playing'))return stopAll();const r=REG[el.dataset.id];return playList(r.items,{...r.opt,btn:el})}
 if(a==='clip'){if(!el.dataset.src)return;if(el.classList.contains('playing'))return stopAll();playList([{src:el.dataset.src,el:el.dataset.el}]);if(el.tagName==='BUTTON')el.classList.add('playing');return}
 if(a==='unmask'){const b=document.getElementById(el.dataset.box);b.classList.remove('masked');el.remove();return}
 if(a==='reveal'){el.querySelector('.cover')?.remove();el.querySelector('[hidden]')?.removeAttribute('hidden');el.removeAttribute('data-act');return}
 if(a==='rate'){state.rate=+v;save();au.playbackRate=state.rate;document.querySelectorAll('.rates button').forEach(b=>b.classList.toggle('on',+b.dataset.v===state.rate));return}
 if(a==='view'){const box=el.closest('.card').querySelector('.script');box.classList.toggle('blind',v==='hide');el.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===el));return}
 if(a==='score'){const n=el.dataset.n;state.rec[n]=state.rec[n]||{};state.rec[n][el.dataset.k]=+v;save();el.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===el));document.querySelectorAll(`[data-act=score][data-n="${n}"][data-k="${el.dataset.k}"]`).forEach(b=>b.classList.toggle('on',b.dataset.v===v));return}
 if(a==='tscore'){const n=el.dataset.n;state.test[n]=state.test[n]||{};state.test[n][el.dataset.k]=v==='未测'?v:+v;save();el.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===el));return}
 if(a==='mode'){const n=el.dataset.n;state.rec[n]=state.rec[n]||{};state.rec[n].mode=v;save();el.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===el));return}
 if(a==='rec')return toggleRec(el)
 if(a==='timer')return startTimer(el,+el.dataset.s)
 if(a==='nextstep'){const n=+el.dataset.n;markStep(n,el.dataset.k)
  if(el.dataset.next)location.hash=`do/${n}/${el.dataset.next}`
  else{state.done[n]=1;if(state.cur===n&&n<100)state.cur=n+1;save();toast(`Day ${n} 完成`);location.hash='today'}
  return}
 if(a==='setcur'){state.cur=+el.dataset.n;save();toast('已设为当前');location.hash='today';return}
 if(a==='hideInstall'){state.hideInstall=true;save();route();return}
 if(a==='export'){const blob=new Blob([JSON.stringify(state)],{type:'application/json'}),l=document.createElement('a');l.href=URL.createObjectURL(blob);l.download='影子跟读-备份-'+todayStr()+'.json';document.body.appendChild(l);l.click();l.remove();return}
})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.dataset.act==='field'){const n=el.dataset.n;state.rec[n]=state.rec[n]||{};state.rec[n][el.dataset.k]=el.value;save()}
 if(el.dataset.act==='tnote'){const n=el.dataset.n;state.test[n]=state.test[n]||{};state.test[n].note=el.value;save()}
})
document.addEventListener('change',async e=>{
 if(e.target.id!=='import'||!e.target.files.length)return
 try{const s=JSON.parse(await e.target.files[0].text());if(!s||typeof s.rec!=='object'||typeof s.done!=='object')throw 0;if(confirm('用这份备份覆盖当前记录？')){state={...state,...s};save();route();toast('已导入')}}catch{toast('不是有效的备份文件')}
})
window.addEventListener('hashchange',route)
async function init(){
 try{db=await (await fetch('./book.json')).json();route()}
 catch(err){console.error(err);main.innerHTML='<div class="empty"><h1>教材没加载出来</h1><p>请联网后重试</p><button class="btn primary" onclick="location.reload()">重新加载</button></div>'}
 if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;let r=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!r){r=true;location.reload()}});navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{})}
}
init()
