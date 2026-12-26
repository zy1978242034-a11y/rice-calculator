// Realtime powertrain harmonics, filtered tyre noise and short dashboard cues.
export class CarAudio{
 constructor(get){this.get=get;this.next=0;this.prev='';this.lastHit=-10}
 unlock(){
  if(!this.get().sound||this.failed)return
  try{
   if(globalThis.navigator?.audioSession&&globalThis.navigator.audioSession.type==='auto'){try{globalThis.navigator.audioSession.type='playback'}catch{}}
   if(!this.c)this.init(new (window.AudioContext||window.webkitAudioContext)())
   if(this.c.state!=='running')this.c.resume().catch(()=>{})
  }catch{this.failed=true}
 }
 init(c){
  this.c=c
  const gain=(out,v=0)=>{let g=c.createGain();g.gain.value=v;g.connect(out);return g}
  this.master=gain(c.destination)
  this.fx=gain(this.master,1)
  this.motor=gain(this.master);this.road=gain(this.master)
  this.tones=[1,2,3,4,6,8,10].map((h,i)=>{
   const s=c.createOscillator()
   s.connect(gain(this.motor,[.3,.38,.23,.33,.22,.14,.055][i]))
   s.start();return {s,h}
  })
  const buf=c.createBuffer(1,2*c.sampleRate,c.sampleRate),a=buf.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  this.noise=c.createBufferSource();this.noise.buffer=buf;this.noise.loop=true
  this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=.45
  this.noise.connect(this.filter);this.filter.connect(this.road);this.noise.start()
  this.mix()
 }
 mix(){
  if(!this.c||this.failed)return
  let p=this.get(),t=this.c.currentTime
  this.master.gain.setTargetAtTime(p.sound?p.volume/100:0,t,.018)
  this.fx.gain.setTargetAtTime(p.cues/100,t,.012)
 }
 quiet(){
  if(!this.c||this.failed)return
  for(let g of [this.motor,this.road])g.gain.setTargetAtTime(0,this.c.currentTime,.025)
 }
 pulse(hz,seconds,level,delay=0,end=hz,type='sine',bus=this.fx){
  if(!this.c||!this.get().sound||this.failed)return
  const c=this.c,t=c.currentTime+delay,s=c.createOscillator(),g=c.createGain()
  s.type=type;s.frequency.setValueAtTime(hz,t);s.frequency.exponentialRampToValueAtTime(end,t+seconds)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.004)
  g.gain.exponentialRampToValueAtTime(.00001,t+seconds)
  s.connect(g);g.connect(bus);s.start(t);s.stop(t+seconds+.005)
  s.onended=()=>{s.disconnect();g.disconnect()}
 }
 test(){
  this.unlock();this.mix()
  if(this.c){this.pulse(238,.45,.22,0,130,'triangle',this.master);this.pulse(820,.21,.14,.22)}
 }
 shift(){this.pulse(190,.1,.28,0,75,'triangle');this.pulse(530,.05,.11,.042,290)}
 update(car,flash){
  if(!this.c||!this.get().sound||this.failed)return
  const t=this.c.currentTime,p=this.get(),k=car.kmh,load=car._motor||0
  const rpm=790+Math.min(k,60)*24+load*2320+Math.sin(t*5)*11
  for(let {s,h} of this.tones)s.frequency.setTargetAtTime(h*rpm/30,t,.089)
  this.motor.gain.setTargetAtTime((.091+.168*load+.0009*k)*p.engine/100,t,.06)
  this.road.gain.setTargetAtTime(Math.min(.78,k*.012)*p.road/100,t,.11)
  this.filter.frequency.setTargetAtTime(350+Math.min(1600,k*19),t,.1)
  if(flash!==this.prev){
    this.pulse(flash?1370:960,.047,.19,0,flash?560:390,'triangle')
    this.pulse(flash?445:320,.059,.135,.007,190)
    this.prev=flash
  }
  if(car.gear==='R'&&p.reverse){if(t>=this.next){this.pulse(886,.32,.16);this.next=t+.96}}
  else this.next=0
  if(car.hit&&t-this.lastHit>1.2){this.lastHit=t;const strength=Math.min(1,.14+car.contactSpeed*.15)
   if(car.scrape)this.pulse(285,.19,.09*strength,0,96,'sawtooth')
   else{this.pulse(175,.32,.45*strength,0,39,'triangle');this.pulse(670,.076,.13*strength,0,120,'sawtooth')}}
 }
}
