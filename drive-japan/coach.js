// Training heuristics, not legal findings. Front bumper in local coordinates of stop lines.
const stops=[[28.325,-25.75,0],[31.675,25.75,Math.PI],[34.3,1.675,Math.PI/2],[90.7,-1.675,-Math.PI/2]]
const tips={
 '停车线前未停稳':'提前收油，让前保险杠停在线前。确认横向来车，再缓慢前移。',
 '横道行人冲突':'接近横道先减速，留出停车距离。等横穿路线安全后再走。',
 '车身碰撞':'先停车，切到俯视检查车身四角，反方向缓慢退出。',
 '急制动':'检查是否跟车太近或发现情况太晚。紧急避险需要时应果断制动。',
 '倒车过快':'松开油门，用刹车控制蠕行，留意转向时车头向外扫过的区域。',
 '练习区速度偏高':'本练习将街区目标上限设为 30 km/h，进入窄路和路口前继续降速。'
}
export class Coach {
 constructor(){this.events=[];this.reset()}
 reset(){this.time=0;this.hist=[];this.cool={};this.state=stops.map(()=>({}));this.active=[];this.last=-1;this.fired=null;this.contact=false;this.fast=this.reverse=this.braking=0}
 step(car,traffic,dt,signal){
 this.time+=dt;this.fired=null
 const {x,z,yaw,kmh,v}=car,fx=x-3.3*Math.sin(yaw),fz=z-3.3*Math.cos(yaw)
 const record=(title,delay=4)=>{
 if(this.cool[title]>this.time)return
 this.cool[title]=this.time+delay
 const event={title,tip:tips[title],speed:(title==='车身碰撞'?(this.before??kmh):kmh).toFixed(1),frames:this.hist.slice(),at:this.time}
 this.events.unshift(event);this.events.length=Math.min(16,this.events.length);this.active.push(event);this.fired=title
 }
 this.fast=kmh>30.5?this.fast+dt:0;this.reverse=v< -2.24?this.reverse+dt:0
 this.braking=car.brake>.65&&kmh>8&&car.accel*Math.sign(v)<-5?this.braking+dt:0
 if(this.fast>.5)record('练习区速度偏高',12)
 if(this.reverse>.45)record('倒车过快',8)
 if(this.braking>.25)record('急制动')
 if(car.hit&&!this.contact)record('车身碰撞',2)
 this.contact=car.hit;this.before=kmh
 stops.forEach(([sx,sz,a],i)=>{
 const c=Math.cos(a),s=Math.sin(a),d=(fx-sx)*s+(fz-sz)*c,side=(fx-sx)*c-(fz-sz)*s,o=this.state[i]
 if(Math.abs(side)>1.8||Math.cos(yaw-a)<.74||d>6||d< -2){this.state[i]={};return}
 if(d>=-.04&&d<=2.2&&kmh<.05)o.stopped=true
 if(o.d>=-.04&&d<-.04&&v>0&&!o.stopped)record('停车线前未停稳',2)
 o.d=d
 })
 if(v>0&&Math.abs(Math.abs(fz)-30)<3.5&&Math.abs(Math.sin(yaw))>.76)
 for(let p of traffic.obstacles)if(p.kind==='person'&&p.active&&Math.abs(fx-p.x)<1.55&&Math.abs(fz-p.z)<2.7)record('横道行人冲突')
 if(this.time-this.last>=.066||this.fired){
 this.last=this.time
 const data={}
 for(let k of ['x','z','yaw','wheel','gear','delta','curvature','v','brake','park','travel','lateral','accel','_pressure','_motor'])data[k]=car[k]
 let f={data,time:this.time,signal,traffic:traffic.snapshot()}
 this.hist.push(f);while(this.hist[0].time<this.time-15)this.hist.shift()
 this.active=this.active.filter(e=>{e.frames.push(f);return this.time-e.at<5})
 }
 return this.fired
 }
}
