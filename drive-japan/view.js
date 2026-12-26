// Driver-relative angles in radians. A shoulder check never changes the saved view.
export function moveView(start,e,display,prefs){
 const dx=e.clientX-start.x,dy=e.clientY-start.y
 if(!start.moved && Math.hypot(dx,dy)<7)return
 start.moved=true
 const gain=prefs.look/100
 prefs.yawView=Math.max(-Math.PI,Math.min(Math.PI,start.h-dx/display.width*6*gain))
 prefs.pitchView=Math.max(-.68,Math.min(.58,start.t-dy/display.height*1.8*gain))
}
export function viewAngles(prefs,peek,head,tilt,dt){
 const h=peek?(peek>0?1.05:-1.14):prefs.yawView
 const t=peek?0:prefs.pitchView
 const approach=(v,target)=>Math.abs(v-target)<.0005?target:v+(target-v)*Math.min(1,dt*12)
 return [approach(head,h),approach(tilt,t)]
}
