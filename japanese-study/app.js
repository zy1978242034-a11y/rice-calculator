'use strict'
/* 日和 · 《日语高频词组搭配与口语听说训练大全》定稿版
   data/book.json 内容，data/voice.json 录音位置，data/ruby.json 全文假名（打开「假名」时才读）。生成方法见 tools/。 */
const $=(q,e=document)=>e.querySelector(q),$$=(q,e=document)=>[...e.querySelectorAll(q)],V=$('#view')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const PATH=['M3 11L12 3 21 11V21H15V14H9V21H3Z','M12 6Q8 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21','M4 4H20V21H4ZM8 9H16M8 14H13','M3 11A9 9 0 1 1 5 18M3 4V11H10M12 7V13L15 15','M16 8A4 4 0 1 1 8 8A4 4 0 1 1 16 8M4 21A8 7 0 0 1 20 21','M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21','M3 9H7L13 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19','M4 14V12A8 8 0 0 1 20 12V14M4 14H7V20H4ZM17 14H20V20H17Z']
const icon=i=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${PATH[i]}"/></svg>`
const go=(s,to,c='')=>`<button class="${c}" data-go="${to}">${s}</button>`,act=(s,a,c='',x='')=>`<button class="${c}" data-act="${a}" ${x}>${s}</button>`
const meter=(v,m)=>`<progress value="${Math.min(v,m)}" max="${m||1}" aria-label="进度"></progress>`,mono=x=>`<span class="label">${esc(x)}</span>`
const art=`<svg aria-hidden="true" class="art" viewBox="0 0 440 250" preserveAspectRatio="xMaxYMax meet"><circle cx="306" cy="83" r="43" fill="#e8a27b"/><path d="M160 100h101m16 0h59m-49-11h129M195 110h113" stroke="#d5e0bf" opacity=".52"/><path fill="#739684" d="M0 240L145 150L180 156L244 102L267 105L320 150L365 134L440 166V250H0"/><path fill="#e7ebd8" d="M201 138L244 102L267 105L298 132L267 120L274 131L251 121L235 135L238 123Z"/><path fill="#456f5e" d="M0 240Q84 190 160 182T322 184L440 118V250H0"/><path d="M132 249Q187 196 280 194T440 177V250" fill="#285245"/><path fill="#12392e" d="M210 250Q318 207 440 204V250M367 222l20-48h-9l15-37 14 37h-9l20 48M408 224l16-36h-7l13-34 16 34v36"/><path d="M164 66l10 4 8-7m14-13 8 4 9-6" fill="none" stroke="#c3ceb4" stroke-width="2"/></svg>`
const date=n=>new Date((n||Date.now())+32400000).toISOString().slice(0,10)
let db,B,U,VO,R=null,E={},flow=[],groups=[],groupOf={},exOf={},zhOf={},partOf={}
let events={},stats={},days={},day=date(),route,quiz,search='',month=0,timer
let opt={s:20,q:10,rate:1,gap:.6,delay:4,repeat:3,kana:false,from:''}
function toast(m){$('#toast').textContent=m;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3600)}
function kv(key,val){return new Promise((ok,no)=>{if(!db)return ok();let t=db.transaction('kv',val===undefined?'readonly':'readwrite'),r=val===undefined?t.objectStore('kv').get(key):t.objectStore('kv').put(val,key);t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error)})}
const json=async u=>{let r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r.json()}

/* ---------- 启动 ---------- */
async function start(){
 try{db=await new Promise((ok,no)=>{let r=indexedDB.open('hiyori-study-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}catch{toast('浏览器不允许保存数据，学习记录不会留下')}
 try{[B,VO]=await Promise.all([json('./data/book.json'),json('./data/voice.json')])}
 catch{V.innerHTML='<div class="panel"><h2>没能打开素材书</h2><p>请联网后重试。</p>'+act('重新加载','reload','primary')+'</div>';return}
 events=await kv('events')||{};Object.assign(opt,await kv('config'));if(!(opt.gap in GAPS))opt.gap=.6;cloud=await kv('cloud')
 index();recalc();render();sync();if(opt.kana)loadKana()
}
function index(){
 U=B.units
 for(let [u,x] of Object.entries(U)){x.id=u;for(let e of x.es||[]){e.u=u;E[e.id]=e}}
 for(let p of B.parts)for(let s of p.secs)for(let u of s.u){partOf[u]=[p,s];if(U[u].es)groupUnit(u)}
 for(let g of groups)for(let i of g.rows)groupOf[i]=g
 flow=groups.flatMap(g=>g.rows).filter(i=>!E[i].c)
 for(let x of Object.values(U))for(let q of x.q||[])if(typeof q[5]==='string'&&q[5])(exOf[q[5]]??=[]).push(q)
 for(let [,z,i] of B.zh)(zhOf[i]??=[]).push(z)
 for(let e of Object.values(E))e.key=norm([plain(e.t),e.k,e.z,...e.e.flatMap(x=>[plain(x[1]),x[2]]),...(zhOf[e.id]||[]),e.w?.[0],e.w?.[1]].join(' '))
}
function groupUnit(u){
 let x=U[u],es=x.es.map(e=>e.id),cut=[]
 if(x.sub)cut=x.sub.map(([n,t,i],k)=>[t,es.slice(i,x.sub[k+1]?.[2])])
 else{let n=es.length<=8?1:Math.ceil(es.length/6),m=Math.ceil(es.length/n);for(let i=0;i<n;i++)cut.push([n>1?`第 ${i+1} 组`:'',es.slice(i*m,i*m+m)])}
 cut.filter(c=>c[1].length).forEach(([t,rows],k)=>groups.push({u,t,k,rows}))
}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s～〜、。]+/g,'')
const plain=s=>s.replace(/\[([^|\]]*)\|[^\]]*\]/g,'$1').replace(/\*/g,'').trim()
const cid=i=>E[i]?.c||i

/* ---------- 学习记录 ---------- */
function recalc(){
 days={};stats={};day=date()
 for(let e of Object.values(events).sort((a,b)=>a.at-b.at)){
 let {at,type,v}=e,id=cid(B.old[e.id]||e.id),st=stats[id]??={},d=date(at)
 if(type==='star'||type==='note'){st[type]=v;continue}
 let h=days[d]??={s:0,g:0,q:0,test:0,ok:0,rev:0,sec:0}
 if(type==='time'){h.sec+=v;continue}
 if(type==='quiz'||type==='test'){h[type==='test'?'test':'q']++;if(v)h.ok++;st.wrong=!v;if(!v&&st.seen)st.due=at;continue}
 if(type!=='rate')continue
 if(!st.seen){h[e.id[0]==='G'?'g':'s']++;st.seen=d}else h.rev++
 st.level=v;st.stage=v===0?0:v===1?1:Math.min(6,(st.stage||0)+v-1)
 st.due=v===0?at+600000:Date.parse(d+'T00:00:00+09:00')+[0,1,3,7,14,30,60][st.stage]*86400000
 st.wrong=v<2
 }}
function save(){kv('events',events).catch(()=>toast('保存失败，请导出备份'));schedule()}
const uuid=()=>crypto.randomUUID?.()||'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16))
function log(type,id,v){events[uuid()]={at:Date.now(),type,id:cid(id),v};recalc();save()}
const st=i=>stats[cid(i)]||{},seen=i=>!!st(i).seen,due=()=>flow.filter(i=>st(i).due<=Date.now()).sort((a,b)=>st(a).due-st(b).due)
const uniq=l=>[...new Set(l.map(cid))]
function nextGroup(){let i=Math.max(0,groups.findIndex(g=>g.u===opt.from));for(let k=0;k<groups.length;k++){let g=groups[(i+k)%groups.length];if(g.rows.some(r=>!seen(r)))return g}}
const unitOf=u=>uniq(U[u].es?.map(e=>e.id)||[])
const cnt=l=>l.filter(seen).length

/* ---------- 句子显示 ---------- */
let items=[]                                   // 当前页可播放的句子 {k 录音键, t 原文}
const reg=o=>items.push(o)-1
function J(s){                                 // *粗体* 和 [漢字|かな] → HTML；打开假名时用全文注音
 let t='',b=[],r=[],on=false
 for(let i=0;i<s.length;i++){let c=s[i]
 if(c==='*')on=!on
 else if(c==='['){let m=s.indexOf('|',i),z=s.indexOf(']',i),w=s.slice(i+1,m);r.push([t.length,t.length+w.length,s.slice(m+1,z)]);for(let x of w){t+=x;b.push(on)}i=z}
 else{t+=c;b.push(on)}}
 let lead=t.length-t.trimStart().length,k=opt.kana&&R?.[t.trim()]
 if(k)r=k.split(';').map(x=>{let [i,j,y]=x.split(',');return[+i+lead,+j+lead,y]})
 let h='',cur=false
 for(let i=0;i<t.length;){let q=r.find(x=>x[0]===i),j=q?q[1]:i+1
 if(b[i]!==cur){h+=b[i]?'<b>':'</b>';cur=b[i]}
 h+=q?`<ruby>${esc(t.slice(i,j))}<rt>${esc(q[2])}</rt></ruby>`:esc(t[i]);i=j}
 return h+(cur?'</b>':'')
}
const has=k=>!!VO.i[k]
const playBtn=(k,t)=>`<button class="play" data-p="${reg({k,t})}" aria-label="播放 ${esc(plain(t))}">${icon(6)}</button>`
function S(j,cn,{tag='',b=false,cls='',k}={}){   // 一句：标签、喇叭、日文、中文
 k??=plain(j)+(b?'@B':'');let i=reg({k,t:j})
 return `<div class="s ${cls}${has(k)?'':' nov'}" data-i="${i}" data-k="${esc(k)}">${tag?`<span class="tag${tag==='敬'?' k':''}">${tag}</span>`:''}<button class="play" data-p="${i}" aria-label="播放">${icon(6)}</button><div class="tx"><p lang="ja">${J(j)}</p>${cn?`<p class="cn">${esc(cn)}</p>`:''}</div></div>`
}
const wkey=(w,k)=>plain(w)+'|'+(k||'')
function pitch(kana,acc){                      // 读音加高低线
 let m=kana.match(/[ぁ-んァ-ヶー][ゃゅょぁぃぅぇぉャュョァィゥェォ]?/g),n='⓪①②③④⑤⑥⑦⑧⑨⑩'.indexOf((acc||'')[0])
 if(!m||n<0||/[／＋]/.test(acc)||/[／]/.test(kana))return esc(kana)
 return m.map((x,i)=>`<i class="${n&&i===n-1?'d':(n===1?i===0:i>0&&(!n||i<n))?'h':''}">${x}</i>`).join('')
}
const word=(w,k,a,p)=>`<span lang="ja">${esc(w)}</span> <span class="pit" lang="ja">${pitch(k||w,a)}</span> <span class="rust">${esc(a)}</span> <span>${esc(p)}</span>`
function tools(extra=''){
 return `<div class="bar">${act('▶ 连播','playAll')}${act('跟读','shadow')}${extra}${act('遮日文','hidej',opt.hidej?'act':'')}${act('遮中文','hidec',opt.hidec?'act':'')}${act('假名','kana',opt.kana?'act':'')}</div>`
}
const wrap=h=>`<div data-list class="${opt.hidej?'hidej ':''}${opt.hidec?'hidec':''}">${h}</div>`
function entry(id,n){
 let e=E[id],w=e.w,no=n||id.slice(-2),adv='pat' in e,k=adv?wkey(e.t,w[1]):plain(e.t),s=st(id)
 let see=(e.see||[]).map(l=>'L'+String(l).padStart(3,'0')).concat(e.c?[E[e.c].u]:[])
 return `<article class="entry" id="e${id}"><div class="hd"><span class="no">${no}</span><div class="grow s" style="padding:0 6px;margin:0" data-i="${items.length}" data-k="${esc(k)}"><div class="tx"><h3 lang="ja">${J(e.t)}</h3></div>${playBtn(k,e.t)}</div>${act(s.star?'★':'☆','star','star',`data-id="${id}" aria-label="收藏"`)}</div>
 <p class="gl">${esc(e.z)}</p>${w?`<div class="kw">${adv?`<span class="pit" lang="ja">${pitch(w[1]||w[0],w[2])}</span><span class="rust">${esc(w[2])}</span><span>${esc(w[3])}</span><span>常说 <span lang="ja">${esc(e.pat)}</span></span>${playBtn(plain(e.pat),e.pat)}`:word(...w)}</div>`:''}
 ${e.e.map(x=>S(x[1],x[2],{tag:x[0]})).join('')}
 <div class="row">${s.seen?`<small>${['不会','模糊','掌握','熟练'][s.level]} · ${s.due<=Date.now()?'该复习了':'下次 '+date(s.due).slice(5).replace('-','/')}</small>`:''}${see.map(u=>go('另见 '+name(u),'unit/'+u,'link')).join('')}${go('详情 ›','card/'+id,'link')}</div></article>`
}
const name=u=>u[0]==='N'?`「${U[u].t}」`:u[0]==='L'?'第 '+ +u.slice(1)+' 课':'练习 '+ +u.slice(1)
const item=(sym,title,desc,to,right='',m='')=>go(`<span class="sym">${sym}</span><span class="grow"><strong>${title}</strong><small>${esc(desc)}</small>${m}</span><span class="num">${right}　›</span>`,to,'item')
const jt=t=>/[ぁ-んァ-ヶ・]/.test(t)?`<span class="jpt" lang="ja">${J(t)}</span>`:`<span>${esc(t)}</span>`   // 课名有中文也有日文
const tile=i=>item(st(i).star?'★':seen(i)?'✓':E[i].u[0]==='N'?'名':'課',jt(E[i].t),E[i].z,'card/'+i,name(E[i].u))
const back=()=>act('‹ 返回','back','flat')

/* ---------- 路由 ---------- */
function to(x){if(location.hash==='#'+x)render();else location.hash=x}
window.onhashchange=()=>B&&render()
function render(top=true){
 if(day!==date())recalc()
 route=location.hash.slice(1)||'home';items=[]
 let [r,a,b]=route.split('/');if(r!=='quiz')quiz=null
 let tab={home:'home',book:'book',unit:'book',study:'book',card:'book',ex:'book',guide:'book',index:'book',listen:'listen',practice:'practice',quiz:'practice',list:'practice',me:'me'}[r]
 $('nav').innerHTML=[['home','今日',0],['book','素材书',1],['listen','随身听',7],['practice','复习',3],['me','我的',4]].map(([k,t,i])=>go(icon(i)+t,k==='book'?'book/'+(opt.part||2):k,k===tab?'chosen':'')).join('')
 document.body.className=(opt.dark?'dark ':'')+(opt.big?'big':'')
 let f={home,book,unit,study,card,ex:exPage,guide,index:indexPage,search:find,listen,practice,quiz:question,list,me}
 V.innerHTML=(Object.hasOwn(f,r)?f[r]:home)(a,b)||home()
 if(top)scrollTo(0,0);mark()
 if(r==='search'){let q=$('#query');q.oninput=()=>{search=q.value;results()};if(!search)q.focus();results()}
 if(r==='listen')setup()
 if(['unit','study','card','ex'].includes(r))[...new Set(items.map(x=>VO.i[x.k]?.[0]).filter(x=>x!==undefined))].slice(0,3).forEach(f=>chunk(f).catch(()=>{}))
 if(r==='quiz'&&quiz&&!quiz.show&&(quiz.kind==='listen'||quiz.kind==='delay')){let q=quiz,n=q.i
 if(q.kind==='listen')play([q.a])
 else setTimeout(()=>{if(quiz===q&&q.i===n&&!q.show)play([q.a])},opt.delay*1000)}
}

/* ---------- 今日 ---------- */
function home(){
 let t=days[day]||{s:0,q:0,sec:0},g=nextGroup(),pct=Math.round(100*(Math.min(t.s,opt.s)+Math.min(t.q,opt.q))/(opt.s+opt.q)),n=due().length
 let next=g?'study/'+g.rows[0]:'practice',main=t.s<opt.s&&g?next:t.q<opt.q?'quiz/cn':next
 return `<div class="hero">${art}<div class="sub">${day.replaceAll('-',' . ')}　日々の学び</div><h1>${pct>=100?'今日达标':pct?'接着学吧':'今日の学習'}</h1><div>今日进度　${pct}%　·　${Math.floor((t.sec||0)/60)} 分钟</div>${go((pct>=100?'继续加练':pct?'继续学习':'开始学习')+' →',main)}</div>
 <div class="columns"><section><h2>今天的安排</h2>
 ${item('素','搭配与表达',g?`${name(g.u)}${g.u[0]==='L'?'　'+U[g.u].t:''}${g.t?'　'+g.t:''}`:'全书已学完',next,t.s+' / '+opt.s,meter(t.s,opt.s))}
 ${item('訳','看中文说日语','用书上的情境题，先开口再核对','quiz/cn',t.q+' / '+opt.q,meter(t.q,opt.q))}
 ${item('復',n?'到期复习':'暂无到期项目','按 1、3、7、14、30、60 天安排','practice',n)}</section>
 <section><h2>全书进度</h2>${B.parts.slice(0,-1).map(p=>{let l=uniq(p.secs.flatMap(s=>s.u.flatMap(unitOf))).filter(i=>partOf[E[i].u][0]===p);return go(`<span class="grow"><strong>${p.s}</strong>${meter(cnt(l),l.length)}</span><span class="num">${cnt(l)} / ${l.length}　›</span>`,'book/'+p.n,'item')}).join('')}</section></div>
 <p class="sub">想先学某个主题，进到那一课，点「从这里按顺序学」。</p>`
}

/* ---------- 目录 ---------- */
function book(a){
 let p=B.parts.find(p=>p.n==a)||B.parts[0];if(opt.part!==p.n){opt.part=p.n;kv('config',opt)}
 let h=`<div class="chips">${B.parts.map(x=>go(x.s,'book/'+x.n,x===p?'primary':'')).join('')}</div><h1>${p.t}</h1>${p.z?`<p class="sub">${p.z}</p>`:''}<div class="row">${go('使用说明与音调','guide','chip')}${go('五十音索引','index/kana','chip')}${go('中文情境索引','index/zh','chip')}</div>`
 for(let s of p.secs){
 h+=`<h2>${s.t}</h2>`;let N=s.u.filter(u=>u[0]==='N')
 if(N.length)h+=`<div class="nouns">${N.map(u=>{let l=unitOf(u),c=cnt(l);return go(`<span lang="ja">${U[u].t}</span><small>${c}/${l.length}</small>`,'unit/'+u,c===l.length?'done':'')}).join('')}</div>`
 for(let u of s.u.filter(u=>u[0]!=='N')){let x=U[u],l=unitOf(u)
 h+=u[0]==='X'?item(+u.slice(1),xt(x),(+u.slice(1)>4?x.t+' · ':'')+x.q.length+' 题','unit/'+u):item(+u.slice(1),jt(x.t),x.intro||x.note||'','unit/'+u,cnt(l)+'/'+l.length,meter(cnt(l),l.length))}
 }return h
}

/* ---------- 课、名词 ---------- */
const xt=x=>+x.id.slice(1)>4?x.sec:x.t                       // 混合练习 5 以后的书名都一样，用主题名区分
const box=l=>l.map(([t,z])=>`<div class="note"><b lang="ja">${esc(t)}</b>${esc(z)}</div>`).join('')
function dialog(d,z,id){
 return `<div data-list class="panel" id="${id}">${d.map(x=>S(x[1],x[2],{tag:x[0],b:x[0]!=='A'})).join('')}${z?`<p class="cn sub">${esc(z)}</p>`:''}<div class="row">${act('▶ 连播','playAll')}${act('我说 A','role','','data-r="A"')}${act('我说 B','role','','data-r="B"')}</div></div>`
}
function around(u){let l=B.parts.flatMap(p=>p.secs.flatMap(s=>s.u)),i=l.indexOf(u);return `<div class="between" style="margin-top:22px">${i?go('‹ '+name(l[i-1]),'unit/'+l[i-1],'link'):'<span></span>'}${go('目录','book/'+partOf[u][0].n)}${l[i+1]?go(name(l[i+1])+' ›','unit/'+l[i+1],'link'):'<span></span>'}</div>`}
function unit(u){
 let x=U[u];if(!x)return
 let [p,s]=partOf[u],h=`<div class="between">${back()}<small>${s.t}　书 p.${x.p}</small></div>`
 if(u[0]==='X')return h+`<h1>${xt(x)}</h1><p class="sub">${esc(x.intro)}先出声，再点开对答案。</p><div class="panel">${x.q.map(q=>Q(q,u)).join('')}</div>`+around(u)
 let l=unitOf(u),c=cnt(l),g=groups.find(g=>g.u===u&&g.rows.some(r=>!seen(r)))
 if(u[0]==='N')h+=`<h1 lang="ja">${x.t} ${playBtn(wkey(x.t,x.k),x.t)}</h1><p class="kw"><span class="pit" lang="ja" style="font-size:1.15em">${pitch(x.k||x.t,x.a)}</span><span class="rust">${x.a}</span><span>${x.pos}</span><span>${x.es.length} 条搭配</span></p><div class="note">${esc(x.note)}</div>`
 else h+=`${mono(name(u))}<h1>${jt(x.t)}</h1>${x.intro?`<p>${esc(x.intro)}</p>`:''}${x.note?`<div class="note">${esc(x.note)}</div>`:''}${x.rev?`<div class="row"><small>先复习</small>${x.rev.map(n=>{let v='L'+String(n).padStart(3,'0');return go(name(v)+' '+U[v].t,'unit/'+v,'link')}).join('')}</div>`:''}`
 h+=`<div class="row">${go((g?(c?'接着学':'分组学习'):'重学一遍')+` ${c}/${l.length}`,'study/'+(g||groups.find(g=>g.u===u)).rows[0],'primary')}${x.q?go(`情境练习 ${x.q.length} 题`,'ex/'+u):x.mix?go('本组混合口答',`unit/X${String(B.parts.at(-1).secs[1].u.find(v=>U[v].p===x.mix)||'X05').slice(1)}`):''}${opt.from===u?'<small>已设为学习起点</small>':act('从这里按顺序学','from','',`data-u="${u}"`)}</div>`
 if(x.words)h+=`<h2>重点单词</h2><div class="panel" data-list>${x.words.map(([w,k,a,pos,z])=>`<div class="w">${playBtn(wkey(w,k),w)}<div><strong lang="ja">${w}</strong>　<span class="kw" style="display:inline"><span class="pit" lang="ja">${pitch(k||w,a)}</span> <span class="rust">${a}</span> ${pos}</span><p>${esc(z)}</p></div></div>`).join('')}</div>`
 let body='',sub=Object.fromEntries((x.sub||[]).map(z=>[z[2],z]))
 x.es.forEach((e,i)=>{if(sub[i])body+=`<h2>${sub[i][0]}　${sub[i][1]}</h2>`;body+=entry(e.id)})
 h+=tools()+wrap(body)
 if(x.merged)h+=`<details><summary>放在名词页的 ${x.merged.length} 条</summary><p class="sub">释义和例句跟同一名词的其他说法放在一起。</p>${x.merged.map(([n,i])=>go(`<span class="no">${n}</span> ${jt(E[i].t)}　<small style="display:inline">${esc(E[i].z)}</small>`,'card/'+i,'idx')).join('')}</details>`
 if(x.diff)h+='<h2>辨析</h2>'+box(x.diff)
 if(x.duo)h+='<h2>两句会话</h2>'+dialog(x.duo.d,x.duo.z,'duo')
 if(x.ra)h+=`<h2>朗读 A　<span lang="ja">${x.ra.t}</span></h2><div class="panel" data-list>${sents(x.ra.j).map(t=>S(t)).join('')}<p class="sub">${esc(x.ra.z)}</p><div class="row">${act('▶ 连播','playAll')}${act('跟读','shadow')}</div></div><h2>朗读 B　<span lang="ja">${x.rb.t}</span></h2>${dialog(x.rb.d,x.rb.z,'rb')}<h2>听辨</h2>${box(x.listen)}`
 if(x.talk)h+=`<h2>会话　${x.talk.t}</h2><small>${x.talk.s}　书 p.${x.talk.p}</small>${dialog(x.talk.d,'','talk')}${box(x.talk.note)}<h2>先遮住例句，开口答</h2><div class="panel">${x.drill.map(([q,a,c,z],i)=>`<div class="q"><button class="ask" data-act="ask"><span class="n">${i+1}</span><span class="grow">${esc(q)}</span></button><div class="ans" hidden>${S(a)}${c?'<small class="rust">较随意的说法</small>'+S(c):''}${z?`<p class="sub">${esc(z)}</p>`:''}</div></div>`).join('')}</div>`
 if(x.q)h+=go(`情境练习 ${x.q.length} 题 →`,'ex/'+u,'primary wide')
 if(x.next)h+=`<div class="row"><small>接着学</small>${x.next.map(n=>{let v='L'+String(n).padStart(3,'0');return go(name(v)+' '+U[v].t,'unit/'+v,'link')}).join('')}</div>`
 return h+around(u)
}
const sents=t=>t.match(/[^。？！]+[。？！]*[」』]*/g)
const SECT={A:'A　根据意思说出搭配',B:'B　整句翻译',C:'C　情景输出',D:'D　其余搭配，整句说'}
function Q(q,u){                                // 一道题：点开看答案，自己判对错
 let x=u[0]==='X',[n,tag,z,s,a,id]=x?[q[0],'',q[2],'',q[3],'']:q
 let ans=x?S(a)+`<p class="sub">${esc(q[4])}</p>${q[5].map(l=>'L'+String(l).padStart(3,'0')).map(v=>go(name(v)+' '+U[v].t,'unit/'+v,'link')).join('')}`:(s==='A'?S(E[id].t,'',{k:tk(E[id]).k}):'')+S(a)+(id&&s!=='A'?go(jt(E[id].t)+' ›','card/'+id,'link'):'')
 return `<div class="q">${x&&q[1]?S(q[1],'',{b:true}):''}<button class="ask" data-act="ask"><span class="n">${n}</span>${tag?`<span class="tag${tag==='敬'?' k':''}">${tag}</span>`:''}<span class="grow">${esc(z)}</span></button><div class="ans" hidden>${ans}<div class="mark">${act('没说对','judge','',`data-v="0" data-id="${id||u+'-00'}"`)}${act('说对了','judge','primary',`data-v="1" data-id="${id||u+'-00'}"`)}</div></div></div>`
}
function exPage(u){
 let x=U[u];if(!x?.q)return
 let h=`<div class="between">${back()}<small>书 p.${x.qp}，答案 p.${x.qa}</small></div><h1>${u[0]==='N'?`<span lang="ja">${x.t}</span>`:jt(x.t)}：看中文说日语</h1><p class="sub">先出声说，再点题目看答案。答案不唯一，重点对助词、动词和语气。标「口」用朋友间的说法，标「敬」用职场敬体。</p>`,s0=''
 h+=x.q.map(q=>{let t=q[3]!==s0&&SECT[q[3]]?`<h3>${SECT[s0=q[3]]}</h3>`:'';return t+Q(q,u)}).join('')
 return h+`<div class="row" style="margin-top:16px">${go('一题一题练','quiz/ex/'+u)}${go('回到'+name(u),'unit/'+u,'primary')}</div>`
}

/* ---------- 分组学习 ---------- */
function study(id){
 let g=groupOf[id];if(!g)return
 let x=U[g.u],i=groups.indexOf(g),L=g.rows
 return `<div class="between">${back()}${go(name(g.u)+(g.u[0]==='L'?' '+x.t:''),'unit/'+g.u,'link')}</div>${mono(L.length+' 条')}<h1>${g.u[0]==='N'?`<span lang="ja">${x.t}</span>　${g.t}`:g.t?g.t:jt(x.t)}</h1>${g.k===0&&x.note?`<div class="note">${esc(x.note)}</div>`:''}
 ${tools(act('循环','loop'))}${wrap(L.map(r=>entry(r)).join(''))}
 <h2>整组回忆</h2><p class="sub">不看上面，把提示说成日语，再点开核对。每条单独打分，没打分的按最下面的整组评分记。</p>
 <div class="panel">${L.map((r,k)=>{let e=E[r],y=e.e[e.e.length-1];return `<div class="q" data-row="${r}"><button class="ask" data-act="ask"><span class="n">${k+1}</span><span class="grow">${esc(e.z)}<small>${esc(y[2])}</small></span></button><div class="ans" hidden>${S(e.t,'',{k:tk(e).k})}${S(y[1])}<div class="mark">${['不会','模糊','掌握'].map((s,v)=>act(s,'rate1',v>1?'primary':'',`data-v="${v}" data-id="${r}"`)).join('')}</div></div></div>`}).join('')}</div>
 <h3>这组能独立说出来吗？</h3><div class="grid">${['不会','模糊','掌握','熟练'].map((s,v)=>act(s,'finish',v>1?'primary':'',`data-v="${v}" data-id="${id}"`)).join('')}</div>
 <div class="between">${i?go('‹ 上一组','study/'+groups[i-1].rows[0],'link'):'<span></span>'}${groups[i+1]?go('下一组 ›','study/'+groups[i+1].rows[0],'link'):''}</div>`
}
function finish(id,v){
 let g=groupOf[id],old=days[day]?.s||0,rows=uniq(g.rows).filter(r=>!rated.has(r)),fresh=rows.filter(r=>!seen(r))
 for(let r of rated.size?rows:fresh.length?fresh:rows)log('rate',r,v)
 rated.clear();stop()
 let t=days[day]?.s||0,n=nextGroup()
 if(!n||old<opt.s&&t>=opt.s||n.u!==g.u){
 let x=U[g.u];V.innerHTML=`<section class="panel"><h1>${n?.u!==g.u?name(g.u)+' 学完了':'今天的量学完了'}</h1><p>今天已学 ${t} 条，目标 ${opt.s} 条。</p><div class="row">${x.q?go('做情境练习','ex/'+g.u,'primary'):''}${x.ra||x.talk?go('会话与朗读','unit/'+g.u):''}${n?go('下一组：'+name(n.u),'study/'+n.rows[0]):''}${go('回到今日','home')}</div></section>`;scrollTo(0,0)
 }else to('study/'+n.rows[0])
}
const rated=new Set()
function card(id){
 let e=E[id];if(!e)return
 let i=cid(id),k=flow.indexOf(i),x=exOf[i]||[],z=zhOf[id]||zhOf[i]||[],twin=Object.values(E).filter(y=>y!==e&&cid(y.id)===i)
 return `<div class="between">${back()}${go(name(e.u)+(e.u[0]==='L'?' '+U[e.u].t:''),'unit/'+e.u,'link')}</div>${tools()}${wrap(entry(id))}<small>书 p.${e.p}${e.k?`　读作 <span lang="ja">${e.k}</span>`:''}</small>
 ${z.length?`<p class="sub">中文情境：${z.map(esc).join('／')}</p>`:''}${x.length?'<h2>情境题</h2><div class="panel">'+x.map(q=>Q(q,e.u)).join('')+'</div>':''}
 ${twin.length?'<h2>另一处的例句</h2>'+wrap(twin.map(y=>y.e.map(s=>S(s[1],s[2],{tag:s[0]})).join('')).join('')):''}
 <h3>${seen(id)?'重新评估':'能独立说出来吗？'}</h3><div class="grid">${['不会','模糊','掌握','熟练'].map((s,v)=>act(s,'rate',v>1?'primary':'',`data-v="${v}" data-id="${id}"`)).join('')}</div>
 <details><summary>我的笔记</summary><textarea rows="4" data-note="${id}" aria-label="笔记">${esc(st(id).note)}</textarea></details>
 <div class="between">${k>0?go('‹ 上一条','card/'+flow[k-1],'link'):'<span></span>'}${k>=0&&flow[k+1]?go('下一条 ›','card/'+flow[k+1],'link'):''}</div>`
}

/* ---------- 查询与索引 ---------- */
function find(){return `${back()}<h1>查询</h1><input type="search" id="query" placeholder="中文意思、日语、假名都行" value="${esc(search)}" autocomplete="off"><div class="row" style="margin:12px 0">${['突然有事','撞期','跟读','歩留まり','すり合わせ','気が'].map(w=>act(w,'word','chip')).join('')}</div><div id="results"></div>`}
function results(limit=40){
 let box=$('#results'),T=search.trim().split(/\s+/).map(norm).filter(Boolean);if(!box)return
 if(!T.length){box.innerHTML=`<p class="sub">不知道日语怎么说时，直接输入中文情境。也可以翻索引。</p><div class="row">${go('五十音索引','index/kana')}${go('中文情境索引','index/zh')}</div>`;return}
 let hit=s=>T.every(t=>s.includes(t)),sc=new Map()
 for(let i of flow){let e=E[i],t=norm(plain(e.t)),k=norm(e.k||''),z=(zhOf[i]||[]).map(norm).concat(norm(e.z))
 if(!hit(e.key))continue
 sc.set(i,t===T[0]||k===T[0]||z.includes(T[0])?5:t.startsWith(T[0])||k.startsWith(T[0])?4:hit(t)||hit(k)?3:z.some(hit)?2:0)}
 let l=[...sc].sort((a,b)=>b[1]-a[1]).map(x=>x[0]),us=Object.values(U).filter(x=>x.id[0]!=='X'&&(hit(norm(x.t))||hit(norm(x.k||''))||x.words?.some(w=>hit(norm(w[0]))||hit(norm(w[1])))))
 items=[]
 box.innerHTML=mono(l.length+' 条搭配'+(us.length?' · '+us.length+' 个单元':''))+us.slice(0,6).map(x=>item(x.id[0]==='N'?'名':+x.id.slice(1),jt(x.t),x.note||x.intro||'','unit/'+x.id)).join('')+l.slice(0,limit).map(i=>{
 let e=E[i],x=sc.get(i)===0&&e.e.find(x=>hit(norm(plain(x[1])+' '+x[2]))),z=(zhOf[i]||[]).find(z=>hit(norm(z)))
 return item(seen(i)?'✓':e.u[0]==='N'?'名':'課',jt(e.t),x?plain(x[1])+'　'+x[2]:z&&z!==e.z?z:e.z,'card/'+i,name(e.u))}).join('')+(l.length>limit?act('再看 40 条','more','wide',`data-n="${limit+40}"`):l.length+us.length?'':'<p>没有找到。换个说法，或只留一个关键词试试。</p>')
}
function indexPage(k,c){
 let L=k==='zh'?B.zh:B.kana,heads=[...new Set(L.map(x=>x[0]))];c=c?decodeURIComponent(c):heads[0]
 return `${back()}<h1>${k==='zh'?'中文情境索引':'五十音索引'}</h1><div class="row">${go(k==='zh'?'换到五十音索引':'换到中文情境索引',k==='zh'?'index/kana':'index/zh','link')}</div><div class="row" style="gap:6px">${heads.map(h=>go(h,`index/${k}/${encodeURIComponent(h)}`,h===c?'primary':'')).join('')}</div>
 ${L.filter(x=>x[0]===c).map(x=>k==='zh'?go(`${esc(x[1])}<small style="font-size:1em">${jt(E[x[2]].t)}</small>`,'card/'+x[2],'idx'):`<div class="idx between"><span lang="ja">${x[2]||!E[x[3][0]]?`<b>${esc(x[1])}</b> <span class="rust">${x[2]}</span>`:esc(x[1])}</span><span class="row">${x[3].map(i=>go(E[i]?name(E[i].u):name(i),(E[i]?'card/':'unit/')+i,'link')).join('')}</span></div>`).join('')}`
}

/* ---------- 复习 ---------- */
function practice(){
 let n=due().length,w=flow.filter(i=>st(i).wrong).length,s=flow.filter(i=>st(i).star).length
 return `<h1>复习与测验</h1><div class="panel"><div class="between"><strong>到期 ${n} 项</strong>${n?go('开始复习','quiz/due','primary'):''}</div><p class="sub">每轮最多 30 项。不会的 10 分钟后再练，其他按 1、3、7、14、30、60 天复习。</p></div>`+
 [['訳','看中文说日语','书上的情境题，先开口再核对','cn'],['聴','盲听辨识','听日语，说出意思','listen'],['間','延迟回译',`看中文，${opt.delay} 秒后播放日语`,'delay'],['選','选择测验','看中文，选出搭配','test'],['穴','例句填空','补出句子里的搭配','cloze'],['総','综合小考','混合训练，最多 30 题','mix']].map(([s,t,d,m])=>item(s,t,d,'quiz/'+m)).join('')+item('混','混合练习','书里第 8 篇，12 组','book/8')+item('誤','错题本','重新练对后移出','list/wrong',w)+item('★','我的收藏','重点项目','list/star',s)+item('記','笔记','查看个人备注','list/note',flow.filter(i=>st(i).note).length)
}
function list(a){let l=['wrong','star','note'].includes(a)?flow.filter(i=>st(i)[a]):[];return back()+`<h1>${{wrong:'错题本',note:'笔记'}[a]||'收藏'} · ${l.length}</h1>`+(l.length?go('集中练习','quiz/'+a,'primary')+l.map(tile).join(''):'<p>还没有记录。</p>')}
const shuffle=l=>{l=l.slice();for(let i=l.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]]}return l},pick=l=>l[Math.floor(Math.random()*l.length)]
function question(m,a){
 if(!quiz||quiz.route!==route){
 let l,sample=false
 if(m==='ex'){if(!U[a]?.q)return;l=U[a].q.map(q=>({q,id:q[5]||a+'-00'}))}
 else{l=(m==='due'?due():['star','wrong','note'].includes(m)?flow.filter(i=>st(i)[m]):flow.filter(seen))
 if(!l.length&&!['due','star','wrong','note'].includes(m)){let g=nextGroup()||groups[0],i=flow.indexOf(cid(g.rows[0]));l=flow.slice(i,i+opt.s);sample=true}
 l=(m==='due'?l:shuffle(l)).slice(0,['mix','due','wrong','star','note'].includes(m)?30:opt.q).map(id=>({id}))}
 if(!l.length)return back()+'<h2>目前没有待练习的项目</h2>'+go('回到今日','home','primary')
 quiz={route,m,sample,rows:l,i:0,ok:0}
 }
 let q=quiz,r=q.rows[q.i]
 if(!r){let n=q.rows.length,k=q.ok;quiz=null;return `<div class="panel"><h1>本轮结束</h1><p>说对 ${k} / ${n}　·　${Math.round(k/n*100)}%</p><div class="row">${go('回到今日','home','primary')}${go('查看错题','list/wrong')}${go('更多训练','practice')}</div></div>`}
 if(!q.kind){                                   // 出题
 q.kind=m==='mix'?['test','cn','listen','cloze'][q.i%4]:['listen','delay','test','cloze'].includes(m)?m:'cn'
 let e=E[r.id],x=r.q||(q.kind==='cn'&&exOf[r.id]?.length?pick(exOf[r.id]):null)
 if(x&&x[3]!=='A'){q.p=x[2];q.tag=x[1];q.j=x[4];q.cn=''}
 else if(x&&r.q){q.p=x[2];q.tag='';q.j=e.t;q.cn=e.z}
 else{let y=pick(e.e);q.p=q.cn=y[2];q.tag=y[0]==='口'||y[0]==='敬'?y[0]:'';q.j=y[1]}
 if(q.kind==='test'){q.p=e.z;q.j=e.t;q.cn=e.z;let near=flow.filter(i=>i!==r.id&&E[i].t!==e.t&&partOf[E[i].u][1]===partOf[e.u][1]);q.opts=shuffle([r.id,...shuffle(near.length>3?near:flow).slice(0,3)])}
 if(q.kind==='cloze'){let y=pick(e.e.filter(y=>y[1].includes('*')))||e.e[0];q.j=y[1];q.cn=y[2]}
 q.a={k:e&&q.j===e.t?tk(e).k:plain(q.j),t:q.j}
 }
 let k=q.kind,e=E[r.id],blank=k==='cloze'?plain(q.j.replace(/\*[^*]+\*/g,'（　　　）')):''
 return `<div class="between">${back()}${mono(`${q.i+1} / ${q.rows.length}`+(q.sample?' · 未学预练':''))}</div>${meter(q.i+1,q.rows.length)}<div class="panel question"><small>${{test:'选出对应的搭配',cloze:'补出空里的搭配',delay:opt.delay+' 秒后播放日语，抢在它前面说',listen:'听完说出中文意思',cn:'说成日语'}[k]}${q.tag?`　<span class="tag${q.tag==='敬'?' k':''}">${q.tag}</span>`:''}</small>
 <h2>${k==='listen'?`<button class="primary" data-act="again">${icon(6)} 再听一遍</button>`:k==='cloze'?`<span lang="ja">${esc(blank)}</span><small>${esc(q.cn)}</small>`:esc(q.p)}</h2>
 ${q.show?`<hr>${k==='test'?`<strong>${q.right?'答对了':'再记一次'}</strong>`:''}${S(q.j,k==='test'?'':q.cn,{k:q.a.k})}${e&&k!=='test'?go(jt(e.t)+' '+esc(e.z)+' ›','card/'+r.id,'link'):''}${k==='test'?act('下一题','score','primary wide',`data-v="${q.right?1:0}"`):m==='due'?`<div class="grid">${['不会','模糊','掌握','熟练'].map((s,v)=>act(s,'score',v>1?'primary':'',`data-v="${v}"`)).join('')}</div>`:`<div class="pair" style="margin-top:12px">${act('没说对','score','','data-v="0"')}${act('说对了','score','primary','data-v="1"')}</div>`}`
 :k==='test'?q.opts.map((o,i)=>act(J(E[o].t),'choose','opt',`data-n="${i}" lang="ja"`)).join(''):act('核对答案','reveal','primary wide')}</div>`
}
function score(v){
 let q=quiz,r=q.rows[q.i],ok=q.m==='due'?v>1:!!v
 if(q.m==='due')log('rate',r.id,v)
 else{log(q.kind==='cn'?'quiz':'test',r.id,ok);if(q.m==='wrong'&&seen(r.id))log('rate',r.id,ok?2:0)}
 if(ok)q.ok++
 q.i++;q.show=false;q.kind=q.opts=null;render()
}

/* ---------- 播放：把一串句子拼成一条音频，锁屏后也能接着放 ---------- */
const GAPS={0:'无',.6:'短',1.5:'1.5 秒',3:'3 秒','-1':'等长跟读'},RATES=[.7,.85,1,1.15,1.3]
const SIL=Uint8Array.from(atob('//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBV'+'V'.repeat(152)),c=>c.charCodeAt(0)).slice(0,144)
const mp=new Audio();mp.preload='auto';mp.playsInline=true
let P=null,seq=0,url,utter;const chunks=new Map(),silent={}
const src=f=>typeof f==='number'?`./charon/${f}.bin`:`./voice/${f}.bin?v=${VO.v[f]}`
function chunk(f){
 if(!chunks.has(f)){
 if(chunks.size>=30)chunks.delete(chunks.keys().next().value)
 chunks.set(f,fetch(src(f)).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).catch(e=>{chunks.delete(f);throw e}))
 }return chunks.get(f)
}
const quiet=n=>silent[n]??=(()=>{let a=new Uint8Array(n*144);for(let i=0;i<n;i++)a.set(SIL,i*144);return a})()
function head(out,frames){                     // Xing 头：新旧录音码率不同，写明总帧数和字节位置，各浏览器才能算对时长
 let h=new Uint8Array(144),d=new DataView(h.buffer),at=[0],t=[0],b=144;h.set(SIL.slice(0,4))
 for(let x of out){b+=x.byteLength;at.push(b);t.push(t.at(-1)+(x.fr||x.byteLength/144))}
 'Xing'.split('').forEach((c,i)=>h[13+i]=c.charCodeAt(0));d.setUint32(17,7);d.setUint32(21,frames);d.setUint32(25,b)
 for(let i=0,k=0;i<100;i++){let y=frames*i/100;while(k<out.length-1&&t[k+1]<=y)k++;h[29+i]=Math.min(255,Math.floor(256*(at[k]+(at[k+1]-at[k])*(y-t[k])/(t[k+1]-t[k]))/b))}
 return h
}
async function clip(k){let [f,s,e]=VO.i[k],b=await chunk(f),old=typeof f==='number';return old?[b.slice(s+45,e),(e-s-45)/288]:[b.slice(s,e),(e-s)/144]}  // 旧录音 96k、带 45 字节标签；新录音 48k。一帧 24 毫秒
function stop(){++seq;mp.pause();if(utter)speechSynthesis.cancel();utter=null;P=null;$('#player').hidden=true;$$('.mine').forEach(e=>e.classList.remove('mine','said'));mark()}
function play(l,o={}){
 let ok=l.filter(x=>has(x.k));if(!ok.length)return l.length&&tts(l[0])
 if(ok.length<l.length)toast(`有 ${l.length-ok.length} 句还没有录音，已跳过`)
 stop();try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 mp.src=URL.createObjectURL(new Blob([quiet(4)],{type:'audio/mpeg'}));mp.play().catch(()=>{})      // 在点按的当下先解锁播放器
 P={l:ok,rep:o.rep||1,gap:o.gap??opt.gap,role:o.role,cur:0};$('#player').hidden=ok.length<2;load(0)
}
async function load(i){
 let my=++seq,p=P,N=60;p.cur=i;bar('正在加载…')
 let part=p.l.slice(i,i+N),out=[],tl=[],f=0
 try{for(let [n,x] of part.entries()){
 let [b,fr]=await clip(x.k);if(my!==seq)return
 let mine=p.role&&x.r===p.role,len=mine?Math.round(fr*1.2+20):fr
 b.fr=fr;out.push(mine?quiet(len):b);tl.push([f*.024,i+n]);f+=len
 let g=i+n===p.l.length-1&&p.rep<2?6:p.gap<0?Math.round(fr*1.15+12):Math.round(p.gap/.024);if(g){out.push(quiet(g));f+=g}
 }}catch{if(my===seq){stop();toast('音频加载失败，请联网重试')}return}
 if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([head(out,f),...out],{type:'audio/mpeg'}))
 p.tl=tl;p.end=i+part.length;mp.src=url;mp.defaultPlaybackRate=mp.playbackRate=opt.rate
 mp.play().then(()=>bar(),()=>{if(my===seq){$('#player').hidden=false;bar('点 ▶ 播放')}});bar();mark()
 p.l.slice(p.end,p.end+N).forEach(x=>chunk(VO.i[x.k][0]).catch(()=>{}))
 try{navigator.mediaSession.metadata=new MediaMetadata({title:plain(p.l[i].t),artist:'日和 · 日语研习室',artwork:[{src:'icon180.png',sizes:'180x180',type:'image/png'}]})
 for(let [k,f] of [['previoustrack',()=>skip(-1)],['nexttrack',()=>skip(1)],['play',()=>mp.play()],['pause',()=>mp.pause()]])navigator.mediaSession.setActionHandler(k,f)}catch{}
}
mp.onended=()=>{if(!P?.tl)return;if(P.end<P.l.length)load(P.end);else if(--P.rep>0)load(0);else stop()}
mp.onerror=()=>{if(P?.tl&&mp.src===url){stop();toast('音频无法播放，请重试')}}
mp.onplay=mp.onpause=()=>P?.tl&&bar()
mp.ontimeupdate=()=>{if(!P?.tl)return;let t=mp.currentTime+.05,c=P.cur;for(let [s,i] of P.tl)if(s<=t)c=i;if(c!==P.cur){P.cur=c;bar();mark();try{navigator.mediaSession.metadata.title=plain(P.l[c].t)}catch{}}}
function skip(d){if(P)load(Math.min(P.l.length-1,Math.max(0,P.cur+d)))}
function bar(msg){
 if(!P)return;let x=P.l[P.cur],mine=P.role&&x.r===P.role
 $('#player').innerHTML=`<p lang="ja">${mine?'<span class="rust">该你说了</span>':J(x.t)}</p><div class="ctl">${act('⏮','prev','','aria-label="上一句"')}${act(mp.paused?'▶':'❚❚','pause','big','aria-label="播放或暂停"')}${act('⏭','next','','aria-label="下一句"')}${act(opt.rate+'×','speed')}${act('间隔 '+GAPS[P.gap],'gap')}<span class="num">${msg||(P.cur+1)+'/'+P.l.length}</span>${act('✕','stop','flat','aria-label="关闭"')}</div>`
}
function mark(){let k=P?.l[P.cur]?.k;for(let e of $$('.s[data-k]'))e.classList.toggle('on',e.dataset.k===k);if(P?.role)$$('.mine').forEach(e=>{if(P.l.findIndex(x=>x.k===e.dataset.k)<P.cur)e.classList.add('said')})
 let e=P&&P.l.length>1&&$('.s.on');if(e){let r=e.getBoundingClientRect();if(r.top<60||r.bottom>innerHeight-190)e.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}}
function tts(x){
 stop();if(!window.speechSynthesis)return toast('这句还没有录音')
 toast('这句还没有录音，先用系统语音');let u=utter=new SpeechSynthesisUtterance(plain(x.t));u.lang='ja-JP';u.rate=opt.rate;let v=speechSynthesis.getVoices().find(v=>/^ja/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u)
}
const within=el=>{let b=el.closest('[data-list]')||$('[data-list]',V.querySelector('.bar')?.parentNode||V);return $$('.s[data-i]',b).filter(e=>!e.closest('[hidden]')).map(e=>({...items[e.dataset.i],r:$('.tag',e)?.textContent}))}

/* ---------- 随身听 ---------- */
function listen(){
 let P=B.parts.slice(0,-1)
 return `<h1>随身听</h1><p class="sub">选好范围后连续播放，锁屏也能听。间隔选「等长跟读」，每句后面会留出跟读的时间。</p><div class="panel">
 <label class="setting">范围<select id="ls"><option value="today">今天学的</option><option value="seen">学过的全部</option><option value="due">到期该复习的</option><option value="star">收藏</option><option value="wrong">错题</option>${P.map(p=>`<optgroup label="${p.s}">${p.secs.map((s,i)=>`<option value="${p.n}.${i}">${s.t}</option>`).join('')}</optgroup>`).join('')}</select></label>
 <label class="setting">内容<select id="lc"><option value="te">搭配＋例句</option><option value="e">只听例句</option><option value="t">只听搭配</option><option value="d">会话与朗读</option></select></label>
 <label class="setting">顺序<select id="lo"><option value="0">按书的顺序</option><option value="1">随机</option></select></label>
 <label class="setting">间隔<select id="lg">${Object.entries(GAPS).sort((a,b)=>a[0]-b[0]).map(([k,t])=>`<option value="${k}" ${+k===opt.gap?'selected':''}>${t}</option>`).join('')}</select></label>
 <p class="sub" id="ln"></p>${act('▶ 开始','listen','primary wide')}</div>
 <h2>下载到手机</h2><p class="sub">听过的音频会自动留在手机里。出门前也可以按篇下载，没有网络时照样能听。</p><div class="panel" id="dl">${P.map(p=>`<div class="setting"><span>${p.s}</span>${act('下载','dl','',`data-n="${p.n}"`)}</div>`).join('')}</div>`
}
const talk=x=>[...(x.duo?.d||[]),...(x.ra?sents(x.ra.j).map(t=>['A',t]):[]),...(x.rb?.d||[]),...(x.talk?.d||[])].map(d=>({k:plain(d[1])+(d[0]==='A'?'':'@B'),t:d[1]}))
const tk=e=>({k:'pat' in e?wkey(e.t,e.w[1]):plain(e.t),t:e.t})
function wanted(){
 let s=$('#ls').value,c=$('#lc').value,us=null,ids
 if(s.includes('.')){let [p,i]=s.split('.');us=B.parts.find(x=>x.n==p).secs[i].u;ids=us.flatMap(u=>U[u].es.map(e=>e.id))}
 else{ids=flow.filter(i=>s==='today'?Object.values(events).some(e=>e.type==='rate'&&date(e.at)===day&&cid(e.id)===i):s==='seen'?seen(i):s==='due'?st(i).due<=Date.now():st(i)[s]);us=[...new Set(ids.map(i=>E[i].u))]}
 let g=c==='d'?us.map(u=>talk(U[u])):ids.map(i=>[...(c!=='e'?[tk(E[i])]:[]),...(c!=='t'?E[i].e.map(x=>({k:plain(x[1]),t:x[1]})):[])])
 return ($('#lo').value==='1'?shuffle(g):g).flat()
}
function setup(){
 let l=opt.ls||{};for(let k of ['ls','lc','lo'])if(l[k]&&[...$('#'+k).options].some(o=>o.value===l[k]))$('#'+k).value=l[k]
 let f=()=>{let w=wanted(),n=w.filter(x=>has(x.k)).length;opt.ls={ls:$('#ls').value,lc:$('#lc').value,lo:$('#lo').value};opt.gap=+$('#lg').value;kv('config',opt);$('#ln').textContent=w.length?`${n} 句${n<w.length?`，另有 ${w.length-n} 句还没有录音`:''}`:'这个范围里还没有内容'}
 for(let k of ['ls','lc','lo','lg'])$('#'+k).onchange=f;f()
}
function filesOf(p){let F=new Set(),add=k=>{let v=VO.i[k];if(v)F.add(v[0])};for(let u of p.secs.flatMap(s=>s.u)){let x=U[u];if(x.k!==undefined||u[0]==='N')add(wkey(x.t,x.k));for(let w of x.words||[])add(wkey(w[0],w[1]));for(let e of x.es||[]){add(tk(e).k);if(e.pat)add(plain(e.pat));e.e.forEach(y=>add(plain(y[1])))}talk(x).forEach(y=>add(y.k));for(let d of x.drill||[]){add(plain(d[1]));add(plain(d[2]))}for(let q of x.q||[])add(plain(q[4]))}return [...F]}
async function download(p,b){
 let F=filesOf(p),n=0,bad=0;b.disabled=true
 let run=async()=>{for(let f;(f=F.pop())!==undefined;){try{let r=await fetch(src(f));if(!r.ok)throw 0;await r.arrayBuffer()}catch{bad++}n++;b.textContent=`${Math.round(n/(n+F.length)*100)}%`}}
 await Promise.all([run(),run(),run()]);b.disabled=false;b.textContent=bad?`${bad} 个没下完，重试`:'已下载'
}

/* ---------- 使用说明 ---------- */
function guide(){
 let ac=[['端','はしが','⓪','平板型。接「が」仍然高。','端がある'],['箸','はしが','①','头高型。「し」已经低了。','箸がある'],['橋','はしが','②','尾高型。低音落在「が」上。','橋がある'],['お菓子','おかしが','②','中高型。词内的「し」已经低了。','お菓子がある']]
 return `${back()}<h1>使用说明与音调读法</h1><h2>怎么用</h2><div class="panel"><p><b>按顺序练：</b>「今日」会接着上次的进度，一次一组。先听搭配和例句，再合上书回忆，最后做情境练习。</p><p><b>知道中文，不知道日语：</b>点右上角「查询」，直接输入中文，例如「突然有事」会找到「予定が入る」。</p><p><b>知道名词，不知道后面接什么：</b>到「名词」里点那个词，常用的说法都在一页。</p><p><b>复习：</b>不会的 10 分钟后再练，其他按 1、3、7、14、30、60 天出现。</p></div>
 <h2>标记</h2><div class="panel"><table><tr><td><span class="tag">口</span></td><td>朋友、熟人之间的说法。</td></tr><tr><td><span class="tag k">敬</span></td><td>对前辈、上司、客户或在汇报里用的敬体。</td></tr><tr><td><span class="tag">A</span> <span class="tag">B</span></td><td>不同场合的例句，不是逐字对译。</td></tr><tr><td><b>粗体</b></td><td>搭配在句中实际变成的样子。</td></tr><tr><td>汉字上的小字</td><td>书上只给难读的词注音。点「假名」给全句注音，由程序标注，多音字请对照录音。</td></tr></table></div>
 <h2>音调</h2><p>按东京式共通语标注。<span class="rust">⓪</span> 表示词内和后接助词都不下降，<span class="rust">①</span> 表示第一拍之后下降，依此类推。上面有线的是高音，线在哪里折下来，就在哪里降。</p><div class="panel">${ac.map(([w,k,a,z,t])=>`<div class="w">${playBtn(t+'|'+k+'ある',t)}<div><strong lang="ja">${w}</strong> <span class="rust">${a}</span>　<span class="pit" lang="ja" style="font-size:1.1em">${pitch(k,a)}</span><p>${z}</p></div></div>`).join('')}</div><p class="sub">录音读的是「～がある」，这样能听出「が」是高是低。</p>
 <p>「端」和「橋」单独读几乎一样，接上「が」才分得出来，所以练音调时一定带助词读。让音高下降就行，不用把有标号的那一拍喊得更响。</p><h3>怎样数拍</h3><p>「ん」「っ」「ー」各算一拍，小「ゃゅょ」和前一个假名合成一拍。「調整」是ちょ・う・せ・い，四拍。「すっきり」是す・っ・き・り，四拍，<span class="rust">③</span> 表示「き」之后下降。</p>
 <h3>拟态词音调的常见倾向</h3><div class="panel"><table><tr><th>用法</th><th>音调</th><th>例</th></tr><tr><td>副词，或接「する」</td><td class="rust">①</td><td lang="ja">髪がさらさらする　窓ががたがた鳴る</td></tr><tr><td>接「の・だ・に・な」，说明状态</td><td class="rust">⓪</td><td lang="ja">さらさらの髪　電車ががらがらだ　くたくたになる</td></tr></table></div><p>这是两拍重复词的常见倾向，不是固定规则，以每个词条旁的标注为准。「ゆっくり、ぐっすり、すっきり」这类多数是 <span class="rust">③</span>。</p>
 <h3>其他符号</h3><p><span class="rust">②·③</span> 表示词典列出两种读法，选一种读熟就行。<span class="rust">＊</span> 表示词典没有直接收录整个复合词，按组成成分推定，仅供参考。</p>
 <h2>词性与接续</h2><div class="panel"><table>${[['名、代','名词、代词','予定がある。私も行く。'],['名・サ','名词，按书中的意思常可以加「する」','時間を調整する。'],['五动、一动','五段动词、一段动词，活用不同','書く→書いて　食べる→食べて'],['サ动、カ动','サ变、カ变动词','勉強する→勉強した　来る→来た'],['い形、な形','两类形容词','近い駅　静かな部屋'],['副、名・副','副词，或常作状语的名词','よく会う。時々会う。'],['副・サ','副词，也常接「する」','どきどきする。'],['副・ト形','常接「と」修饰动作','堂々と答える。'],['连体、接续','修饰名词，或衔接前后句','大した問題だ。ところで、今何時？'],['感叹、副词组','独立反应，或作状语的一组词','へえ。できれば、明日がいい。']].map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td lang="ja">${r[2]}</td></tr>`).join('')}</table></div><p>中点连接的是可以兼用的词性。「副・サ」只提示常见接法，不保证每个意思都能换形。标「随句读」的是句尾或缩约，跟着整句读，不单独标音调。「雨が降りそうだ」是看起来要下雨，「雨が降るそうだ」是听说要下雨，对照见 ${go('第 98 课','unit/L098','link')}。</p>
 <h2>副词、拟态词、叠词为什么会重合</h2><div class="panel"><table>${[['看作用','副词说明程度、时间、方式，也能表达判断。','かなり速い。ゆっくり歩く。たぶん来る。'],['看含义','拟声词模仿声音，拟态词描写状态、动作或感受。有时分不清，记住搭配最实用。','雨がざあざあ降る。胸がどきどきする。'],['看形式','叠词重复同一成分，可以表示时间、反复或分配。','日々の努力。次々に届く。紙がざらざらしている。'],['看接续','同一个词放在不同位置，后面接的形式会变。','ふわふわのパン。パンがふわふわだ。ふわふわに仕上げる。']].map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td lang="ja">${r[2]}</td></tr>`).join('')}</table></div>
 <h2>资料来源</h2><p class="sub">单词音调主要采用 UniDic 的アクセント型字段；异读和复合词对照 Kanjium 的 accents.txt，所用数据及其改写部分按 <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> 许可使用；带＊的读法参考 pyopenjtalk-plus。例句与会话为教学编写，由 AI 撰写和检查，没有经过母语者审校。工厂现场的说法各公司有差别，入职后以公司的作业指导书和前辈的用法为准。</p>`
}

/* ---------- 我的 ---------- */
function setting(k,t,o){return `<label class="setting">${t}<select data-opt="${k}">${o.map(v=>{let [a,b]=Array.isArray(v)?v:[v,v];return `<option value="${a}" ${opt[k]==a?'selected':''}>${b}</option>`}).join('')}</select></label>`}
function me(){
 let D=Object.keys(days).filter(d=>{let h=days[d];return h.s+h.g+h.q+h.rev+h.test>0}).sort(),m=new Date(day.slice(0,7)+'-01T00:00:00Z');m.setUTCMonth(m.getUTCMonth()+month)
 let ym=m.toISOString().slice(0,7),n=new Date(Date.UTC(m.getUTCFullYear(),m.getUTCMonth()+1,0)).getUTCDate(),k=0,now=Date.now()-(D.includes(day)?0:86400000);while(D.includes(date(now-k*86400000)))k++
 return `<h1>学习记录</h1><div class="panel"><div class="between"><b>累计 ${D.length} 天</b><b>连续 ${k} 天</b><b>${Math.floor(Object.values(days).reduce((s,h)=>s+h.sec,0)/60)} 分钟</b></div>
 <div class="between" style="margin:12px 0">${act('‹','month','','data-v="-1" aria-label="上个月"')}${ym}${act('›','month','','data-v="1" aria-label="下个月"')}</div>
 <div class="calendar">${[...'日一二三四五六'].map(a=>'<small>'+a+'</small>').join('')}${'<span></span>'.repeat(m.getUTCDay())}${Array.from({length:n},(_,i)=>{let d=ym+'-'+String(i+1).padStart(2,'0');return `<span class="${D.includes(d)?'studied':''} ${d===day?'current':''}">${i+1}</span>`}).join('')}</div>
 <p>已学 ${cnt(flow)} / ${flow.length}　掌握 ${flow.filter(i=>st(i).level>=2).length}　错题 ${flow.filter(i=>st(i).wrong).length}</p>
 <details><summary>学习明细</summary>${D.reverse().map(d=>{let h=days[d];return `<p>${d} · ${Math.floor(h.sec/60)} 分钟<small>新学 ${h.s}　${h.g?`语法 ${h.g}　`:''}复习 ${h.rev}　答对 ${h.ok}/${h.q+h.test}</small></p>`}).join('')||'<p class="sub">还没有记录。</p>'}</details></div>
 <h2>每日目标</h2><div class="panel">${setting('s','新学搭配',[5,10,15,20,25,30,40,50])}${setting('q','看中文说日语',[3,5,10,15,20,30])}</div>
 <h2>播放</h2><div class="panel">${setting('rate','语速',RATES.map(x=>[x,x+'×']))}${setting('gap','连播间隔',Object.entries(GAPS).sort((a,b)=>a[0]-b[0]))}${setting('repeat','循环遍数',[2,3,5,10])}${setting('delay','延迟回译（秒）',[2,3,4,5,8])}<div class="row">${act('试听','demo','primary')}</div><p class="sub">没有声音时，看看媒体音量和蓝牙输出。</p></div>
 <h2>显示</h2><div class="panel row">${act('深色','dark',opt.dark?'primary':'')}${act('大字','big',opt.big?'primary':'')}${act('全句假名','kana',opt.kana?'primary':'')}</div>
 <h2>备份与同步</h2><div class="panel"><div class="row">${act('导出进度','export')}${act('合并进度','import')}</div><small>备份含笔记，不含登录信息。清除网站数据会删掉本机记录，建议定期导出。旧版的进度已按搭配对应到新书。</small><p>${act('清除本机学习记录','reset','link')}</p></div>${cloudPanel()}
 <p class="sub">内容：《日语高频词组搭配与口语听说训练大全》定稿版，${flow.length} 条搭配与表达。<br>语音：VOICEVOX:青山龍星、VOICEVOX:冥鳴ひまり、VOICEVOX:玄野武宏，以及 Google Chirp 3 HD（Charon）。<br>按日本时间统计学习天数。</p>`
}
async function loadKana(){if(!R)try{R=await json('./data/ruby.json')}catch{toast('假名数据没有加载成功');return}render(false)}
function merge(batch){
 for(let [k,e] of Object.entries(batch||{}))if(/^[\da-f-]{36}$/.test(k)&&/^(?:[UG]\d\d-\d\d|[NL]\d{3}-\d\d|X\d\d-\d\d|clock)$/.test(e.id)&&typeof e.at==='number'&&Number.isFinite(new Date(e.at).getTime())&&['quiz','rate','test','time','star','note'].includes(e.type)&&(e.type==='note'?typeof e.v==='string':e.type==='rate'||e.type==='time'?Number.isInteger(e.v)&&e.v>=0&&e.v<100:typeof e.v==='boolean'))events[k]=e
 recalc()
}

/* ---------- 点按 ---------- */
const A={
 back(){history.length>1?history.back():to('home')},reload(){location.reload()},
 playAll(b){play(within(b),{rep:1})},shadow(b){play(within(b),{gap:-1})},loop(b){play(within(b),{rep:opt.repeat})},
 role(b){let l=within(b);stop();$$('.s',b.closest('[data-list]')).forEach(e=>e.classList.toggle('mine',$('.tag',e)?.textContent===b.dataset.r));let m=$$('.mine');play(l,{role:b.dataset.r});m.forEach(e=>e.classList.add('mine'));mark()},
 hidej(){flip('hidej')},hidec(){flip('hidec')},dark(){flip('dark')},big(){flip('big')},
 kana(){opt.kana=!opt.kana;kv('config',opt);opt.kana&&!R?loadKana():render(false)},
 star(b){log('star',b.dataset.id,!st(b.dataset.id).star);b.textContent=st(b.dataset.id).star?'★':'☆'},
 from(b){opt.from=b.dataset.u;kv('config',opt);toast('以后从'+name(opt.from)+'开始往下学');render(false)},
 ask(b){let a=b.nextElementSibling;a.hidden=!a.hidden},
 judge(b){log('quiz',b.dataset.id,b.dataset.v==='1');let q=b.closest('.q');q.classList.remove('r0','r1');q.classList.add('r'+b.dataset.v);b.parentNode.hidden=true},
 rate1(b){let i=cid(b.dataset.id),v=+b.dataset.v;log('rate',i,v);rated.add(i);let q=b.closest('.q');q.classList.remove('r0','r1');q.classList.add(v>1?'r1':'r0');b.parentNode.innerHTML='<small>已记录</small>'},
 finish(b){finish(b.dataset.id,+b.dataset.v)},rate(b){log('rate',b.dataset.id,+b.dataset.v);toast('已记录');render(false)},
 word(b){search=$('#query').value=b.textContent;results()},more(b){results(+b.dataset.n)},
 again(){play([quiz.a])},reveal(){quiz.show=true;render(false);if(quiz.kind==='cn'||quiz.kind==='cloze')play([quiz.a])},choose(b){quiz.right=quiz.opts[+b.dataset.n]===quiz.rows[quiz.i].id;quiz.show=true;render(false);play([quiz.a])},score(b){score(+b.dataset.v)},
 prev(){skip(-1)},next(){skip(1)},stop(){stop()},pause(){mp.paused?mp.play().catch(()=>{}):mp.pause()},
 speed(){opt.rate=RATES[(RATES.indexOf(opt.rate)+1)%RATES.length];mp.playbackRate=opt.rate;kv('config',opt);bar()},
 gap(){let k=Object.keys(GAPS).map(Number).sort((a,b)=>a-b);P.gap=opt.gap=k[(k.indexOf(P.gap)+1)%k.length];kv('config',opt);load(P.cur)},
 listen(){let l=wanted();l.length?play(l,{gap:opt.gap}):toast('这个范围里还没有内容')},dl(b){download(B.parts.find(p=>p.n==b.dataset.n),b)},
 month(b){month+=+b.dataset.v;render(false)},demo(){let e=E['N001-15'];play([tk(e),...e.e.map(x=>({k:plain(x[1]),t:x[1]}))])},
 export(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({hiyori:1,events})],{type:'application/json'}));a.download='hiyori-'+day+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)},
 import(){let f=$('#file');f.value='';f.onchange=async()=>{if(!f.files.length)return;try{let x=JSON.parse(await f.files[0].text());if(x.hiyori!==1)throw 0;merge(x.events);save();render();toast('进度已合并')}catch{toast('导入失败，请选择进度备份 JSON 文件')}};f.click()},
 async reset(){if(!confirm('清除本机的学习历史、错题和复习安排？收藏和笔记会保留。'))return;events=Object.fromEntries(Object.entries(events).filter(([,e])=>['star','note'].includes(e.type)));await kv('events',events);recalc();to('home');toast('已清除')},
 connect(){connect()},disconnect(){disconnect()},sync(){sync(true)}
}
function flip(k){opt[k]=!opt[k];if(k==='hidej'&&opt.hidej)opt.hidec=false;if(k==='hidec'&&opt.hidec)opt.hidej=false;kv('config',{...opt,hidej:false,hidec:false});render(false)}
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(b){if(b.dataset.go)return to(b.dataset.go);if(b.dataset.p)return play([items[b.dataset.p]]);if(b.dataset.act)return A[b.dataset.act](b);return}
 let t=e.target.closest('.hidej .s [lang=ja],.hidec .s .cn');if(t)return t.classList.toggle('show')
 let s=e.target.closest('.s[data-i]');if(s&&e.target.closest('[lang=ja]')&&!String(getSelection()))play([items[s.dataset.i]])
})
document.addEventListener('change',e=>{let o=e.target.dataset.opt,n=e.target.dataset.note;if(o){opt[o]=+e.target.value;kv('config',opt)}if(n){log('note',n,e.target.value);toast('笔记已保存')}})

/* ---------- 可选同步（自己的 Supabase 项目） ---------- */
let cloud=null,statusText='未连接 · 仅保存在本机',job,busy=false
function cloudPanel(){return `<details><summary>跨设备同步 · ${esc(statusText)}</summary><p>仅同步进度、收藏与笔记，只连接你自己的 Supabase 项目。</p>
 ${cloud?`<p>${esc(cloud.url)}</p><div class="row">${act('立即同步','sync','primary')}${act('断开本机','disconnect')}</div>`:`<p class="sub">在自己的项目运行 <a href="cloud.sql">cloud.sql</a> 并创建邮箱用户。请勿填写管理员密钥。在同一设备上请只用一个账号。</p><p><input id="url" aria-label="项目地址" placeholder="https://项目编号.supabase.co"></p><p><input id="key" aria-label="可发布密钥" placeholder="sb_publishable_…"></p><p><input type="email" id="email" aria-label="账号邮箱" placeholder="账号邮箱"></p><p><input type="password" id="pass" aria-label="账号密码" placeholder="账号密码"></p>${act('登录并合并本机记录','connect','primary')}`}</details>`}
async function send(c,path,data,token){let r=await fetch(c.url+path,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('连接失败 '+r.status);return r.json()}
async function connect(){
 let c={url:$('#url').value.trim().replace(/\/$/,''),key:$('#key').value.trim()}
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.url)||!/^sb_publishable_/.test(c.key))return toast('请使用 Supabase 项目地址和可发布密钥')
 try{let a=await send(c,'/auth/v1/token?grant_type=password',{email:$('#email').value.trim(),password:$('#pass').value});c.refresh=a.refresh_token;c.token=a.access_token;c.until=a.expires_at;cloud=c;await kv('cloud',c);await sync(true)}
 catch{toast('登录失败，请检查账号和项目设置')}
}
async function disconnect(){cloud=null;await kv('cloud',null);statusText='已断开 · 仅本机';render(false)}
function schedule(){clearTimeout(job);if(cloud)job=setTimeout(sync,3500)}
async function sync(manual=false){
 if(!cloud||busy)return
 busy=true;let c=cloud
 try{
 if(!c.until||c.until<Date.now()/1000+90){let a=await send(c,'/auth/v1/token?grant_type=refresh_token',{refresh_token:c.refresh});if(c!==cloud)return;c.refresh=a.refresh_token;c.token=a.access_token;c.until=a.expires_at;await kv('cloud',c)}
 let r=await send(c,'/rest/v1/rpc/hiyori_merge',{batch:events},c.token);if(c!==cloud)return
 merge(r);await kv('events',events);statusText='已同步 '+new Date().toLocaleTimeString()
 }catch{statusText='同步失败 · 本机记录保留'}finally{busy=false;if(manual===true)toast(statusText);if(route==='home'||route==='me')render(false)}
}
let active=Date.now();const born=active
for(let k of ['click','scroll','keydown','touchstart'])addEventListener(k,()=>active=Date.now(),{passive:true})
setInterval(()=>{if(B&&(P&&!mp.paused||!document.hidden&&Date.now()-active<90000&&/^(study|card|quiz|unit|ex)\//.test(route)))log('time','clock',15)},15000)
addEventListener('online',()=>sync())
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&B){active=Date.now();if(date()!==day){recalc();if(route==='home')render()}sync()}})
if('serviceWorker' in navigator&&location.protocol!=='file:'){let had=navigator.serviceWorker.controller;navigator.serviceWorker.register('./sw.js').catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&Date.now()-born<20000&&!P)location.reload()})}
start()
