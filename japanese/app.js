const $=s=>document.querySelector(s), main=$('main'), pad=n=>('0'+n).slice(-2), day=()=>new Date(Date.now()+32400000).toISOString().slice(0,10), shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10), clock=s=>Math.floor(s/60)+':'+pad(Math.floor(s%60)), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'), key=v=>v.id+'_'+(v.start||0), valid=v=>v&&/^[\w-]{11}$/.test(v.id)&&v.lang==='ja'&&v.checked&&typeof v.auto==='boolean'&&typeof v.t==='string', label=v=>v.auto?'日语自动字幕':'日语字幕'
const icons=['M3 10L12 3L21 10V21H15V14H9V21H3Z','M3 5H21V20H3ZM9 9L15 12L9 16Z','M6 3H18V21L12 17L6 21Z','M4 11a8 8 0 1 1 2 7M4 4V11H10M12 8V13L15 15','M4 20V13M12 20V4M20 20V9','M8 5L19 12L8 19Z']
const icon=(i,a=false)=>'<svg viewBox="0 0 24 24" fill="'+(a?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>'
const tabs=['home','library','fav','review','me'],labels=['今日','视频库','收藏','复习','我的'],storeKey='hiyori.1'
let S={start:day(),days:{},items:{}},feed={days:{}},videos={},cat='',q='',only=false,month=day().slice(0,7),current='',timer=0,yt,ytReady=false,stamp=0,notice,route,sel='',reviewAll=false
try{S=JSON.parse(localStorage.getItem(storeKey))||S}catch{}
const item=k=>S.items[k]??={marks:[]},log=()=>S.days[day()]??={sec:0,done:[]},save=()=>{try{localStorage.setItem(storeKey,JSON.stringify(S))}catch{toast('存储空间不足，请先导出记录')}}
function toast(t){$('#msg').textContent=t;clearTimeout(notice);notice=setTimeout(()=>$('#msg').textContent='',3300)}
const index=()=>Math.max(0,Math.floor((Date.parse(day())-Date.parse(S.start))/86400000)),due=()=>Object.keys(S.items).filter(k=>S.items[k].due&&S.items[k].due<=day()&&videos[k])
function list(a){return a.length?'<div class="grid">'+a.map(card).join('')+'</div>':'<div class="panel muted">这里暂时没有视频。</div>'}
function star(k){return '<button aria-label="收藏视频" class="bare '+(S.items[k]?.fav?'heart':'')+'" onclick="favorite(this,\''+k+'\')">'+icon(2,S.items[k]?.fav)+'</button>'}
function favorite(el,k){let r=item(k);r.fav=!r.fav;save();el.outerHTML=star(k);if(route==='fav')render();toast(r.fav?'已收藏':'已移出收藏')}
function card(v){
 let k=key(v),r=S.items[k]||{},a='#watch/'+k
 return `<article class="card"><div class="between"><span><span class="tag">${esc(v.cat)}</span> <small>${esc(v.src)} · ${label(v)} · ${bundled(v)?'逐句稿 '+bundled(v).length+' 句':'仅播放器字幕'}</small></span>${star(k)}</div><a href="${a}">${'<img loading="lazy" alt="" src="https://i.ytimg.com/vi/'+v.id+'/mqdefault.jpg" onerror="this.hidden=true">'}<h3>${esc(v.t)}</h3></a><div class="between"><small>${r.done?'✓ 已完成　':r.pos?'继续 '+clock(r.pos)+'　':''}${v.len?clock(v.start||0)+' – '+clock((v.start||0)+v.len)+'　·　'+clock(v.len):esc(v.pub)+' 发布'}${r.due?' · 复习 '+r.due.slice(5):''}</small><a aria-label="进入练习" class="play" href="${a}">${icon(5,true)}</a></div></article>`
}
function home(){
 let d=log(),i=index(),live=Object.keys(feed.days).filter(x=>x<=day()&&feed.days[x].some(valid)).sort().pop(),a=bundle?lessonToday():(feed.days[live]||[]).filter(valid),extras=bundle?Object.values(videos).filter(v=>bundled(v)&&!a.includes(v)).slice(0,6):(feed.pool||[]).filter(valid).slice(0,6),next=[...a,...extras].find(v=>!S.items[key(v)]?.done),n=due().length
 return `${bundle&&packError?'<p class="panel">'+packError+'</p>':''}<section class="hero"><div><div class="eyebrow">毎日の日本語　/　DAY ${String(i+1).padStart(2,'0')}</div><h1>${Math.floor(d.sec/60)} <span style="font-size:.46em">/ 30 分钟</span></h1><p>今天已完成 ${d.done.length} 段　·　待复习 ${n} 段</p><div class="bar"><i style="width:${Math.min(100,d.sec/18)}%"></i></div><a class="btn hot" href="${next?'#watch/'+key(next):'#library'}">${icon(5,true)} ${next?(S.items[key(next)]?.pos?'继续学习':'开始学习'):'浏览视频库'}</a></div><img src="bay.svg" alt="夕阳下的濑户内海与大桥"></section>
 <div class="between"><h2>${bundle?(packDay<bundle.plan.length?'今日逐句精听':'循环复习'):'日语字幕'}</h2><small>${bundle?(packDay%bundle.plan.length+1)+' / '+bundle.plan.length:(live||'')}　${clock(a.reduce((s,x)=>s+x.len,0))}</small></div>
 ${a.length?list(a):'正在读取字幕片单…'}
 <p class="muted">${bundle?'已自动载入 '+Object.keys(bundle.lines).length+' 条视频的逐句稿 · 18 组轮换。':'上方可恢复整套逐句稿。'}自动字幕可能有误，播放器内可用 CC 开关字幕。</p>
 <div class="between"><h2>${bundle?'更多逐句精听':'更多日语字幕视频'}</h2><a href="#library" class="link">查看全部 →</a></div>
 ${list(extras)}`
}
function lib(){
 let cats=[...new Set(Object.values(videos).map(v=>v.cat))]
 return `<h1>视频库</h1>${bundle?'<label><input type="checkbox" '+(onlyText?'checked':'')+' onchange="onlyText=this.checked;results()"> 只看已配逐句稿</label>':''}<input type="search" placeholder="搜索标题、节目或频道" value="${esc(q)}" oninput="q=this.value;results()"><div class="tab">${['',...cats].map((c,i)=>`<button class="${c===cat?'on':''}" onclick="cat=this.dataset.c;this.parentElement.querySelectorAll('button').forEach(x=>x.classList.remove('on'));this.classList.add('on');results()" data-c="${esc(c)}">${esc(c||'全部')}</button>`).join('')}</div><div class="row"><select onchange="sel=this.value;results()"><option value="">所有日期</option>${Object.keys(feed.days).filter(x=>x<=day()).sort().reverse().map(d=>`<option ${sel===d?'selected':''}>${d}</option>`).join('')}</select><label><input type="checkbox" ${only?'checked':''} onchange="only=this.checked;results()"> 排除自动字幕</label></div><section id="results"></section>`
}
function results(){let a=Object.values(videos).filter(v=>(!bundle||!onlyText||bundled(v))&&(!cat||v.cat===cat)&&(!only||!v.auto)&&(!sel||v.date===sel)&&[v.t,v.src].join(' ').toLowerCase().includes(q.trim().toLowerCase()));$('#results').innerHTML='<p class="muted">'+a.length+' 段 · 已筛选日语字幕轨</p>'+list(a.slice(0,limit))+(a.length>limit?'<button onclick="limit+=30;results()">加载更多</button>':'')}
let limit=50,onlyText=true
function review(){return `<h1>复习计划</h1><p>从加入当天起，第 1、3、7、15、30 天重听。点击「没听清」重新开始。</p><div class="tab"><button class="${!reviewAll?'on':''}" onclick="reviewAll=false;render()">今日到期 · ${due().length}</button><button class="${reviewAll?'on':''}" onclick="reviewAll=true;render()">全部计划</button></div>`+list((reviewAll?Object.keys(S.items).filter(k=>S.items[k].due):due()).sort((a,b)=>S.items[a].due.localeCompare(S.items[b].due)).map(k=>videos[k]).filter(Boolean))}
function schedule(ok){
 let r=item(current),n=ok?(r.stage||0)+1:0
 if(ok&&r.due>day())return toast('下一次复习是 '+r.due)
 r.stage=n;r.due=n>=5?'':shift(day(),[1,2,4,8,15][n]);save();$('#plan').innerHTML=plan(r);toast(r.due?'下次复习 '+r.due:'已完成五轮复习')
}
function plan(r){return `<p>${r.due?'下次复习 · '+r.due:'没听清的片段可以加入复习计划'}</p><div class="row"><button onclick="schedule(false)">${r.due?'没听清，明天重练':'加入复习'}</button>${r.due?'<button onclick="schedule(true)">听懂了</button>':''}</div>`}
function mark(){let r=item(current),v=videos[current],s=$('#pt').value.trim();if(!/^\d{1,3}:[0-5]\d$/.test(s))return toast('时间请用 分:秒，例如 02:15');let [m,n]=s.split(':').map(Number),p=m*60+n;if(p<(v.start||0)||v.len&&p>=(v.start||0)+v.len)return toast('请填写本段范围内的原视频时码');r.pos=p;r.fav=true;r.marks.push({p,n:$('#line').value});$('#line').value='';save();$('#marks').innerHTML=marks(r);toast('时间点和视频已收藏')}
function marks(r){return r.marks.map((x,i)=>`<p class="notes"><button onclick="seek(${+x.p})">${clock(x.p)}</button> ${esc(x.n)} <button class="bare" onclick="removeMark(${i})">移除</button></p>`).join('')}
function removeMark(i){let r=item(current);r.marks.splice(i,1);save();$('#marks').innerHTML=marks(r)}
function target(v,p){return 'https://www.youtube.com/watch?v='+v.id+'&t='+p+'s&cc_lang_pref=ja&cc_load_policy=1'}
function frame(){return '<div id="player"></div>'}
function seek(p){cancelLoop();let v=videos[current];item(current).pos=p;save();$('#pt').value=clock(p);$('#out').href=target(v,p);if(yt?.seekTo)yt.seekTo(p,true);window.scrollTo(0,0)}
function startYT(){
 let k=current,v=videos[k];if(!v||!$('#player')||!window.YT?.Player||yt)return
 yt=new YT.Player('player',{videoId:v.id,playerVars:{start:item(k).pos||0,cc_lang_pref:"ja",cc_load_policy:1,hl:"ja",playsinline:1,rel:0},events:{onReady:()=>{if(current===k)ytReady=true},onStateChange:e=>{if(current!==k)return;if(e.data===1)startClock(true);else if(timer===2)stopClock()},onError:()=>{stopClock();toast('嵌入播放受限，请打开原站或换片')}}})
}
window.onYouTubeIframeAPIReady=startYT
function watch(v){
 let k=key(v),r=item(k),p=r.pos||v.start||0
 return `<div class="lesson"><div class="between"><a href="#home">‹ 今日学习</a>${star(k)}</div><h1>${esc(v.t)}</h1><div class="screen">${frame(v,p)}</div>${deck(v)}
 <div class="between"><p class="muted">${esc(v.src)} · ${label(v)+' · '+esc(v.checked)+' 核验'}${v.len?' · '+clock(v.start||0)+' – '+clock((v.start||0)+v.len):''}</p><a id="out" target="_blank" rel="noopener" class="link" href="${target(v,p)}">打开原站 ↗</a></div>
 <div class="row"><button id="clockBtn" class="primary" onclick="timer?stopClock():startClock(false)">开始计时</button><b id="elapsed">${clock(r.sec||0)}</b><button onclick="complete()">${r.done?'完成重听':'完成本段'}</button><a href="#library" class="btn">换片</a></div>
 <p class="muted">已请求开启日语字幕。若未显示，请点播放器设置 → 字幕 → 日本語。播放时自动计时，切到后台暂停。外站观看后可补记。</p>
 <div class="row"><input id="extra" type="number" placeholder="分钟" min="1" max="180" style="width:105px"><button onclick="addTime()">补记时长</button><small id="total">今日 ${clock(log().sec)} / 30:00</small></div>
 <div class="panel"><span class="step">01　听辨与收藏</span><p>听到缩约、插话或省略时，记下原句与语境。</p><div class="row"><input style="width:105px" id="pt" aria-label="原视频时码" value="${clock(p)}"><input style="flex:1" id="line" placeholder="难句或原因"></div><p><button onclick="mark()">收藏时间点</button></p><div id="marks">${marks(r)}</div></div>
 <div class="panel"><span class="step">02　脱稿复述</span><p>${esc(({街访:'选两位受访者，用日语转述他们的不同看法。',职场:'用日语向同事说明背景、难点和行动。',新闻:'用日语说清谁在何时做了什么，分清事实和推测。',综艺:'复现一段接话，说出笑点或言外之意。'})[v.cat]||'用日语讲清一个具体细节，再用自己的话回应。')}</p><textarea rows="4" placeholder="记下关键词、复述卡住的地方…（自动保存）" oninput="item(current).note=this.value;save()">${esc(r.note)}</textarea><div id="plan">${plan(r)}</div></div></div>`
}
function count(n){
 let r=item(current),d=log();r.sec=(r.sec||0)+n;d.sec+=n;d.entries??={};d.entries[current]=(d.entries[current]||0)+n
 $('#elapsed').textContent=clock(r.sec);$('#total').textContent='今日 '+clock(d.sec)+' / 30:00';save()
}
function tick(){if(!timer||!current)return
 let n=Math.floor((Date.now()-stamp)/1000);if(n<1)return;stamp+=n*1000
 if(timer===2&&ytReady&&yt?.getCurrentTime){let p=Math.floor(yt.getCurrentTime());if(p>=0){item(current).pos=p;if(document.activeElement!==$('#pt'))$('#pt').value=clock(p);$('#out').href=target(videos[current],p)}}
 count(Math.min(n,10))
}
function stopClock(){if(timer)tick();timer=0;if($('#clockBtn'))$('#clockBtn').textContent='开始计时'}
function startClock(auto){if(!current||document.hidden)return;stamp=Date.now();timer=auto?2:1;$('#clockBtn').textContent='暂停计时'}
function addTime(){let m=Number($('#extra').value);if(!Number.isInteger(m)||m<1||m>180)return toast('请输入 1 到 180 分钟');stopClock();count(m*60);$('#extra').value='';toast('已补记 '+m+' 分钟')}
function complete(){stopClock();let r=item(current),d=log();r.done=true;r.pos=0;if(!d.done.includes(current))d.done.push(current);save();location.hash='home';toast('已打卡 · 按实际计时统计分钟数')}
function me(){
 let days=Object.keys(S.days).filter(d=>S.days[d].sec||S.days[d].done.length),n=0,d=day();if(!days.includes(d))d=shift(d,-1);while(days.includes(d)){n++;d=shift(d,-1)}
 let c='',first=month+'-01';for(let j=0;j<(new Date(first).getUTCDay()+6)%7;j++)c+='<span></span>'
 for(let j=0;shift(first,j).startsWith(month);j++){let t=shift(first,j);c+=`<button class="${days.includes(t)?'on':''}" onclick="detail('${t}')">${j+1}<small>${days.includes(t)?Math.floor(S.days[t].sec/60)+'分':t===day()?'今天':''}</small></button>`}
 return `<h1>学习记录</h1><div class="stats">${[[n,'连续天数'],[days.length,'学习天数'],[Math.floor(days.reduce((s,d)=>s+S.days[d].sec,0)/60),'累计分钟']].map(([x,l])=>'<div><div class="num">'+x+'</div><small>'+l+'</small></div>').join('')}</div>
 <div class="panel"><div class="between"><button onclick="change(-1)">‹</button><b>${month}</b><button onclick="change(1)">›</button></div><p class="cal">${[...'一二三四五六日'].map(i=>'<span>'+i+'</span>').join('')+c}</p><div id="detail"></div></div>
 <div class="panel"><b>本机数据</b><p class="muted">学习记录仅存在当前浏览器。更换设备、清除数据或更换浏览器前请先导出备份。</p><div class="row"><button onclick="backup()">导出记录</button><label class="btn">导入备份<input hidden type="file" accept=".json" onchange="restore(this.files[0])"></label></div></div>
 <div class="panel"><b>片单更新</b><p>最近检查 ${esc(feed.updated||'离线')} · 通过日语字幕检查 ${feed.health?.ja??'—'} / ${feed.health?.checked??'—'}</p><p class="muted">每天日本时间 05:37 左右检查新片。仅收录核验时有日语字幕轨的可嵌入视频。没有符合条件的新片时，保留最近一期。自动字幕可能有误，字幕和地区权限可能变化。</p><button onclick="location.reload()">刷新片单</button></div>`
}
function change(n){month=shift(month+'-01',n>0?32:-1).slice(0,7);render()}
function detail(t){let d=S.days[t],a=[...new Set([...(d?.done||[]),...Object.keys(d?.entries||{})])];$('#detail').innerHTML='<p>'+t+'　'+clock(d?.sec||0)+' · 完成 '+(d?.done.length||0)+' 段</p>'+a.filter(k=>videos[k]).map(k=>'<p><a class="link" href="#watch/'+k+'">'+esc(videos[k].t)+'</a> '+clock(d.entries?.[k]||0)+'</p>').join('')}
function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='hiyori-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
async function restore(f){
 if(!f)return
 try{let x=JSON.parse(await f.text());if(!/^\d{4}-\d\d-\d\d$/.test(x.start)||!Number.isFinite(Date.parse(x.start))||!x.items||!x.days)throw Error()
 for(let [k,r] of Object.entries(x.items))if(!/^[\w-]{11,12}_\d+$/.test(k)||!Array.isArray(r.marks)||r.marks.some(m=>!Number.isFinite(m.p))||r.pos!=null&&!Number.isSafeInteger(r.pos)||r.due&&!/^\d{4}-\d\d-\d\d$/.test(r.due))throw Error()
 for(let d of Object.values(x.days))if(!Number.isSafeInteger(d.sec)||!Array.isArray(d.done))throw Error()
 if(confirm('用这份备份替换当前记录？')){localStorage.setItem(storeKey,JSON.stringify(x));S=x;render();toast('已恢复记录')}
 }catch{toast('无法导入，请检查备份格式或存储空间')}
}
function data(){
 videos={}
 Object.keys(feed.days).sort().reverse().filter(d=>d<=day()).forEach(date=>feed.days[date].filter(valid).forEach(v=>videos[key(v)]={...v,date}))
 ;[...(feed.pool||[]),...(feed.archive||[])].filter(valid).forEach(v=>{videos[key(v)]??=v})
}
function render(){
 stopClock();current='';if(yt?.destroy)yt.destroy();yt=null;ytReady=false
 let [path,k]=location.hash.slice(1).split('/');route=tabs.includes(path)||path==='watch'&&videos[k]?path:'home'
 $('#date').textContent=day().slice(5).replace('-',' 月 ')+' 日'
 $('nav').innerHTML=tabs.map((s,i)=>`<a class="${route===s?'active':''}" href="#${s}">${icon(i)}${labels[i]}</a>`).join('')
 if(route==='watch'){current=k;main.innerHTML=watch(videos[k]);mountCues(videos[k]);{if(!$('#api')){let el=document.createElement('script');el.id='api';el.src='https://www.youtube.com/iframe_api';document.head.append(el)}startYT()}}
 else main.innerHTML=({home,library:lib,fav:()=>'<h1>我的收藏</h1><p>打开视频查看保存的难句和时间点。</p>'+list(Object.values(videos).filter(v=>S.items[key(v)]?.fav)),review,me})[route]()
 accessPanel();if(route==='library')results();if(route==='me')detail(day());window.scrollTo(0,0)
}
async function init(){
 await openPack()
 let get=async u=>{let r=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(8500)});if(!r.ok)throw Error();return r.json()}
 try{try{localStorage.removeItem('hiyori.feed');feed=JSON.parse(localStorage.getItem('hiyori.ja'))||feed}catch{}if(feed.schema!==2)feed=await get('sources.json');data();save();render()}catch{return main.innerHTML='片单加载失败，请联网后 <button onclick="location.reload()">重试</button>'}
 let raw='https://raw.githubusercontent.com/zy1978242034-a11y/rice-calculator/main/japanese/feed.json'
 async function refresh(){
  let results=await Promise.allSettled([get('feed.json'),get(raw)])
  for(let r of results)if(r.value?.schema===2&&r.value.days&&r.value.updated>=(feed.updated||''))feed=r.value
  try{localStorage.setItem('hiyori.ja',JSON.stringify(feed))}catch{};data();if(route!=='watch'||!current)render()
 }
 window.addEventListener('hashchange',async()=>{if(readAccess(location.hash)){await openPack();if(bundle)document.getElementById('unlock')?.remove()}render()});setInterval(tick,500);setInterval(syncDeck,125)
 let last=day();document.addEventListener('visibilitychange',()=>{if(document.hidden)stopClock();else{if(last!==day()||feed.updated!==day()&&route==='home'){last=day();refresh()}if(ytReady&&yt?.getPlayerState?.()===1)startClock(true)}})
 window.addEventListener('pagehide',stopClock)
 await refresh()
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
}
init()
