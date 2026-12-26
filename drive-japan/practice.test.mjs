import assert from 'node:assert/strict'
import test from 'node:test'
import {Navigation} from './nav.js'
import {Car} from './physics.js'
import {Coach} from './coach.js'
import {Traffic} from './traffic.js'
import {Scene} from 'three'
import {slide,spin} from './steer.js'
test('24 connected plans and arrival',()=>{
let n=new Navigation()
for(let [x,z,yaw] of [[0,0,0],[7.925,2.575,Math.PI/2],[-31.75,13,0],[12,28.3,-Math.PI/2]])n.destinations.forEach((g,i)=>{
 n.select(i);n.step({x,z,yaw})
 assert.ok(n.arrived||n.remaining>0)
 n.path.forEach((e,j)=>{if(j)assert.equal(e.from,n.path[j-1].to)})
 if(!n.arrived)assert.equal(n.path.at(-1).to.x,g.x)
 n.step({...g,yaw:0});assert.ok(n.arrived)
})
})
test('position follows and deviating produces reroute',()=>{
 let n=new Navigation();n.select(0);n.step({x:0,z:0,yaw:0});let d=n.remaining
 n.step({x:0,z:-4,yaw:0});assert.ok(n.remaining<d)
 n.step({x:-28,z:-10,yaw:Math.PI});assert.ok(n.recalc>0)
})
test('steering center control, full lock, wrap, speed',()=>{
 assert.equal(slide(0,140,180,0,1),3*Math.PI)
 assert.ok(slide(0,30,180,30,1)<slide(0,30,180,1,1))
 assert.ok(Math.abs(spin(0,3.14,-3.14,1))<.01)
})
test('rolling stop, correct stop, timeline retention, restore',()=>{
 let c=new Car(),a=new Traffic(new Scene()),b=new Coach()
 c.reset(28.36,-21,0);a.reset(c)
 for(let i=0;i<400;i++){a.step(c,.05);b.step(c,a,.05,'')}
 c.v=3;c.z=-23;b.step(c,a,.05,'')
 assert.equal(b.events.length,0)
 b.reset();c.z=-21;b.step(c,a,.05,'');c.z=-23;b.step(c,a,.05,'')
 assert.equal(b.events[0].title,'停车线前未停稳')
 let old=a.snapshot()
 for(let i=0;i<400;i++){a.step(c,.05);b.step(c,a,.05,'')}
 assert.ok(b.hist.at(-1).time-b.hist[0].time<=15.01)
 a.restore(old);assert.deepEqual(a.snapshot(),old)
})
import {pedal} from './steer.js'
test('low gain keeps parking lock, soft center and symmetric response',()=>{
 for(let g of [.1,.45,1,1.5]){
 assert.equal(slide(0,4,164,0,g,4),0)
 assert.equal(slide(0,128,164,0,g,4),3*Math.PI)
 let old=0;for(let i=0;i<=128;i++){
 const x=slide(0,i,164,0,g,4)
 assert.ok(x>=old);old=x
 assert.ok(x===-slide(0,-i,164,0,g,4))
 }}
 assert.ok(slide(0,20,164,0,.45,4)<slide(0,20,164,0,1)/2)
 assert.ok(pedal(.5,78)<.5);assert.equal(pedal(1,40),1)
})
test('return rate independent of driving speed and fixed lock',()=>{
 const a=new Car(),b=new Car()
 for(const car of [a,b]){car.wheel=2;car.gear='D';car.v=4}
 a.returnRate=.25;b.returnRate=1.75
 for(const car of [a,b])car.step(.1,{brake:0,gas:0,steer:null})
 assert.ok(a.wheel>b.wheel&&b.wheel>0)
})
import {field,magnification} from './lens.js'
test('70–180 percent focal length, zoom independent of aspect',()=>{
 for(let aspect of [16/9,932/430,2.4]){
 for(let i=70;i<=180;i++){
  assert.equal(magnification(field(i)),i)
  const focal=f=>1/Math.tan(f*Math.PI/360)
  assert.ok(Math.abs(focal(field(i,aspect))/focal(field(100,aspect))-i/100)<1e-6)
 }
 }
})

import {releaseWheel} from './steer.js'
test('fine corrections stay linear across phone sizes and speed reduces steering',()=>{
 const degrees=r=>r*180/Math.PI
 for(const width of [116,140,167,200,270]){
  for(const x of [5,10,15,20,30,40]){
   const angle=degrees(slide(0,x,width,0,.45,4))
   assert.ok(Math.abs(angle-(x-4)*.45)<1e-8)
   assert.ok(slide(0,x,width,40,.45,4)<slide(0,x,width,0,.45,4))
  }
  assert.equal(slide(.3,3,width,0,.45,4),.3)
 }
})
test('lifting a finger drops pending lock, only a deliberate center tap returns to zero',()=>{
 assert.equal(releaseWheel({center:true,moved:false}),0)
 assert.equal(releaseWheel({center:true,moved:false},true),null)
 const c=new Car()
 c.step(.03,{steer:3*Math.PI,gas:0,brake:1},[])
 const atLift=c.wheel
 assert.ok(atLift>0)
 const steer=releaseWheel({center:true,moved:true})
 assert.equal(steer,null)
 for(let i=0;i<20;i++)c.step(.016,{steer,gas:0,brake:1},[])
 assert.equal(c.wheel,atLift)
})
test('spin ignores hub crossings and keeps small rim moves proportional',()=>{
 assert.equal(spin(.7,0,Math.PI,1),.7)
 assert.ok(Math.abs(spin(0,0,.1,.45)-.0315)<1e-8)
})

import {grip,rotateGrip,centerSignal} from './steer.js'
test('floating grip and rim turn symmetrically with no initial jump',()=>{
 const rect={left:700,top:230,width:160,height:160}
 for(const [x,y] of [[640,210],[780,310],[780,241],[906,286]]){
  for(const sign of [-1,1]){
   const g=grip(x,y,rect)
   assert.equal(rotateGrip(g,x,y,.5,1),.5)
   const a=g.a+sign*.4,r=Math.hypot(x-g.cx,y-g.cy)
   assert.ok(Math.abs(rotateGrip(g,g.cx+r*Math.cos(a),g.cy+r*Math.sin(a),.5,1)-(.5+sign*.28))<1e-8)
  }
 }
})
test('neutral cue fires once at actual zero and ignores full turns and jitter',()=>{
 const sense=centerSignal()
 assert.deepEqual([0,7,2*Math.PI,.1,0,-.01,.01,0,-.3,.2].map(sense),[false,false,false,false,true,false,false,false,false,true])
})
test('glancing static contact slows and slides without crossing wall',()=>{
 const c=new Car();c.reset(0,0,-.15);c.gear='D';c.v=4
 const wall=[{x:1.5,z:-3,w:.2,d:16}]
 c.step(.2,{},wall)
 assert.ok(c.scrape&&c.hit&&c.contactSide==='右前角')
 const {v,z}=c
 c.step(.2,{},wall)
 assert.ok(c.z<z&&c.v>0&&c.v<v&&Math.abs(c.yaw)<.15)
 // The axle moves as the car aligns. Check the outermost corner against the wall.
 for(let i=0;i<80;i++){
  assert.ok(c.x-3.3*Math.sin(c.yaw)+.85*Math.cos(c.yaw)<=1.400001)
  c.step(.01,{},wall)
 }
})

import {createWorld} from './world.js'
test('both traffic trajectories clear scenery around the four perimeter bends',()=>{
global.document={createElement(){return {getContext(){return new Proxy({canvas:this,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(t,k)=>t[k]??(()=>{})})}}}}
let scene=new Scene(),obs=[]
createWorld(scene,obs)
let t=new Traffic(scene),car=new Car()
for(let {lane} of t.cars.slice(0,2)){
 let count=0
 for(let s=0;s<lane.L;s+=.35){
 let {x,z,yaw}=lane.position(s)
 car.reset(x+1.275*Math.sin(yaw),z+1.275*Math.cos(yaw),yaw)
 car.gear='D';car.v=3;car.step(.01,{},obs)
 if(car.hit)count++
 }
 assert.equal(count,0)
}
})
