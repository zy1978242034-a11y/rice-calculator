'use strict'
// 语法板块开关：false 时只显示素材。语法内容和音频仍在 charon/ 里，改回 true 即可恢复（同时改一下 sw.js 首行的日期）。
const GRAMMAR=false
const $=q=>document.querySelector(q), V=$('#view'), esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(s,act,cls='')=>`<button class="${cls}" onclick="${act}">${s}</button>`, link=(s,id,c='')=>btn(s,`go('${id}')`,c)
const mono=x=>`<span class="label">${esc(x)}</span>`, bar=(v,m)=>`<progress value="${Math.min(v,m)}" max="${m}"></progress>`
const paths=['M3 11L12 3 21 11V21H15V14H9V21H3Z','M12 6Q8 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21','M4 4H20V21H4ZM8 9H16M8 14H13','M3 11A9 9 0 1 1 5 18M3 4V11H10M12 7V13L15 15','M16 8A4 4 0 1 1 8 8A4 4 0 1 1 16 8M4 21A8 7 0 0 1 20 21','M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21','M3 9H7L13 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19']
const icon=i=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[i]}"/></svg>`
$('#search').innerHTML=icon(5)+' 查询'
const art=`<svg aria-hidden="true" class="art" viewBox="0 0 440 250" preserveAspectRatio="xMaxYMax meet"><circle cx="306" cy="83" r="43" fill="#e8a27b"/><path d="M160 100h101m16 0h59m-49-11h129M195 110h113" stroke="#d5e0bf" opacity=".52"/><path fill="#739684" d="M0 240L145 150L180 156L244 102L267 105L320 150L365 134L440 166V250H0"/><path fill="#e7ebd8" d="M201 138L244 102L267 105L298 132L267 120L274 131L251 121L235 135L238 123Z"/><path fill="#456f5e" d="M0 240Q84 190 160 182T322 184L440 118V250H0"/><path d="M132 249Q187 196 280 194T440 177V250" fill="#285245"/><path fill="#12392e" d="M210 250Q318 207 440 204V250M367 222l20-48h-9l15-37 14 37h-9l20 48M408 224l16-36h-7l13-34 16 34v36"/><path d="M164 66l10 4 8-7m14-13 8 4 9-6" fill="none" stroke="#c3ceb4" stroke-width="2"/></svg>`
const date=n=>new Date((n||Date.now())+32400000).toISOString().slice(0,10)
let db,trial=false,D,all,map,events={},stats={},days={},opt={s:20,g:4,q:10,rate:1,gap:4,repeat:2},day=date(),timer,route,quiz,search='',month=0
function toast(msg){$('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3600)}
function kv(key,val){return new Promise((ok,no)=>{let t=db.transaction('kv',val===undefined?'readonly':'readwrite'),r=val===undefined?t.objectStore('kv').get(key):t.objectStore('kv').put(val,key);t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error)})}
async function start(){
 let r=indexedDB.open('hiyori-study-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv')
 r.onerror=()=>V.textContent='浏览器存储不可用，请允许网站保存数据。'
 r.onsuccess=async()=>{db=r.result;V.innerHTML='<div class="panel">正在打开有声教材…</div>'
 try{
 let response=await fetch('./charon/book.gz')
 if(!response.ok)throw Error(response.status)
 let buf=await response.arrayBuffer()
 if(new Uint8Array(buf)[0]===31)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 let data=JSON.parse(new TextDecoder().decode(buf))
 D=data.book;pack={idx:data.idx,remote:true}
 }catch{
 D=await kv('book')||starter;trial=D===starter;pack=await kv('mp3')
 toast('未能加载在线教材，请联网刷新重试')
 }
 events=await kv('events')||{};Object.assign(opt,await kv('config'));cloud=await kv('cloud');index();recalc();render();sync()}
}
function index(){
 if(!GRAMMAR)D={...D,g:[],units:Object.fromEntries(Object.entries(D.units).filter(([k])=>k[0]==='U')),appendix:{...D.appendix,G:[]}}
 all=D.s.concat(D.g);map=Object.fromEntries(all.map(x=>[x.id,x]))
 groupBook();for(const r of all){r.key=norm(JSON.stringify(r)+' '+(D.units[r.u].v||[]).filter(([w])=>r.t.includes(w)).flat().join(' '))}
}
function norm(s){return s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/\s+/g,'')}
function recalc(){
 days={};stats={};day=date()
 for(let e of Object.values(events).sort((a,b)=>a.at-b.at)){
 let {id,at,type,v}=e,st=stats[id]??={},d=date(at)
 if(type==='star'||type==='note'){st[type]=v;continue}
 let h=days[d]??={s:0,g:0,q:0,test:0,ok:0,rev:0,sec:0}
 if(type==='time'){h.sec+=v;continue}
 if(type==='quiz'||type==='test'){h[type==='test'?'test':'q']++;if(v)h.ok++;st.wrong=!v;if(!v)st.due=at;continue}
 if(type!=='rate')continue
 if(!st.seen){h[id[0]==='G'?'g':'s']++;st.seen=d}else h.rev++
 st.level=v;st.stage=v===0?0:v===1?1:Math.min(6,(st.stage||0)+v-1)
 st.due=v===0?at+600000:Date.parse(d+'T00:00:00+09:00')+[0,1,3,7,14,30,60][st.stage]*86400000
 if(v<2)st.wrong=true
 }}
function save(){kv('events',events).catch(()=>toast('保存失败，请导出备份'));schedule()}
function log(type,id,v){events[crypto.randomUUID()]={at:Date.now(),type,id,v};recalc();save()}
const st=r=>stats[r.id]||{},seen=r=>!!st(r).seen,first=k=>D[k].find(x=>!seen(x)),due=()=>all.filter(x=>st(x).due<=Date.now()).sort((a,b)=>st(a).due-st(b).due)
function go(x){if(location.hash==='#'+x)render();else location.hash=x}
window.onhashchange=()=>render()
function render(top=true){
 halt();day!==date()&&recalc()
 const dest=location.hash.slice(1)||'home'
 if(dest!==route){opt.hideJP=false;opt.hideCN=false}
 route=dest
 let [r,a,b]=route.split('/'),tab=map[a]?.u?.[0]||a
 sounds=[];if(r!=='quiz')quiz=null;let nav=['home','U','G','practice','me'],label=['今日','素材','语法','复习','我的']
 $('nav').innerHTML=nav.map((k,i)=>k==='G'&&!GRAMMAR?'':link(icon(i)+label[i],k,(k===(r==='card'||r==='unit'||r==='study'?tab:r==='quiz'?'practice':r))?'chosen':'')).join('')
 document.body.className=(opt.dark?'dark ':'')+(opt.big?'big':'')
 let fn={home,U:()=>catalog('U'),G:()=>GRAMMAR?catalog('G'):home(),unit:()=>unit(a),card:()=>card(a),study:()=>groupPage(a),single:()=>card(a,true),search:find,practice,me,quiz:question,list:()=>list(a)}
 V.innerHTML=(fn[Object.hasOwn(fn,r)?r:'home']()||'')
 if(top)scrollTo(0,0)
 if(pack?.remote&&['study','card','single','quiz'].includes(r)){
 let parts=[...new Set(sounds.map(x=>pack.idx[x]?.[0]).filter(x=>x!==undefined))]
 for(let i of parts.slice(0,3))chunk(i).catch(()=>{})
 }
 if(r==='search'){$('#query').focus();results()}
 if(r==='quiz'&&quiz&&quiz.mode==='listen'&&!quiz.show)play([answer()[0]])
}
const back=()=>btn('‹ 返回','history.back()','flat'),total=k=>D[k].filter(seen).length
const item=(sym,title,desc,to,right='',meter='')=>link(`<span class="sym">${sym}</span><span class="grow"><strong>${esc(title)}</strong><small>${esc(desc)}</small>${meter}</span><span class="num">${right}　›</span>`,to,'item')
function next(k){let x=first(k);return x?'study/'+x.id:(k==='s'?'U':'G')}
function home(){
 let t=days[day]||{s:0,g:0,q:0},keys=GRAMMAR?['s','g','q']:['s','q'],pct=Math.round(100*keys.reduce((n,k)=>n+(k!=='q'&&!first(k)?opt[k]:Math.min(t[k],opt[k])),0)/keys.reduce((n,k)=>n+opt[k],0)),n=due().length
 let action=t.s<opt.s&&first('s')?next('s'):t.g<opt.g&&first('g')?next('g'):t.q<opt.q?'quiz/cn':first('s')?next('s'):first('g')?next('g'):'practice'
 return `<div class="hero">${art}<div class="sub">${day.replaceAll('-',' . ')}　日々の学び</div><h1>${pct===100?'今日达标':pct?'接着学吧':'今日の学習'}</h1><div>今日进度　${pct}%　·　${Math.floor((t.sec||0)/60)} 分钟</div>${link(pct===100?'继续加练 →':pct?'继续学习 →':'开始学习 →',action)}</div>
 ${trial?`<div class="note between"><div><b>暂时离线 · 体验内容</b><small>联网刷新可加载全书</small></div>${btn('重新加载','location.reload()','primary')}</div>`:''}
 ${pack?'<p class="sub">有声版 · 按组学习</p>':link('播放设置 →','me','link')}<div class="columns"><section><h2>今天的安排</h2>${keys.map(k=>{let i='sgq'.indexOf(k);return item('素文訳'[i],['搭配与表达','实用语法','汉译日自测'][i],i===2?'先开口，再核对答案':byId[first(k)?.id]?.title||'已学完整本',i===2?'quiz/cn':next(k),t[k]+' / '+opt[k],bar(t[k],opt[k]))}).join('')}</section>
 <section><h2>温故知新</h2>${item('復',n?'到期复习':'暂无到期项目','间隔回忆 · 听写 · 测验','practice',n)}
 <h2>全书进度</h2><div class="${GRAMMAR?'pair':''}">${(GRAMMAR?['s','g']:['s']).map((k,i)=>link(`<small>${i?'语法专题':'素材搭配'}</small><b class="today">${total(k)}</b> / ${D[k].length}${bar(total(k),D[k].length)}`,i?'G':'U','panel wide')).join('')}</div></section></div>`
}
function appendix(k){
 let pages=D.appendix?.[k]||[]
 return pages.length?'<details><summary>'+(k==='G'?'活用速查、语体转换与辨析索引':'学习方法')+'</summary>'+pages.filter(([n])=>n<5||n>=477).map(paper).join('')+'</details>':''
}
function catalog(k){
 let units=Object.keys(D.units).filter(x=>x.startsWith(k)),L=k==='U'?D.s:D.g
 return `<h1>${k==='U'?'素材 · 表現':'语法 · 文法'}</h1><div class="between">${mono(units.length+(k==='U'?' 课':' 篇')+'　/　'+L.length+' 个知识点')}${link('按顺序学 →',next(k==='U'?'s':'g'),'primary')}</div>`+appendix(k)+units.map(a=>{let u=D.units[a],l=L.filter(x=>x.u===a);return item(a.slice(1),u.t,u.z,'unit/'+a,l.filter(seen).length+'/'+l.length)}).join('')
}
function tile(r){return item(st(r).star?'★':seen(r)?'✓':r.id.slice(-2),r.t,r.u[0]==='G'?r.k:r.z,'card/'+r.id)}
function extra(u){let p=u.plus;return `<div class="panel"><span class="chip">拓展 · 本章例句与辨析</span>${example(p)}<p>${esc(p[2])}</p></div>`}
function paper(p){return `<details><summary>P.${+p[0]}　${esc(p[1][0])}</summary><div class="lines">${p[1].slice(1).map(l=>/^(?:[AB]：|[ぁ-んァ-ン一-龯])/u.test(l)&&/[ぁ-ん]/.test(l)&&!/[「」；]/.test(l)&&!/[这说与为记听个译场语读]/.test(l)?esc(l)+audioButton(l.replace(/^[AB]：/,'')):esc(l)).join('\n')}</div></details>`}
function unit(a){
 let u=D.units[a];if(!u||!u.pages||!(/^[UG]\d\d$/.test(a)))return home()
 let l=all.filter(x=>x.u===a),q=[...new Set(l.map(r=>r.q).filter(Boolean))]
 return back()+mono(a)+`<h1>${esc(u.t)}</h1>${esc(u.z)}${u.pages.slice(0,1).map(paper).join('')}${u.diff?`<p class="note">${esc(u.diff)}</p>`:''}${extra(u)}${link('本章测验','quiz/test/'+a,'wide primary')}`+groups.filter(x=>x.rows[0].u===a).map(groupTile).join('')+u.pages.slice(1).map(paper).join('')+q.map(exercises).join('')
}
function exercises(n){return [n,n+1].map(x=>paper([x,D.pages[x]])).join('')}
let sounds=[]
function audioButton(s){let i=sounds.push(s)-1;return btn(icon(6),`play([sounds[${i}]])`,'flat')}
function example([jp,cn,,k]){return `<div class="ex">${audioButton(jp)}<div lang="ja" class="jp">${opt.hideJP?btn('点此查看日文','this.replaceWith(this.nextElementSibling.textContent)','link')+'<span hidden>'+esc(jp)+'</span>':esc(jp)}</div>${k&&opt.kana&&!opt.hideJP?`<small>${esc(k)}</small>`:''}${cn&&!opt.hideCN?`<div class="sub">${esc(cn)}</div>`:''}</div>`}
function related(r){
 let g=r.u[0]==='G',rel=[]
 const tokens=t=>t.split('：')[0].split(/[／・→]/).filter(x=>x.length>=2&&/[ぁ-ん]/.test(x))
 const match=(s,g)=>tokens(g.t).some(t=>s.e.some(([j])=>j.includes(t)||t==='ておく'&&/てお[きいかこ]/.test(j)))
 rel=g?D.s.filter(s=>match(s,r)):D.g.filter(x=>match(r,x))
 return rel.length?'<h2>相关'+(g?'搭配':'语法')+' · 字面匹配</h2>'+rel.slice(0,6).map(tile).join(''):''
}
function card(id,learn=false){
 let r=map[id];if(!r?.u)return home()
 let g=id.startsWith('G'),u=D.units[r.u],l=g?D.g:D.s,i=l.indexOf(r),j=i+1
 return `<div class="between">${back()}${link(esc(r.u)+' · '+esc(u.t),'unit/'+r.u,'link')}${btn(st(r).star?'★':'☆',`log('star','${id}',!stats['${id}']?.star);render(false)`)}</div>
 <article class="panel">${mono(id+'　/　'+r.h+(r.p?'　P.'+r.p:''))}<h1 lang="ja">${esc(r.t)} ${g?'':audioButton(r.t)}</h1>
 <p class="sub">${g?'接续　':'读音　'}${esc(r.k)}</p><p>${esc(r.z)}</p>
 <div class="row">${btn('▶ 连读',`speakCard('${id}')`)}${btn('循环',`speakCard('${id}',true)`)}${btn(opt.hideJP?'恢复日文':'隐藏日文',"toggle('hideJP')")}${btn(opt.hideCN?'显示中文':'隐藏中文',"toggle('hideCN')")}</div>
 ${r.e.map((e,k)=>(e[2]&&e[2]!==r.e[k-1]?.[2]?`<h3 class="rust">${esc(e[2])}</h3>`:'')+example(e)).join('')}
 ${r.plus?'<h3>拓展例句</h3>'+example(r.plus):''}${r.diff?`<h3>辨析与易错</h3>${esc(r.diff)}`:''}
 </article>${learn?`<strong>能独立说出来吗？</strong><div class="grid">${['不会','模糊','掌握','熟练'].map((s,i)=>btn(s,`rate('${id}',${i})`,i>1?'primary':'')).join('')}</div>`:link(seen(r)?'重新评估掌握程度':'加入学习并自评','single/'+id,'primary wide')}
 <div class="between bar">${i?link('‹ 上一条','card/'+l[i-1].id):''}${link('本章目录','unit/'+r.u)}${j<l.length?link('下一条 ›','card/'+l[j].id):''}</div>
 <details><summary>我的笔记</summary><textarea rows="4" onchange="log('note','${id}',this.value)">${esc(st(r).note)}</textarea></details>
 ${r.q?exercises(r.q):u.pages.slice(1).map(paper).join('')}${extra(u)}${related(r)}`
}
function rate(id,v){
 let k=id[0]==='U'?'s':'g',old=seen(map[id]);log('rate',id,v)
 let t=days[day][k]
 halt();if(old||!first(k)||t===opt[k]||id.endsWith('-25')&&k==='s'){
 V.innerHTML=`<div class="panel"><h1>${old?'复习已记录':t===opt[k]?'已完成今日这部分':'已记录学习进度'}</h1><p>今天已学 ${t} 项，目标 ${opt[k]} 项。</p><div class="row">${link('回到今日','home','primary')}${first(k)?link('继续学习',next(k)):''}${link('查看本章练习','unit/'+map[id].u)}</div></div>`;scrollTo(0,0)
 }else go(next(k))
}
function find(){return back()+`<h1>查询</h1><input type="search" id="query" placeholder="中文、日语、假名或例句" value="${esc(search)}" oninput="search=this.value;results()"><div class="row bar">${(GRAMMAR?['予定','ように','に／で','省略','可能形','ておく']:['予定','都合','予約','連絡','仕事','電車']).map(w=>btn(w,`$('#query').value=search='${w}';results()`,'chip')).join('')}</div><select onchange="results()" id="scope">${(GRAMMAR?['全部','素材','语法','例句']:['全部','','','例句']).map((t,i)=>t&&`<option value="${i}">${t}</option>`).join('')}</select><div id="results"></div>`}
function results(limit=40){
 let terms=search.trim().split(/\s+/).map(norm).filter(t=>t&&t!=='区别'),i=+$('#scope').value
 if(!terms.length){$('#results').textContent='可用空格组合搜索，例如「'+(GRAMMAR?'は が 区别':'予定 立てる')+'」。';return}
 let l=(i===1?D.s:i===2?D.g:all).filter(r=>terms.every(t=>(i===3?norm(JSON.stringify(r.e)):r.key).includes(t)))
 let rank=r=>norm(r.t)===terms[0]?3:norm(r.t).startsWith(terms[0])?2:terms.some(t=>norm(r.t).includes(t))?1:0
 l.sort((a,b)=>rank(b)-rank(a))
 let p=i>1?[]:Object.keys(D.units).filter(a=>terms.every(t=>norm(JSON.stringify(D.units[a])).includes(t))&&(i===0||a[0]==='U'))
 $('#results').innerHTML=mono(l.length+' 条 · '+p.length+' 个相关章节')+l.slice(0,limit).map(tile).join('')+(l.length>limit?btn('更多',`results(${limit+40})`):'')+p.map(a=>item(a.slice(1),D.units[a].t,D.units[a].z,'unit/'+a)).join('')+((i===0||i===2)?(D.appendix?.G||[]).filter(([n,x])=>n>=477&&terms.every(t=>norm(x.join('')).includes(t))).map(paper).join(''):'')
}
function practice(){
 return `<h1>复习与测验</h1><div class="panel"><div class="between"><strong>到期 ${due().length} 项</strong>${link('开始复习','quiz/due','primary')}</div><p class="sub">每轮最多 30 项。不会的项目 10 分钟后再练，其他按 1、3、7、14、30、60 天复习。</p></div>`+
 [['译','汉译日','先开口，再看参考表达','cn'],['聴','盲听辨识','听日语，回忆意思','listen'],['間','延迟回译','看中文，倒计时后播放','delay'],['選','选择测验',GRAMMAR?'辨认搭配与语法专题':'看中文，选出对应搭配','test'],['穴','例句填空','恢复句中省略的部分','cloze'],['総','综合小考','混合训练 · 最多 30 题','mix']].map(([s,t,d,m])=>item(s,t,d,'quiz/'+m)).join('')+item('誤','错题本','重新练习后答对可移出','list/wrong',all.filter(x=>st(x).wrong).length)+item('★','我的收藏','重点项目','list/star',all.filter(x=>st(x).star).length)+item('記','笔记','查看个人备注','list/note')
}
function list(a){let l=all.filter(r=>['wrong','star','note'].includes(a)&&st(r)[a]);return back()+`<h1>${a==='wrong'?'错题本':a==='note'?'笔记':'收藏'} · ${l.length}</h1>`+(l.length?link('集中练习','quiz/'+a,'primary')+l.map(tile).join(''):'还没有记录')}
function shuffle(l){l=l.slice();for(let i=l.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]]}return l}
function answer(){
 let r=quiz.rows[quiz.i],g=r.u.startsWith('G')
 if(!g&&['cn','delay'].includes(quiz.m)&&r.plus&&quiz.i%2===1)return r.plus
 return g?r.e[quiz.ex%r.e.length]:[r.t,r.z]
}
function question(){
 let [,m,a]=route.split('/')
 if(!quiz||quiz.route!==route){
 let l=a?all.filter(r=>r.u===a):m==='due'?due():['star','wrong','note'].includes(m)?all.filter(x=>st(x)[m]):all.filter(seen)
 let sample=!l.length&&['cn','listen','test','mix','cloze','delay'].includes(m)&&!a
 if(sample)l=D.s.slice(0,opt.s).concat(D.g.slice(0,opt.g))
 if(!l.length)return back()+'<h2>目前没有待练习项目</h2>'+link('回到今日','home')
 let size=a?l.length:m==='mix'||m==='due'?30:m==='cn'?Math.max(1,opt.q-(days[day]?.q||0))||opt.q:opt.q
 if(m==='cn'&&(days[day]?.q||0)>=opt.q)size=opt.q
 quiz={route,m,sample,rows:(m==='due'?l:shuffle(l)).slice(0,size),i:0,ok:0,ex:0}
 }
 let q=quiz,r=q.rows[q.i],pos=q.i
 if(!r){let text=`<div class="panel"><h1>本轮结束</h1><p>答对 ${q.ok} / ${q.rows.length}　·　${Math.round(q.ok/q.rows.length*100)}%</p><div class="row">${link('返回今日','home','primary')}${link('查看错题','list/wrong')}${link('更多训练','practice')}</div></div>`;quiz=null;return text}
 q.mode=m==='mix'?['test','cn','listen','cloze'][q.i%4]:m
 let mode=q.mode,[jp,cn]=answer(),g=r.u[0]==='G',test=mode==='test',cloze=mode==='cloze',listen=mode==='listen',delay=mode==='delay'
 let prompt=test?r.z:listen?'听完后，说出中文意思':cn
 if(cloze){
 let sentence=r.e[q.ex%r.e.length][0],pieces=sentence.match(/[一-龯々]+[ぁ-ん]{0,2}|[ァ-ヶー]{2,}/g)||[]
 let part=pieces.sort((a,b)=>b.length-a.length)[0]||sentence.slice(0,2)
 prompt=sentence.replace(part,'（　　）');jp=sentence;cn=g?r.e[q.ex%r.e.length][1]:r.z
 }
 let options=''
 if(test){q.opts??=shuffle([r,...shuffle((g?D.g:D.s).filter(x=>x.t!==r.t)).slice(0,3)])
 options=q.opts.map((o,i)=>btn(esc(o.t),`choose(${i})`,'opt')).join('')}
 if(delay&&!q.show)setTimeout(()=>{if(quiz===q&&pos===q.i&&q.i===Number($('#step')?.dataset.i)&&!q.show&&route===q.route)play([jp])},opt.gap*1000)
 return back()+mono('第 '+(q.i+1)+' / '+q.rows.length+' 题'+(q.sample?' · 未学预练':''))+bar(q.i+1,q.rows.length)+`<div class="panel question"><small>${test?GRAMMAR?'选择对应的搭配或语法专题':'选择对应的搭配':cloze?'补全原句，允许自然变体':delay?opt.gap+' 秒后播放日语':listen?'盲听辨义':'请用日语表达'}<span id="step" data-i="${q.i}"></span></small><h2>${esc(prompt)}</h2>${listen?audioButton(jp):''}
 ${q.show?`<hr><strong>${test?(q.chosen?'答对了':'再记一次')+' · '+esc(r.t):'参考答案'}</strong>${example([jp,cn])}<p>${esc(r.t)}</p>${test?btn('下一题','score(quiz.chosen)','primary'):`<div class="pair bar">${btn('再练','score(false)')}${btn('答对了','score(true)','primary')}</div>`}`:test?options:btn('核对答案','quiz.show=true;render()','primary')}</div>`
}
function choose(i){quiz.chosen=quiz.opts[i]===quiz.rows[quiz.i];quiz.show=true;render()}
function score(v){
 let q=quiz,r=q.rows[q.i],pos=q.i
 log(q.m==='cn'?'quiz':'test',r.id,v)
 if(q.m==='due'||q.m==='wrong'&&seen(r))log('rate',r.id,v?2:0)
 if(v)q.ok++
 q.i++;q.show=false;q.opts=null;q.ex=Math.floor(Math.random()*9);render()
}
const chunks=new Map()
function chunk(i){
 if(!chunks.has(i)){
 if(chunks.size>=4)chunks.delete(chunks.keys().next().value)
 let pending=fetch('./charon/'+i+'.bin').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).catch(e=>{chunks.delete(i);throw e})
 chunks.set(i,pending);pending.then(data=>{pending.ready=data},()=>{})
 }
 return chunks.get(i)
}
function mediaMode(){
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
}
function showPlayer(i,total){
 let box=$('#player')
 box.style.cssText='width:min(94vw,390px);background:var(--tile);padding:8px 12px;border-radius:16px;box-shadow:0 3px 20px #0003;border:1px solid var(--line)'
 box.innerHTML='<div class="between"><small id="track">正在加载 '+(i+1)+' / '+total+'</small>'+btn('关闭','halt()','flat')+'</div>'
 mp.controls=true;mp.preload='auto';mp.playsInline=true;mp.muted=false;mp.volume=1
 mp.style.cssText='display:block;width:100%;height:44px'
 box.append(mp)
}
let seq=0,sleep,utter,watch,clipURL,pack,mp=new Audio()
function halt(){
 ++seq;clearTimeout(sleep);clearTimeout(watch);mp.onended=mp.onerror=mp.onplaying=null;mp.pause()
 $('#player').removeAttribute('style')
 if(clipURL){URL.revokeObjectURL(clipURL);clipURL=null}
 if(utter)window.speechSynthesis?.cancel()
 utter=null;$('#player').innerHTML=''
}
function play(l,times=1){
 halt()
 let n=seq,i=0
 async function run(){
 if(n!==seq)return
 let s=l[i%l.length],range=pack?.idx[s],turn=i
 function valid(){return n===seq&&i===turn}
 function finish(){if(!valid())return;clearTimeout(watch);if(++i<l.length*times){if($('#track'))$('#track').textContent='下一句 · '+opt.gap+' 秒后播放';sleep=setTimeout(run,opt.gap*1000)}else halt()}
 function fail(){if(!valid())return;halt();toast(range?'音频未启动，请点按喇叭重试':'本段无录音，系统朗读未启动')}
 $('#player').innerHTML=btn('■ 停止 · '+(i+1)+'/'+l.length,'halt()','primary')
 if(range){
 mediaMode()
 showPlayer(i,l.length*times)
 let clip
 if(pack.remote){
 try{
 let pending=chunk(range[0])
 let buf=pending.ready || await pending
 if(!valid())return
 clip=new Blob([buf.slice(range[1],range[2])],{type:'audio/mpeg'})
 }catch{if(valid()){halt();toast('音频加载失败，请联网重试')}return}
 }else clip=pack.blob.slice(range[0],range[1],'audio/mpeg')
 if(clipURL)URL.revokeObjectURL(clipURL)
 clipURL=URL.createObjectURL(clip)
 mp.src=clipURL;mp.defaultPlaybackRate=opt.rate;mp.playbackRate=opt.rate
 mp.onended=finish
 function prompt(){if(valid()&&$('#track'))$('#track').textContent='请点下方 ▶ 播放 · '+(i+1)+' / '+l.length*times}
 mp.onplaying=()=>{if(valid()&&$('#track'))$('#track').textContent='播放中 · '+(i+1)+' / '+l.length*times}
 mp.onerror=()=>{if(valid()&&$('#track'))$('#track').textContent='音频无法解码，请到「我的」测试'}
 try{await mp.play()}catch{prompt()}
 return
 }
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return fail()
 let u=utter=new SpeechSynthesisUtterance(s);u.lang='ja-JP';u.rate=opt.rate
 let voices=speechSynthesis.getVoices().filter(v=>/^ja/i.test(v.lang)),voice=voices.find(v=>v.localService)||voices[0]
 if(voice)u.voice=voice
 u.onstart=()=>{if(valid())clearTimeout(watch)}
 watch=setTimeout(fail,5500);u.onend=finish;u.onerror=fail
 if(speechSynthesis.paused)speechSynthesis.resume()
 speechSynthesis.speak(u)
 }
 run()
}
async function resetStudy(){
 let kept=Object.fromEntries(Object.entries(events).filter(([,e])=>['star','note'].includes(e.type)))
 await kv('events',kept);events=kept;quiz=null;recalc();halt();go('home');toast('已从第一组开始，教材、收藏和笔记已保留')
}
function audioOptions(){
 return `<section class="panel"><h3>${pack?.remote?'有声教材 · Google Charon 男声 · 5.0':'日语朗读'}</h3><p class="sub">日语男声试听 · 名前さえ知らない。若听不到，请检查媒体音量、静音开关和蓝牙输出。</p><audio controls preload="none" style="width:100%" src="./charon/sample.mp3"></audio><p class="sub">下方按钮测试教材音频。</p>
 <div class="row">${btn('试听日语', "play(['名前さえ知らない。'])")}</div>
  <p>${btn('仅清除本机学习记录',"if(confirm('清除本机学习历史、错题和复习安排？'))resetStudy()",'link')}</p></section>`
}
function speakCard(id,loop){let r=map[id];play(r.e.map(e=>e[0]).concat(r.plus?[r.plus[0]]:[]),loop?opt.repeat:1)}
function toggle(k){
 opt[k]=!opt[k]
 if(k==='hideJP'&&opt.hideJP)opt.hideCN=false
 if(k==='hideCN'&&opt.hideCN)opt.hideJP=false
 kv('config',{...opt,hideJP:false,hideCN:false})
 render(false)
}
function setting(k,t,options){return `<label class="between bar">${t}<select onchange="opt['${k}']=+this.value;kv('config',opt)">${options.map(v=>`<option ${opt[k]===v?'selected':''}>${v}</option>`).join('')}</select></label>`}
function me(){
 let dates=Object.keys(days).filter(d=>days[d].s+days[d].g+days[d].q+days[d].rev+days[d].test>0).sort()
 let m=new Date(day.slice(0,7)+'-01T00:00:00Z');m.setUTCMonth(m.getUTCMonth()+month)
 let ym=m.toISOString().slice(0,7),n=new Date(Date.UTC(m.getUTCFullYear(),m.getUTCMonth()+1,0)).getUTCDate()
 let streak=0,now=Date.now()-(dates.includes(day)?0:86400000);while(dates.includes(date(now-streak*86400000)))streak++
 return `<h1>学习记录</h1>${audioOptions()}<div class="panel"><div class="between"><b>累计 ${dates.length} 天</b><b>连续 ${streak} 天</b><b>${Math.floor(Object.values(days).reduce((s,h)=>s+h.sec,0)/60)} 分钟</b></div>
 <div class="between bar">${btn('‹','month--;render(false)')}${ym}${btn('›','month++;render(false)')}</div>
 <div class="calendar">${[...'日一二三四五六'].map(a=>'<small>'+a+'</small>').join('')}${'<span></span>'.repeat(m.getUTCDay())}${Array.from({length:n},(_,i)=>{let d=ym+'-'+String(i+1).padStart(2,'0');return `<span class="${dates.includes(d)?'studied':''} ${d===day?'current':''}">${i+1}</span>`}).join('')}</div>
 <p>已学 ${all.filter(seen).length}　掌握 ${all.filter(r=>st(r).level>=2).length}　错题 ${all.filter(r=>st(r).wrong).length}</p>
 <details><summary>学习明细</summary>${dates.reverse().map(d=>{let h=days[d];return `<p>${d} · ${Math.floor(h.sec/60)} 分钟<small>素材 ${h.s}　${GRAMMAR||h.g?`语法 ${h.g}　`:''}复习 ${h.rev}　答对 ${h.ok}/${h.q+h.test}</small></p>`}).join('')}</details></div>
 <h2>教材与记录</h2><div class="panel"><p>${trial?'体验内容': '完整教材'} · ${D.s.length} 搭配${GRAMMAR?` / ${D.g.length} 语法`:''}</p>
 <div class="row">${btn('重新加载','location.reload()','primary')}${btn('导出进度','download()')}${btn('合并进度','pick(0)')}</div><small>进度备份含笔记，不含教材和登录信息。建议定期导出，清除网站数据会删除本机记录。</small></div>
 <details><summary>每日目标与显示</summary>${setting('s','搭配数',[5,10,15,20,25,30,40,50])}${GRAMMAR?setting('g','语法数',[1,2,3,4,5,6,8]):''}${setting('q','汉译日题数',[3,5,10,15,20,30])}<div class="row">${btn('深色模式',"toggle('dark')")}${btn('大字模式',"toggle('big')")}</div></details>
 <details><summary>日语语音与读音</summary>${setting('rate','朗读速度',[0.7,0.8,1,1.2])}${setting('gap','间隔或延迟（秒）',[1,2,3,4,5,8,10])}${setting('repeat','循环遍数',[2,3,5,10])}${btn(opt.kana?'关闭例句假名':'显示例句假名',"toggle('kana')")}<p class="sub">搭配和例句的假名为自动标注，多音词请结合语境核对。有声版优先播放 MP3，未收录的段落使用系统朗读。</p></details>
 ${cloudPanel()}<p class="sub">按日本时间统计。每 15 秒记录一次活跃学习时间。学习目标为建议量，可随时继续。</p>`
}
function download(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({hiyori:1,events})],{type:'application/json'}));a.download='hiyori-'+day+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
function pick(){
 let f=$('#file');f.value=''
 f.onchange=async()=>{if(!f.files.length)return
 try{let x=JSON.parse(await f.files[0].text())
 if(x.hiyori!==1)throw Error();merge(x.events);save()
 render();toast('进度已合并')
 }catch{toast('导入失败，请选择进度备份 JSON 文件')}}
 f.click()
}
function merge(batch){
 for(let [k,e] of Object.entries(batch))if(/^[\da-f-]{36}$/.test(k)&&/^(?:[UG]\d\d-\d\d|clock)$/.test(e.id)&&typeof e.at==='number'&&Number.isFinite(new Date(e.at).getTime())&&['quiz','rate','test','time','star','note'].includes(e.type)&&(e.type==='note'?typeof e.v==='string':e.type==='rate'||e.type==='time'?Number.isInteger(e.v)&&e.v>=0&&e.v<100:typeof e.v==='boolean'))events[k]=e
 recalc()
}
let cloud=null,statusText='未连接 · 仅保存在本机',job,busy=false
function cloudPanel(){return `<details><summary>跨设备同步 · ${esc(statusText)}</summary><p>仅同步进度、收藏与笔记。教材自动加载。仅连接你自己的 Supabase 项目。</p>
 ${cloud?`<p>${esc(cloud.url)}</p>${btn('立即同步','sync(true)')} ${btn('断开本机','disconnect()')}`:`<p class="sub">在自己的项目运行 <a href="cloud.sql">cloud.sql</a> 并创建邮箱用户。请勿填写管理员密钥。在同一设备上请只用一个账号。</p><input id="url" placeholder="https://项目编号.supabase.co"><input id="key" placeholder="sb_publishable_…"><input type="email" id="email" placeholder="账号邮箱"><input type="password" id="pass" placeholder="账号密码">${btn('登录并合并本机记录','connect()','primary')}`}</details>`}
async function send(c,path,data,token){
 let res=await fetch(c.url+path,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)})
 if(!res.ok)throw Error('连接失败 '+res.status)
 return res.json()
}
async function connect(){
 let c={url:$('#url').value.trim().replace(/\/$/,''),key:$('#key').value.trim()}
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.url)||!/^sb_publishable_/.test(c.key))return toast('请使用 Supabase 项目地址和可发布密钥')
 try{let auth=await send(c,'/auth/v1/token?grant_type=password',{email:$('#email').value.trim(),password:$('#pass').value})
 c.refresh=auth.refresh_token;c.token=auth.access_token;c.until=auth.expires_at;cloud=c;await kv('cloud',c);await sync(true)}
 catch{toast('登录失败，请检查账号和项目设置')}
}
async function disconnect(){cloud=null;await kv('cloud',null);statusText='已断开 · 仅本机';render(false)}
function schedule(){clearTimeout(job);if(cloud)job=setTimeout(sync,3500)}
async function sync(manual=false){
 if(!cloud||busy)return
 busy=true;let c=cloud
 try{
 if(!c.until||c.until<Date.now()/1000+90){
 let auth=await send(c,'/auth/v1/token?grant_type=refresh_token',{refresh_token:c.refresh})
 if(c!==cloud)return
 c.refresh=auth.refresh_token;c.token=auth.access_token;c.until=auth.expires_at;await kv('cloud',c)}
 let remote=await send(c,'/rest/v1/rpc/hiyori_merge',{batch:events},c.token)
 if(c!==cloud)return
 merge(remote);await kv('events',events);statusText='已同步 '+new Date().toLocaleTimeString()
 }catch{statusText='同步失败 · 本机记录保留'}finally{busy=false;if(manual)toast(statusText);if(route==='home'||route==='me')render(false)}
}
let active=Date.now()
for(let k of ['click','scroll','keydown','touchstart'])addEventListener(k,()=>active=Date.now(),{passive:true})
setInterval(()=>{if(db&&D&&!document.hidden&&Date.now()-active<90000&&/^(study|card|quiz|unit)\//.test(route)&&!route.endsWith('complete'))log('time','clock',15)
 if(route==='home'&&date()!==day)render()},15000)
addEventListener('online',()=>sync())
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&db&&D){active=Date.now();if(date()!==day)render();sync()}})
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>toast('离线缓存未开启'))
const cuts=[[],[2,5,9,12,14,16,18,20,22,25],[4,6,11,13,16,18,22,25,29,33,34],[4,6,9,11,14,17,20,22,25,27],[4,9,13,18,22],[5,9,12,16,20,25],[3,7,12,16,19,22,25],[5,10,13,17,21,25],[4,7,12,16,20,25,28],[3,6,12,15,18,22,25],[2,5,10,13,16,20,24,27],[5,8,11,15,20,24,27],[3,6,9,11,15,19,22,25,29],[4,8,12,16,20,23,26,29,32,36,38]]
const names=['制定与确认计划','判断是否有空','调整、提前与推后','取消与不确定性','自然协调的会话']
let groups=[],byId={}
function groupBook(){
 groups=[];byId={}
 for(let r of all){
 let i=+r.id.slice(-2),g=r.u[0]==='G',n=g?cuts[+r.u.slice(1)].findIndex(x=>x>=i):Math.floor((i-1)/5)
 let key=r.u+'/'+n
 if(groups.at(-1)?.key!==key)groups.push({key,rows:[],g,n})
 let a=groups.at(-1);a.rows.push(r);byId[r.id]=a
 }
 for(let a of groups){
 let r=a.rows[0]
 a.title=a.g?a.rows.map(x=>x.t.split('：')[0]).join(' · '):r.h==='入门体验'?names[a.n]:r.h
 if(r.id==='G01-03')a.title='は 与 が · 主题、对比和焦点'
 if(r.id==='G02-07')a.title='可能、被动、使役与使役被动'
 }
}
function groupTile(a){
 let l=a.rows
 return item(String(a.n+1),a.title,l.map(r=>r.t).join('　'),'study/'+l[0].id,l.filter(seen).length+'/'+l.length)
}
function groupPage(id){
 let a=byId[id];if(!a?.rows)return home()
 let l=a.rows,r=l[0],u=D.units[r.u],ix=groups.indexOf(a),other=groups[ix+1],prev=groups[ix-1],g=a.g
 let note={'U01-01':'先分清谁在安排。予定が入る 表示有事了，予定を入れる 表示主动排进去。予定が決まる 说安排已定，予定を立てる 说拟定计划。','U01-06':'都合がいい 表示方便，つく 表示能安排开，つける 强调主动腾时间。','G01-03':'「誰が行く？」「私が行く。」回答谁去。换成「私は行く」时，谈的是我这边的决定，其他人未必去。','G02-07':'用同一个动词比较。書ける 能写，書かれる 被写，書かせる 让人写，書かせられる／書かされる 被迫写。'}[r.id]
 return `<div class="between">${back()}${link(esc(u.t),'unit/'+r.u,'link')}</div>${mono(r.u+' · 第 '+(a.n+1)+' 组 · '+l.length+(g?' 个专题':' 个搭配'))}<h1>${esc(a.title)}</h1>
 ${note?'<p class="note">'+esc(note)+'</p>':''}
 <div class="panel">${l.map(x=>`<p><b lang="ja">${esc(x.t)}</b>　${g?'':audioButton(x.t)}<small>${esc(g?x.k:x.z)}</small></p>`).join('')}</div>
 <div class="row">${btn('▶ 整组连读',`readGroup('${r.id}')`,'primary')}${btn('循环',`readGroup('${r.id}',true)`)}${btn(opt.hideJP?'恢复日文':'隐藏日文',"toggle('hideJP')")}${btn(opt.hideCN?'显示中文':'隐藏中文',"toggle('hideCN')")}</div>
 ${l.map((x,i)=>`<article class="panel"><div class="between">${mono(x.id+(x.p?' · P.'+x.p:''))}${link('单条详情 ›','card/'+x.id,'link')}</div><h2 style="margin-top:.25em">${esc(x.t)} ${g?'':audioButton(x.t)}</h2><small>${esc(x.k)}</small>${g?'<p>'+esc(x.z)+'</p>':''}
 ${x.e.map((e,k)=>(e[2]&&e[2]!==x.e[k-1]?.[2]?'<h3 class="rust">'+esc(e[2])+'</h3>':'')+example(e)).join('')}${x.plus?example(x.plus):''}${x.diff?'<p class="note">'+esc(x.diff)+'</p>':''}</article>`).join('')}
 <h2>整组回忆</h2><p>合上例句，试着把下面的提示用日语说出来。</p>
 ${l.map(x=>`<details><summary>${esc(g?x.e[0][1]:x.z)}</summary>${example(g?x.e[0]:[x.t,x.k])}</details>`).join('')}
 <h3>这组能独立说出来吗？</h3><div class="grid">${['不会','模糊','掌握','熟练'].map((s,i)=>btn(s,`finishGroup('${r.id}',${i})`,i>1?'primary':'')).join('')}</div>
 <div class="between">${prev?.g===g?link('‹ 上一组','study/'+prev.rows[0].id):''}${link('本章练习','unit/'+r.u)}${other?.g===g?link('下一组 ›','study/'+other.rows[0].id):''}</div>`
}
function readGroup(id,loop=false){play(byId[id].rows.flatMap(r=>r.e.map(e=>e[0])),loop?opt.repeat:1)}
function finishGroup(id,v){
 let a=byId[id],k=a.g?'g':'s',old=days[day]?.[k]||0
 let pending=a.rows.filter(x=>!seen(x))
 for(let r of pending.length?pending:a.rows)log('rate',r.id,v)
 stop()
 let t=days[day][k]
 if(!pending.length||!first(k)||old<opt[k]&&t>=opt[k]||first(k).u!==a.rows[0].u){
 V.innerHTML=`<section class="panel"><h1>本组已完成</h1><p>今天已学 ${t} 个${a.g?'专题':'搭配'}，目标 ${opt[k]} 个。</p><div class="row">${link('回到今日','home','primary')}${first(k)?link('继续学习',next(k)):''}${link('本章练习','unit/'+a.rows[0].u)}</div></section>`;scrollTo(0,0)
 }else go(next(k))
}

start()
