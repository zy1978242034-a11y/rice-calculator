// East is +x and south is +z. A positive car yaw turns the nose west.
// Each segment generates two directed links with independent left-side lanes.
const nodes=[],roads=[],links=[]
function node(x,z){const p={x,z,exits:[]};nodes.push(p);return p}
function connect(...points){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  roads.push([a,b])
  for(const [from,to] of [[a,b],[b,a]]){
   const len=Math.hypot(to.x-from.x,to.z-from.z),dx=(to.x-from.x)/len,dz=(to.z-from.z)/len
   const edge={from,to,dx,dz,len,x:from.x+1.875*dz,z:from.z-1.875*dx}
   links.push(edge);from.exits.push(edge)
  }
 }
}
const nw=node(-30,-30),nc=node(30,-30),ne=node(95,-30),wm=node(-30,-16),
 sw=node(-30,30),sc=node(30,30),se=node(95,30),junction=node(0,30),
 mid=node(30,0),em=node(95,0),lot=node(0,-16),
 north=node(8,-30),east=node(95,15),south=node(52,30),west=node(-30,9),shop=node(0,-5),avenue=node(65,0)
connect(nw,north,nc,ne,em,east,se,south,sc,junction,sw,west,wm,nw)
connect(wm,lot,shop,junction)
connect(nc,mid,sc);connect(mid,avenue,em)
const stops=[north,avenue,east,south,west,shop]
const names=['北侧住宅街','中央通','东环路','南侧住宅街','西侧住宅街','星野停车场']
const bend=p=>p===nw||p===ne||p===sw||p===se
const turn=(a,b)=>a.dx*b.dz-a.dz*b.dx
const at=(e,t)=>({x:e.x+t*e.dx,z:e.z+t*e.dz})
function match(p,e){
 const t=(p.x-e.x)*e.dx+(p.z-e.z)*e.dz,h=at(e,Math.max(0,Math.min(e.len,t)))
 const error=Math.hypot(p.x-h.x,p.z-h.z)
 return {t,error}
}
function plan(first,dest){
 // Link states prevent impossible mid-road U-turns.
 const q=[{last:first,cost:0,list:[first]}],visited=new Set()
 while(q.length){
  q.sort((a,b)=>a.cost-b.cost)
  const {last,cost,list}=q.shift()
  if(last.to===dest)return list
  if(visited.has(last))continue
  visited.add(last)
  for(const e of last.to.exits){
   if(e.to===last.from||visited.has(e))continue
   const t=turn(last,e)
   q.push({last:e,cost:cost+e.len+(t>0?3:t<0?1:0),list:[...list,e]})
  }
 }
 return []
}
function line(c,a,b){c.moveTo(a.x,a.z);c.lineTo(b.x,b.z)}
export class Navigation {
 constructor(){
  this.destinations=stops.map(({x,z},i)=>({name:names[i],x,z}))
  this.pos={x:0,z:0,yaw:0};this.select(-1)
 }
 get final(){return this.stage===this.itinerary.length-1}
 get label(){return (this.itinerary.length>1?(this.stage+1)+'/'+this.itinerary.length+' ':'')+names[this.index]}
 select(index,via=[]){
  this.itinerary=[...via,index]
  this.stage=0
  this.target(this.itinerary[0])
 }
 target(index){
  this.index=stops[index]?index:-1
  this.path=[];this.edge=null;this.arrived=false;this.remaining=0;this.recalc=0
  this.text=this.index<0?'自由驾驶':'正在规划'
 }
 step(car,dt=0,advance=false){
  const {yaw}=car,dx=-Math.sin(yaw),dz=-Math.cos(yaw)
  const p=this.pos={x:car.x+1.24*dx,z:car.z+1.24*dz,yaw}
  if(this.index<0)return
  if(!this.final&&advance&&Math.hypot(stops[this.index].x-p.x,stops[this.index].z-p.z)<3.7){
   this.target(this.itinerary[++this.stage])
  }
  const goal=stops[this.index],distance=Math.hypot(goal.x-p.x,goal.z-p.z)
  if(this.final&&(distance<3.7||this.arrived&&distance<9)){
    this.text='已到达 · '+names[this.index];this.arrived=true;this.remaining=0;this.path=[];this.edge=null;return
  }
  this.arrived=false
  let best=Infinity,candidate=null
  for(const e of links){
   const {error,t}=match(p,e),dot=dx*e.dx+dz*e.dz
   const score=error+5*(1-dot)+(e===this.edge?-.65:0)+(t>e.len?.75:0)
   if(score<best){candidate=e;best=score}
  }
  // A car still in its bay has not committed to a direction in the aisle.
  const inBay=Math.abs(p.x)>3.7&&Math.abs(p.x)<9.8&&p.z>-12&&p.z<17
  if(inBay){
    const options=links.filter(e=>e.dx===0&&e.from.x===0&&match(p,e).t>=0&&match(p,e).t<=e.len)
    candidate=options.sort((a,b)=>this.cost(p,a,goal)-this.cost(p,b,goal))[0]||candidate
  }
  this.recalc=Math.max(0,this.recalc-dt)
  if(candidate!==this.edge){
   if(this.edge&&candidate!==this.path[1]&&!inBay)this.recalc=1.7
   this.path=plan(candidate,goal);this.edge=candidate
   // Continue from the inbound link so a checkpoint cannot introduce a U-turn.
   this.guidance=this.path.slice()
   for(const next of this.itinerary.slice(this.stage+1)){
    const onward=plan(this.guidance.at(-1),stops[next])
    this.guidance.push(...onward.slice(1))
   }
   this.total=this.guidance.reduce((sum,e)=>sum+e.len,0)
  }
  const {t,error}=match(p,candidate)
  this.progress=Math.max(0,Math.min(candidate.len,t))
  this.remaining=Math.max(0,this.total-this.progress)
  let ahead=candidate.len-this.progress,action='到达',symbol='⚑'
  for(let i=1;i<this.guidance.length;i++){
   const d=turn(this.guidance[i-1],this.guidance[i])
   if(d&&bend(this.guidance[i].from)&&ahead<29){
    ahead=Math.max(0,ahead-9.5);symbol=d>0?'↱':'↰';action=d>0?'沿右弯':'沿左弯';break
   }
   if(d&&!bend(this.guidance[i].from)){symbol=d>0?'↱':'↰';action=d>0?'右转':'左转';break}
   ahead+=this.guidance[i].len
  }
  this.text=inBay?'驶出车位，进入通道':error>6?'请驶回道路':(this.recalc?'已改道 · ':'')+symbol+' '+Math.round(ahead)+' m '+action
 }
 cost(p,e,dest){return plan(e,dest).reduce((a,b)=>a+b.len,0)-match(p,e).t}
 draw(c){
  const p=this.pos,scale=this.north?2.84:5.15,goal=stops[this.index]
  c.save();c.fillStyle='#122331';c.fillRect(0,0,512,300)
  const ax=this.north?256+(p.x-32)*scale:256,ay=this.north?167+p.z*scale:203
  c.save();c.translate(ax,ay);c.rotate(this.north?0:p.yaw);c.scale(scale,scale);c.translate(-p.x,-p.z)
  c.fillStyle='#233e46'
  for(const [x,z,w,h] of [[-26,-11,15,37],[11,-26,15,52],[34,-26,57,22],[34,4,57,22]])c.fillRect(x,z,w,h)
  c.fillStyle='#344c62';c.fillRect(-10,-20,20,38)
  c.fillStyle='#31a799';c.fillRect(-9,-26,18,5)
  c.lineCap='round';c.lineJoin='round'
  c.beginPath();for(let [a,b] of roads)line(c,a,b)
  c.strokeStyle='#64788a';c.lineWidth=8.3;c.stroke()
  c.strokeStyle='#a8c0ca';c.lineWidth=.22;c.setLineDash([1.25,1.25]);c.stroke();c.setLineDash([])
  c.strokeStyle='#91a9b5';c.lineWidth=.18;c.beginPath()
  for(let i=0;i<12;i++)for(let s of [-1,1]){c.moveTo(s*4,-12+i*2.65);c.lineTo(s*9,-12+i*2.65)}
  c.stroke()
  if(this.path.length){
   c.beginPath();c.moveTo(p.x,p.z)
   let start=at(this.path[0],this.progress)
   if(Math.hypot(p.x-start.x,p.z-start.z)>3.5)c.lineTo(start.x,start.z)
   // Show the current leg and its exit, without drawing overlapping later laps.
   const visible=this.guidance.slice(0,this.path.length+1)
   for(let i=0;i<visible.length;i++){
    const a=visible[i],b=visible[i+1]
    if(!b||!turn(a,b)){const h=at(a,a.len);c.lineTo(h.x,h.z);continue}
    const radius=bend(a.to)?9.5:Math.min(7,a.len*.49,b.len*.49),corner=at(a,a.len+1.875*turn(a,b)),to=at(b,radius)
    if(i||a.len-this.progress>radius){const h=at(a,a.len-radius);c.lineTo(h.x,h.z)}
    c.quadraticCurveTo(corner.x,corner.z,to.x,to.z)
   }
   c.lineWidth=2.45;c.strokeStyle='#143c60';c.stroke();c.lineWidth=1.65;c.strokeStyle='#46ddff';c.stroke()
  }
  if(goal){c.fillStyle='#ff8366';c.strokeStyle='#fff';c.lineWidth=.47;c.beginPath();c.arc(goal.x,goal.z,1.8,0,Math.PI*2);c.fill();c.stroke()}
  c.restore()
  c.save();c.translate(ax,ay);if(this.north)c.rotate(-p.yaw);c.translate(-256,-203);c.fillStyle='#ffb945';c.strokeStyle='#fff';c.lineWidth=3;c.beginPath()
  c.moveTo(256,177);c.lineTo(274,222);c.lineTo(256,214);c.lineTo(238,222);c.closePath();c.fill();c.stroke()
  c.restore();c.fillStyle='#071623eb';c.fillRect(0,0,512,52)
  c.textBaseline='middle';c.textAlign='left';c.font='bold 27px sans-serif';c.fillStyle='white';c.fillText(this.text,14,28,315)
  c.textAlign='right';c.fillStyle='#91f6ea';c.font='bold 23px sans-serif';c.fillText(goal?Math.round(this.remaining)+' m':'西条',493,27)
  if(!this.north&&goal&&!this.arrived){c.fillStyle='#071623dd';c.fillRect(0,258,216,42);c.textAlign='left';c.fillStyle='#fff';c.fillText(this.label,14,280,190)}
  c.restore()
 }
}
