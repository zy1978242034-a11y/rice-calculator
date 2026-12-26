import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Compress opaque interior parts into one static and one rotating draw call.
// Screens stay separate for texture refresh and picking.
function bake(root,parts){
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),mat=new T.Matrix4(),nmat=new T.Matrix3()
 const p=new T.Vector3(),pos=[],nor=[],colors=[],idx=[]
 for(const o of parts){
  const {position,normal}=o.geometry.attributes,off=pos.length/3
  mat.multiplyMatrices(inv,o.matrixWorld);nmat.getNormalMatrix(mat)
  for(let i=0;i<position.count;i++){
   p.fromBufferAttribute(position,i).applyMatrix4(mat).toArray(pos,pos.length)
   p.fromBufferAttribute(normal,i).applyNormalMatrix(nmat).toArray(nor,nor.length)
   o.material.color.toArray(colors,colors.length)
  }
  const I=o.geometry.index
  for(let i=0;i<(I?I.count:position.count);i++)idx.push(off+(I?I.getX(i):i))
  o.removeFromParent();o.geometry.dispose()
 }
 let g=new T.BufferGeometry()
 for(let [key,data] of [['position',pos],['normal',nor],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
 g.setIndex(idx)
 root.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.75})))
}
export function cockpit(tex){
 const group=new T.Group(),fixed=[],rotating=[],selectorParts=[],selector=new T.Group(),rim=new T.Group(),paints=new Map()
 const ink=0x11151b,black=0x06090e,gray=0x303743,leather=0x202630,silver=0x86929f,chrome=0xb7c3cc
 function parent(x,y,z,ry=0,rx=0,root=group){
  let obj=new T.Group();obj.position.set(x,y,z);obj.rotation.set(rx,ry,0,'YXZ');root.add(obj);return obj
 }
 function put(g,c,x,y,z,par=group){
  if(!paints.has(c))paints.set(c,new T.MeshLambertMaterial({color:c}))
  let obj=new T.Mesh(g,paints.get(c))
  obj.position.set(x,y,z);par.add(obj);(par===rim?rotating:par===selector?selectorParts:fixed).push(obj);return obj
 }
 function box(x,y,z,w,h,d,c,r=0,p=group){return put(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z,p)}
 function screen(x,y,z,w,h,map,p=group){
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  o.position.set(x,y,z);p.add(o);return o
 }
 function display(w,h){
  let cv=document.createElement('canvas');cv.width=w;cv.height=h
  let t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return [t,cv.getContext('2d')]
 }
 function shape(points,x,y,z,d,c,p=group,b=.002){
  let polygon=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)))
  return put(new T.ExtrudeGeometry(polygon,{depth:d,bevelThickness:b,bevelSize:b,bevelSegments:1}),c,x,y,z,p)
 }
 function knob(x,y,z,r,h,c,p=group){
  let m=put(new T.CylinderGeometry(r,r,h,24),c,x,y,z,p);m.rotation.x=Math.PI/2;return m
 }
 // Sloped hood, layered dash, demister grille, heavily padded brow.
 box(0,.754,-2.727,1.56,.11,1.11,0x36658a,.051).rotation.x=-.105
 for(let s of [-1,1])box(s*.581,.817,-2.76,.088,.024,1.04,0x427093,.012).rotation.x=-.105
 box(0,.682,-2.125,1.652,.381,.686,leather,.081)
 box(0,.827,-2.051,1.64,.116,.601,gray,.056).rotation.x=-.066
 box(0,.882,-2.152,1.191,.021,.047,ink,.007)
 box(0,.804,-1.896,1.632,.117,.189,gray,.038)
 box(0,.805,-1.801,1.624,.018,.018,ink,.005)
 box(0,.813,-1.788,1.609,.005,.007,chrome)
 box(0,.784,-1.786,1.63,.008,.011,0x476271)
 box(0,.58,-1.905,1.54,.283,.23,ink,.055)
 // A closed footwell and bulkhead keep the road below the cabin.
 box(0,.233,-.753,1.59,.102,2.55,ink,.014)
 box(0,.42,-1.968,1.59,.403,.154,black,.026)
 box(0,.48,.434,1.59,.51,.153,leather,.04)
 for(const s of [-1,1]){
  box(s*.733,.376,-1.693,.128,.31,.637,ink,.026)
  box(s*.393,.289,-1.523,.451,.011,.641,black,.005)
  for(let j=-4;j<=4;j++)box(s*.393+j*.044,.296,-1.51,.006,.004,.443,ink)
  // Seat rails, cushions, bolsters and piping.
  box(s*.389,.359,-.905,.427,.151,.541,black,.018)
  box(s*.389,.463,-.933,.464,.139,.564,leather,.054)
  box(s*.389,.525,-.939,.316,.031,.456,gray,.015)
  for(const side of [-1,1]){
   box(s*.389+side*.192,.527,-.91,.093,.109,.501,leather,.044)
   box(s*.389+side*.15,.544,-.92,.004,.006,.387,0x53606b,.002)
  }
  box(s*.417,.561,.084,.552,.158,.503,leather,.061)
  box(s*.411,.834,.313,.57,.516,.148,leather,.06)
  box(s*.412,.996,.28,.25,.17,.12,ink,.04)
 }
 box(0,.656,.082,.323,.065,.471,leather,.03)
 box(0,.879,.325,.309,.386,.13,gray,.043)
 // Continuous centre tunnel, selector surround and arm rest.
 box(0,.387,-1.137,.293,.239,1.389,leather,.048)
 box(0,.491,-1.684,.287,.207,.239,ink,.038)
 box(0,.514,-1.393,.239,.024,.324,silver,.011)
 box(0,.526,-1.393,.226,.014,.312,black,.006)
 box(.023,.535,-1.404,.025,.008,.189,gray,.003)
 group.add(selector)
 box(.023,.573,0,.025,.083,.032,silver,.009,selector)
 box(.023,.625,0,.078,.073,.102,leather,.031,selector)
 box(.023,.655,0,.053,.017,.072,gray,.008,selector)
 for(let i=0;i<4;i++)box(-.048,.536,-1.478+i*.045,.022,.004,.008,silver)
 box(-.048,.54,0,.025,.005,.012,0x9de3cf,0,selector)
 box(0,.55,-.869,.258,.136,.472,leather,.043)
 box(0,.609,-.869,.244,.035,.449,gray,.016)
 for(const [x,w,h] of [[.318,.139,.081],[.513,.077,.134]]){
  box(x,.408,-1.827,w,h,.037,black,.01).rotation.x=-.31
  for(let i=-2;i<=2;i++)box(x+i*w*.16,.408,-1.806,.006,h*.79,.005,gray,.002).rotation.x=-.31
 }
 // Centre stack
 let stack=parent(-.008,.739,-1.794,.27,-.19)
 box(0,-.059,0,.33,.266,.083,leather,.026,stack)
 function vent(x,y,z,w,p){
  box(x,y,z,w,.075,.024,silver,.01,p)
  box(x,y,z+.005,w-.007,.069,.027,black,.008,p)
  for(let i=-2;i<=2;i++)box(x,y+i*.012,z+.02,w-.014,.003,.006,gray,0,p)
  box(x,y,z+.022,.031,.012,.009,silver,.004,p)
 }
 for(let s of [-1,1]){
  vent(s*.091,.011,.041,.119,stack)
  knob(s*.113,-.077,.046,.031,.026,silver,stack)
  knob(s*.113,-.077,.051,.027,.026,ink,stack)
  box(s*.113,-.056,.065,.002,.008,.002,chrome,0,stack)
 }
 box(0,.01,.048,.044,.052,.023,black,.006,stack)
 for(let s of [-1,1])box(s*.006,.012,.061,.003,.025,.003,0xfc4939,0,stack).rotation.z=s*.52
 box(0,.001,.061,.027,.003,.003,0xfc4939,0,stack)
 box(0,-.074,.041,.132,.044,.012,black,.005,stack)
 vent(.677,.78,-1.788,.135,group)
 vent(-.677,.78,-1.788,.135,group)
 for(let s of [-1,1]){
  // Door cards with sill seal, handle wells and armrests
  box(s*.796,.544,-.84,.123,.594,2.54,ink,.042)
  box(s*.763,.818,-.84,.081,.06,2.5,gray,.021)
  box(s*.781,.856,-.84,.011,.019,2.5,black)
  box(s*.722,.762,-.84,.011,.009,2.47,silver)
  box(s*.724,.699,-1.382,.016,.083,.235,black,.007)
  box(s*.707,.711,-1.384,.036,.022,.155,silver,.01)
  box(s*.705,.562,-.977,.122,.114,1.139,leather,.038)
  box(s*.678,.621,-1.346,.071,.012,.212,black)
  for(let i of [-1,1])for(let j of [-1,1])box(s*.678+i*.016,.628,-1.346+j*.035,.023,.014,.045,gray)
  const pillar=parent(s*.738,1.214,-1.94,0,.576)
  box(0,0,0,.09,.876,.113,0x94938e,.026,pillar)
  box(-s*.042,0,-.014,.016,.882,.116,ink,.007,pillar)
  box(s*.039,0,-.002,.021,.885,.114,0x494a4c,.007,pillar)
  box(s*.782,1.18,-.738,.094,.847,.162,gray,.028)
  box(s*.794,1.18,.374,.151,.862,.224,gray,.046)
  box(s*.402,.711,-.605,.482,.879,.181,leather,.073)
  box(s*.402,1.173,-.614,.267,.244,.139,gray,.047)
  for(let i of [-1,1])box(s*.402+i*.052,1.078,-.618,.011,.158,.011,silver)
 }
 box(0,1.537,-.58,1.68,.109,2.37,gray,.035)
 box(0,1.471,-1.73,1.57,.075,.129,leather,.022)
 box(0,1.474,.495,1.54,.094,.125,leather,.021)
 for(const s of [-1,1]){
  box(s*.764,1.451,-.599,.112,.105,2.312,leather,.026)
  box(s*.391,1.457,-1.596,.512,.033,.197,0x555c64,.016)
  box(s*.777,1.137,.465,.151,.765,.174,gray,.039)
  box(s*.781,.84,.435,.126,.083,.226,ink,.016)
  box(s*.809,.894,s<0?-1.847:-1.908,.123,.148,.104,black,.019)
 }
 box(0,1.464,-1.382,.193,.052,.232,leather,.018)
 for(const s of [-1,1])box(s*.044,1.436,-1.405,.066,.009,.102,0xbfc1bc,.004)
 box(0,1.436,-1.893,.043,.042,.37,ink,.009).rotation.x=.106
 box(0,.685,.562,1.62,.43,.25,ink)
 box(.009,1.41,-2.092,.03,.107,.042,ink,.009).rotation.x=-.36
 function mirror(key,x,y,z,w,h,angle){
  let p=parent(x,y,z,angle)
  box(0,0,0,w+.028,h+.03,.049,black,.024,p)
  box(0,0,.016,w+.011,h+.01,.023,leather,.011,p)
  screen(0,0,.028,w,h,tex[key],p).name=key
 }
 mirror('center',.027,1.357,-2.062,.29,.082,.242)
 for(let s of [-1,1]){
  box(s*.847,.946,s<0?-1.847:-1.909,.211,.078,.106,ink,.021)
  mirror(s<0?'left':'right',s*.933,1.048,s<0?-1.838:-1.943,.19,.113,s<0?.886:-.444)
 }
 // Digital binnacle with stepped sunshield
 let [dash,c]=display(864,256)
 let cluster=parent(.36,.98,-1.925,0,-.212)
 const bezel=[[-.204,-.075],[-.22,.027],[-.18,.078],[.18,.078],[.22,.027],[.204,-.075]]
 shape(bezel,0,-.008,-.154,.142,ink,cluster,.012)
 shape(bezel.map(([x,y])=>[x*.977,y*.975]),0,0,-.003,.015,gray,cluster)
 box(0,0,.012,.399,.137,.021,black,.01,cluster)
 box(0,.073,.012,.37,.012,.083,leather,.005,cluster)
 screen(0,0,.023,.378,.112,dash,cluster)
 let [navigation,m]=display(512,300)
 let panel=parent(-.021,.964,-1.812,.389,-.222)
 box(0,-.012,-.016,.312,.206,.077,ink,.025,panel)
 box(0,0,.019,.306,.19,.018,silver,.009,panel)
 box(0,0,.026,.301,.186,.011,black,.005,panel)
 const lcd=screen(0,.003,.032,.279,.1635,navigation,panel);lcd.name='reverse'
 for(let i=-1;i<=1;i++)box(.016*i,-.085,.032,.009,.001,.001,gray,0,panel)
 // A recessed wheel boss and separate leather rim rotate as a single group.
 const hub=parent(.36,.815,-1.668,0,-.398);hub.add(rim)
 knob(0,0,-.116,.078,.136,ink,hub)
 put(new T.TorusGeometry(.17,.018,12,68),0x111419,0,0,0,rim)
 put(new T.TorusGeometry(.158,.0021,6,68),0x454c55,0,0,.013,rim)
 for(let s of [-1,1]){
  // Stalk and adjustment ring
  box(s*.148,.041,-.088,.134,.021,.026,ink,.01,hub).rotation.z=s*.12
  for(let j=0;j<3;j++)box(s*(.189+.012*j),.047,-.088,.003,.022,.027,j===0?silver:gray,0,hub)
  const spoke=[[.047,.038],[.159,.033],[.157,-.014],[.076,-.062],[.033,-.049]]
  shape(spoke.map(([x,y])=>[x*s,y]),0,0,-.014,.022,leather,rim,.004)
  shape([[s*.051,-.029],[s*.153,-.006],[s*.142,-.022],[s*.051,-.066]],0,0,.009,.004,silver,rim)
  box(s*.12,.01,.012,.056,.04,.011,black,.005,rim)
  knob(s*.112,.011,.019,.015,.006,gray,rim)
  knob(s*.112,.011,.022,.01,.006,ink,rim)
  for(let i of [-1,1]){
   box(s*.136,.01+i*.009,.018,.014,.014,.006,gray,0,rim)
   box(s*.136,.01+i*.009,.022,.007,.0015,.001,chrome,0,rim)
  }
 }
 shape([[-.048,-.039],[.048,-.039],[.026,-.159],[-.026,-.159]],0,0,-.014,.022,leather,rim)
 shape([[-.039,-.048],[.039,-.048],[.02,-.142],[-.02,-.142]],0,0,.007,.004,silver,rim)
 shape([[-.032,-.05],[.032,-.05],[.013,-.129],[-.013,-.129]],0,0,.011,.004,black,rim)
 shape([[-.08,.036],[-.048,.053],[.048,.053],[.08,.036],[.07,-.038],[.029,-.072],[-.029,-.072],[-.07,-.038]],0,0,.005,.022,ink,rim,.011)
 put(new T.TorusGeometry(.022,.002,6,28),silver,0,.003,.04,rim).scale.y=.638
 for(let s of [-1,1])box(s*.005,.003,.04,.003,.016,.003,chrome,0,rim).rotation.z=-s*.71
 box(0,.17,0,.006,.037,.037,0xb5c7cd,.003,rim)
 bake(group,fixed);bake(rim,rotating);bake(selector,selectorParts)
 selector.position.z=-1.478
 let last='',stamp=-1,lastIndex=-2
 function update(car,flash,time,nav){
  rim.rotation.z=-car.wheel
  selector.position.z=-1.478+.045*Math.max(0,'PRND'.indexOf(car.gear))
  let speed=Math.round(car.kmh),k=[speed,car.gear,flash,car.park,Math.round(car.accel)].join()
  if(last!==k){
   last=k
   let bg=c.createLinearGradient(0,0,0,256)
   bg.addColorStop(0,'#101e30');bg.addColorStop(.6,'#071221');bg.addColorStop(1,'#030911')
   c.fillStyle=bg;c.fillRect(0,0,864,256)
   c.textAlign='center';c.fillStyle='#f2ffff';c.font='bold 138px Arial';c.fillText(speed,432,162)
   c.font='31px Arial';c.fillStyle='#b4cce0';c.fillText('km/h',432,215)
   for(let i=0;i<2;i++){
    const X=145+i*574,Y=134
    const active=i?'#6ff6c6':'#77c7ff'
    const val=T.MathUtils.clamp(i ? .3+Math.round(car.accel||0)*.09:speed/100,.019,1)
    c.lineWidth=12;c.strokeStyle='#21384b';c.beginPath();c.arc(X,Y,96,2.39,7.03);c.stroke()
    c.strokeStyle=active;c.beginPath();c.arc(X,Y,96,2.39,2.39+4.64*val);c.stroke()
    for(let j=0;j<=24;j++){
     let a=2.39+j*4.64/24,r=j%4?106:102
     c.lineWidth=j%4?2:4;c.strokeStyle='#accadd';c.beginPath()
     c.moveTo(X+r*Math.cos(a),Y+r*Math.sin(a));c.lineTo(X+113*Math.cos(a),Y+113*Math.sin(a));c.stroke()
    }
    c.fillStyle=i?(car.park?'#ff836d':active):'#fff'
    c.font=i?'bold 48px Arial':'bold 76px Arial';c.fillText(i?(car.park?'(P)':'ECO'):car.gear,X,i?150:164)
   }
   c.fillStyle='#71ffad';c.font='bold 58px sans-serif'
   if(['both','left'].includes(flash))c.fillText('◀',305,129)
   if(['both','right'].includes(flash))c.fillText('▶',559,129)
   dash.needsUpdate=true
  }
  lcd.material.map=car.gear==='R'?tex.reverse:navigation
  if(nav&&(time>stamp||nav.index!==lastIndex||time<stamp-70)){
   stamp=time+65;lastIndex=nav.index;m.save();nav.draw(m);m.restore();navigation.needsUpdate=true
  }
 }
 return {group,update,lcd,navigation}
}
