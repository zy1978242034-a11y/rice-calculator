import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {Traffic} from './traffic.js'
import {routes,reached,tapSignal} from './mission.js'
import {Navigation} from './nav.js'
const start=[[0,0,0],[7.925,2.575,Math.PI/2],[-31.75,13,0],[5,28.3,-Math.PI/2]]
test('secondary pointer activates exactly once even with following click',()=>{
 const input=new EventTarget();let count=0
 tapSignal(input,()=>count++)
 for(const type of ['pointerdown','click']){
 let e=Object.assign(new Event(type),{pointerType:'touch',pointerId:3,isPrimary:false,detail:type==='click'?1:0})
 input.dispatchEvent(e);assert.equal(count,1)
 }
})
test('six distinct mission routes, road finish and parked finish',()=>{
 let n=new Navigation()
 assert.equal(routes.length,6)
 for(let [s,d] of routes){
 const [x,z,yaw]=start[s],c={x,z,yaw,gear:'D',kmh:15}
 n.select(d);n.step(c);assert.ok(n.remaining>0)
 let end=n.destinations[d];assert.equal(reached(c,end),false)
 Object.assign(c,end);assert.equal(reached(c,end),d!==5)
 c.gear='P';c.kmh=0;assert.ok(reached(c,end))
 }
})
test('14 moving vehicles, 18 pedestrians and four active crossings',()=>{
 const traffic=new Traffic(new Scene())
 assert.equal(traffic.cars.length,14)
 assert.equal(traffic.people.length,18)
 for(let [x,z,yaw] of start){
 const c={x,z,yaw,v:0};traffic.reset(c)
 const begin=traffic.snapshot(),seen=new Set()
 for(let i=0;i<600;i++){
 traffic.step(c,.05)
 for(let p of traffic.people)if(p.box.active&&Math.abs(Math.abs(p.box.z)-30)<2)seen.add(p)
 }
 assert.equal(seen.size,4)
 assert.ok(traffic.cars.filter((a,i)=>Math.abs(a.s-begin[i][0])>1).length>=12)
 traffic.restore(begin);assert.deepEqual(traffic.snapshot(),begin)
 }
})

import {steeringMode} from './preferences.js'
test('rotation is the default only until an explicit post-migration choice',()=>{
 assert.equal(steeringMode({}),true)
 assert.equal(steeringMode({spin:false}),true)
 assert.equal(steeringMode({spin:false,steeringVersion:1}),false)
 assert.equal(steeringMode({spin:true,steeringVersion:1}),true)
})
test('each itinerary advances in order, skipping neither checkpoints nor the parking requirement',()=>{
 for(const [s,d,name,,via] of routes){
  const n=new Navigation(),[x,z,yaw]=start[s]
  n.select(d,via)
  n.step({x,z,yaw})
  const path=n.guidance
  assert.equal(new Set([...via,d]).size,4)
  assert.ok(n.remaining>=450 && n.remaining<=550,name)
  assert.ok(path.filter((e,i)=>i&&path[i-1].dx!==e.dx).length>=7)
  const seen=[]
  for(const [i,e] of path.entries()){
   if(i)assert.notEqual(e.to,path[i-1].from)
   for(let k=i?0:n.progress;k<=e.len;k+=.5){
    const car={x:e.x+e.dx*(k-1.24),z:e.z+e.dz*(k-1.24),yaw:Math.atan2(-e.dx,-e.dz),gear:'D',kmh:18}
    const stage=n.stage
    n.step(car,.1,true)
    if(stage!==n.stage)seen.push(via[stage])
    if(!n.final)assert.equal(n.arrived,false)
    if(n.arrived)assert.equal(reached(car,n.destinations[d]),d!==5)
   }
  }
  assert.deepEqual(seen,via)
  assert.ok(n.final&&n.arrived&&n.remaining===0,name)
  n.select(d,via)
  n.step({...n.destinations[d],yaw:0},.1,true)
  assert.equal(n.stage,0)
  assert.ok(!n.arrived)
  n.step({...n.destinations[via[0]],yaw:0},0,false)
  assert.equal(n.stage,0)
  n.select(-1)
  assert.equal(n.index,-1)
 }
})
test('density combinations match rendered and physical participants and restore on replay',()=>{
 const t=new Traffic(new Scene()),c={x:0,z:0,yaw:0,v:0}
 const before=t.snapshot()
 for(let a=0;a<3;a++)for(let b=0;b<3;b++){
  t.setDensity(a,b,c)
  const cars=[6,10,14][a],people=[8,13,18][b]
  assert.equal(t.cars.length,cars)
  assert.equal(t.people.length,people)
  assert.equal(t.people.filter(x=>x.cross).length,2+b)
  assert.equal(t.obstacles.length,cars+people)
  for(const agent of [...t.fleet,...t.walkers])assert.equal(agent.obj.visible,t.obstacles.includes(agent.box))
  for(let i=0;i<20;i++)t.step(c,.05)
  const after=t.snapshot()
  t.restore(before);assert.deepEqual(t.snapshot(),before)
  t.restore(after);assert.deepEqual(t.snapshot(),after)
 }
})
