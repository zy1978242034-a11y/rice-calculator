let cues=[],activeCue=-1,follow=true,repeatCue=-1,seekUntil=0
function toSec(s){return s.replace(',','.').split(':').reduce((a,b)=>60*a+Number(b),0)}
function parseCues(raw,len){
 let lines=raw.replace(/\r/g,'').split('\n'),out=[],row,formal=raw.includes('-->')
 for(let l of lines){
  l=l.trim()
  if(formal&&!l){row=null;continue}
  if(!l||/^WEBVTT|^\d+ (hours?|minutes?|seconds?)(,? \d+ (minutes?|seconds?))*$/i.test(l))continue
  let m=l.match(/^\[?((?:\d+:)?\d+:[0-5]\d(?:[.,]\d+)?)\]?(?:\s*-->\s*((?:\d+:)?\d+:[0-5]\d(?:[.,]\d+)?).*$|\s*(.*)$)/)
  if(m&&(!formal||m[2])){
   row={s:toSec(m[1]),e:m[2]?toSec(m[2]):0,t:m[3]||''};out.push(row)
  }else if(row)row.t+=' '+l
 }
 out=out.filter(x=>x.t.trim()&&x.s<len).sort((a,b)=>a.s-b.s)
 let rows=[]
 for(let x of out){
  x.t=x.t.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').trim()
  let prev=rows.at(-1)
  if(prev?.s===x.s){prev.t+=' '+x.t;prev.e=Math.max(prev.e,x.e)}else if(x.t)rows.push(x)
 }
 rows.forEach((r,i)=>r.e=Math.min(r.e>r.s?r.e:Infinity,rows[i+1]?.s??len))
 return rows
}
function deck(v){return `<section class="deck">
<div class="transport"><button onclick="stepTime(-10)">−10 秒</button><button onclick="stepTime(-5)">−5 秒</button><button id="toggleYT" class="primary" onclick="toggleYTPlay()">播放</button><button onclick="stepTime(5)">+5 秒</button><button onclick="stepTime(10)">+10 秒</button></div>
<div id="rates" aria-label="播放速度" class="transport">${[.5,.75,1,1.25,1.5,2].map(n=>'<button data-speed="'+n+'" onclick="speedTo('+n+')">'+n+'×</button>').join('')}</div>
<div class="between"><b>日语逐句稿</b><small id="cueInfo"></small><button id="followBtn" onclick="setFollow(!follow)">自动跟随</button></div>
<div id="cueBox" lang="ja" onwheel="setFollow(false)" ontouchmove="setFollow(false)"></div>
<div class="transport" id="cueNav"><button onclick="jumpCue(activeCue-1)">上一句</button><button id="repeatBtn" onclick="loopLine()">单句循环</button><button onclick="jumpCue(activeCue+1)">下一句</button></div>
<details id="loadText"><summary>自定义逐句稿（可选）</summary>
<p class="muted">在 <a class="link" href="${target(v,0)}" target="_blank" rel="noopener">YouTube 原站 ↗</a> 展开简介，选择「显示文字记录 / 文字起こしを表示」，复制带时间的日文，或选择本机字幕。只保存在当前浏览器。</p>
<div class="row"><button onclick="pasteText()">粘贴并同步</button><label class="btn">选字幕文件<input type="file" hidden accept=".srt,.vtt,.txt" onchange="loadFile(this.files[0])"></label></div>
<textarea id="cueRaw" placeholder="0:01 今日は…&#10;0:05 それでは…" rows="3"></textarea><button class="primary" onclick="putText($('#cueRaw').value)">载入全文</button>
<details><summary>Safari 整段复制书签</summary><p class="muted">先收藏本页。点下方按钮复制书签代码，在 Safari 编辑这条书签，把网址换成复制的内容。之后用 Safari 打开 YouTube 网页，必要时请求桌面网站。展开日语文字记录，再点这个书签，回这里点「粘贴并同步」。书签只复制页面已加载的字幕和视频编号，不读取账号信息。若网页不支持，请手动复制。</p><button onclick="copyHelper()">复制书签代码</button></details></details></section>`}
async function copyHelper(){
 const fn=async function(){
  if(!/(^|\.)youtube\.com$/.test(location.hostname))return alert('请在 YouTube 网页使用')
  const id=new URL(location.href).searchParams.get('v')
  let rows=Array.from(document.querySelectorAll('transcript-segment-view-model,ytd-transcript-segment-renderer,ytm-transcript-segment-renderer')).filter(e=>e.getClientRects().length).map(e=>e.innerText.trim()).filter(t=>/^\d+:\d\d/.test(t))
  if(!id||!rows.length)return alert('请先展开文字记录，或改用桌面版网站')
  try{await navigator.clipboard.writeText('HIYORI '+id+'\n'+rows.join('\n'));alert('已复制 '+rows.length+' 行，请回日和粘贴')}catch{alert('剪贴板不可用，请手动复制文字记录')}
 }
 try{await navigator.clipboard.writeText('javascript:'+encodeURIComponent('('+fn.toString()+')()'));toast('书签代码已复制')}catch{toast('请允许浏览器复制')}
}
async function pasteText(){let k=current;try{let t=await navigator.clipboard.readText();if(k===current)putText(t)}catch{toast('请在文本框里长按粘贴')}}
async function loadFile(f){if(!f)return;let k=current;try{let t=await f.text();if(k===current)putText(t)}catch{toast('文件读取失败')}}
function putText(t){
 let v=videos[current],id=t.match(/^HIYORI ([\w-]{11})/)
 if(id&&id[1]!==v.id)return toast('这份字幕属于另一条视频')
 let a=parseCues(t,v.len)
 if(!a.length)return toast('没有识别到带时间码的字幕')
 if(cues.length&&!confirm('用这份逐句稿替换本视频的原稿？'))return
 try{localStorage.setItem('ja.cue.'+v.id,JSON.stringify(a))}catch{toast('本机空间不足，本次仅临时显示')}
 showCues(a);$('#cueRaw').value='';$('#loadText').open=false
}
function mountCues(v){
 let a=[]
 try{a=JSON.parse(localStorage.getItem('ja.cue.'+v.id)||'[]')}catch{}
 if(!a.length)a=lessonRows(v)
 showCues(a)
 if(a.length&&bundled(v))$('#cueInfo').textContent=a.length+' 句 · 已就绪'
}
function showCues(a){
 cues=a;activeCue=-1;repeatCue=-1;seekUntil=0;follow=true
 $('#cueBox').innerHTML=a.map((r,i)=>'<button class="cue" onclick="jumpCue('+i+')"><small>'+clock(r.s)+'</small><span>'+esc(r.t)+'</span></button>').join('')||'<p class="muted">本片只有播放器内的 CC 字幕。可在视频库选择标有「逐句稿」的视频。</p>'
 $('#cueInfo').textContent=a.length?a.length+' 句':''
 $('#cueNav').hidden=$('#followBtn').hidden=!a.length
 $('#repeatBtn').classList.remove('on');setFollow(true);syncDeck()
}
function setFollow(b){follow=b;$('#followBtn').textContent=b?'跟随中':'回到当前句';if(b)centerCue()}
function centerCue(){let box=$('#cueBox'),e=box?.children[activeCue];if(follow&&e&&activeCue>=0)box.scrollTo({top:e.offsetTop-(box.clientHeight-e.offsetHeight)/2,behavior:'smooth'})}
function ready(){if(ytReady&&yt?.getCurrentTime)return true;toast('请先在视频内点播放');return false}
function goSecond(x,play=false){if(!ready())return;let p=Math.min(Math.max(0,x),Math.max(0,(yt.getDuration()||videos[current].len)-.1));yt.seekTo(p,true);seekUntil=Date.now()+450;if(play)yt.playVideo();setActive(p)}
function stepTime(n){if(!ready())return;cancelLoop();goSecond(yt.getCurrentTime()+n)}
function toggleYTPlay(){if(ready())yt.getPlayerState()===1?yt.pauseVideo():yt.playVideo()}
function speedTo(n){if(!ready())return;let rates=yt.getAvailablePlaybackRates();if(!rates.includes(n))return toast('当前播放器不支持这一倍速');yt.setPlaybackRate(n)}
function jumpCue(i){if(!cues.length||!ready())return;i=Math.min(cues.length-1,Math.max(0,i));if(repeatCue>=0)repeatCue=i;setFollow(true);goSecond(cues[i].s,true)}
function cancelLoop(){repeatCue=-1;$('#repeatBtn')?.classList.remove('on')}
function loopLine(){if(repeatCue>=0)return cancelLoop();if(activeCue<0)return toast('先点选一句字幕');repeatCue=activeCue;$('#repeatBtn').classList.add('on');jumpCue(activeCue)}
function setActive(p){
 let i=cues.findIndex(r=>r.s<=p&&p<r.e)
 if(activeCue===i)return
 let rows=$('#cueBox').children;rows[activeCue]?.classList.remove('speaking');activeCue=i;rows[i]?.classList.add('speaking');centerCue()
}
function syncDeck(){
 if(!current||!ytReady||!yt?.getCurrentTime||!$('#toggleYT'))return
 let p=yt.getCurrentTime(),playing=yt.getPlayerState()===1
 $('#toggleYT').textContent=playing?'暂停':'播放'
 let rate=yt.getPlaybackRate();for(let el of $('#rates').children)el.classList.toggle('on',+el.dataset.speed===rate)
 if(!cues.length||Date.now()<seekUntil)return
 if(repeatCue>=0&&playing&&p>=cues[repeatCue].e-.03)return goSecond(cues[repeatCue].s,true)
 setActive(p)
}

let bundle=null,packError='',packDay=0
const accessName='hiyori.access4'
function readAccess(raw){
 let text=String(raw||'').trim()
 try{text=decodeURIComponent(text)}catch{}
 return text.match(/(?:^|#read\/)([a-f0-9]{32})(?![a-f0-9])/i)?.[1]?.toLowerCase()
}
function savedAccess(){
 try{let s=readAccess(localStorage.getItem(accessName));if(s)return s}catch{}
 try{return document.cookie.match(/(?:^|;\s*)hiyori4=([a-f0-9]{32})/i)?.[1]}catch{}
}
async function openPack(raw){
 const link=readAccess(location.hash)
 const token=raw?readAccess(raw):link||savedAccess()
 packError=''
 if(!token){if(raw)packError='请粘贴完整专用链接或 32 位字幕码。';return}
 let stage='download'
 try{
  let bytes
  for(const url of ['./lessons-v4.txt','./lessons-v4.txt?v=5']){
   try{
    let r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(13000)})
    if(!r.ok)continue
    let data=await r.text()
    if(data.trim().length!==703556)continue
    bytes=Uint8Array.from(atob(data.trim()),c=>c.charCodeAt(0));break
   }catch{}
  }
  if(!bytes)throw Error()
  stage='key'
  let k=await crypto.subtle.importKey('raw',Uint8Array.from(token.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
  const b=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},k,bytes.slice(12))))
  if(!b.plan?.length||!b.lines)throw Error()
  bundle=b
  let saved=false
  try{
   let d=localStorage.getItem('hiyori.opened4')||day()
   packDay=Math.max(0,Math.floor((Date.parse(day())-Date.parse(d))/86400000))
   localStorage.setItem(accessName,token);saved=true;localStorage.setItem('hiyori.opened4',d)
  }catch{}
  try{
   document.cookie='hiyori4='+token+'; Path=/rice-calculator/japanese/; Max-Age=31536000; SameSite=Strict; Secure'
   saved=saved||document.cookie.includes('hiyori4='+token)
  }catch{}
  if(!saved)packError='本次已加载。浏览器未允许保存，请保留私密链接。'
  if(link&&saved)try{history.replaceState(null,'',location.pathname+location.search+'#home')}catch{}
 }catch{packError=stage==='download'?'未下载到完整字幕包，请联网后重试。':'字幕码与当前包不匹配，或浏览器不支持解密。'}
}
function accessPanel(){
 if(bundle)return
 let root=document.getElementById('unlock')
 if(!root){
  root=document.createElement('section');root.id='unlock';root.className='panel'
  root.innerHTML='<b>恢复日语逐句稿</b><p class="muted">在此浏览器一次恢复整套 34 条，无需逐条导入。</p><input class="wide" type="text" id="passcode" placeholder="粘贴专用链接或字幕码" autocomplete="off" spellcheck="false" autocapitalize="off" style="font-size:16px;-webkit-text-security:disc"><p><button id="applyPack" class="primary">恢复全部字幕</button></p><small id="packStatus" role="status"></small>'
  document.querySelector('main').before(root)
  root.querySelector('button').onclick=async function(){
   this.disabled=true
   let field=root.querySelector('input')
   root.querySelector('small').textContent='正在校验字幕包…'
   await openPack(field.value.trim()||(!savedAccess()&&!readAccess(location.hash)?' ':undefined))
   this.disabled=false
   if(bundle){root.remove();render();toast('已恢复全部 34 条逐句稿')}
   else root.querySelector('small').textContent=packError
  }
 }
 root.querySelector('small').textContent=packError
}
function bundled(v){return bundle?.lines?.[v.id]}
function lessonRows(v){
 let lines=bundled(v)
 if(!lines)return []
 return lines.map(([s,t],i)=>({s,t,e:lines[i+1]?.[0]??v.len}))
}
function lessonToday(){
 const a=bundle.plan[packDay%bundle.plan.length]
 return a.map(id=>videos[id+'_0']).filter(Boolean)
}
