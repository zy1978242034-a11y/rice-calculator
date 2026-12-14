'use strict'
/* 晶圆研习 v2 —— 数据来自 book.json（由《日本广岛美光 PE 入职准备教材》整理） */
const $=s=>document.querySelector(s)
const main=$('#app'),tabs=$('#tabs')
const DAY=86400000
const KEY='pe-study-v2',OLD='pe-study-v1'
const INTERVALS=[1,3,7,15,30,60]
const STAGES=[
 {name:'一 · 基礎知識',sub:'基础知识：器件、工艺、设备、统计、异常',from:0,to:13},
 {name:'二 · 現場の表現',sub:'现场表达：汇报骨架、工作句、数字读法、会议',from:13,to:19},
 {name:'三 · 会話',sub:'完整对话：入职、交接、技术评审',from:19,to:22},
 {name:'四 · 口頭演習',sub:'数据演练：看图表做口头汇报',from:22,to:28},
 {name:'五 · 入社準備',sub:'入职准备：要问的问题、易混词、五个月计划',from:28,to:31}]
const MODES=[['ja','日语＋译文'],['jaonly','只看日语'],['listen','盲听']]

const I={
 today:'M4 5h16v15H4zM4 10h16M9 3v4m6-4v4',
 course:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 words:'M4 4h10l6 6v10H4zM14 4v6h6M8 14h8m-8 3h5',
 me:'M12 12a4 4 0 100-8 4 4 0 000 8ZM4 21a8 8 0 0116 0',
 back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',check:'m5 12 5 5L20 7',
 play:'M4 9h4l5-4v14l-5-4H4ZM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12',
 star:'m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z',
 eye:'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 100-6 3 3 0 000 6Z',
 shuffle:'M3 7h4l10 10h4M3 17h4l3-3m4-4 3-3h4m-3-3 3 3-3 3m0 4 3 3-3 3',stop:'M7 7h10v10H7Z'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${I[k]}"/></svg>`
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

/* ---------- 状态 ---------- */
let state=load()
function load(){
 const base={read:{},cards:{},saved:{},log:{},rate:.9,mode:'ja',daily:10,last:null,hideInstall:false,auto:true,pause:true,furi:true}
 try{const s=JSON.parse(localStorage.getItem(KEY));if(s){const r={...base,...s};if(!['ja','jaonly','listen'].includes(r.mode))r.mode='ja';return r}}catch{}
 return base
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast('无法保存进度（浏览器存储不可用）')}}
function bump(field,n=1){const d=today();state.log[d]=state.log[d]||{w:0,s:0,n:0};state.log[d][field]+=n}

let db,terms={},chaps={},speech=[],session=null,wordQuery='',catStar=false,openTerm=null,toastTimer
const allSections=()=>db.chap.flatMap(c=>c.sections.map(s=>({c,s,key:c.id+':'+s.page})))

function migrate(){
 if(localStorage.getItem(KEY))return
 let o;try{o=JSON.parse(localStorage.getItem(OLD))}catch{}
 if(!o)return
 for(const id of Object.keys(o.done||{}))chaps[id]?.sections.forEach(s=>state.read[id+':'+s.page]=1)
 for(const [id,c] of Object.entries(o.cards||{}))if(terms[id])state.cards[id]={step:c.step||0,due:c.due||Date.now(),seen:1}
 for(const [id,v] of Object.entries(o.saved||{}))if(v)state.saved[id]=1
 if(o.rate)state.rate=o.rate
 save()
}

/* ---------- 通用组件 ---------- */
function toast(t){clearTimeout(toastTimer);const el=$('#toast');el.textContent=t;el.hidden=false;toastTimer=setTimeout(()=>el.hidden=true,2600)}
const playBtn=(text,lang='ja-JP',label='',key='')=>`<button class="icon-btn" data-act="play" data-n="${speech.push([text,lang,key])-1}" aria-label="${label||(lang==='ja-JP'?'朗读日语':'朗读英语')}">${icon('play')}</button>`
const starBtn=id=>`<button class="icon-btn ${state.saved[id]?'on':''}" data-act="save" data-id="${id}" aria-label="收藏">${icon('star')}</button>`
const head=(title,back)=>`<div class="head">${back?`<a class="icon-btn" href="#${back}" aria-label="返回">${icon('back')}</a>`:''}<h1>${esc(title)}</h1></div>`
const pct=(a,b)=>b?Math.round(a/b*100):0
const bar=p=>`<div class="bar"><i style="width:${p}%"></i></div>`
const plainRefs=s=>esc(s).replace(/\s*\[(S\d+(?:\s+S\d+)*)\]/g,' <span class="ref">[$1]</span>')
function splitLead(s){const m=String(s).match(/^([^。：，,；、]{1,32}?)。([\s\S]+)$/);if(!m||/(ます|です|した|ません|ない|る|た|了|的|是)$/.test(m[1]))return ['',s];return [m[1],m[2]]}
/* 关键词：日语里「词（english）」和词典术语加粗，可点查词，可加假名 */
let dictForm={},dictRe=null
function buildDict(){
 for(const t of db.terms)for(const f of t[3].split(/[／\/]/)){const k=f.replace(/\s/g,'');if(k.length>=2&&!/^[\x00-\x7f]+$/.test(k)&&!dictForm[k])dictForm[k]=t[0]}
 const alt=Object.keys(dictForm).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')
 dictRe=new RegExp(`([一-龯々〆ァ-ヴー・]+)（([A-Za-z][^）]*)）|(${alt})`,'g')
}
function kw(word){
 const id=dictForm[word.replace(/\s/g,'')],t=id&&terms[id]
 let inner=esc(word)
 if(state.furi&&t&&/[一-龯々]/.test(word)){const kana=t[4].split('／')[0].replace(/\s/g,'');if(kana!==word)inner=`<ruby>${esc(word)}<rt>${esc(kana)}</rt></ruby>`}
 return `<b class="kw" data-act="lookup" data-w="${esc(word)}">${inner}</b>`
}
function markJa(text){
 return String(text).split(/(\s*\[S\d+(?:\s+S\d+)*\])/).map(p=>{
  if(/^\s*\[S/.test(p))return ` <span class="ref">${esc(p.trim())}</span>`
  let out='',last=0,m;dictRe.lastIndex=0
  while((m=dictRe.exec(p))){out+=esc(p.slice(last,m.index))+(m[1]?kw(m[1])+`<span class="en-note">(${esc(m[2])})</span>`:kw(m[3]));last=dictRe.lastIndex}
  return out+esc(p.slice(last))
 }).join('')
}
function markZh(text){return plainRefs(text).replace(/([（(])([A-Za-z][^）)]*)([）)])/g,'<span class="en-note">$1$2$3</span>')}

function sectionsDone(c){return c.sections.filter(s=>state.read[c.id+':'+s.page]).length}
function nextSection(){
 if(state.last){const [id,p]=state.last.split(':');if(chaps[id]&&!state.read[state.last])return {c:chaps[id],s:chaps[id].sections.find(s=>s.page==p)||chaps[id].sections[0]}}
 return allSections().find(x=>!state.read[x.key])||null
}
const dueList=()=>Object.entries(state.cards).filter(([,c])=>c.due<=Date.now()).map(([id])=>id)
const newToday=()=>state.log[today()]?.n||0
function newPool(cat){
 return db.terms.filter(t=>!state.cards[t[0]]&&(!cat||t[1]===cat)).sort((a,b)=>a[1]-b[1]||(b[9]-a[9])||a[0].localeCompare(b[0])).map(t=>t[0])
}
function streak(){
 let n=0,d=new Date()
 const k=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')
 if(!state.log[k(d)])d=new Date(d-DAY)
 while(state.log[k(d)]){n++;d=new Date(d-DAY)}
 return n
}
const learned=()=>Object.keys(state.cards).length
const mastered=()=>Object.values(state.cards).filter(c=>c.step>=3).length
const totalSecs=()=>db.chap.reduce((n,c)=>n+c.sections.length,0)
const readCount=()=>Object.keys(state.read).length

/* ---------- 今天 ---------- */
function vToday(){
 const ns=nextSection(),due=dueList().length,left=Math.max(0,state.daily-newToday()),newAvail=Math.min(left,newPool().length)
 const wordsTotal=due+newAvail,lg=state.log[today()]||{w:0,s:0}
 const d=new Date(),wk='日一二三四五六'[d.getDay()]
 const standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches
 const phrase=pickPhrase(false)
 return `<div class="hello"><small>${d.getMonth()+1}月${d.getDate()}日 星期${wk}</small><h1>今天的学习</h1></div>
 ${!standalone&&!state.hideInstall?`<div class="card install"><b>添加到主屏幕</b><p class="note">在 Safari 里点底部的分享按钮 → 「添加到主屏幕」。之后从桌面图标打开，就像 App 一样全屏使用。</p><button class="btn small" data-act="hideInstall" style="margin-top:8px">知道了</button></div>`:''}
 <div class="stats"><div class="stat"><b>${streak()}</b><small>连续天数</small></div><div class="stat"><b>${lg.w}</b><small>今日练词</small></div><div class="stat"><b>${lg.s}</b><small>今日读完小节</small></div></div>

 <div class="card step"><span class="num ${ns?'':'done'}">${ns?1:icon('check')}</span><div class="grow">
  <h3>听读一小节</h3><small>日语连续播放 · 每句停顿跟读</small><br>
  ${ns?`<small class="ja" lang="ja">${ns.c.id} ${esc(ns.c.ja)}</small><p class="ja" lang="ja" style="margin-top:4px;font-weight:650;font-size:17px">${esc(ns.s.ja)}</p><small>${esc(ns.s.name)} · ${ns.s.items.length} 段 · P${ns.s.page}</small>
  <a class="btn primary wide" href="#read/${ns.c.id}/${ns.s.page}">${state.last===ns.c.id+':'+ns.s.page?'接着读':'开始读'}</a>`:'<small>全部课文已读完，可以在课程里复习。</small>'}
 </div></div>

 <div class="card step"><span class="num ${wordsTotal?'':'done'}">${wordsTotal?2:icon('check')}</span><div class="grow">
  <h3>单词：看日语想意思</h3><small>${wordsTotal?`到期复习 ${due} 个 · 新词 ${newAvail} 个`:'今天的单词已完成'}</small>
  ${wordsTotal?`<a class="btn primary wide" href="#study/today">开始 · ${wordsTotal} 张卡</a>`:`<a class="btn wide" href="#study/more">再学 10 个新词</a>`}
 </div></div>

 <div class="card step phrase"><span class="num">3</span><div class="grow">
  <h3>跟读一句</h3><small>先听日语，跟着读 3 遍，再看译文</small>
  ${phrase?`<p class="ja" lang="ja" style="font-size:18px;font-weight:600;margin:8px 0;line-height:1.9">${markJa(phrase.ja)}</p>
  <div class="trans"><p class="zh-sub">${esc(phrase.zh)}</p></div>
  <div class="between" style="margin-top:6px"><small>${phrase.c.id} · P${phrase.page}</small><div class="row">${playBtn(phrase.ja,'ja-JP','',phrase.id)}${starBtn(phrase.id)}<button class="icon-btn" data-act="newPhrase" aria-label="换一句">${icon('shuffle')}</button></div></div>`:''}
 </div></div>

 <h2>总进度</h2>
 <div class="list">
  <a class="item" href="#course"><div class="grow"><b>课文 ${readCount()} / ${totalSecs()} 小节</b>${bar(pct(readCount(),totalSecs()))}</div>${icon('next')}</a>
  <a class="item" href="#words"><div class="grow"><b>单词 已学 ${learned()} · 掌握 ${mastered()} / 805</b>${bar(pct(learned(),805))}</div>${icon('next')}</a>
 </div>`
}
let phraseSeed=null
function pickPhrase(random){
 const pool=[]
 db.chap.slice(13,22).forEach(c=>c.sections.forEach(s=>s.items.forEach((it,i)=>{if(it[0]==='pair'&&it[2].length<90&&it[1].length<80)pool.push({c,page:s.page,zh:it[1],ja:it[2],id:'s'+s.page+'_'+i})})))
 if(!pool.length)return null
 if(random||phraseSeed===null){
  if(random)phraseSeed=Math.floor(Math.random()*pool.length)
  else{const d=today();let h=0;for(const ch of d)h=(h*31+ch.charCodeAt(0))%997;phraseSeed=h%pool.length}
 }
 return pool[phraseSeed%pool.length]
}

/* ---------- 课程 ---------- */
function vCourse(){
 return `<div class="page-title"><h1>课程</h1><small>按顺序读，每次一小节。共 ${db.chap.length} 章 ${totalSecs()} 小节。</small></div>`+
 STAGES.map(st=>`<div class="stage"><h2>${st.name}</h2><small>${st.sub}</small></div><div class="list">`+
  db.chap.slice(st.from,st.to).map(c=>{
   const d=sectionsDone(c),n=c.sections.length,full=d===n
   return `<a class="item" href="#chap/${c.id}"><span class="badge ${full?'':'gray'}">${c.id}</span><div class="grow"><b class="ja" lang="ja">${esc(c.ja)}</b><small>${esc(c.name)}</small><div class="chapter-meta">${bar(pct(d,n))}<small>${full?'已读完':d+' / '+n+' 节'}</small></div></div>${full?`<span class="check">${icon('check')}</span>`:`<span class="chev">${icon('next')}</span>`}</a>`
  }).join('')+'</div>').join('')+
 `<h2>其他</h2><div class="list"><a class="item" href="#plan"><div class="grow"><b>20 周学习计划</b><small>教材附带的每周任务</small></div>${icon('next')}</a><a class="item" href="#refs"><div class="grow"><b>公开参考资料</b><small>40 项来源链接</small></div>${icon('next')}</a></div>`
}
function vChapter(id){
 const c=chaps[id];if(!c)return vCourse()
 const first=c.sections.find(s=>!state.read[id+':'+s.page])||c.sections[0]
 const d=sectionsDone(c)
 return head(c.id+' '+c.ja,'course')+`<p class="sub" style="margin:0 2px 8px">${esc(c.name)}</p>
 <a class="btn primary wide" href="#read/${id}/${first.page}">${d===0?'开始学习':d===c.sections.length?'从头复习':'続きから · '+esc(first.ja)}</a>
 <h2>小节</h2><div class="list">`+c.sections.map((s,i)=>{
  const r=state.read[id+':'+s.page]
  return `<a class="item" href="#read/${id}/${s.page}"><span class="num ${r?'done':''}">${r?icon('check'):i+1}</span><div class="grow"><b class="ja" lang="ja">${esc(s.ja)}</b><small>${esc(s.name)} · ${s.items.length} 段 · P${s.page}</small></div><span class="chev">${icon('next')}</span></a>`}).join('')+'</div>'
}

function renderItem(it,id){
 const [type,a,b]=it
 if(type==='img')return `<div class="figure"><img src="${esc(a)}" alt="教材图示" loading="lazy"></div>`
 if(type==='formula')return `<div class="formula">${esc(a).replace(/ {3,}/g,'\n')}</div>`
 if(type==='title')return `<div class="subhead ja" lang="ja">${esc(b)}<small>${esc(a)}</small></div>`
 if(type==='table')return `<div class="scroll"><table>${a.map((r,i)=>'<tr>'+r.map(x=>i?`<td>${esc(x)}</td>`:`<th>${esc(x)}</th>`).join('')+'</tr>').join('')}</table></div>`
 const [zl,zb]=splitLead(a),[jl,jb]=splitLead(b)
 const n=speech.push([b,'ja-JP',id])-1
 const jaP=`${jl?`<div class="lead-ja ja" lang="ja">${markJa(jl)}</div>`:''}<p class="ja" lang="ja">${markJa(jb)}</p>`
 const zhP=`<p class="zh-sub">${zl?'<b>'+markZh(zl)+'</b>。':''}${markZh(zb)}</p>`
 let inner
 if(state.mode==='listen')inner=`<div class="hide" data-act="reveal"><div class="cover">${icon('eye')}先听，听完再点开看原文</div><div hidden>${jaP}${zhP}</div></div>`
 else if(state.mode==='jaonly')inner=jaP+`<div class="hide small" data-act="reveal"><div class="cover">显示译文</div><div hidden>${zhP}</div></div>`
 else inner=jaP+`<div class="trans">${zhP}</div>`
 return `<div class="para" data-n="${n}">${inner}<div class="acts"><button class="icon-btn" data-act="play" data-n="${n}" aria-label="朗读日语">${icon('play')}</button>${starBtn(id)}</div></div>`
}
function vRead(id,page){
 const c=chaps[id];if(!c)return vCourse()
 const idx=Math.max(0,c.sections.findIndex(s=>s.page==page)),s=c.sections[idx]
 state.last=id+':'+s.page;save()
 const isLast=idx===c.sections.length-1
 main.classList.add('reader')
 return `<div class="rhead">${head(c.id+' · '+(idx+1)+'/'+c.sections.length,'chap/'+id)}
 <div class="seg">${MODES.map(([k,t])=>`<button class="${state.mode===k?'on':''}" data-act="mode" data-v="${k}">${t}</button>`).join('')}</div>
 <div class="playbar"><button class="btn primary small grow" data-act="playAll" id="playAll">${icon('play')}连续播放本节</button><button class="btn small ${state.pause?'on':''}" data-act="pause">跟读停顿 ${state.pause?'开':'关'}</button></div>
 <div class="progress-dots">${c.sections.map((x,i)=>`<i class="${i===idx?'cur':state.read[id+':'+x.page]?'read':''}"></i>`).join('')}</div></div>
 <div class="sec-title"><small class="ja" lang="ja">${esc(c.ja)} · 原书 P${s.page}</small><h1 class="ja" lang="ja">${esc(s.ja)}</h1><small>${esc(s.name)}</small></div>
 ${s.items.map((it,i)=>renderItem(it,'s'+s.page+'_'+i)).join('')}
 <div class="footer"><div>${idx>0?`<a class="btn back" href="#read/${id}/${c.sections[idx-1].page}" aria-label="上一节">${icon('back')}</a>`:''}
 <button class="btn primary" data-act="finish" data-id="${id}" data-p="${s.page}">${isLast?'读完本章 ✓':'读完，下一节'} </button></div></div>`
}

/* ---------- 单词 ---------- */
function termRow(t){
 const [id,,zh,ja,kana,en,ab,cn,jp,star,p]=t
 const open=openTerm===id,c=state.cards[id]
 return `<div class="term"><div class="t"><button class="grow" style="text-align:left" data-act="term" data-id="${id}">
  <span class="jw ja" lang="ja">${star?'<span class="star">★</span> ':''}${esc(ja)}</span> ${kana.replace(/\s/g,'')!==ja.replace(/\s/g,'')?`<span class="kana">${esc(kana)}</span>`:''}<br><span class="zh-sub">${esc(zh)}</span>${c?` <span class="badge ${c.step>=3?'':'gray'}" style="font-size:11px">${c.step>=3?'掌握':'学习中'}</span>`:''}</button>
  ${playBtn(kana.split('／')[0],'ja-JP','','t:'+id)}</div>
  ${open?`<div class="detail"><p class="ja" lang="ja">${esc(jp)}</p><div class="row" style="justify-content:flex-end;margin:-4px -8px 0">${playBtn(jp,'ja-JP','朗读日语说明','te:'+id)}</div><div class="trans"><p class="zh-sub">${esc(cn)}</p></div><div class="between"><span class="en">${esc(en)}</span>${playBtn(en.split('/')[0].trim(),'en-US')}</div>${ab&&ab!=='—'?`<p><b>${esc(ab)}</b></p>`:''}<div class="between"><small>${id} · ${esc(db.cats[t[1]-1][0])} · 原书 P${p}</small>${starBtn(id)}</div></div>`:''}</div>`
}
function searchTerms(q){
 const k=q.toLowerCase().replace(/\s/g,'')
 return db.terms.filter(t=>t.slice(0,9).join(' ').toLowerCase().replace(/\s/g,'').includes(k))
}
function vWords(){
 const due=dueList().length,left=Math.max(0,state.daily-newToday())
 return `<div class="page-title"><h1>单词</h1><small>805 个术语，按 20 个领域分组。★ 为优先词。</small></div>
 <input class="search" id="q" type="search" placeholder="搜中文、日语、假名、英文或缩写" value="${esc(wordQuery)}" autocomplete="off">
 <div id="wres">${wordsBody(due,left)}</div>`
}
function wordsBody(due,left){
 if(wordQuery.trim()){
  const r=searchTerms(wordQuery)
  return `<p class="sub" style="margin:10px 2px">${r.length} 个结果</p>`+(r.length?`<div class="list">${r.slice(0,60).map(termRow).join('')}</div>`:'<p class="empty">没有找到，换个写法试试</p>')
 }
 due??=dueList().length;left??=Math.max(0,state.daily-newToday())
 return `<div class="duo"><a class="card" href="#study/due"><small>到期复习</small><b>${due}</b><small>${due?'点击开始':'暂时没有'}</small></a><a class="card" href="#study/new"><small>今日新词</small><b>${Math.min(left,newPool().length)}</b><small>每天 ${state.daily} 个</small></a></div>
 <div class="list"><a class="item" href="#study/saved"><div class="grow"><b>练习收藏的词</b><small>${db.terms.filter(t=>state.saved[t[0]]).length} 个</small></div>${icon('next')}</a></div>
 <h2>按领域</h2><div class="cats">`+db.cats.map((c,i)=>{
  const ts=db.terms.filter(t=>t[1]===i+1),l=ts.filter(t=>state.cards[t[0]]).length
  return `<a class="cat" href="#cat/${i+1}"><span class="n">${String(i+1).padStart(2,'0')} · ${l}/${ts.length}</span><b class="ja" lang="ja">${esc(c[1])}</b><small style="font-size:12px">${esc(c[0])}</small>${bar(pct(l,ts.length))}</a>`}).join('')+'</div>'
}
function vCat(n){
 n=+n;const c=db.cats[n-1];if(!c)return vWords()
 let ts=db.terms.filter(t=>t[1]===n)
 const fresh=ts.filter(t=>!state.cards[t[0]]).length
 if(catStar)ts=ts.filter(t=>t[9])
 return head(String(n).padStart(2,'0')+' '+c[1],'words')+`<p class="ja" lang="ja" style="margin:0 2px">${esc(c[3])}</p><p class="note" style="margin:4px 2px 0">${esc(c[0])} · ${esc(c[2])}</p>
 <div class="row" style="margin:12px 0"><a class="btn primary grow" href="#study/cat${n}">${fresh?`学这一组 · 未学 ${fresh}`:'复习这一组'}</a></div>
 <div class="chips"><button class="${catStar?'':'on'}" data-act="catStar" data-v="0">全部 ${db.terms.filter(t=>t[1]===n).length}</button><button class="${catStar?'on':''}" data-act="catStar" data-v="1">★ 优先词</button></div>
 <div class="list">${ts.map(termRow).join('')}</div>`
}

/* 闪卡 */
function startSession(kind){
 let q=[],title='背单词'
 const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a}
 const left=Math.max(0,state.daily-newToday())
 if(kind==='today'){q=[...shuffle(dueList()).slice(0,60),...newPool().slice(0,left)];title='今日单词'}
 else if(kind==='due'){q=shuffle(dueList());title='到期复习'}
 else if(kind==='new'){q=newPool().slice(0,left||10);title='新词'}
 else if(kind==='more'){q=newPool().slice(0,10);title='加学新词'}
 else if(kind==='saved'){q=shuffle(db.terms.filter(t=>state.saved[t[0]]).map(t=>t[0]));title='收藏的词'}
 else if(kind.startsWith('cat')){const n=+kind.slice(3);const np=newPool(n);q=np.length?np.slice(0,10):shuffle(db.terms.filter(t=>t[1]===n).map(t=>t[0])).slice(0,15);title=db.cats[n-1][0]}
 session={kind,title,q,i:0,shown:false,ok:0,again:0,back:kind.startsWith('cat')?'cat/'+kind.slice(3):'words'}
}
function vStudy(){
 const s=session
 if(!s.q.length)return head(s.title,s.back)+`<div class="done-big">${icon('check')}<h1>没有要练的卡</h1><p class="sub">${s.kind==='saved'?'在单词或课文里点 ☆ 收藏后再来。':'今天的任务都完成了。'}</p><a class="btn wide" href="#words" style="margin-top:20px">返回单词</a></div>`
 if(s.i>=s.q.length)return head(s.title,s.back)+`<div class="done-big"><div class="num done" style="width:56px;height:56px;margin:auto">${icon('check')}</div><h1>这一组完成了</h1><p class="sub">记住 ${s.ok} 次 · 需要再看 ${s.again} 次</p><div class="row" style="margin-top:24px"><a class="btn grow" href="#today">回到今天</a><a class="btn primary grow" href="#study/more">再学 10 个</a></div></div>`
 const t=terms[s.q[s.i]],[id,cat,zh,ja,kana,en,ab,cn,jp,star,p]=t,c=state.cards[id]
 const next=c?INTERVALS[Math.min(c.step,INTERVALS.length-1)]:1
 return head(s.title+' · '+(s.i+1)+'/'+s.q.length,s.back)+`<div class="bar" style="margin:0 2px 12px"><i style="width:${pct(s.i,s.q.length)}%"></i></div>
 <div class="card fc"><div class="front"><small class="ja" lang="ja">${esc(db.cats[cat-1][1])}${c?'':' · <span class="badge">新词</span>'}</small><h1 class="ja" lang="ja">${star?'<span class="star">★</span> ':''}${esc(ja)}</h1>${playBtn(kana.split('／')[0],'ja-JP','听读音','t:'+id)}${s.shown?'':'<p class="sub">怎么读？什么意思？想好后点「看答案」</p>'}</div>
 ${s.shown?`<div class="back"><div class="kana-big ja" lang="ja">${esc(kana)}</div>
  <div class="detail"><p class="ja" lang="ja">${esc(jp)}</p><div class="row" style="justify-content:flex-end;margin:-4px -8px 0">${playBtn(jp,'ja-JP','朗读日语说明','te:'+id)}</div><div class="trans"><p class="zh-big">${esc(zh)}</p><p class="zh-sub">${esc(cn)}</p></div><div class="between"><span class="en">${esc(en)}</span>${playBtn(en.split('/')[0].trim(),'en-US')}</div>${ab&&ab!=='—'?`<p><b>${esc(ab)}</b></p>`:''}<div class="between"><small>${id} · 原书 P${p}</small>${starBtn(id)}</div></div></div>`:''}</div>
 ${s.shown?`<div class="grades"><button class="again" data-act="grade" data-v="0">不会<small>稍后再来</small></button><button data-act="grade" data-v="1">模糊<small>明天</small></button><button class="good" data-act="grade" data-v="2">记住了<small>${c?next+' 天后':'3 天后'}</small></button></div>`:`<button class="btn primary wide" data-act="show" style="margin-top:14px;min-height:56px">看答案</button>`}`
}
function grade(v){
 const s=session,id=s.q[s.i],c=state.cards[id]||{step:0,seen:0}
 const isNew=!state.cards[id]
 c.seen=(c.seen||0)+1
 if(v===0){c.step=0;c.due=Date.now()+10*60000;s.again++;s.q.splice(Math.min(s.q.length,s.i+4),0,id)}
 else if(v===1){c.due=Date.now()+DAY;s.ok++}
 else{c.due=Date.now()+(isNew?3:INTERVALS[Math.min(c.step,INTERVALS.length-1)])*DAY;c.step=Math.min(c.step+1,INTERVALS.length);s.ok++}
 state.cards[id]=c
 if(isNew)bump('n')
 bump('w');save()
 s.i++;s.shown=false
}

/* ---------- 我的 ---------- */
function vMe(){
 const savedTerms=db.terms.filter(t=>state.saved[t[0]]).length
 const savedSent=Object.keys(state.saved).filter(k=>state.saved[k]&&k.startsWith('s')).length
 const opt=(act,vals,cur,fmt=x=>x)=>`<div class="opts">${vals.map(v=>`<button class="${v===cur?'on':''}" data-act="${act}" data-v="${v}">${fmt(v)}</button>`).join('')}</div>`
 return `<div class="page-title"><h1>我的</h1></div>
 <div class="stats"><div class="stat"><b>${streak()}</b><small>连续天数</small></div><div class="stat"><b>${learned()}</b><small>已学单词</small></div><div class="stat"><b>${readCount()}</b><small>已读小节</small></div></div>
 <div class="list"><a class="item" href="#saved"><div class="grow"><b>我的收藏</b><small>单词 ${savedTerms} · 句子 ${savedSent}</small></div>${icon('next')}</a>
 <a class="item" href="#plan"><div class="grow"><b>20 周学习计划</b><small>教材附带的每周任务</small></div>${icon('next')}</a>
 <a class="item" href="#refs"><div class="grow"><b>公开参考资料</b><small>40 项</small></div>${icon('next')}</a></div>
 <h2>设置</h2><div class="list">
 <div class="setting"><div><b>朗读语速</b></div>${opt('rate',[.75,.9,1,1.15],state.rate,v=>v+'×')}</div>
 <div class="setting"><div><b>重点词注假名</b><br><small>课文中加粗词上方显示读音</small></div>${opt('furi',['1','0'],state.furi?'1':'0',v=>v==='1'?'开':'关')}</div>
 <div class="setting"><div><b>单词卡自动发音</b></div>${opt('auto',['1','0'],state.auto?'1':'0',v=>v==='1'?'开':'关')}</div>
 <div class="setting"><div><b>每天新词</b></div>${opt('daily',[5,10,20,30],state.daily)}</div>
 <div class="setting"><div><b>试听日语</b><br><small>音声：VOICEVOX:青山龍星</small></div>${playBtn('話す順序。','ja-JP','','s242_0')}</div></div>
 <div class="card"><p class="note"><b>没有声音？</b>日语音频是预先录好的文件，联网时点喇叭即可播放；调大媒体音量试试。英文发音仍使用系统语音。</p></div>
 <h2>数据</h2><div class="card"><p class="note">进度只存在这台手机的浏览器里。删除桌面图标或清除 Safari 网站数据会丢失，建议偶尔导出备份。</p>
 <div class="row" style="margin-top:12px"><button class="btn grow" data-act="export">导出备份</button><label class="btn grow">导入备份<input id="import" type="file" accept=".json,application/json" hidden></label></div>
 <button class="btn wide" data-act="reset" style="margin-top:10px;color:var(--accent)">清空全部进度</button></div>
 <p class="sub" style="margin:20px 2px">音声：VOICEVOX:青山龍星<br>《日本广岛美光 PE 入职准备教材》个人学习版。案例中的设备、批次、人物和数值都是教学设定，实际操作、变更和放行权限以入职培训为准。</p>`
}
function vSaved(){
 const ids=Object.keys(state.saved).filter(k=>state.saved[k])
 const ts=ids.filter(k=>terms[k]).map(k=>terms[k])
 const ss=ids.filter(k=>k.startsWith('s')).map(k=>{
  const [p,i]=k.slice(1).split('_'),c=db.chap.find(c=>c.sections.some(s=>s.page==p));if(!c)return ''
  const it=c.sections.find(s=>s.page==p).items[i];if(!it||it[0]!=='pair')return ''
  return `<div class="para"><a href="#read/${c.id}/${p}" class="sub">${c.id} ${esc(c.name)} · P${p} ›</a><p class="ja" lang="ja" style="margin-top:4px">${markJa(it[2])}</p><div class="trans"><p class="zh-sub">${esc(it[1])}</p></div><div class="acts">${playBtn(it[2],'ja-JP','',k)}${starBtn(k)}</div></div>`}).join('')
 return head('我的收藏','me')+(ts.length?`<div class="between"><h2>单词 ${ts.length}</h2><a class="btn small" href="#study/saved">练习</a></div><div class="list">${ts.map(termRow).join('')}</div>`:'')+
 (ss?`<h2>句子</h2>${ss}`:'')+(!ts.length&&!ss?'<p class="empty">在单词或课文里点 ☆ 就会收藏到这里。</p>':'')
}
const vPlan=()=>head('20 周学习计划','me')+`<p class="note" style="margin:0 2px 8px">教材原有的每周安排，可作为参考节奏。</p>`+db.weeks.map(([z,j],i)=>`<div class="card"><b>第 ${i+1} 周</b><div class="between"><p class="ja" lang="ja" style="flex:1;margin-top:4px">${esc(j.split('：').slice(1).join('：')||j)}</p>${playBtn(j,'ja-JP','','w:'+i)}</div><p class="zh-sub">${esc(z.split('：').slice(1).join('：')||z)}</p></div>`).join('')
const vRefs=()=>head('公开参考资料','me')+`<div class="list">${db.refs.map(([n,u,z,j])=>`<a class="item" href="${esc(u)}" target="_blank" rel="noopener"><div class="grow"><b style="color:var(--brand)">${esc(n)}</b><small>${esc(z.replace(/^中\s*/,''))}</small></div></a>`).join('')}</div>`

/* ---------- 朗读 ---------- */
let utter=null,queue=null,AUD={},playToken=0
const player=new Audio();player.preload='auto'
function cleanJa(t){return t.replace(/（[a-zA-Z][^）]*）|\[S[^\]]+\]/g,'').replace(/^(表現|回答例|質問|注意点|PE|設備担当|レビュー担当)\s+/,'').replace(/^[^。：]{1,9}：/,'').replaceAll('DRAM','ディーラム').replaceAll('NAND','ナンド').replaceAll('HBM','エイチビーエム').replace(/(\d)\s*nm/g,'$1ナノメートル')}
/* 预生成音频：段落按句分文件，词条读音与释义各一个 */
function filesFor(key){
 if(!key)return null
 if(/^s\d+_\d+$/.test(key)){const n=AUD[key];return n?Array.from({length:n},(_,k)=>`audio/s/${key}_${k}.m4a`):null}
 const [k,v]=key.split(':')
 if(k==='t')return [`audio/t/${v}.m4a`]
 if(k==='te')return [`audio/t/${v}e.m4a`]
 if(k==='w')return [`audio/w/${v}.m4a`]
 return null
}
function playFile(src,done,fail){
 const tok=++playToken
 player.onended=()=>{if(tok===playToken)done()}
 player.onerror=()=>{if(tok===playToken)fail()}
 player.src=src+'?v=vv1';player.playbackRate=state.rate;player.defaultPlaybackRate=state.rate
 const p=player.play();if(p&&p.catch)p.catch(err=>{if(tok===playToken&&err.name!=='AbortError')fail()})
}
function utterFor(text,lang){
 const u=new SpeechSynthesisUtterance(lang==='ja-JP'?cleanJa(text):text);u.lang=lang;u.rate=state.rate
 const v=speechSynthesis.getVoices().filter(v=>v.lang.replace('_','-')===lang);if(v.length)u.voice=v.find(x=>/enhanced|premium|Kyoko|O-ren|Samantha/i.test(x.name))||v[0]
 return u
}
function stopSpeech(){
 playToken++;try{player.pause()}catch{}
 if(queue){clearTimeout(queue.timer);const b=$('#playAll');if(b){b.innerHTML=icon('play')+'连续播放本节';b.classList.remove('stop')};queue=null}
 utter=null;try{speechSynthesis.cancel()}catch{}
 document.querySelectorAll('.playing,.speaking').forEach(e=>e.classList.remove('playing','speaking'))
}
function sysSpeak(text,lang,end){
 if(!('speechSynthesis' in window)){toast('没有可用的语音');return end()}
 const u=utterFor(text,lang);utter=u;u.onend=u.onerror=()=>{if(utter===u){utter=null;end()}};speechSynthesis.speak(u)
}
function speak(n,btn){
 const was=btn.classList.contains('playing');stopSpeech();if(was)return
 const [text,lang,key]=speech[n],files=filesFor(key)
 btn.classList.add('playing')
 const end=()=>btn.classList.remove('playing')
 if(!files)return sysSpeak(text,lang,end)
 let i=0
 const next=()=>{if(i>=files.length)return end();playFile(files[i++],()=>setTimeout(next,180),()=>{toast('音频加载失败，改用系统语音');sysSpeak(text,lang,end)})}
 next()
}
const sentences=t=>cleanJa(t).split(/(?<=[。？！])/).map(x=>x.trim()).filter(x=>x.replace(/[。、？！\s「」]/g,'').length)
function playAll(btn){
 if(queue){stopSpeech();return}
 stopSpeech()
 const paras=[...document.querySelectorAll('.para[data-n]')]
 const items=paras.flatMap(p=>{const [text,,key]=speech[+p.dataset.n],f=filesFor(key);return f?f.map(src=>({p,src})):sentences(text).map(t=>({p,t}))})
 if(!items.length)return
 queue={i:0,items,timer:0};btn.innerHTML=icon('stop')+'停止';btn.classList.add('stop')
 step()
}
function step(){
 const q=queue;if(!q)return
 const it=q.items[q.i]
 if(!it){stopSpeech();toast('本节播放完了');return}
 document.querySelectorAll('.speaking').forEach(e=>e!==it.p&&e.classList.remove('speaking'))
 if(!it.p.classList.contains('speaking')){it.p.classList.add('speaking');it.p.scrollIntoView({behavior:'smooth',block:'center'})}
 const after=ms=>{if(queue!==q)return;q.i++;q.timer=setTimeout(step,state.pause?Math.max(1200,ms):300)}
 if(it.src)playFile(it.src,()=>after((player.duration||2)*1000/state.rate*0.9+400),()=>{toast('音频加载失败');stopSpeech()})
 else sysSpeak(it.t,'ja-JP',()=>after(it.t.length*190/state.rate))
}

/* ---------- 查词浮层 ---------- */
function lookup(w){
 const id=dictForm[w.replace(/\s/g,'')],t=id&&terms[id],sh=$('#sheet')
 const sp=speech.length
 if(t){const [,cat,zh,ja,kana,en,ab,cn,jp,star,p]=t
  sh.innerHTML=`<div class="sheet-card"><div class="between"><div><div class="kana-big ja" lang="ja">${star?'<span class="star">★</span> ':''}${esc(ja)}</div><small class="ja" lang="ja">${esc(kana)}</small></div><div class="row">${playBtn(kana.split('／')[0],'ja-JP','','t:'+id)}${starBtn(id)}</div></div><p class="ja" lang="ja">${esc(jp)}</p><div class="trans"><p class="zh-sub"><b>${esc(zh)}</b>　${esc(cn)}</p></div><small>${esc(en)} · ${id} · P${p}</small><button class="btn wide" data-act="closeSheet" style="margin-top:12px">关闭</button></div>`}
 else sh.innerHTML=`<div class="sheet-card"><div class="between"><div class="kana-big ja" lang="ja">${esc(w)}</div>${playBtn(w)}</div><p class="sub">词典里没有单独收录这个词。</p><button class="btn wide" data-act="closeSheet" style="margin-top:12px">关闭</button></div>`
 sh.hidden=false
 const b=sh.querySelector('[data-act=play]');if(b)speak(+b.dataset.n,b)
}
function closeSheet(){$('#sheet').hidden=true;$('#sheet').innerHTML=''}

/* ---------- 路由 ---------- */
function route(){
 stopSpeech();speech=[];closeSheet();main.classList.remove('reader')
 const [tab='today',a,b]=(location.hash.slice(1)||'today').split('/')
 const group={today:'today',course:'course',chap:'course',read:'course',plan:'me',refs:'me',words:'words',cat:'words',study:'words',me:'me',saved:'me'}[tab]||'today'
 tabs.hidden=tab==='read'||tab==='study'
 tabs.innerHTML=[['today','今天'],['course','课程'],['words','单词'],['me','我的']].map(([k,t])=>`<a href="#${k}" class="${group===k?'on':''}">${icon(k)}${t}</a>`).join('')
 if(tab!=='cat')openTerm=null
 let html
 if(tab==='study'){if(!session||session.kind!==a)startSession(a||'today');html=vStudy()}
 else{session=null;html=({today:vToday,course:vCourse,chap:()=>vChapter(a),read:()=>vRead(a,b),words:vWords,cat:()=>vCat(a),me:vMe,saved:vSaved,plan:vPlan,refs:vRefs}[tab]||vToday)()}
 main.innerHTML=html
 window.scrollTo(0,0)
}
function rerender(keepScroll=true){const y=scrollY;speech=[];stopSpeech();
 const [tab,a]=(location.hash.slice(1)||'today').split('/')
 if(tab==='study'){main.innerHTML=vStudy();scrollTo(0,0);return}
 if(tab==='words'){$('#wres').innerHTML=wordsBody();return}
 route();if(keepScroll)scrollTo(0,y)}

document.addEventListener('click',e=>{
 if(e.target.id==='sheet')return closeSheet()
 const el=e.target.closest('[data-act]');if(!el)return
 const act=el.dataset.act,v=el.dataset.v
 if(act==='play')return speak(+el.dataset.n,el)
 if(act==='playAll')return playAll(el)
 if(act==='pause'){state.pause=!state.pause;save();el.textContent='跟读停顿 '+(state.pause?'开':'关');el.classList.toggle('on',state.pause);return}
 if(act==='auto'){state.auto=v==='1';save();return rerender()}
 if(act==='furi'){state.furi=v==='1';save();return rerender()}
 if(act==='lookup'){e.stopPropagation();return lookup(el.dataset.w)}
 if(act==='closeSheet'){return closeSheet()}
 if(act==='save'){const id=el.dataset.id;if(state.saved[id])delete state.saved[id];else state.saved[id]=1;save();el.classList.toggle('on',!!state.saved[id]);toast(state.saved[id]?'已收藏':'已取消收藏');return}
 if(act==='reveal'){el.querySelector('.cover')?.remove();el.querySelector('[hidden]')?.removeAttribute('hidden');el.removeAttribute('data-act');return}
 if(act==='term'){openTerm=openTerm===el.dataset.id?null:el.dataset.id;const box=el.closest('.term');box.outerHTML=termRow(terms[el.dataset.id]);return}
 if(act==='mode'){state.mode=v;save();return rerender()}
 if(act==='finish'){
  const id=el.dataset.id,p=+el.dataset.p,c=chaps[id],k=id+':'+p
  if(!state.read[k]){state.read[k]=1;bump('s')}
  const idx=c.sections.findIndex(s=>s.page===p)
  if(idx<c.sections.length-1){state.last=id+':'+c.sections[idx+1].page;save();location.hash='read/'+id+'/'+c.sections[idx+1].page}
  else{const nc=db.chap[db.chap.indexOf(c)+1];state.last=nc?nc.id+':'+nc.sections[0].page:null;save();toast('本章读完了 🎉');location.hash='chap/'+id}
  return
 }
 if(act==='show'){session.shown=true;rerender(false);return}
 if(act==='grade'){grade(+v);rerender(false);if(state.auto)main.querySelector('.fc .front [data-act=play]')?.click();return}
 if(act==='catStar'){catStar=v==='1';return rerender()}
 if(act==='newPhrase'){pickPhrase(true);return rerender()}
 if(act==='hideInstall'){state.hideInstall=true;save();return rerender()}
 if(act==='rate'){state.rate=+v;save();return rerender()}
 if(act==='daily'){state.daily=+v;save();return rerender()}
 if(act==='export'){
  const blob=new Blob([JSON.stringify(state)],{type:'application/json'}),a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download='晶圆研习-备份-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return
 }
 if(act==='reset'){if(confirm('确定清空全部学习进度和收藏？此操作无法撤销。')){const keep={rate:state.rate,daily:state.daily,mode:state.mode};localStorage.removeItem(KEY);state={...load(),...keep};save();location.hash='today';toast('已清空')}}
})
main.addEventListener('input',e=>{if(e.target.id==='q'){wordQuery=e.target.value;openTerm=null;speech=[];$('#wres').innerHTML=wordsBody()}})
main.addEventListener('change',async e=>{
 if(e.target.id!=='import'||!e.target.files.length)return
 try{
  const s=JSON.parse(await e.target.files[0].text())
  if(typeof s!=='object'||!s||typeof s.cards!=='object'||typeof s.read!=='object'||typeof s.saved!=='object')throw 0
  if(confirm('用这份备份覆盖当前进度？')){state={...load(),...s};save();location.hash='today';toast('已导入')}
 }catch{toast('这不是有效的备份文件')}
})
window.addEventListener('hashchange',route)

async function init(){
 try{
  const r=await fetch('./book.json');db=await r.json()
  terms=Object.fromEntries(db.terms.map(t=>[t[0],t]));chaps=Object.fromEntries(db.chap.map(c=>[c.id,c]))
  buildDict()
  fetch('./audio/index.json').then(r=>r.json()).then(j=>AUD=j).catch(()=>{})
  migrate()
  try{speechSynthesis.getVoices();speechSynthesis.onvoiceschanged=()=>{}}catch{}
  route()
 }catch(err){console.error(err);main.innerHTML='<div class="empty"><h1>教材没加载出来</h1><p>请联网后重试</p><button class="btn primary" onclick="location.reload()" style="margin-top:16px">重新加载</button></div>'}
 if('serviceWorker' in navigator){
  let reloaded=false;const had=!!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloaded){reloaded=true;location.reload()}})
  navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{})
 }
}
init()
