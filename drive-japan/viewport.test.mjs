import {test} from 'node:test'
import assert from 'node:assert/strict'
import {viewport} from './viewport.js'
for(const cpu of [false,true])test('orientation, lost resize events, resume, zero layout and quality '+(cpu?'CPU':'GPU'),()=>{
 const c={clientWidth:440,clientHeight:956},cam={updateProjectionMatrix(){}}
 let px,n=0,rotations=0
 function set(w,h,d){c.width=Math.floor(w*d);c.height=Math.floor(h*d);n++}
 let v=viewport(c,cpu?{setPixelRatio(d){px=d},setSize(w,h){set(w,h,px)}}:{setDrawingBufferSize:set},cam,(w,h,rotate)=>rotations+=+rotate)
 v.tick(0,1)
 c.clientWidth=956;c.clientHeight=440
 v.tick(300,1)
 assert.equal(cam.aspect,956/440)
 assert.equal(c.width,956)
 assert.equal(rotations,1)
 for(let i=0;i<25;i++){
  v.invalidate();c.clientWidth=0
  assert.equal(v.tick(350,1),false)
  c.clientWidth=440;c.clientHeight=956;v.tick(370,1)
  v.invalidate();c.clientWidth=956;c.clientHeight=440;v.tick(400,1)
  assert.equal(c.width,956);assert.equal(c.height,440)
 }
 assert.equal(rotations,51)
 const count=n
 for(let i=1;i<=30;i++){v.invalidate();v.tick(500+i,1)}
 assert.equal(n,count)
 v.restore();v.tick(600,1);assert.equal(n,count+1)
 c.width=440;v.tick(900,1);assert.equal(c.width,956)
 v.invalidate();v.tick(920,0);assert.equal(c.width,764)
})
