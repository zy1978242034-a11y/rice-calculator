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
