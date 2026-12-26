// Original 4.05 m hatchback. Local origin is the rear axle projected onto the road.
import * as THREE from 'three';

const paints = new Map();
function mat(color,unlit=false) {
  const key = new THREE.Color(color).getHex() + (unlit ? 0x1000000 : 0);
  if (!paints.has(key)) paints.set(key, unlit ? new THREE.MeshBasicMaterial({color}) : new THREE.MeshLambertMaterial({color}));
  return paints.get(key);
}
const unit = new THREE.BoxGeometry();
const tire = new THREE.CylinderGeometry(.304,.304,.194,18);
const rim = new THREE.CylinderGeometry(.203,.203,.016,14);
const hub = new THREE.CylinderGeometry(.161,.161,.019,14);
const axle = new THREE.CylinderGeometry(.047,.047,.026,8);
const well = new THREE.CylinderGeometry(.336,.336,.006,18);

// Flat shaded surface patches kept indexed for static scene batching.
function shell(faces) {
  const pos=[], uv=[], idx=[];
  for(const face of faces) {
    const i=pos.length/3;
    for (const vertex of face) {pos.push(...vertex);uv.push(0,0)}
    for (let j=2;j<face.length;j++) idx.push(i,i+j-1,i+j);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
function bridge(a,b) {
  return a.map((p,i)=>[p,a[(i+1)%a.length],b[(i+1)%a.length],b[i]]);
}

export function makeCar(color=0x3c91b8) {
  const group = new THREE.Group(), body = mat(color), rubber=mat(0x151922), trim=mat(0x24303a),
    alloy=mat(0xbec9cf), glass=mat(0x23384a), red=mat(0x9e1a2b), chrome=mat(0xe3e8ea),
    clear=mat(0xc8dcea),amber=mat(0xe49d35), black=mat(0x0d1218);
  const wheels=[], lamps=[];
  function add(material,geo,x=0,y=0,z=0,parent=group){
    const obj = new THREE.Mesh(geo,material);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  function box(m,x,y,z,w,h,d,parent) {
    const obj=add(m,unit,x,y,z,parent);
    obj.scale.set(w,h,d);
    return obj;
  }
  function lamp(obj,kind,side,c){
    lamps.push({obj,kind,side,on:mat(c,true),off:obj.material});
    return obj;
  }
  box(mat(0x41444a,true),0,.016,-1.265,1.69,.002,3.94);
  box(mat(0x232933,true),0,.019,-1.24,1.6,.002,3.65);
  // Lower-body longitudinal sections: front bumper, hood, beltline and hatch.
  const sections=[
    [-3.29,.673,.70],[-3.19,.776,.77],[-2.92,.834,.824],[-2.24,.842,.905],
    [-1.62,.845,.92],[-.47,.845,.946],[.19,.84,.956],[.53,.812,.949],[.737,.706,.903]
  ].map(([z,w,h])=>{
    const right=[[w-.082,.155,z],[w-.015,.244,z],[w,.59,z],[w-.01,h-.074,z],[w-.076,h-.014,z],[w-.21,h,z]];
    return [...right,...right.slice().reverse().map(([x,y])=>[-x,y,z])];
  });
  add(body,shell([sections[0].slice().reverse(),...sections.slice(1).flatMap((r,i)=>bridge(sections[i],r)),sections.at(-1)]));
  function ring(w,front,rear,h,r=.085){
    return [[w-r,h,front],[-w+r,h,front],[-w,h,front+r],[-w,h,rear-r],[-w+r,h,rear],[w-r,h,rear],[w,h,rear-r],[w,h,front+r]];
  }
  const sill=ring(.779,-2.21,.614,.873), lower=ring(.772,-2.145,.598,.958),
    upper=ring(.656,-1.401,.282,1.431), roof=ring(.65,-1.35,.253,1.472),
    crown=ring(.56,-1.234,.145,1.503);
  const pillars=bridge(lower,upper);
  add(body,shell([...bridge(sill,lower),...pillars.filter((_,i)=>i%2),...bridge(upper,roof),...bridge(roof,crown),crown]));
  add(glass,shell(pillars.filter((_,i)=>!(i%2))));
  // Rear spoiler, hatch and wiper.
  box(body,0,1.45,.277,1.17,.044,.17);
  box(black,0,1.429,.326,1.06,.015,.07);
  lamp(box(red,0,1.43,.363,.36,.02,.008),'brake',0,0xff2320);
  box(trim,-.155,1.01,.574,.46,.018,.016).rotation.z=-.075;
  box(trim,0,.776,.741,1.363,.093,.018);
  box(chrome,0,.817,.752,1.278,.014,.012);
  box(trim,0,.24,.731,1.34,.094,.031);
  box(black,0,.41,-3.29,1.115,.222,.014);
  box(trim,0,.624,-3.29,.72,.081,.012);
  box(alloy,0,.631,-3.299,.729,.016,.002);
  for (let j=0;j<3;j++) box(trim,0,.33+j*.066,-3.298,1.083,.012,.003);
  // Japanese-style rectangular plates and small central badges.
  for (const [z,y] of [[.744,.581],[-3.298,.429]]){
    box(chrome,0,y,z,.335,.165,.009);
    for(let i=0;i<4;i++)box(mat(0x24443b),-.104+i*.069,y-.022,z+Math.sign(z)*.005,.026,.053,.004);
    box(alloy,0,y+(z<0?.195:.19),z+.006,.083,.05,.016).rotation.z=.16;
  }
  for (let s of [-1,1]) {
    box(trim,s*.823,.205,-1.29,.032,.055,1.84);
    box(trim,s*.775,.944,-.764,.024,.038,2.54);
    for(const [z,w] of [[-.793,.09],[.092,.061]]){
      box(trim,s*.718,1.195,z,.016,.491,w).rotation.z=s*.242;
    }
    box(body,s*.719,1.199,.26,.016,.491,.12).rotation.z=s*.242;
    box(trim,s*.836,.56,-.795,.012,.61,.009);
    for (const z of [-.966,-.04]) box(alloy,s*.84,.805,z,.024,.035,.17);
    // Mirrors are separate from the body-width collision envelope.
    box(trim,s*.818,1.004,-1.772,.136,.042,.078);
    box(body,s*.913,1.058,-1.754,.211,.118,.141).rotation.y=-s*.15;
    box(glass,s*.913,1.056,-1.682,.193,.091,.016).rotation.y=-s*.15;
    lamp(box(amber,s*.935,1.04,-1.828,.125,.017,.012),'turn',s,0xffac16);
    // Wraparound lamps
    lamp(box(clear,s*.522,.635,-3.286,.321,.083,.023),'beam',s,0xfffcea).rotation.z=.087*s;
    lamp(box(clear,s*.728,.655,-3.226,.19,.082,.023),'beam',s,0xfffcea).rotation.y=-.802*s;
    lamp(box(amber,s*.611,.577,-3.287,.128,.027,.021),'turn',s,0xffae11);
    lamp(box(red,s*.54,.777,.751,.3,.075,.012),'brake',s,0xff132a);
    lamp(box(red,s*.758,.78,.636,.036,.136,.253),'brake',s,0xff132a).rotation.y=-s*.465;
    lamp(box(amber,s*.627,.714,.741,.123,.037,.016),'turn',s,0xffa513);
    lamp(box(clear,s*.498,.715,.742,.1,.034,.01),'reverse',s,0xffffff);
    box(red,s*.558,.256,.747,.154,.031,.008);
    for (const z of [-2.6,0]){
      add(black,well,s*.847,.31,z).rotation.z=Math.PI/2;
      const knuckle = new THREE.Group(), rolling = new THREE.Group();
      group.add(knuckle);knuckle.add(rolling);
      knuckle.position.set(s*.76,.304,z);
      wheels.push({knuckle,rolling,s,front:z<0});
      for(const [geo,m,offset] of [[tire,rubber,0],[rim,alloy,.101],[hub,trim,.104],[axle,alloy,.113]]){
        add(m,geo,s*offset,0,0,rolling).rotation.z=Math.PI/2;
      }
      for(let n=0;n<4;n++) box(alloy,s*.116,0,0,.014,.356,.024,rolling).rotation.x=n*Math.PI/4;
    }
  }
  group.userData={wheels,lamps};
  return group;
}

export function updateCar(group,car,signal,lights){
  const {wheels,lamps}=group.userData;
  const angles=car.frontAngles;
  for (const {knuckle,rolling,s,front} of wheels){
    if(front)knuckle.rotation.y=-(s<0 ? angles.left : angles.right);
    rolling.rotation.x=-car.travel/.304;
  }
  for (const {obj,kind,side,on,off} of lamps) {
    const active = kind==='beam' ? lights : kind==='brake' ? car.brake>.025 :
      kind==='reverse' ? car.gear==='R' : signal==='both'||signal===(side<0?'left':'right');
    obj.material=active ? on : off;
  }
}
