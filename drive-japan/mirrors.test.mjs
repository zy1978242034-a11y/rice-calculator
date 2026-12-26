import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mirrors} from './mirrors.js'
import {cockpit} from './cockpit.js'
import {field} from './lens.js'

for(const [name,,,pitch,yaw,fov,x,y,z,aspect] of mirrors){
 test(name+' mirror horizon and reflected lateral position',()=>{
  const c=new T.PerspectiveCamera(fov,aspect,.035,310)
  c.position.set(x,y,z)
  c.rotation.set(pitch,yaw,0,'YXZ')
  c.updateMatrixWorld()
  const project=(a,b,d)=>new T.Vector3(a,b,d).project(c).multiplyScalar(-.5).addScalar(.5)
  const horizon=project(x,y,80).y
  assert.ok(horizon>.40&&horizon<.46)
  assert.ok(project(-1,y,20).x<project(1,y,20).x)
  if(x===0)assert.ok(Math.abs(project(0,y,20).x-.5)<.001)
  else{
   const flank=project(Math.sign(x)*.84,.90,.10).x
   assert.ok(Math.abs(flank-(x<0?.84:.16))<.01)
  }
 })
}
test('landscape cockpit has three unobstructed mirrors with matching projected proportions',()=>{
 global.document={createElement:()=>({getContext:()=>({})})}
 const root=cockpit({left:null,center:null,right:null}).group
 root.updateMatrixWorld()
 const aspect=956/440
 const eye=new T.PerspectiveCamera(field(65,aspect),aspect,.026,310)
 eye.position.set(.30,1.19,-1.18)
 eye.rotation.set(-12*Math.PI/180,8*Math.PI/180,0,'YXZ')
 eye.updateMatrixWorld()
 const ray=new T.Raycaster()
 for(const [key,...spec] of mirrors){
  const panel=root.getObjectByName(key)
  const {width,height}=panel.geometry.parameters
  function point(i,j){
   const p=panel.localToWorld(new T.Vector3(i*.49*width,j*.49*height,0)).project(eye)
   assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.95)
   ray.setFromCamera(p,eye)
   assert.ok(ray.intersectObject(root,true)[0]?.object===panel)
   return new T.Vector2(p.x*aspect,p.y)
  }
  for(const i of [-1,1])for(const j of [-1,1])point(i,j)
  const ratio=point(-1,0).distanceTo(point(1,0))/point(0,-1).distanceTo(point(0,1))
  assert.ok(Math.abs(ratio/spec.at(-1)-1)<.05)
 }
})
test('floor and bulkhead cover the footwells and space under seats at both eye heights',()=>{
 global.document={createElement:()=>({getContext:()=>({})})}
 const root=cockpit({left:null,right:null,center:null}).group
 root.updateMatrixWorld(true)
 const ray=new T.Raycaster()
 for(const h of [1.13,1.28])for(let x=-.73;x<.74;x+=.08)for(let z=-1.94;z<.48;z+=.08){
  ray.set(new T.Vector3(.3,h,-1.18),new T.Vector3(x-.3,.24-h,z+1.18).normalize())
  assert.ok(ray.intersectObject(root,true).length>0)
 }
})
