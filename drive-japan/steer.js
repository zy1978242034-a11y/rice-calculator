const lock=3*Math.PI,limit=a=>Math.max(-lock,Math.min(lock,a))
// Small corrections are linear in CSS pixels, including on a short landscape screen.
// Blend to full travel only on a deliberate long stroke. Speed is captured at grip.
export function slide(initial,dx,width,speed,gain,dead=0){
 const d=Math.max(0,Math.abs(dx)-dead)
 const span=Math.max(128,width*.76)-dead
 const t=Math.max(0,Math.min(1,(d-36)/(span-36)))
 const blend=t*t*(3-2*t)
 const fine=Math.min(lock,d*gain*Math.PI/180)
 const angle=fine*(1-blend)+lock*blend
 return limit(initial+Math.sign(dx)*angle/(1+(speed/27)**2))
}
export function spin(initial,a,b,gain){
 const delta=Math.atan2(Math.sin(b-a),Math.cos(b-a))
 // Sparse touch events crossing the hub must not become a half revolution.
 if(Math.abs(delta)>Math.PI/2)return initial
 return limit(initial+delta*gain*.7)
}
export function releaseWheel(turn,cancelled=false){
 return !cancelled && !turn.moved && turn.center ? 0 : null
}
// Full braking and acceleration remain available even with softer pedal curves.
export function pedal(value,sensitivity){
 return Math.max(0,Math.min(1,value))**(100/sensitivity)
}

// On the visible rim keep its pivot. Else grip the top of an invisible wheel.
export function grip(x,y,rect){
 const w=rect.width,cx=rect.left+w/2,cy=rect.top+rect.height/2
 const radius=Math.hypot(x-cx,y-cy)/w
 const rim=radius>=.22&&radius<=.52
 return {cx:rim?cx:x,cy:rim?cy:y+.38*w,w,center:radius<.17,a:rim?Math.atan2(y-cy,x-cx):-Math.PI/2}
}
export function rotateGrip(g,x,y,value,gain){
 const dx=x-g.cx,dy=y-g.cy
 if(Math.hypot(dx,dy)<.19*g.w){g.a=null;return value}
 const angle=Math.atan2(dy,dx)
 const next=g.a===null?value:spin(value,g.a,angle,gain)
 g.a=angle
 return next
}
export function centerSignal(){
 let armed=0
 return wheel=>{
  if(armed&&wheel*armed<=0){armed=0;return true}
  if(Math.abs(wheel)>.105)armed=Math.sign(wheel)
  return false
 }
}
