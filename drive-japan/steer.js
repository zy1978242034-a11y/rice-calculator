const lock=3*Math.PI,limit=a=>Math.max(-lock,Math.min(lock,a))
// Preserve full mechanical travel at parking speed. Blend in extra lock near rim.
export function slide(initial,dx,width,speed,gain,dead=0){
 const d=Math.max(0,Math.abs(dx)-dead),span=Math.max(1,width*.435-dead)
 const t=Math.min(1,d/span),scale=1/(1+(speed/27)**2)
 const curve=t*(.26+.74*t)
 const u=gain<=1?curve*(gain+(1-gain)*t**4):Math.min(1,curve*gain)
 return limit(initial+Math.sign(dx)*lock*scale*u)
}
export function spin(initial,a,b,gain){
 return limit(initial+Math.atan2(Math.sin(b-a),Math.cos(b-a))*gain)
}
// Full braking and acceleration remain available even with softer pedal curves.
export function pedal(value,sensitivity){
 return Math.max(0,Math.min(1,value))**(100/sensitivity)
}
