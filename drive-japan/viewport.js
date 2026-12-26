// CSS owns the display rectangle, the renderer owns only the backing pixels.
// Re-read layout before paused/idle early returns, even without window.resize.
export function viewport(canvas,renderer,camera,changed){
 let width=0,height=0,dpr=0,until=0,invalid=true,force=false
 const software=typeof renderer.setDrawingBufferSize!=='function'
 function tick(t,quality){
  if(!invalid&&t<until)return true
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(w<2||h<2){invalid=true;return false}
  const ratio=Math.min([.8,1.4,2.4][quality],globalThis.devicePixelRatio||1,Math.sqrt(2900000/(w*h)),software?1030/w:Infinity)
  invalid=false;until=t+250
  const mismatch=canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)
  if(!force&&!mismatch&&width===w&&height===h&&ratio===dpr)return true
  const rotate=width>0&&(width>=height)!==(w>=h)
  width=w;height=h;dpr=ratio;force=false
  if(software){renderer.setPixelRatio(ratio);renderer.setSize(w,h)}
  else renderer.setDrawingBufferSize(w,h,ratio)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  changed(w,h,rotate)
  return true
 }
 function invalidate(){invalid=true}
 function restore(){force=true;invalid=true}
 return {tick,invalidate,restore,get width(){return width},get height(){return height}}
}
export function watch(canvas,display,wake){
 const change=()=>{display.invalidate();wake()}
 const resume=()=>{display.restore();wake()}
 if(typeof ResizeObserver!=='undefined'){
  const ro=new ResizeObserver(change)
  ro.observe(canvas)
 }
 window.addEventListener('resize',change)
 window.addEventListener('orientationchange',change)
 window.screen?.orientation?.addEventListener?.('change',change)
 window.visualViewport?.addEventListener('resize',change)
 window.addEventListener('pageshow',resume)
 window.addEventListener('focus',change)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()})
 canvas.addEventListener('webglcontextrestored',resume)
}
