import test from 'node:test'
import assert from 'node:assert/strict'
import {moveView,viewAngles} from './view.js'
test('drag stays fixed, temporary look returns to exact saved view',()=>{
 const prefs={look:85,yawView:0,pitchView:0},display={width:956,height:440}
 const start={x:400,y:220,h:0,t:0}
 moveView(start,{clientX:402,clientY:223},display,prefs)
 assert.equal(start.moved,undefined)
 for(const sign of [-1,1]){
  moveView(start,{clientX:400-sign*70,clientY:220-sign*50},display,prefs)
  const saved=[prefs.yawView,prefs.pitchView]
  assert.ok(saved.every(x=>x*sign>0))
  let angles=saved
  for(let i=0;i<120;i++)angles=viewAngles(prefs,0,...angles,.016)
  assert.deepEqual(angles,saved)
  for(let i=0;i<120;i++)angles=viewAngles(prefs,-sign,...angles,.016)
  assert.ok(angles[0]*sign<0)
  for(let i=0;i<120;i++)angles=viewAngles(prefs,0,...angles,.016)
  assert.deepEqual(angles,saved)
 }
})

import {returnAngles} from './view.js'
import {steeringGain} from './preferences.js'
test('automatic view eases to neutral over 1500 ms and can be interrupted',()=>{
 const start={h:-1.16,t:.52,at:50}
 assert.deepEqual(returnAngles(start,40),[-1.16,.52])
 assert.deepEqual(returnAngles(start,800),[-.58,.26])
 for(const fps of [15,30,60,120]){
  let prior=Infinity
  for(let elapsed=0;elapsed<1500;elapsed+=1000/fps){
   const [h,t]=returnAngles(start,50+elapsed)
   assert.ok(h<=0&&t>=0&&Math.abs(h)<=prior)
   prior=Math.abs(h)
  }
 }
 assert.deepEqual(returnAngles(start,1550),[0,0])
 const [h,t]=returnAngles(start,800),prefs={look:100}
 moveView({h,t,x:200,y:140},{clientX:184,clientY:140},{width:960,height:440},prefs)
 assert.ok(Math.abs(prefs.yawView+.48)<1e-6)
 assert.equal(prefs.pitchView,.26)
})
test('use 100 percent by default and migrate only legacy default',()=>{
 assert.equal(steeringGain({}),100)
 assert.equal(steeringGain({gain:45}),100)
 assert.equal(steeringGain({gain:80}),80)
 assert.equal(steeringGain({gain:45,gainVersion:1}),45)
})
