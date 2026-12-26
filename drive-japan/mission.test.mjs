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
