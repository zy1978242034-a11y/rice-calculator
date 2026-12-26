import {steeringMode,steeringGain} from './preferences.js'
import {moveView,viewAngles,returnAngles} from './view.js'
import {mirrors} from './mirrors.js'
import {routes,reached,tapSignal} from './mission.js'
import {viewport,watch} from './viewport.js'
import {field,magnification} from './lens.js'
import {Coach} from './coach.js'
import {Traffic,carCounts,personCounts} from './traffic.js'
import {Navigation} from './nav.js'
import {CarAudio} from './audio.js'
import {slide,spin,pedal,releaseWheel,grip,rotateGrip,centerSignal} from './steer.js'
import {Soft} from './soft.js'
import * as T from 'three'
import {cockpit} from './cockpit.js'
import {createWorld} from './world.js'
import {makeCar,updateCar} from './model.js'
import {Car} from './physics.js'
const $=id=>document.getElementById(id), pi=Math.PI,clamp=T.MathUtils.clamp
const cpu=!$('view').getContext('webgl2',{antialias:true,powerPreference:'high-performance'})
const r=cpu?new Soft($('view')):new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,2,.026,310),car=new Car(),obs=[]
scene.background=new T.Color(0xc5e2fa);scene.fog=new T.FogExp2(0xdaebfa,.0095)
let sun=new T.DirectionalLight(0xfff3da,2.04);sun.position.set(-52,72,34)
scene.add(sun,new T.HemisphereLight(0xe4f2ff,0xc3b59e,1.98))
let sky=new T.Mesh(new T.SphereGeometry(245,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:'varying float h;void main(){h=position.y/245.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying float h;
void main(){gl_FragColor=vec4(mix(vec3(.78,.9,1.),vec3(.098,.4,.84),smoothstep(-.1,.65,h)),1.);
#include <colorspace_fragment>
}`}))
scene.add(sky)
let spawns=createWorld(scene,obs),base=new T.Group(),body=makeCar(0x398db5)
scene.add(base);base.add(body,cam)
let targets={},tex={}
for(let [key,w,h,pitch,yaw,fov,x,y,z,aspect=w/h] of [
 ...mirrors,
 ['reverse',512,300,-.491,pi,78,0,.825,.764]]){
 let rt=new T.WebGLRenderTarget(w,h),camera=new T.PerspectiveCamera(fov,aspect,.035,310)
 rt.texture.colorSpace=T.SRGBColorSpace;rt.texture.repeat.x=-1;rt.texture.offset.x=1
 tex[key]=rt.texture;camera.position.set(x,y,z);camera.rotation.set(pitch,yaw,0,'YXZ')
 base.add(camera);targets[key]={rt,camera}
}
let cab=cockpit(tex);base.add(cab.group)
// Rear glass frame seen only in the interior mirror. Never render the mirror into itself.
const rearTrim=new T.Group()
base.add(rearTrim)
const trim=new T.MeshBasicMaterial({color:0x282b32})
for(let side of [-1,1]){
 const pillar=new T.Mesh(new T.BoxGeometry(.16,.65,.05),trim)
 pillar.position.set(side*.753,1.20,.56);pillar.rotation.z=side*.22
 const headrest=new T.Mesh(new T.BoxGeometry(.25,.17,.12),trim)
 headrest.position.set(side*.412,.996,.28)
 rearTrim.add(pillar,headrest)
}
const beam=new T.SpotLight(0xffedca,130,32,.59,.67,1.3)
beam.position.set(0,.63,-3.32);beam.target.position.set(0,0,-11);base.add(beam,beam.target)
let guides=new T.Group();base.add(guides)
let zoom='',paths=[]
const ray=new T.Raycaster(),panels=[]
cab.group.traverse(o=>{if(o.name&&targets[o.name])panels.push(o)})
const overlay=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,.01,4)
ortho.position.z=1
const enlarged=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:tex.reverse,depthTest:false}))
overlay.add(enlarged)
function magnify(e){
 if(zoom){zoom='';return}
 if(mode||replay)return
 ray.setFromCamera(new T.Vector2(e.clientX/display.width*2-1,1-e.clientY/display.height*2),cam)
 const key=ray.intersectObjects(panels,false)[0]?.object.name
 if(key==='reverse'&&car.gear!=='R')return $('route').click()
 if(key==='reverse'&&car.gear==='R'){zoom=key;msg('点画面收起放大视图',1100)}
}

for(let s of [-1,1])for(let a of [0,1]){
 const g=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(41*6),3),idx=[]
 for(let i=0;i<80;i+=2)idx.push(i,i+1,i+2,i+1,i+3,i+2)
 g.setAttribute('position',v);g.setIndex(idx)
 let strip=new T.Mesh(g,new T.MeshBasicMaterial({color:a?0xffbf45:0x4dffcf,side:T.DoubleSide}))
 strip.frustumCulled=false;guides.add(strip);paths.push({a,s,v,strip})
}
function trace(){
 let k=car.curvature
 for(let {a,s,v} of paths){
 for(let j=0;j<=40;j++){
 let d=(car.gear==='R'?-1:1)*j*.185,t=d*k,sn=Math.sin(t),cs=Math.cos(t)
 for(let i=0;i<2;i++){
 let x=s*.85+(i-.5)*.054,z=a?-3.3:.75
 v.setXYZ(j*2+i,(k?(1-cs)/k:0)+cs*x-sn*z,.046+a*.002,(k?-sn/k:-d)+sn*x+cs*z)
 }}
 v.needsUpdate=true
 }}
let centered=centerSignal(),cueUntil=0,kick=0,spring=0,contactHeld=false
let mouseHold=0,mode=0,quality=1,paused=false,lights=false,guide=false,auto=true,spawn=0,signal='',head=0,tilt=0,drag=null,peek=0,steer=null,turn=null,gas=0,brake=0,keys={},last=0,frame=0,until=0,impact=0,dirty=true
function msg(s,ms=2100){$('hint').textContent=s;$('hint').hidden=false;until=performance.now()+ms}
const display=viewport($('view'),r,cam,(w,h,rotate)=>{
 if(rotate){
  release()
  if(w<h&&!paused&&(car.gear!=='P'||replay))pause(true)
 }
 dirty=true
})
function size(){display.invalidate();dirty=true}
const traffic=new Traffic(scene),coach=new Coach(),nav=new Navigation()
nav.select(0)
const defaults={yawView:0,pitchView:0,wideVersion:1,offset:8,gain:100,gainVersion:1,viewAuto:false,viewVersion:2,centerCue:true,carLevel:0,personLevel:0,seat:0,pitch:12,fov:field(65),steeringVersion:1,spin:true,auto:true,dead:4,returnRate:80,throttle:78,stop:95,look:85,shake:65,quality:1,north:false,sound:true,volume:65,engine:72,road:46,cues:65,reverse:true}
let prefs={...defaults}
try{
 const saved=JSON.parse(localStorage.getItem('jp3'))
 const old=saved||JSON.parse(localStorage.getItem('drive2'))||{}
 for(const k in defaults)if(typeof old[k]===typeof defaults[k])prefs[k]=old[k]
 if(old.viewVersion!==2)prefs.viewAuto=false
 prefs.spin=steeringMode(old)
 if(!old.wideVersion){prefs.fov=defaults.fov;prefs.offset=defaults.offset}
 prefs.gain=steeringGain(old)
 for(const name of ['carLevel','personLevel'])if(![0,1,2].includes(prefs[name]))prefs[name]=0
}catch{}
let returning=null
if(prefs.viewAuto)prefs.yawView=prefs.pitchView=0
head=prefs.yawView;tilt=prefs.pitchView
function startReturn(){
 if(!prefs.viewAuto)return
 returning={h:head,t:tilt,at:performance.now()}
 prefs.yawView=prefs.pitchView=0
}
const sound=new CarAudio(()=>prefs)
for(let type of ['touchend','pointerdown','click','keydown'])window.addEventListener(type,()=>sound.unlock(),{capture:true,passive:true})
const ranges=[
 ['gain','方向盘灵敏度',10,150,'steering','%'],['dead','横滑死区',0,14,'steering',' px'],['returnRate','自动回正速度',25,175,'steering'],
 ['throttle','油门灵敏度',40,140,'pedal'],['stop','刹车灵敏度',50,140,'pedal'],
 ['offset','视线左偏',0,14,'camera','°'],['lens','第一视角缩放',60,180,'camera'],['seat','驾驶座高度',-6,9,'camera',' cm'],['pitch','视线俯角',6,20,'camera','°'],['look','转头灵敏度',30,150,'camera'],['shake','车身晃动',0,150,'camera'],
 ['volume','总音量',0,100,'audio'],['engine','发动机',0,100,'audio'],['road','轮胎与风噪',0,100,'audio'],['cues','车内提示音',0,100,'audio']
]
for(let [name,label,min,max,group] of ranges){
 let l=document.createElement('label')
 l.innerHTML='<span>'+label+'</span><input type="range" id="'+name+'" min="'+min+'" max="'+max+'"><output></output>'
 $(group).querySelector('.sliders').append(l)
 $(name).oninput=()=>{if(name==='lens'){setLens($(name).value);return}prefs[name]=+$(name).value;settings()}
}
let liveLens=false,oldView=0
function setLens(percent){
 prefs.fov=field(clamp(+percent,60,180))
 settings()
}
function lensPreview(on){
 if(on===liveLens)return
 liveLens=on
 if(on){oldView=mode;setMode(0)}
 else setMode(oldView)
 $('overlay').classList.toggle('live',on)
 $('lensPanel').hidden=!on
 document.querySelector('.card').hidden=on
 dirty=true
}
$('preview').onclick=()=>lensPreview(true)
$('doneLens').onclick=()=>lensPreview(false)
$('zoomLive').oninput=e=>setLens(e.target.value)
for(let b of $('lensPanel').querySelectorAll('[data-scale]'))b.onclick=()=>setLens(b.dataset.scale)
$('standard').onclick=()=>setLens(100)
function settings(){
 traffic.setDensity(prefs.carLevel,prefs.personLevel,car)
 for(const key of ['carLevel','personLevel']){
  for(const b of $(key).children){
   const active=+b.value===prefs[key]
   b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active))
  }
 }
 $('viewAuto').textContent=prefs.viewAuto?'视角回正 · 自动 1.5 秒':'视角回正 · 手动'
 $('viewAuto').classList.toggle('on',prefs.viewAuto)
 const percent=magnification(prefs.fov)
 $('zoomLive').value=percent
 $('mag').textContent=percent+'% · '+Math.round(prefs.fov)+'°'
 for(let b of $('lensPanel').querySelectorAll('[data-scale]'))b.classList.toggle('on',+b.dataset.scale===percent)

 auto=prefs.auto
 car.returnRate=prefs.returnRate/100
 quality=prefs.quality
 $('quality').textContent='画质 · '+['省电','标准','高清'][quality]
 $('centerCue').textContent='回正提示 · '+(prefs.centerCue?'开':'关')
 $('hold').textContent='自动回正 · '+(auto?'开':'关')
 $('style').textContent=prefs.spin?'转向 · 旋转':'转向 · 横滑'
 $('hand').dataset.mode=prefs.spin?'旋转':'↔'
 $('sound').textContent=prefs.sound?'声音 · 开':'声音 · 关'
 $('reverse').textContent='倒车提示 · '+(prefs.reverse?'开':'关')
 for(let id of ['sound','reverse','hold'])$(id).classList.toggle('on',id==='hold'?auto:prefs[id])
 for(let [name,,,,,unit] of ranges){
  let el=$(name);el.value=name==="lens"?percent:prefs[name];el.nextElementSibling.textContent=el.value+(unit||'%')
  el.disabled=name==='returnRate'&&!auto||name==='dead'&&prefs.spin
 }
 $('sample').textContent=prefs.spin?'手指转动 90°，方向盘约转 '+Math.round(spin(0,0,pi/2,prefs.gain/100)*180/pi)+'°':'停车时横滑 20 px，方向盘约转 '+Math.round(slide(0,20,$('hand').offsetWidth||164,0,prefs.gain/100,prefs.dead)*180/pi)+'°'
 sound.mix();dirty=true
 savePreferences()
}
function savePreferences(){
 try{localStorage.setItem('jp3',JSON.stringify(prefs))}catch{}
}
function choose(id){
 for(let b of $('options').children){
 let active=b.dataset.page===id;$(b.dataset.page).hidden=!active;b.classList.toggle('on',active)
 }
}
for(let b of $('options').children)b.onclick=()=>choose(b.dataset.page)
for(const [key,counts,unit] of [['carLevel',carCounts,'辆'],['personLevel',personCounts,'人']]){
 counts.forEach((count,i)=>{
  const b=document.createElement('button')
  b.value=i;b.textContent=['简单','标准','繁忙'][i]+' · '+count+unit
  b.onclick=()=>{prefs[key]=i;settings()}
  $(key).appendChild(b)
 })
}
$('viewAuto').onclick=()=>{
 prefs.viewAuto=!prefs.viewAuto
 if(prefs.viewAuto)startReturn()
 else{returning=null;prefs.yawView=head;prefs.pitchView=tilt}
 settings()
}
$('style').onclick=()=>{prefs.spin=!prefs.spin;settings()}
$('sound').onclick=()=>{prefs.sound=!prefs.sound;settings();if(prefs.sound)sound.test();else sound.quiet()}
$('reverse').onclick=()=>{prefs.reverse=!prefs.reverse;settings();if(prefs.reverse)sound.pulse(886,.32,.16)}
$('listen').onclick=()=>{
 sound.test()
 const status=()=>{$('feedback').textContent=!prefs.sound||prefs.volume===0?'请先开启声音并调高总音量':sound.c?.state==='running'?'试听中 · 如听不到，请检查设备媒体音量':'音频尚未启动，请再次点击试听'}
 status();setTimeout(status,250)
}
$('default').onclick=()=>{prefs={...defaults};head=tilt=0;returning=null;direction();settings();size();sound.unlock();$('feedback').textContent=''}
choose('steering')
settings()
function tab(name){
 for(let b of $('tabs').children){
 let show=b.dataset.id===name;b.classList.toggle('on',show);$(b.dataset.id).hidden=!show
 }
}
for(let b of $('tabs').children)b.onclick=()=>tab(b.dataset.id)
function direction(){
 nav.north=!!prefs.north;$('north').textContent=nav.north?'地图 · 北朝上':'地图 · 车头朝上'
}
direction()
$('north').onclick=()=>{prefs.north=!prefs.north;direction();settings();map()}
function map(){
 nav.step(car,0);nav.draw($('map').getContext('2d'))
 $('info').textContent=nav.index<0?'选择目的地开始导航':nav.label+' · 剩余 '+Math.round(nav.remaining)+' m　'+nav.text
 Array.from($('dest').children).forEach((b,i)=>b.classList.toggle('on',i-1===nav.index))
}
;[{name:'自由驾驶'},...nav.destinations].forEach((d,i)=>{
 let b=document.createElement('button');b.textContent=d.name;b.onclick=()=>{mission=-1;nav.select(i-1);map();pause(false);msg(i?'导航至 '+d.name:'已关闭引导')};$('dest').appendChild(b)
})
$('route').onclick=()=>{pause(true);tab('navigation')}
let replay=null,warningEnd=0
function report(){
 $('events').replaceChildren()
 $('count').textContent=coach.events.length
 if(!coach.events.length)$('events').textContent='暂无训练事件'
 for(let e of coach.events){
 let b=document.createElement('button');b.textContent=e.title+'　'+e.speed+' km/h　　查看回放 ▶';b.onclick=()=>start(e);$('events').appendChild(b)
 }
}
function setMode(m){mode=m;zoom='';dirty=true;$('mode').textContent=['俯视','跟车','车内'][m]}
function start(e){
 const data={};for(let k in e.frames[0].data)data[k]=car[k]
 replay={e,restore:{data,signal,traffic:traffic.snapshot()},mode,clock:e.frames[0].time,playing:true,rate:1}
 $('notice').hidden=true;$('review').hidden=false;$('ui').hidden=true;$('seek').max=e.frames.length-1;$('rate').textContent='1×';$('play').textContent='暂停'
 setMode(1);pause(false);seek(0)
}
function apply(f){Object.assign(car,f.data);signal=f.signal;traffic.restore(f.traffic)}
function seek(i){
 const e=replay.e,f=e.frames[i];apply(f);$('seek').value=i
 $('explain').textContent=e.title+'　'+(f.time-e.at).toFixed(1)+' s　'+car.kmh.toFixed(1)+' km/h　'+e.tip
 dirty=true
}
function playback(dt){
 const p=replay,F=p.e.frames
 if(p.playing){p.clock+=dt*p.rate;let i=+$('seek').value
 while(i+1<F.length&&F[i+1].time<=p.clock)i++
 seek(i);if(i===F.length-1){p.playing=false;$('play').textContent='重播'}
 }
}
function end(retry){
 if(!replay)return
 if(!retry)apply(replay.restore)
 setMode(replay.mode);replay=null;$('review').hidden=true;$('ui').hidden=false
 if(retry){traffic.setDensity(prefs.carLevel,prefs.personLevel,car);meters=issues=startedAt=0;coach.reset();car.hit=false;impact=0}
 nav.edge=null;pause(true);tab(retry?'control':'report')
 if(retry)msg('已恢复至所选时刻，继续驾驶即可重练',4000)
}
$('seek').oninput=()=>{replay.playing=false;let i=+$('seek').value;replay.clock=replay.e.frames[i].time;seek(i);$('play').textContent='播放'}
$('play').onclick=()=>{let p=replay;if(!p.playing&&+$('seek').value===p.e.frames.length-1){p.clock=p.e.frames[0].time;seek(0)}p.playing=!p.playing;$('play').textContent=p.playing?'暂停':'播放'}
$('rate').onclick=()=>{replay.rate=replay.rate===1?.5:replay.rate===.5?.25:1;$('rate').textContent=replay.rate+'×'}
$('switch').onclick=()=>setMode((mode+1)%3)
$('leave').onclick=()=>end(false)
$('retry').onclick=()=>end(true)

watch($('view'),display,size)
const pedals={}
function release(){if(drag||peek)startReturn();mouseHold=0;gas=brake=0;steer=turn=drag=null;peek=0;keys={};for(let id of ['brake','gas']){pedals[id]=null;$(id).style.setProperty('--val','0%')}}
function pause(p){if(brief)return;if(liveLens)lensPreview(false);if(p&&replay){end(false);return}
 if(p){sound.quiet();map();report();tab('control');$('feedback').textContent='首次触摸启动音频，暂停驾驶时环境声会淡出。';document.querySelector('.card').scrollTop=0}
 paused=p;release();$('overlay').hidden=!p;last=0;dirty=true}
function reset(i){
 warningEnd=0;
 zoom="";spawn=i;let s=spawns[i];car.reset(s.x,s.z,s.yaw);centered=centerSignal();cueUntil=kick=spring=0;contactHeld=false;traffic.reset(car);coach.reset();if(mission<0)nav.select(nav.index);nav.step(car,0);$('notice').hidden=true;signal='';impact=0;pause(false);$('location').textContent=s.name
 Array.from($('spawns').children).forEach((b,j)=>b.classList.toggle('on',i===j))
 msg('按住刹车，点 D 前进或 R 倒车',6500)
}
spawns.forEach((s,i)=>{let b=document.createElement('button');b.textContent=s.name;b.onclick=()=>{mission=-1;reset(i)};$('spawns').appendChild(b)})
let mission=0,brief=false,finish=false,startedAt=0,meters=0,issues=0
function closeBrief(){
 brief=false;$('brief').hidden=true
}
function showBrief(done=false){
 finish=done;brief=true;paused=true;last=0;dirty=true
 release();sound.quiet();$('overlay').hidden=true;$('brief').hidden=false;$('hint').hidden=true;$('notice').hidden=true
 const [start,dest,name,notes]=routes[mission]
 $('tasknum').textContent=(done?'任务完成':'本次驾驶任务')+'　'+String(mission+1).padStart(2,'0')+' / '+routes.length
 $('taskname').textContent=name
 $('trip').textContent=spawns[start].name+'　→　'+nav.destinations[dest].name+(done?'':'　·　约 '+Math.round(nav.remaining)+' m / 2 分钟')
 $('details').textContent=done?'行驶 '+Math.round(meters)+' m　·　用时 '+Math.round(coach.time-startedAt)+' 秒　·　训练事件 '+issues+' 次':notes
 $('goal').textContent=done?'下一任务　'+routes[(mission+1)%routes.length][2]:dest===5?'通过 3 个途经点，距终点 3.7 米内停稳并挂 P 挡':'依次通过 3 个途经点和终点，无需在途经点停车'
 $('startTrip').textContent=done?'下一任务 →':'开始驾驶 →'
 $('again').textContent=done?'重练本次':'换个任务'
 $('free').textContent=done?'继续自由驾驶':'自由驾驶'
}
function loadTrip(i){
 mission=i;closeBrief();setMode(0)
 nav.select(routes[i][1],routes[i][4]);reset(routes[i][0])
 startedAt=coach.time;meters=issues=0
 showBrief()
}
$('again').onclick=()=>loadTrip(finish?mission:(mission+1)%routes.length)
$('startTrip').onclick=()=>{
 if(finish)return loadTrip((mission+1)%routes.length)
 closeBrief();pause(false);msg('按住刹车，挂 D 前进或 R 倒车',3200)
}
$('free').onclick=()=>{mission=-1;nav.select(-1);closeBrief();pause(false);msg('自由驾驶 · 点击顶部导航选择目的地')}
$('taskList').onclick=()=>loadTrip(mission<0?0:mission)
loadTrip(0)

function shift(g){
 car.brake=Math.max(brake,mouseHold>performance.now()?1:0,keys.Space||keys.KeyS||keys.ArrowDown?1:0)
 if(!car.shift(g)){msg(car.kmh>.5?'先刹停车辆再换挡':'请按住左侧刹车再点挡位');return}
 sound.shift();dirty=true;mouseHold=0;msg(g==='R'?'倒车 · 松开刹车缓慢后退':g==='D'?'前进 · 松开刹车缓慢起步':g==='P'?'已挂驻车挡':'空挡',1350)
}
for(let b of $('gears').children){
 b.onpointerdown=e=>{if(e.pointerType==='touch'){e.preventDefault();shift(b.textContent)}}
 b.onclick=e=>{if(e.pointerType!=='touch'&&b.textContent!==car.gear)shift(b.textContent)}
}
$('cam').onclick=()=>{zoom='';mode=(mode+1)%3;$('mode').textContent=['俯视','跟车','车内'][mode];dirty=true}
$('restart').onclick=()=>mission>=0?loadTrip(mission):reset(spawn)
$('menu').onclick=()=>pause(true);$('resume').onclick=()=>pause(false)
$('quality').onclick=()=>{prefs.quality=(quality+1)%3;settings();size()}
$('centerCue').onclick=()=>{prefs.centerCue=!prefs.centerCue;settings()}
$('hold').onclick=()=>{prefs.auto=!auto;settings()}
$('lights').onclick=()=>{$('lights').classList.toggle('on',lights=!lights)}
$('center').onclick=()=>{pause(false);steer=0}
$('park').onclick=()=>{sound.shift();car.park=!car.park;msg(car.park?'驻车制动已开启':'已解除驻车制动')}
$('guide').onclick=()=>{$('guide').classList.toggle('on',guide=!guide);msg(guide?'橙色为车头，绿色为车尾 · 俯视可看全轨迹':'轨迹已关闭')}
let blinkStart=0
for(let id of ['left','right','both'])tapSignal($(id),()=>{
 if(paused||replay)return
 signal=signal===id?'':id;blinkStart=performance.now();dirty=true
})

function bind(id,down,move,up){
 let el=$(id)
 el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);down(e,el)}
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e,el)}
 el.onlostpointercapture=e=>up(e,el)
}
for(let id of ['brake','gas']){
 function press(e,b){if(pedals[id]!==e.pointerId)return;let f=b.getBoundingClientRect(),v=clamp((f.bottom-e.clientY)/f.height*1.25,.1,1)
 v=pedal(v,id==='brake'?prefs.stop:prefs.throttle);if(id==='brake')brake=v;else{gas=v;if(!['D','R'].includes(car.gear)||car.park)msg(car.park?'先解除驻车制动':'按住刹车挂入 D 或 R')}
 b.style.setProperty('--val',v*100+'%')}
 bind(id,(e,b)=>{pedals[id]=e.pointerId;press(e,b)},press,(e,b)=>{if(pedals[id]!==e.pointerId)return;pedals[id]=null;if(id==='brake'){brake=0;if(e.pointerType==='mouse'&&car.kmh<.4){mouseHold=performance.now()+3000;msg('制动保持 3 秒 · 点击挡位换挡',3000)}}else gas=0;b.style.setProperty('--val','0%')})
}
for(let [id,d] of [['lookL',1],['lookR',-1]])bind(id,()=>{if(drag)return;returning=null;peek=d;zoom='';if(mode){mode=0;$('mode').textContent='俯视';dirty=true}},()=>{},()=>{if(peek===d){peek=0;startReturn()}})

for(const id of ['hand','gripZone']){
 bind(id,e=>{
  if(turn||paused||replay)return
  const start=grip(e.clientX,e.clientY,$('hand').getBoundingClientRect())
  turn={...start,id:e.pointerId,speed:car.kmh,x:e.clientX,y:e.clientY,init:car.wheel,moved:false,spin:prefs.spin,raw:car.wheel}
  steer=car.wheel
 },e=>{
  if(turn?.id!==e.pointerId)return
  const dx=e.clientX-turn.x
  if(!turn.moved&&(turn.spin?Math.hypot(dx,e.clientY-turn.y)<3:Math.abs(dx)<=prefs.dead))return
  turn.moved=true
  turn.raw=turn.spin?rotateGrip(turn,e.clientX,e.clientY,turn.raw,prefs.gain/100):slide(turn.init,dx,turn.w,turn.speed,prefs.gain/100,prefs.dead)
  steer=Math.abs(turn.raw)<.026?0:turn.raw
 },e=>{
  if(turn?.id!==e.pointerId)return
  steer=releaseWheel(turn);turn=null
 })
 $(id).onpointercancel=e=>{if(turn?.id===e.pointerId){steer=turn=null}}
}
tapSignal($('centerView'),()=>{
 if(mode)setMode(0)
 returning=null;drag=null;peek=0;zoom=''
 head=tilt=prefs.yawView=prefs.pitchView=0
 dirty=true;savePreferences()
})
bind('view',e=>{
 if(mode||peek||drag)return
 drag={x:e.clientX,y:e.clientY,id:e.pointerId,h:head,t:tilt}
},e=>{
 if(drag?.id!==e.pointerId)return
 moveView(drag,e,display,prefs)
 if(drag.moved){returning=null;head=prefs.yawView;tilt=prefs.pitchView}
},e=>{
 if(drag?.id!==e.pointerId)return
 const start=drag
 drag=null
 if(start.moved){startReturn();savePreferences()}
 else if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<7)magnify(e)
})
window.onkeydown=e=>{if(brief)return;if(e.code==='Space')e.preventDefault();if(e.repeat)return;if(replay){if(e.code==='Escape')end(false);return}if(e.code==='Escape')return liveLens?lensPreview(false):pause(!paused);if(paused)return;keys[e.code]=true;if(/^Digit[1234]$/.test(e.code))shift('PRND'[+e.key-1]);if(e.code==='KeyV')$('cam').click()}
window.addEventListener('pagehide',()=>sound.quiet());window.onkeyup=e=>delete keys[e.code];window.onblur=()=>pause(true)
document.onvisibilitychange=()=>{if(document.hidden)pause(true)}
function loop(t){
 requestAnimationFrame(loop)
 if(!display.tick(t,quality))return
 if(paused&&!dirty)return
 if(!replay&&!dirty&&car.gear==='P'&&!drag&&!peek&&head===prefs.yawView&&tilt===prefs.pitchView&&!turn&&steer===null&&!signal&&!Object.keys(keys).length&&t-last<65)return
 let dt=last?Math.min((t-last)/1000,.085):0;last=t
 if(replay)playback(dt)
 else if(!paused){
 let dir=Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))
 if(!turn&&steer===0&&!car.wheel)steer=null
 let target=dir?car.wheel+dir*dt*5.5*prefs.gain/100:steer??(auto?null:car.wheel)
 traffic.step(car,dt)
 car.step(dt,{gas:keys.KeyW||keys.ArrowUp?.68:gas,brake:keys.KeyS||keys.ArrowDown||keys.Space||mouseHold>performance.now()?1:brake,steer:target},obs.concat(traffic.obstacles))
 if(centered(car.wheel)&&prefs.centerCue){
  cueUntil=t+330
  sound.pulse(830,.065,.16,0,510,'triangle')
 }
 if(car.hit&&!contactHeld)spring+=(car.gear==='R'?-1:1)*Math.min(.86,car.contactSpeed*(car.scrape?.026:.115))
 contactHeld=car.hit
 // Damped pitch response with a small settling motion instead of a one-frame jump.
 for(let left=dt;left>0;left-=1/120){
  const h=Math.min(left,1/120)
  spring-=(230*kick+19*spring)*h
  kick+=spring*h
 }
 meters+=Math.abs(car.v)*dt
 let event=coach.step(car,traffic,dt,signal)
 if(event){issues++;$('notice').textContent=event+' · 已记录';warningEnd=t+2400}
 $('notice').hidden=t>=warningEnd
 if(car.hit&&t>impact){msg(car.contactSide+(car.scrape?' · 剐蹭减速':' · 碰撞，请停车观察'));impact=t+1650}
 }
 const driving=!paused&&!replay&&mission>=0
 const stage=nav.stage
 nav.step(car,dt,driving)
 if(driving){
 if(stage!==nav.stage)msg('已通过 '+nav.stage+'/3　下一站 · '+nav.destinations[nav.index].name,1600)
 if(nav.final&&reached(car,nav.destinations[nav.index]))showBrief(true)
 else if(nav.final&&nav.arrived&&nav.index===5)nav.text='请在目标附近停稳并挂 P'
 }
 $('route').textContent=nav.index===-1?'⌖ 选择目的地':nav.text
 $('gear').textContent=car.gear
 if(!drag){
  if(returning){
   ;[head,tilt]=returnAngles(returning,t)
   if(t-returning.at>=1500)returning=null
  }else [head,tilt]=viewAngles(prefs,peek,head,tilt,dt)
 }
 let flash=(t-blinkStart+780)%780<410?signal:''
 if(!paused&&(!replay||replay.playing))sound.update(car,flash)
 else sound.quiet()
 base.position.set(car.x,0,car.z);base.rotation.y=car.yaw;sky.position.copy(base.position)
 beam.visible=lights;guides.visible=guide||car.gear==='R';if(guides.visible)trace()
 body.visible=cab.group.visible=false
 if(!mode){
 let list=['center','left','right'];if(car.gear==='R')list.push('reverse')
 for(let key of list){
  if(!dirty&&key!==zoom&&key!=='reverse'&&key!==list[frame%3])continue
 rearTrim.visible=key==='center'
 body.visible=key==='left'||key==='right';guides.visible=key==="reverse";paths.forEach(p=>p.strip.visible=!p.a);let {rt,camera}=targets[key];r.setRenderTarget(rt);r.render(scene,camera)
 }
 rearTrim.visible=false
 paths.forEach(p=>p.strip.visible=true);guides.visible=guide;body.visible=false;r.setRenderTarget(null);cab.group.visible=true;cab.update(car,flash,t,nav)
 cam.fov=field(magnification(prefs.fov),cam.aspect)
 cam.position.set(.30,1.19+prefs.seat/100,-1.18);cam.rotation.set(-prefs.pitch*pi/180*Math.min(1,100/magnification(prefs.fov))+tilt+(clamp(car.accel*.002,-.015,.012)+(replay?0:kick))*prefs.shake/100,head+(1-Math.min(1,Math.abs(head)))*prefs.offset*pi/180,car.lateral*.002*prefs.shake/100,'YXZ')
 }else{
 body.visible=true;updateCar(body,car,flash,lights)
 cam.fov=mode===1?54:62
 cam.position.set(0,mode===1?13:3.65,mode===1?-1.275:5.25)
 cam.rotation.set(mode===1?-pi/2:-.408,0,0,'YXZ')
 }
 cam.updateProjectionMatrix();r.render(scene,cam)
 if(zoom==='reverse'&&car.gear!=='R')zoom=''
 if(zoom&&!mode){
 let rt=targets[zoom].rt,ratio=rt.width/rt.height,w=Math.min(.44,.45*ratio/cam.aspect),h=w*cam.aspect/ratio
 if(cpu){
 let el=$('view'),ctx=el.getContext('2d'),aux=rt.aux??=document.createElement('canvas')
 aux.width=rt.width;aux.height=rt.height;aux.getContext('2d').putImageData(rt.buf,0,0)
 ctx.save();ctx.scale(-1,1);ctx.drawImage(aux,-el.width*(1+w)/2,el.height*(.42-h/2),w*el.width,h*el.height);ctx.restore()
 }else{
 enlarged.scale.set(w,h,1);enlarged.position.set(0,.16,0);enlarged.material.map=rt.texture
 r.autoClear=false;r.render(overlay,ortho);r.autoClear=true
 }}
 dirty=false;frame++
 $('hand').classList.toggle('centered',t<cueUntil&&!replay)
 $('speed').textContent=Math.round(car.kmh);$('disc').style.transform='rotate('+car.wheel+'rad)';$('angle').textContent=Math.round(car.wheel*180/pi)+'°'
 for(let b of $('gears').children)b.classList.toggle('selected',b.textContent===car.gear)
 for(let id of ['left','right','both']){
 let selected=signal===id||signal==='both'
 $(id).classList.toggle('on',selected)
 $(id).classList.toggle('lit',selected&&!!flash)
 $(id).setAttribute('aria-pressed',String(selected))
}
 $('park').classList.toggle('on',car.park)
 if(t>until)$('hint').hidden=true
}
requestAnimationFrame(loop)
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{})
