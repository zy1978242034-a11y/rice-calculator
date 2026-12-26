// Rectilinear projection. Scale the focal length, leaving the driver's eye fixed.
const focal=Math.tan(50*Math.PI/180)
export function field(percent,aspect=1){
 return 360/Math.PI*Math.atan(focal*100/percent/aspect)
}
export function magnification(horizontal){
 return Math.round(100*focal/Math.tan(horizontal*Math.PI/360))
}
