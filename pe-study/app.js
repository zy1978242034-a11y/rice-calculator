const $=s=>document.querySelector(s)
const main=$('#app')
const icons={
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 words:'M4 3h16v18H4zM8 3v18m4-13h5m-5 5h5',
 mic:'M9 5a3 3 0 016 0v7a3 3 0 01-6 0ZM5 11a7 7 0 0014 0m-7 7v4m-4 0h8',
 review:'M3 5v6h6M3 11a9 9 0 119 10M12 7v5l4 2',
 star:'M6 3h12v18l-6-4-6 4Z',
 next:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7',play:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
 ok:'m4 12 5 5L20 6',more:'M4 6h16M4 12h16M4 18h16',stop:'M6 6h12v12H6Z',plan:'M3 5h18v16H3ZM7 2v6m10-6v6M3 11h18m-14 5h3m4 0h3'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const key='pe-study-v1'
let state={week:0,done:{},saved:{},cards:{},last:'B01',page:190,rate:0.9,...JSON.parse(localStorage.getItem(key)||'{}')}
let db,termMap={},parts={},speech=[],mode=0,cat=0,query='',priority=false,limit=30,deck=[],seen=0,active=null,timer,observer,focusPage
const save=()=>localStorage.setItem(key,JSON.stringify(state))
const notice=s=>{clearTimeout(timer);$('#toast').textContent=s;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3600)}
const button=(act,body,cl='',label='')=>`<button class="${cl}" data-act="${act}" ${label?'aria-label="'+label+'"':''}>${body}</button>`
const fav=id=>button('save:'+id,icon('star'),'fav '+(state.saved[id]?'on':''),'收藏或取消收藏')
const play=(t,lang='ja-JP')=>button('play:'+(speech.push([t,lang])-1),icon('play'),'play',lang=='ja-JP'?'播放日语':'播放英语')
const heading=(name,back='home')=>`<div class="top"><div class="flex"><a class="round" href="#${back}" aria-label="返回">${icon('back')}</a><h1>${name}</h1></div><a class="round" href="#settings" aria-label="学习设置">${icon('more')}</a></div>`
const row=(href,num,title,sub='',done=false)=>`<a class="row" href="#${href}"><span class="num">${num}</span><div class="grow"><b>${esc(title)}</b><small>${esc(sub)}</small></div>${icon(done?'ok':'next')}</a>`
const group=items=>'<div class="list">'+items.join('')+'</div>'
const course=c=>row('read/'+c.id,c.id,c.name,c.ja,!!state.done[c.id])
const due=()=>db.terms.filter(t=>state.cards[t[0]]?.due<=Date.now())
const count=()=>Object.keys(state.done).length
const lessonIds=['B01','B02','B02','B03','B04','B05','B06','B07','B08','B09','B10','B11','B12','B13','B14','B18','B20','B23','B25','C03']
function home(){
 const c=parts[state.last],w=state.week
 const resume=state.started&&!state.done[c.id]
 const next=resume?c:db.chap.find(t=>!state.done[t.id])||c
 const page=resume?state.page:next.sections[0].page
 return `<header class="top"><div class="brand"><img src="icon180.png" alt="">晶圆研习</div><a href="#settings" class="round" aria-label="学习设置">${icon('more')}</a></header>
 <div class="hero"><img src="wafer.webp" alt=""><small>${resume?'继续学习':'今日课程'}　/　${next.id}</small><h1>${esc(next.name)}</h1><small>原书第 ${page} 页</small><br><a class="primary" href="#read/${next.id}/${page}">${resume?'接着读':'开始学习'} ${icon('next')}</a></div>
 <div class="bar"><h2>本周任务</h2><a class="link" href="#plan">20 周计划 ›</a></div>
 <div class="panel" style="margin-top:0"><div class="bar"><b>第 ${w+1} 周</b><small>已学 ${count()} / 31 章</small></div><div class="track"><div style="width:${count()/31*100}%"></div></div><p>${esc(db.weeks[w][0].split('：').slice(1).join('：'))}</p><a class="link" href="#read/${lessonIds[w]}">进入配套课程 ›</a></div>
 <div class="grid"><a class="tile" href="#quiz/priority">${icon('words')}<b>高频词自测</b><small>优先词 · 每组 10 个</small></a><a class="tile" href="#review">${icon('review')}<b>间隔复习</b><small>${due().length} 个词到期</small></a></div>
 <h2>现场演练</h2>${group([row('read/B14/245','01','同一事件的四种汇报长度','15 秒 · 30 秒 · 1 分钟 · 技术评审'),row('read/B21','02','交接与异常初报','晨会、电话与接班复述'),row('read/C01','03','维护前后怎么比较','看图表，回应现场追问')])}`
}
function catalog(oral){
 const blocks=oral?[[13,19,'现场表达'],[19,22,'完整对话'],[22,28,'数据案例']]:[[0,13,'技术与制造'],[13,22,'日语与现场沟通'],[22,28,'异常与案例'],[28,31,'入职准备']]
 return heading(oral?'现场口语':'教材目录')+(oral?'<p class="sub">进入课程后选「盲听」或「中译日」，点喇叭跟读，点文字下方按钮核对。</p>':'<a href="#plan" class="link">查看 20 周计划 ›</a>')+blocks.map(([a,b,t])=>'<h2>'+t+'</h2>'+group(db.chap.slice(a,b).map(course))).join('')+(!oral?group([row('refs','40','公开参考资料')]):'')
}
function renderPair(item,id){
 let [,zh,ja]=item
 if(item[0]=='img')return `<a href="${zh}" target="_blank"><img class="wide" src="${zh}" alt="教材图示，点按放大"></a>`
 if(item[0]=='formula')return `<div class="formula">${esc(zh).replace(/ {3,}/g,'\n')}</div>`
 if(item[0]=='title')return `<article><h3>${esc(zh)}</h3><small>${esc(ja)}</small></article>`
 if(item[0]=='table')return '<div class="scroll"><table>'+zh.map((r,i)=>'<tr>'+r.map(cell=>i?'<td>'+esc(cell)+'</td>':'<th>'+esc(cell)+'</th>').join('')+'</tr>').join('')+'</table></div>'
 let jp=`<p lang="ja" class="jp">${esc(ja)}</p>`,cn=`<p class="cn">${esc(zh)}</p>`
 let visible=[cn+jp,cn,'',jp][mode]
 let hidden=['',jp,cn+jp,cn][mode]
 return `<article id="${id}"><div class="tools"><small>${mode===2?'先听，再复述':''}</small>${fav(id)}${play(ja)}</div>${visible}${hidden?button('reveal','显示对照','answer')+'<div hidden>'+hidden+'</div>':''}</article>`
}
function read(id,page){
 const c=parts[id],next=db.chap[db.chap.indexOf(c)+1]
 if(!c||!c.sections)return home()
 state.started=true;state.last=id;state.page=c.sections.find(s=>s.page===Number(page))?.page||c.sections[0].page;save()
 const items=c.sections.map(s=>`<section class="chapter" id="p${s.page}" data-page="${s.page}"><h2>${esc(s.name)}</h2><small>${esc(s.ja)}</small>${group(s.items.map((item,i)=>renderPair(item,'s'+s.page+'_'+i)))}</section>`).join('')
 return heading(id+' · 研读',db.chap.slice(13,22).includes(c)?'oral':'book')+`<div class="sticky"><div class="bar"><select aria-label="章节内跳转" id="section">${c.sections.map(s=>`<option value="${s.page}">P${s.page} · ${esc(s.name)}</option>`).join('')}</select>${button('rate',state.rate+'×','secondary')}${button('stop',icon('stop'),'round','停止朗读')}</div>
 <div class="tabs">${['双语','中译日','盲听','日文'].map((s,i)=>button('mode:'+i,s,i===mode?'active':'')).join('')}</div></div>`+items+
 `<div class="grid">${button('done:'+id,state.done[id]?'已完成 ✓':'标记学完','primary')}<a class="secondary" href="#${next?'read/'+next.id:'home'}">${next?'下一章':'回首页'} ›</a></div>`
}
function term(t,full=false){
 const [id,n,z,j,k,en,ab,cn,jp,star,p]=t
 return `<article><div class="bar"><button class="grow" style="text-align:left" data-act="expand"><b>${star?'<span class="tag">★ </span>':''}${esc(z)}</b><br><span class="jp" lang="ja">${esc(j)}</span><br><small>${esc(k)}</small></button>${play(k.split('／')[0])}${fav(id)}</div><div class="detail" ${full?'':'hidden'}><div class="bar"><div class="sub">${esc(en)}</div>${play(en.split('/')[0],'en-US')}</div>${ab==='—'?'':'<b>'+esc(ab)+'</b>'}<p>${esc(cn)}</p><p class="jp" lang="ja">${esc(jp)}</p><div class="tools"><small>${id} · P${p}</small>${play(jp)}</div></div></article>`
}
function filtered(){
 const clean=s=>s.toLowerCase().replace(/\s/g,'')
 return db.terms.filter(t=>(!cat||t[1]===cat)&&(!priority||t[9])&&clean(t.slice(0,9).join(' ')).includes(clean(query)))
}
function results(){
 let list=filtered()
 $('#results').innerHTML=`<div class="bar"><small>${list.length} 个词 · 点词条查看释义</small>${list.length?button('practice','练习当前词表 ›','link'):''}</div>`+(cat?`<p class="sub">${esc(db.cats[cat-1][2])}</p>`:'')+group(list.slice(0,limit).map(t=>term(t)))+(limit<list.length?button('more','加载更多','secondary wide'):'')
}
function words(){
 return heading('术语词典')+`<div class="sticky"><input type="search" placeholder="查中文、日语、假名、英语或缩写" value="${esc(query)}" id="search"><div class="bar" style="margin-top:8px"><select id="category" aria-label="领域"><option value="0">全部 20 个领域</option>${db.cats.map(([n],i)=>`<option value="${i+1}" ${cat===i+1?'selected':''}>${i+1} · ${esc(n)}</option>`).join('')}</select>${button('priority','★ 优先词',priority?'primary':'secondary')}</div></div><div id="results"></div>`
}
function review(){
 let saved=Object.keys(state.saved).filter(id=>state.saved[id])
 const body=saved.map(id=>{
  if(termMap[id])return term(termMap[id],true)
  let [p,i]=id.slice(1).split('_')
  const c=db.chap.find(c=>c.sections.some(s=>s.page==p))
  if(!c)return ''
  let item=c.sections.find(s=>s.page==p).items[i]
  return `<article><a class="link" href="#read/${c.id}/${p}">${esc(c.name)} · P${p} ›</a><p>${esc(item[1])}</p><p class="jp" lang="ja">${esc(item[2])}</p><div class="tools">${fav(id)}${play(item[2])}</div></article>`
 })
 return heading('复习与收藏')+`<div class="panel"><small>待复习</small><h1>${due().length} 个词</h1><p class="sub">已练 ${Object.keys(state.cards).length} / 805 个词。按记忆情况安排下次复习。</p><a class="primary" href="#quiz/${due().length?'due':'priority'}">${due().length?'复习到期词':'学习优先词'}</a></div><div class="bar"><h2>我的收藏 · ${saved.length}</h2>${saved.some(s=>termMap[s])?'<a class="link" href="#quiz/saved">练收藏词 ›</a>':''}</div>`+(saved.length?group(body):'<p class="empty">在词典或课程中点书签，保存要复习的词和句子。</p>')
}
function startQuiz(type){
 const pool=type=='due'?due():type=='saved'?db.terms.filter(t=>state.saved[t[0]]):type=='filtered'?filtered():db.terms.filter(t=>t[9])
 for(let i=pool.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
 deck=pool.sort((a,b)=>Number(!!state.cards[a[0]])-Number(!!state.cards[b[0]])).slice(0,10)
 seen=0
 return quiz()
}
function quiz(){
 let t=deck[seen]
 if(!t)return heading('词汇自测','review')+`<div class="panel"><h2>${seen?'本组完成':'当前没有待练词'}</h2><p>本组已练 ${seen} 个词</p><a href="#review" class="primary">查看复习安排</a></div>`
 return heading('词汇自测','review')+`<div class="panel quiz"><div class="bar"><small>${seen+1} / ${deck.length}</small>${fav(t[0])}</div><p>先用日语说出名称，再解释它的用途。</p><h1>${esc(t[2])}</h1>${button('reveal','查看答案','secondary wide')}<div hidden>${term(t,true)}<div class="grid">${button('grade:0','需巩固 · 10 分钟','secondary')}${button('grade:1','记住了 · '+[1,3,7,14,30][state.cards[t[0]]?.step||0]+' 天','primary')}</div></div></div>`
}
function plan(){
 return heading('20 周学习计划')+'<a class="link" href="#read/B27">阅读学习方法与自测标准 ›</a>'+db.weeks.map(([z,j],i)=>`<div class="panel"><div class="bar"><b>第 ${i+1} 周</b>${button('week:'+i,i===state.week?'当前周 ✓':'设为当前周','link')}</div><p>${esc(z)}</p><p lang="ja" class="jp">${esc(j)}</p><div class="bar"><a class="link" href="#read/${lessonIds[i]}">配套课程 ›</a>${play(j)}</div></div>`).join('')
}
function settings(){
 return heading('学习设置')+`<div class="panel"><div class="bar"><b>朗读语速</b>${button('rate',state.rate+'×','secondary')}</div><div class="bar"><span>日语试听</span>${play('確認したいことが一つあります。')}</div><p class="sub">使用设备的系统语音。请打开媒体音量，确保 iPhone 已下载日语声音。缩写和设备编号请对照词典读音。</p></div><div class="panel"><b>安装与离线</b><p>用 Safari 打开本页，点分享，选择「添加到主屏幕」。添加后从图标联网打开一次。</p><p class="sub" id="cacheState">正在检查离线教材…</p></div><div class="panel"><b>学习记录</b><p>进度、收藏与复习安排仅保存在当前浏览器或主屏幕应用内。清除网站数据会删除记录。</p>${button('export','导出记录','secondary')} <label class="secondary">导入记录<input hidden id="import" type="file" accept=".json"></label></div><div class="panel"><b>关于教材</b><p>《日本广岛美光 PE 入职准备教材》个人学习版。人员、案例和数据为教学设定，现场操作、变更及放行权限以入职培训为准。</p><a href="#refs" class="link">40 项公开参考资料 ›</a></div>`
}
function stop(){
 if(active){active.onend=active.onerror=null;active=null}
 window.speechSynthesis?.cancel()
 document.querySelectorAll('.playing').forEach(el=>el.classList.remove('playing'))
}
function speak(n,btn){
 const was=btn.classList.contains('playing')
 stop()
 if(was)return
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return notice('当前环境没有语音服务，请用 Safari 打开')
 let [text,lang]=speech[n]
 if(lang==='ja-JP')text=text.replace(/（[a-zA-Z][^）]*）|\[S[^\]]+\]/g,'').replace(/^(表現|回答例|質問|注意点|PE|設備担当|レビュー担当)  /,'').replace(/^[^。：]{1,9}：/,'').replaceAll('DRAM','ディーラム').replaceAll('NAND','ナンド').replaceAll('HBM','エイチビーエム').replaceAll('nm','ナノメートル')
 const u=new SpeechSynthesisUtterance(text)
 u.lang=lang;u.rate=state.rate
 const v=speechSynthesis.getVoices().find(v=>v.lang.replace('_','-')===lang)
 if(v)u.voice=v
 active=u;btn.classList.add('playing')
 u.onend=()=>{if(active===u){active=null;btn.classList.remove('playing')}}
 u.onerror=()=>{if(active===u){u.onend();notice('朗读失败，请检查系统语音和媒体音量后重试')}}
 if(speechSynthesis.paused)speechSynthesis.resume()
 speechSynthesis.speak(u)
}
function jump(page){
 const el=document.getElementById('p'+page)
 if(el){window.scrollTo(0,Math.max(0,el.getBoundingClientRect().top+scrollY-$('.sticky').offsetHeight-15));state.page=+page;save()}
}
function route(keep=false){
 stop();speech=[];observer?.disconnect()
 const [tab='home',id,p]=(location.hash.slice(1)||'home').split('/')
 const nav=[['home','首页'],['book','课程'],['words','查词'],['mic','口语'],['review','复习']]
 let marked=tab==='read'?(db.chap.slice(13,22).includes(parts[id])?'oral':'book'):tab==='quiz'?'review':tab
 $('nav').innerHTML=nav.map(([k,t])=>{const ref=k==='mic'?'oral':k;return `<a class="${marked===ref?'on':''}" href="#${ref}">${icon(k)}${t}</a>`}).join('')
 if(!keep)mode=0
 const routes={home,book:()=>catalog(false),oral:()=>catalog(true),words,plan,review,settings,quiz:()=>startQuiz(id),read:()=>read(id,keep?focusPage:p),refs:()=>heading('参考资料','book')+group(db.refs.map(([name,url,z,j])=>`<article><a class="ref" href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a><p>${esc(z)}</p><p class="jp">${esc(j)}</p></article>`))}
 main.innerHTML=Object.hasOwn(routes,tab)?routes[tab]():home()
 if(tab==='words')results()
 window.scrollTo(0,0)
 if(tab==='read'&&Object.hasOwn(parts,id)){
  if(keep||p)jump(keep?focusPage:p)
  observer=new IntersectionObserver(entries=>{
   const entry=entries.find(e=>e.isIntersecting&&e.boundingClientRect.top<innerHeight*.65)
   if(entry&&$('#section')){$('#section').value=entry.target.dataset.page;state.page=+entry.target.dataset.page;save()}
  },{rootMargin:'-145px 0px -35% 0px'})
  document.querySelectorAll('.chapter').forEach(e=>observer.observe(e))
 }
 if(tab==='settings')cacheStatus()
}
async function cacheStatus(){
 let ok=false
 try{ok=(await caches.keys()).some(k=>k.startsWith('pe-study-v'))}catch{}
 if($('#cacheState'))$('#cacheState').textContent=ok?'离线缓存已建立。朗读取决于系统语音。':'离线缓存尚未就绪，请联网稍后重试。'
}
main.onclick=e=>{
 const b=e.target.closest('[data-act]');if(!b)return
 const [a,v]=b.dataset.act.split(':')
 if(a==='play')return speak(+v,b)
 if(a==='stop')stop()
 if(a==='rate'){const rates=[.75,.9,1,1.15];state.rate=rates[(rates.indexOf(state.rate)+1)%4];b.textContent=state.rate+'×';save()}
 if(a==='week'){state.week=+v;save();location.hash='home'}
 if(a==='expand'){const d=b.closest('article').querySelector('.detail');d.hidden=!d.hidden}
 if(a==='reveal'){b.nextElementSibling.hidden=false;b.hidden=true;b.style.display='none'}
 if(a==='mode'){focusPage=+$('#section').value;mode=+v;route(true)}
 if(a==='save'){state.saved[v]=!state.saved[v];save();b.classList.toggle('on',state.saved[v]);notice(state.saved[v]?'已收藏':'已取消收藏');if(location.hash==='#review'){let y=scrollY;route();scrollTo(0,y)}}
 if(a==='priority'){priority=!priority;limit=30;route()}
 if(a==='more'){limit+=40;results()}
 if(a==='practice')location.hash='quiz/filtered'
 if(a==='grade'){
  stop();const id=deck[seen++][0],step=state.cards[id]?.step||0
  state.cards[id]={step:+v?Math.min(4,step+1):0,due:Date.now()+(+v?[1,3,7,14,30][step]*86400000:600000)}
  save();speech=[];main.innerHTML=quiz();scrollTo(0,0)
 }
 if(a==='done'){state.done[v]?delete state.done[v]:state.done[v]=true;save();b.textContent=state.done[v]?'已完成 ✓':'标记学完'}
 if(a==='export'){
  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));link.download='PE-progress.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
}
main.oninput=e=>{if(e.target.id==='search'){query=e.target.value;limit=30;results();scrollTo(0,0)}}
main.onchange=async e=>{
 const el=e.target
 if(el.id==='category'){cat=+el.value;limit=30;results();scrollTo(0,0)}
 if(el.id==='section')jump(el.value)
 if(el.id==='import'&&el.files.length){
  try{
   const s=JSON.parse(await el.files[0].text())
   if(!Object.hasOwn(parts,s.last)||!Number.isInteger(s.week)||!db.weeks[s.week]||![.75,.9,1,1.15].includes(s.rate)||!Number.isInteger(s.page)||!s.saved||!s.done||!s.cards)throw Error()
   for(let [k,x] of Object.entries(s.cards))if(!termMap[k]||!Number.isFinite(x.due)||!Number.isInteger(x.step)||x.step<0||x.step>4)throw Error()
   if(Object.keys(s.saved).some(k=>!/^V\d{3}$|^s\d{3}_\d+$/.test(k)))throw Error()
   if(confirm('用备份覆盖本机学习进度和收藏？')){state=s;save();location.hash='home'}
  }catch{notice('无法读取这份学习记录')}
 }
}
async function init(){
 try{
  db=await (await fetch('./book.json')).json()
  termMap=Object.fromEntries(db.terms.map(t=>[t[0],t]))
  parts=Object.fromEntries(db.chap.map(c=>[c.id,c]))
  window.speechSynthesis?.getVoices()
  window.addEventListener('hashchange',()=>route())
  route()
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).then(cacheStatus).catch(()=>notice('离线缓存失败，请联网使用'))
 }catch(e){console.error(e);main.innerHTML='<h2>教材未能加载</h2><button class="primary" onclick="location.reload()">重新加载</button>'}
}
init()
