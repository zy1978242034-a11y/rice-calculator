import * as T from 'three'
import {makeCar} from './model.js'

// Metres, seconds, +Z south. The perimeter consists of two continuous
// rounded rectangles, travelled in opposite directions on the left.
const pi=Math.PI,Q=pi/2,cos=Math.cos,sin=Math.sin
const wrap=(s,l)=>(s%l+l)%l
function lane(outer){
 const r=outer?5.5:3.1,x0=outer?-31.675:-28.325,x1=outer?96.675:93.325,z1=-x0,z0=-z1
 const w=x1-x0-2*r,h=z1-z0-2*r,b=r*Q,L=2*w+2*h+4*b
 const position=(s)=>{
   let d=wrap(outer?s:-s,L),x,z,yaw,curve=0
   const arc=(cx,cz,start)=>{
     let a=start+d/r
     x=cx+r*cos(a);z=cz+r*sin(a);yaw=-a-pi;curve=1/r
   }
   if(d<w){x=x0+r+d;z=z0;yaw=-Q}
   else if((d-=w)<b)arc(x1-r,z0+r,-Q)
   else if((d-=b)<h){x=x1;z=z0+r+d;yaw=pi}
   else if((d-=h)<b)arc(x1-r,z1-r,0)
   else if((d-=b)<w){x=x1-r-d;z=z1;yaw=Q}
   else if((d-=w)<b)arc(x0+r,z1-r,Q)
   else if((d-=b)<h){x=x0;z=z1-r-d;yaw=0}
   else {d-=h;arc(x0+r,z0+r,pi)}
   return {x,z,yaw:yaw+(outer?0:pi),curve}
 }
 return {L,position,outer}
}
const lanes=[lane(true),lane(false)]
const lit=new T.MeshLambertMaterial({vertexColors:true}),unlit=new T.MeshBasicMaterial({vertexColors:true})
// Bake each car to two draw calls (paint and active stop lamps). Each human
// has a torso and four independently swinging limbs.
function bake(root,omit=new Set(),material=lit){
 const pos=[],nor=[],colors=[],idx=[],v=new T.Vector3(),normal=new T.Matrix3()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
   if(!o.isMesh||omit.has(o))return
   const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,c=o.material.color,k=pos.length/3
   normal.getNormalMatrix(o.matrixWorld)
   for(let j=0;j<p.count;j++){
     v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld);pos.push(v.x,v.y,v.z)
     v.fromBufferAttribute(n,j).applyNormalMatrix(normal);nor.push(v.x,v.y,v.z)
     colors.push(c.r,c.g,c.b)
   }
   if(g.index)for(const i of g.index.array)idx.push(i+k)
   else for(let j=0;j<p.count;j++)idx.push(j+k)
 })
 const g=new T.BufferGeometry()
 for(const [name,data] of [['position',pos],['normal',nor],['color',colors]])g.setAttribute(name,new T.Float32BufferAttribute(data,3))
 g.setIndex(idx)
 return new T.Mesh(g,material)
}
function vehicle(color){
 const obj=new T.Group(),src=makeCar(color),brake=src.userData.lamps.filter(l=>l.kind==='brake')
 src.position.z=1.275
 obj.add(bake(src))
 const group=new T.Group()
 for(const l of brake){
   const part=l.obj.clone();part.material=l.on;part.position.z+=1.29;group.add(part)
 }
 const lights=bake(group,new Set(),unlit);obj.add(lights)
 return {obj,lights}
}
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,9,6)
function person(coat,pants,hair){
 const obj=new T.Group(),body=new T.Group(),limbs=[]
 function piece(parent,shape,x,y,z,w,h,d,color){
   const o=new T.Mesh(shape,new T.MeshLambertMaterial({color}))
   o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o)
 }
 const skin=0xeebc91
 piece(body,ball,0,1.52,0,.245,.295,.236,skin)
 piece(body,ball,0,1.595,.026,.269,.203,.256,hair)
 piece(body,ball,0,1.525,.069,.26,.228,.185,hair)
 piece(body,cube,0,1.36,0,.109,.138,.109,skin)
 piece(body,cube,0,1.105,0,.342,.535,.225,coat)
 piece(body,ball,0,1.325,0,.408,.135,.228,coat)
 piece(body,cube,0,.834,0,.339,.129,.221,pants)
 piece(body,cube,0,1.132,.16,.283,.365,.135,0x31404a)
 piece(body,cube,0,1.072,.23,.225,.144,.04,0x576676)
 for(const s of [-1,1]){
   piece(body,cube,s*.118,1.245,-.117,.034,.258,.02,0x36424d)
   piece(body,ball,s*.045,1.523,-.111,.019,.019,.012,0x291f18)
   const leg=new T.Group(),arm=new T.Group()
   piece(leg,cube,0,-.375,0,.131,.705,.147,pants)
   piece(leg,cube,0,-.758,-.041,.14,.104,.237,0x20242f)
   piece(leg,cube,0,-.806,-.041,.144,.028,.24,0xe5e3d9)
   piece(arm,ball,0,0,0,.134,.155,.149,coat)
   piece(arm,cube,0,-.219,0,.111,.459,.137,coat)
   piece(arm,ball,0,-.51,-.028,.094,.153,.099,skin)
   const L=bake(leg),A=bake(arm)
   L.position.set(.093*s,.83,0);A.position.set(.214*s,1.31,0)
   obj.add(L,A);limbs.push({L,A,s})
 }
 obj.add(bake(body))
 return {obj,limbs}
}
// Distance to possible contact, projected onto this agent's corridor.
function gap(agent,box,side=0){
 const sn=sin(agent.yaw),cs=cos(agent.yaw),dx=box.x-agent.x,dz=box.z-agent.z
 const d=-sn*dx-cs*dz,a=Math.abs(sin(agent.yaw-box.yaw)),b=Math.abs(cos(agent.yaw-box.yaw))
 if(d<=0||Math.abs(cs*dx-sn*dz)>(agent.w+b*box.w+a*box.d)/2+side)return Infinity
 return d-(agent.d+a*box.w+b*box.d)/2
}
function overlaps(a,b){
 const dx=b.x-a.x,dz=b.z-a.z,c=Math.abs(cos(a.yaw-b.yaw)),s=Math.abs(sin(a.yaw-b.yaw))
 for(const u of [a,b]){
   const v=u===a?b:a
   if(2*Math.abs(dx*cos(u.yaw)-dz*sin(u.yaw))>u.w+c*v.w+s*v.d+.06||
      2*Math.abs(dx*sin(u.yaw)+dz*cos(u.yaw))>u.d+s*v.w+c*v.d+.06)return false
 }
 return true
}
export const carCounts=[6,10,14],personCounts=[8,13,18]
export class Traffic{
 constructor(scene){
   this.cars=[0xf0f2ee,0xb03333,0x43798b,0x393d55,0xf2c965,0x98a5af,0x3b5144,0x7b8490,0xb3c4cc,0xe7e2d6,0x933b43,0x365380,0x3a404c,0xd0b492].map((color,i)=>{
     const row={...vehicle(color),lane:lanes[i%2],cruise:6.3+.36*(i%4),box:{kind:'car',w:1.7,d:4.05}}
     scene.add(row.obj);return row
   })
   // A walk is [fixed coordinate, low endpoint, high endpoint, runs along Z, crosswalk].
   const walks=[[12,25.88,34.12,true,true],[68,25.88,34.12,true,true],
    [-18.38,-6.68,4.34],[-19.38,-7.1,4.1],
    [2,-34.12,-25.88,true,true],[59,-34.12,-25.88,true,true],
    ...[-35.62,35.62].flatMap(z=>[[-28,0],[3,27],[31,57],[60,92]].map(([a,b])=>[z,a,b])),
    ...[-35.68,100.68].flatMap(x=>[[x,-28,-3,true],[x,0,28,true]])]
   this.people=walks.map(([fixed,lo,hi,vertical=false,cross=false],i)=>{
     const coat=[0xe99339,0x85ac95,0xb54148,0x4071a7,0xf1d6bc,0x804772,0x333f4c][i%7]
     const row={...person(coat,i%2?0x333b4e:0x355576,i%5===1?0x656362:0x30231f),
       cross,fixed,lo,hi,vertical,speed:1.02+(i*7%9)*.055,box:{kind:'person',crosswalk:cross,w:.52,d:.52}}
     row.obj.scale.setScalar(.92+.04*(i%5))
     scene.add(row.obj);return row
   })
   this.fleet=this.cars
   this.walkers=this.people
   this.selectDensity(2,2)
   this.reset({x:0,z:0,yaw:0})
 }
 selectDensity(cars,people){
   this.carLevel=cars;this.personLevel=people
   this.cars=this.fleet.slice(0,carCounts[cars])
   // Keep pedestrians on both northern and southern crossings even on easy.
   const order=[0,4,2,3,6,10,14,16,1,7,11,15,17,5,8,9,12,13]
   this.people=this.walkers.filter((_,i)=>order.indexOf(i)<personCounts[people])
   for(const a of this.fleet)a.obj.visible=this.cars.includes(a)
   for(const p of this.walkers)p.obj.visible=this.people.includes(p)
   this.obstacles=[...this.cars,...this.people].map(a=>a.box)
 }
 setDensity(cars,people,car){
   const changeCars=cars!==this.carLevel,changePeople=people!==this.personLevel
   if(!changeCars&&!changePeople)return
   this.selectDensity(cars,people)
   this.reset(car,changeCars,changePeople)
 }
 reset(car,resetCars=true,resetPeople=true){
   if(resetCars)this.cars.forEach((a,i)=>{
     a.s=6+Math.floor(i/2)*a.lane.L/(this.cars.length/2)+(i%2)*24
     while(Math.hypot(a.lane.position(a.s).x-car.x,a.lane.position(a.s).z-car.z)<11)a.s+=8
     a.v=4;a.braking=false;this._showCar(a)
   })
   if(resetPeople)this.people.forEach((p,i)=>{
     p.direction=i%2?-1:1
     p.pos=p.cross?(p.direction>0?p.lo:p.hi):p.lo+(p.hi-p.lo)*((i*13)%19)/19
     p.wait=p.cross?1.4+(i*2.8)%7:0;p.phase=0;p.moving=false
     this._showPerson(p)
   })
 }
 _showCar(a){
   const b=Object.assign(a.box,a.lane.position(a.s))
   a.obj.position.set(b.x,0,b.z);a.obj.rotation.y=b.yaw;a.lights.visible=a.braking
 }
 _showPerson(p){
   const b=p.box
   b.x=p.vertical?p.fixed:p.pos;b.z=p.vertical?p.pos:p.fixed
   b.active=!!p.cross&&p.wait<=0
   b.yaw=(p.vertical?pi: -Q)+(p.direction<0?pi:0)
   const swing=p.moving?sin(p.phase):0
   const height=p.cross?Math.min(.157,Math.max(0,(Math.abs(b.z-(p.lo+p.hi)/2)-3.65)*.63)):Math.abs(p.fixed)>35?.14:0
   p.obj.position.set(b.x,height+.025*Math.abs(swing),b.z);p.obj.rotation.y=b.yaw
   for(const {L,A,s} of p.limbs){L.rotation.x=.395*s*swing;A.rotation.x=-.345*s*swing}
 }
 step(car,dt){
   if(!(dt>0))return
   const player={x:car.x-1.275*sin(car.yaw),z:car.z-1.275*cos(car.yaw),yaw:car.yaw,w:1.7,d:4.05}
   for(const p of this.people){
     p.wait=Math.max(0,p.wait-dt)
     p.moving=p.wait===0
     const next=p.pos+p.speed*p.direction*dt
     const candidate={...p.box,...p.vertical?{z:next}:{x:next}}
     if(p.moving){
       for(const a of [...this.cars, {box:player,v:car.v||0}]){
         if(Math.abs(a.box.x-candidate.x)>18||Math.abs(a.box.z-candidate.z)>9)continue
         if(overlaps(candidate,a.box)){p.moving=false;break}
         // Before stepping off the kerb look for approaching through traffic.
         if(p.cross&&Math.abs(p.pos-(p.lo+p.hi)/2)>3.65&&Math.abs(p.pos-(p.lo+p.hi)/2)<4.15){
           const approach=(a.box.x-p.fixed)*sin(a.box.yaw)
           if(approach>=-2&&approach<2.85+1.6*Math.abs(a.v)&&Math.abs(a.box.z-(p.lo+p.hi)/2)<3.6&&Math.abs(a.v)>.4){p.moving=false;break}
         }
       }
     }
     if(p.moving){
       const end=p.direction>0?p.hi:p.lo
       p.phase+=p.speed*dt*5.25;p.pos=next
       if(p.direction*(next-end)>=0){p.pos=end;p.direction*=-1;p.wait=p.cross?[14,10,7.5][this.personLevel]:4;p.moving=false}
     }
     this._showPerson(p)
   }
   for(const a of this.cars){
     let target=a.cruise
     const b=a.box
     // Curvature preview avoids braking mid-turn. Headway checks also catch a
     // stopped car immediately beyond a corner, outside the straight corridor.
     let room=gap(b,player,.24)
     for(const other of this.cars)if(a!==other&&a.lane===other.lane)room=Math.min(room,wrap(other.s-a.s,a.lane.L)-4.05)
     for(let i=0;i<=13;i++){
       const future=a.lane.position(a.s+i)
       if(future.curve)target=Math.min(target,Math.sqrt(2.18/future.curve+4.4*i))
       if(i&&Math.abs(future.x-player.x)<5&&Math.abs(future.z-player.z)<5&&overlaps({...b,...future},player))room=Math.min(room,i-.7)
     }
     for(const p of this.people){
       if(!p.box.active||Math.abs(b.z-(p.lo+p.hi)/2)>3.5)continue
       const d=(b.x-p.fixed)*sin(b.yaw)
       if(d>2.5)room=Math.min(room,d-3.35)
     }
     target=Math.min(target,Math.sqrt(4.6*Math.max(0,room-1.15)),Math.max(0,(room-.95)*.9))
     const prev=a.v
     a.v=Math.min(prev+1.72*dt,Math.max(prev-4.7*dt,target))
     const s=a.s+a.v*dt,proposed={...b,...a.lane.position(s)}
     if(overlaps(proposed,player)||this.obstacles.some(o=>o!==b&&overlaps(proposed,o)))a.v=0
     else a.s=wrap(s,a.lane.L)
     a.braking=a.v<prev-.001||a.v<.12;this._showCar(a)
   }
 }
 snapshot(){
   return [...this.cars.map(a=>[a.s,a.v,a.braking]),...this.people.map(p=>[p.pos,p.direction,p.wait,p.phase,p.moving]),[this.carLevel,this.personLevel]]
 }
 restore(state){
   const [cars,people]=state.at(-1)
   if(cars!==this.carLevel||people!==this.personLevel)this.selectDensity(cars,people)
   this.cars.forEach((a,i)=>{[a.s,a.v,a.braking]=state[i];this._showCar(a)})
   this.people.forEach((p,i)=>{[p.pos,p.direction,p.wait,p.phase,p.moving]=state[this.cars.length+i];this._showPerson(p)})
 }
}
