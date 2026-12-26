// Missions use a checkpoint on a real segment of the simulated road graph.
export const routes=[
 [0,0,'驶出商店停车场','从左侧出口进入街道，经过北侧住宅街。'],
 [3,3,'穿过南侧街区','观察横道行人，沿南侧车道直行。'],
 [2,1,'前往中央通','沿住宅街行驶，注意路口停车线与对向车辆。'],
 [1,2,'从车位到东环路','出库时留意两侧车辆，沿导航进入东环路。'],
 [3,4,'绕行西侧住宅街','经过人行横道，按导航转入西侧住宅街。'],
 [2,5,'返回星野停车场','从住宅街返回商店停车场，在目标附近停稳挂 P。']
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
