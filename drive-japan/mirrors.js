// Aspect ratios measured along the projected midlines from the normal driving eye.
// Keep the lens fixed as the driver turns their head.
function mirror(key,aspect,horizontal,horizon,side=0){
 const halfWidth=Math.tan(horizontal*Math.PI/360)
 const halfHeight=halfWidth/aspect
 const pitch=-Math.atan((1-2*horizon)*halfHeight)
 // Project the rear flank at 16% from the inner edge, after horizontal reflection.
 const outward=Math.atan(.68*halfWidth)-Math.atan2(.943-.84,1.74)
 const yaw=side?-side*(Math.PI-outward):Math.PI
 return [key,side?288:384,side?128:112,pitch,yaw,360/Math.PI*Math.atan(halfHeight),
         side*.943,side?1.048:1.23,side?-1.64:-1.45,aspect]
}
export const mirrors=[mirror('left',2.8,54,.42,-1),mirror('right',2.45,54,.42,1),mirror('center',3.36,40,.43)]
