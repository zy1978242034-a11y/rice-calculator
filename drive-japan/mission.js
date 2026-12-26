// Spawn, final destination, title, briefing and ordered pass-through stops.
export const routes=[
 [0,0,'商店出发 · 穿越中央通','从商店驶出，经南侧住宅街和中央通绕回北侧。注意横道行人和停车线。',[3,1,4]],
 [3,3,'东环路与南侧街区','先穿过中央通，再经东环路向北侧住宅街绕行。进入路口前留意对向车。',[1,2,0]],
 [2,1,'住宅街外围巡回','沿外围道路依次经过北、东、西三侧街区，再转入中央通。经过横道时注意行人。',[0,2,4]],
 [1,2,'出库前往东环路','从车位驶入通道，经中央通和北侧住宅街绕向西侧。出库时注意车头两侧。',[1,0,4]],
 [3,4,'从东环路到西侧住宅街','绕过东侧街区，经南侧、北侧两处标记驶往西侧。注意连续转弯和停车线。',[2,3,0]],
 [2,5,'返回星野停车场','经中央通、东环路和北侧住宅街返回商店，进入停车场后在目标附近停稳。',[1,2,0]]
]
export function reached(car,destination){
 const x=car.x-1.24*Math.sin(car.yaw),z=car.z-1.24*Math.cos(car.yaw)
 return Math.hypot(x-destination.x,z-destination.z)<3.7&&
 (destination.x!==0||car.gear==='P'&&car.kmh<.1)
}
export function tapSignal(el,toggle){
 // Secondary touches need not generate click. Suppress the synthetic follow-up.
 let last=-Infinity
 el.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return
  e.preventDefault();last=e.timeStamp;toggle()
 })
 el.addEventListener('click',e=>{
  if(e.detail===0&&!e.pointerType||e.timeStamp-last>900)toggle()
 })
}
