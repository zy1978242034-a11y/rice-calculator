// Metres, +Z south. Static scenery is baked to vertex-coloured geometry so
// distant buildings, parked cars and reflections share a few draw calls.
import * as T from 'three';
import {makeCar} from './model.js';

export function createWorld(scene,obstacles){
 const tau=2*Math.PI, q=Math.PI/2;
 let seed=191;
 function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 const pick=a=>a[Math.floor(rand()*a.length)];
 const cube=new T.BoxGeometry(), rod=new T.CylinderGeometry(1,1,1,8), cone=new T.CylinderGeometry(.12,1,1,10), foliage=new T.DodecahedronGeometry(1,0);
 const obj=new T.Object3D(), rgb=new T.Color(), mat3=new T.Matrix3(), p=new T.Vector3();
 const geo=()=>({vs:[],ns:[],cs:[],is:[]}),lit=geo(),unlit=geo();
 function bake(g,m,c,b=lit){
   const {position,normal,color}=g.attributes,offset=b.vs.length/3;
   rgb.set(c);mat3.getNormalMatrix(m);
   for(let i=0;i<position.count;i++){
     p.fromBufferAttribute(position,i).applyMatrix4(m); b.vs.push(p.x,p.y,p.z);
     p.fromBufferAttribute(normal,i).applyNormalMatrix(mat3); b.ns.push(p.x,p.y,p.z);
     if(color)b.cs.push(rgb.r*color.getX(i),rgb.g*color.getY(i),rgb.b*color.getZ(i));
     else b.cs.push(rgb.r,rgb.g,rgb.b);
   }
   if(g.index)for(const i of g.index.array)b.is.push(i+offset);
   else for(let i=0;i<position.count;i++)b.is.push(i+offset);
 }
 function finish(b,Material){
   const g=new T.BufferGeometry();
   for(let [a,d] of [['position',b.vs],['normal',b.ns],['color',b.cs]])g.setAttribute(a,new T.Float32BufferAttribute(d,3));
   g.setIndex(b.is); scene.add(new T.Mesh(g,new Material({vertexColors:true})));
 }
 function shape(g,x,y,z,w,h,d,c,yaw=0,b=lit,roll=0){
   obj.position.set(x,y,z);obj.rotation.set(0,yaw,roll,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();bake(g,obj.matrix,c,b);
 }
 const box=(...a)=>shape(cube,...a);
 const wall=(x,z,w,d,yaw=0)=>obstacles.push({x,z,w,d,yaw});
 function plane(x,z,w,d,c='#f8f8e8',yaw=0,y=.012){
   shape(flat,x,y,z,w,1,d,c,yaw);
 }
 const flat=new T.PlaneGeometry().rotateX(-q);
 function post(x,z,h=3,r=.05,c='#d4d3c8'){shape(rod,x,h/2,z,r,h,r,c)}
 function canvas(w,h){
   let el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d');
 }
 function texture(ctx){
  const t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
 }
 // Subtle grain and mottling, shared by street asphalt and the seal-coated lot.
 const size=1024
 let a=canvas(size,size),im=a.createImageData(size,size);
 const initialSeed=seed
 for(let i=0;i<im.data.length;i+=4){
   let x=i/4%size,z=Math.floor(i/(size*4)),l=100+(rand()+rand()-1)*36+2.8*Math.sin((x+2*z)*tau/size)+1.4*Math.cos((2*x-z)*tau/size);
   im.data.set([l-8,l,l+7,255],i);
 }
 a.putImageData(im,0,0);
 for(let i=0;i<350;i++){
   a.fillStyle=rand()<.5?'#1d292e08':'#ccd3d408';a.beginPath();a.ellipse(rand()*size,rand()*size,5+rand()*30,rand()*12,rand()*3,0,tau);a.fill();
 }
 seed=initialSeed
 function asphalt(x,z,w,d,y,c){
   let tex=texture(a);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(w/8,d/8);
   const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshLambertMaterial({map:tex,color:c}));
   mesh.position.set(x,y,z);mesh.rotation.x=-q;scene.add(mesh);
 }
 asphalt(30,0,340,240,-.005,0xd5d8da);asphalt(0,0,21,42,0,0xffffff);
 const labels=new Map();
 function label(x,y,z,w,h,yaw,text,bg='#104790',fg='#fff',ground=false){
   let key=[text,bg,fg,w,h].join('/');
   if(!labels.has(key)){
     const cw=Math.min(1536,Math.max(192,Math.round(256*w/h))),ch=Math.round(cw*h/w),ctx=canvas(cw,ch);
     if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,cw,ch)}
     ctx.fillStyle=fg;ctx.strokeStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
     const font=' "Noto Sans CJK JP","Hiragino Kaku Gothic ProN",sans-serif';
     if(text==='止まれ'&&!ground){
       for(const [col,s] of [['white',1],['#d52531',.94]]){
        ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(cw*(.5-.5*s),ch*(.33-.33*s));ctx.lineTo(cw*(.5+.5*s),ch*(.33-.33*s));ctx.lineTo(cw*.5,ch*(.33+.67*s));ctx.fill();
       }
       ctx.fillStyle='#fff';ctx.font='900 '+ch*.205+'px'+font;ctx.fillText(text,cw*.5,ch*.235);
       ctx.font='bold '+ch*.125+'px sans-serif';ctx.fillText('STOP',cw*.5,ch*.425)
     }else if(ground&&text==='止まれ'){
       ctx.font='900 '+ch*.29+'px'+font;[...text].forEach((v,i)=>ctx.fillText(v,cw*.5,ch*(i+.5)/3,cw*.96));
     }else if(text==='30'){
       ctx.fillStyle='#fcfaf5';ctx.beginPath();ctx.arc(cw/2,ch/2,cw*.445,0,tau);ctx.fill();ctx.strokeStyle='#cf2820';ctx.lineWidth=cw*.092;ctx.stroke();
       ctx.font='900 '+ch*.48+'px sans-serif';ctx.fillStyle='#163e72';ctx.fillText('30',cw*.5,ch*.52)
     }else{
       ctx.font='900 '+ch*.74+'px'+font;ctx.fillText(text,cw*.5,ch*.51,cw*.94)
     }
     labels.set(key,new T.MeshBasicMaterial({map:texture(ctx),alphaTest:.4}));
   }
   let mesh=new T.Mesh(new T.PlaneGeometry(w,h),labels.get(key));mesh.position.set(x,y,z);mesh.rotation.set(ground?-q:0,yaw,0,'YXZ');scene.add(mesh);
 }
 const dark='#334753',glass='#537a8c',cream='#f2ede0',iron='#727c81',green='#668446';
 function tree(x,z,s=1){
   post(x,z,2.8*s,.145*s,'#735a46');
   shape(foliage,x,3.28*s,z,1.65*s,2.09*s,1.65*s,pick(['#427d51','#618c45','#578746']));
   shape(foliage,x-.7*s,3.65*s,z+.37*s,1.16*s,1.49*s,1.09*s,'#7aa64e');
   shape(foliage,x+.6*s,4.3*s,z+.4*s,1.18*s,1.47*s,1.1*s,'#8cae57');
   wall(x,z,.31*s,.31*s);
 }
 function curb(x,z,w,d,c='#c0beb2',h=.13){
   box(x,h/2,z,w,h,d,c);wall(x,z,w,d)
 }
 function island(x,z,w,d,grass=false){
   const r=Math.min(5.35,w/2-.1,d/2-.1),a=w/2-r,b=d/2-r
   // The straight cores and inscribed corner boxes follow the visible fillets.
   wall(x,z,2*a,d);wall(x,z,w,2*b)
   for(const i of [-1,1])for(const j of [-1,1]){
    for(let k=0;k<12;k++)wall(x+i*a,z+j*b,r*1.983,r*.26,k*Math.PI/12)
   }
   for(const inset of [0,.19]){
    const path=new T.Shape(),radius=r-inset
    for(let i=0;i<4;i++)path.absarc(i===0||i===3?a:-a,i<2?b:-b,radius,i*q,(i+1)*q)
    path.closePath()
    const g=new T.ExtrudeGeometry(path,{depth:inset?.036:.13,bevelEnabled:false,curveSegments:6}).rotateX(-q)
    shape(g,x,inset?.13:0,z,1,1,1,inset?(grass?'#91a56c':'#c4c2b7'):'#bec0bc')
   }
 }
 // Residential blocks, paving, façades, pitched roofs and balconies.
 function house(x,z,yaw,w=7,d=6,n=2){
   const paint=pick(['#ede3d2','#d1b79d','#dadad4','#ded0bc','#a6acac','#c8b6a7']);
   const t=2.85*n,roof=pick(['#464e58','#565961','#774f43','#38434e']);
   function local(a,y,b,W,H,D,c,r=0){
    box(x+a*Math.cos(yaw)+b*Math.sin(yaw),y,z-a*Math.sin(yaw)+b*Math.cos(yaw),W,H,D,c,yaw,lit,r);
   }
   local(0,t/2,0,w,t,d,paint);local(0,.32,0,w+.1,.64,d+.1,'#99978e');
   local(0,t,0,w+.48,.27,d+.48,roof);
   if(n===2){
     local(0,t+.47,0,w*.55,.95,d-.18,paint);
     for(const i of [-1,1])local(i*w*.254,t+.59,0,w*.56,.19,d+.6,roof,-i*.3)
   }
   const count=Math.floor(w/2.7);
   for(let j=0;j<n;j++){
     for(let k=0;k<count;k++){
       let a=(k-(count-1)/2)*w/count,y=j*2.85+1.62;
       local(a,y,d/2,1.94,1.62,.11,dark);
       local(a,y,d/2+.07,1.76,1.44,.076,pick([glass,'#7c9aa3','#495962','#bcc9cd']));
       local(a,y,d/2+.12,.057,1.5,.08,iron);local(a,y+.87,d/2+.21,2.1,.1,.5,roof)
     }
     if(j>0){local(0,j*2.85+.18,d/2+.48,w-.34,.16,1.08,cream);local(0,j*2.85+.62,d/2+.99,w-.34,.83,.14,paint);local(0,j*2.85+1.06,d/2+1,w-.28,.065,.17,dark)}
   }
   if(n>2)local(w*.26,t+.59,0,w*.25,1.16,d*.41,'#b6b6aa')
 }
 island(-18.1,-5.45,15.5,12.2,true);island(-18.1,14.5,15.5,22.7,true);
 island(18.1,0,15.5,51.7,true);island(-18.1,-23.3,15.5,5.1);
 island(0,-23.3,19.6,5.1);island(-6.65,23,5.6,5.7);island(6.65,23,5.6,5.7);
 for(let i=0;i<5;i++){house(18.8,i*10-20,-q,7.6,8,i===1?4:2);tree(11.8,i*10-20,.8+rand()*.35)}
 for(let z of [-6,9,20]){house(-19,z,q,8,8);tree(-11.5,z-2,.95)}
 for(let z of [-21,-15,-9,-3,3,9,15,21]){
   for(let i of [-1,1]){
     if(i<0&&z< -10)continue;
     box(i*9.94,.42,z,.3,.83,5.97,'#acada4');box(i*9.94,.86,z,.4,.075,6,'#858a87')
   }
 }
 wall(-9.94,6,.30,36);
 // Hoshino grocery, glazed wall, awning, shelves and vending machines.
 box(0,2.35,-23.7,17.8,4.7,5.1,cream);box(0,1.82,-21.1,17,.36,.16,dark);
 for(let i=-5;i<=5;i++){
   box(1.47*i,1.66,-21.06,1.44,2.78,.12,iron);
   box(1.47*i,1.66,-20.98,1.36,2.64,.08,pick(['#476076','#314454','#456277']));
   box(1.47*i,2.65,-20.92,1.23,.073,.05,'#ffe7af',0,unlit);
   box(1.47*i,1.52,-20.92,1.45,.105,.07,'#fff2cc');
   if(i%3===0)box(1.47*i+.24,1.1,-20.9,.56,.68,.03,'#ffad42');
 }
 box(0,3.6,-20.9,18.3,1.25,1.24,'#056c69');box(0,4.15,-20.88,18.31,.15,1.28,'#ffa836');
 label(0,3.58,-20.24,8.3,1.04,0,'✦  ほしのマート','#056c69');
 label(6.96,3.56,-20.24,2,.66,0,'24 HOURS','#056c69');
 for(let i=0;i<2;i++){
   let x=-7.5+1.05*i;
   box(x,1.05,-20.9,1,1.8,.75,i?'#e6e5e1':'#cb3233');
   box(x,1.46,-20.51,.85,.75,.05,'#f3eecc');
   for(let j=0;j<3;j++)for(let k=0;k<6;k++)box(x-.34+k*.134,1.21+j*.23,-20.46,.09,.16,.07,pick(['#ffa132','#558ad8','#c25f39']));
   box(x,.51,-20.51,.68,.21,.07,dark)
 }
 for(let i=-8;i<=8;i+=2){post(i,-20.38,.92,.078,'#dbc345');wall(i,-20.38,.16,.16)}
 for(let x of [8.8,-9.1]){
   post(x,-19.45,7.4,.11);wall(x,-19.45,.25,.25);
   label(x,6.42,-19.3,2.35,2.35,0,x>0?'P':'✦',x>0?'#134e9c':'#056c69');
   label(x,4.78,-19.3,2.35,.83,0,x>0?'駐車場':'ほしのマート','#fff','#123e57');
 }
 for(let i=0;i<3;i++){
   let x=5.4+i*1.3;
   shape(cone,x,.36,-19,.19,.68,.19,'#ee5424');box(x,.045,-19,.42,.09,.42,'#362b26');
   shape(rod,x,.375,-19,.116,.09,.116,cream);wall(x,-19,.36,.36)
 }
 function parked(x,z,yaw,c){
  const g=makeCar(c);g.position.set(x+Math.sin(yaw)*1.275,0,z+Math.cos(yaw)*1.275);g.rotation.y=yaw;g.updateMatrixWorld(true);
  g.traverse(o=>{if(o.isMesh)bake(o.geometry,o.matrixWorld,o.material.color,o.material.isMeshBasicMaterial?unlit:lit)});
  wall(x,z,1.7,4.05,yaw);
 }
 const pat=[[0xf2ead6,0x3387ac,0,0xd55032,0,0,0x416685,0,0xf1c95e,0,0xccd1d3],[0xc2d1d4,0,0x274256,0,0xfeede2,0,0,0x4f9c9e,0,0xbc4756,0]];
 for(let s of [-1,1]){
   for(let i=0;i<=11;i++){
     let z=-12+i*2.65,x=6.65*s;
     plane(x,z,5.22,.105);plane(s*4.06,z,.12,.55);
     if(i===11)break;
     z+=1.325;
     let c=pat[s>0?1:0][i];
     if(c)parked(x,z,s*q+(i%4===0?Math.PI:0),c);
   }
   plane(s*9.24,2.575,.1,29.25)
 }
 // connected street network
 island(62.5,15,56.7,21.7,true);island(62.5,-15,56.7,21.7,true);
 for(let x=40;x<90;x+=10){
  for(const z of [-21,-9,9,21])house(x,z,z%30===9||z===-21?Math.PI:0,7.7,6,rand()<.2?3:2);
  tree(x,5,1.18);tree(x,-5,.93)
 }
 // Outer perimeter.
 for(let z of [-35.55,35.55]){
   curb(32.5,z,136,2.8);
   for(let x=-31;x<=97;x+=10){
     house(x,Math.sign(z)*41,z>0?Math.PI:0,8.8,7,rand()<.23?5:2);
     tree(x+4,z,1+rand()*.34)
   }
 }
 for(let x of [-35.55,100.55]){
   curb(x,0,2.8,67);
   for(let z=-29;z<34;z+=10){house(x+(x>0?6:-6),z,x>0?-q:q,8,7,2);tree(x,z,1)}
 }
 // Tangent perimeter bends. The three paint ribbons share a common centre.
 const R=9.5,edge=3.75
 for(const sx of [-1,1])for(const sz of [-1,1]){
   const cx=sx<0?-30+R:95-R,cz=sz*(30-R)
   for(let k=0;k<32;k++){
    const theta=(k+.5)*q/32,u=sx*Math.cos(theta),v=sz*Math.sin(theta)
    const yaw=Math.atan2(u,v)
    for(const r of [R-edge,R,R+edge]){
     if(r===R && k%16>=9)continue
     plane(cx+r*u,cz+r*v,r*q/32+.012,.14,undefined,yaw)
    }
    if(k%4===0){
     const t=(k+2)*q/32,X=sx*Math.cos(t),Z=sz*Math.sin(t)
     const r=R+4.15,angle=Math.atan2(X,Z),w=2*(r+1.3)*Math.tan(q/16)
     box(cx+(r+1.3)*X,.063,cz+(r+1.3)*Z,w,.126,2.6,'#c0beb2',angle)
     wall(cx+(r+.15)*X,cz+(r+.15)*Z,w,.3,angle)
    }
   }
 }
 for(const x of [-30,30,95]){
   const end=x===30?25.5:20.5
   for(let z=-end+.5;z<end;z++){
    if(Math.floor(z+32)%8<4&&!(x===30&&Math.abs(z)<5))plane(x,z,.15,1)
    for(const i of [-1,1]){
     if((x===30&&Math.abs(z)<5)||(x===95&&i===-1&&Math.abs(z)<5)||(x===-30&&i===1&&Math.abs(z+16)<5))continue
     plane(x+i*edge,z,.14,1)
    }
   }
 }
 for(const z of [30,-30,0]){
   for(let x=z===0?35:-20;x<(z===0?91:85.5);x++){
    if((x+24)%8<4&&Math.abs(x-30)>5&&!(z===-30&&(Math.abs(x-2)<2||Math.abs(x-59)<2))&&!(z===30&&(Math.abs(x-12)<2||Math.abs(x-68)<2)))plane(x,z,1,.15)
    for(const i of [-1,1]){
     if(Math.abs(x-30)<5||(z===30&&i===-1&&Math.abs(x)<5))continue
     plane(x,z+edge*i,1,.14)
    }
   }
 }
 function stop(x,z,yaw){
   let s=Math.sin(yaw),c=Math.cos(yaw);
   plane(x,z,3.75,.36,undefined,yaw);
   label(x+s*3,.022,z+c*3,1,3.7,yaw,'止まれ',null,'#faf6e9',true)
   let X=x-c*2.51,Z=z+s*2.51;
   post(X,Z,2.53);wall(X,Z,.1,.1);label(X,2.45,Z,.86,.75,yaw,'止まれ',null)
 }
 stop(28.125,-25.75,0);stop(31.875,25.75,Math.PI);stop(34.3,1.875,q);stop(90.7,-1.875,-q);
 for(let [x,z] of [[12,30],[68,30],[2,-30],[59,-30]]){
   for(let i=-5;i<=5;i++)plane(x,z+i*.69,2.65,.39);
 }
 for(let x of [-34.6,25.4,90.4]){post(x,13,2.62);label(x,2.52,13.06,.68,.68,0,'30',null)}
 // Wayfinding and parking entrance markers.
 label(-1.67,.021,-10.7,2.3,1.2,0,'← 出口',null,'#ffda79',true);
 label(1.62,.021,16.35,2.3,1.2,Math.PI,'↑ 出口',null,'#ffda79',true);
 for(let [x,z,yaw] of [[-25.6,-20.7,-q],[-4.2,25.4,Math.PI]]){
    post(x,z,4.3,.102);wall(x,z,.21,.21);
    label(x+.13*Math.sin(yaw),3.62,z+.13*Math.cos(yaw),1.63,1.63,yaw,'P');
    label(x+.13*Math.sin(yaw),2.45,z+.13*Math.cos(yaw),1.63,.61,yaw,'ほしのマート','#007976')
 }
 // Solid islands provide obvious scenery at street corners.
 for(let x of [-7.6,7.6]){tree(x,23,1.2);box(x,.48,25.3,3.4,.8,.81,green)}
 for(let x of [-24,-19,-14])tree(x,-23.48,1.12);
 // Utility poles and overhead cables.
 for(let z of [-34.7,34.7]){
   for(let i=0;i<=8;i++){
     const x=-32+i*16;
     post(x,z,9,.136,'#888783');box(x,8.16,z,.14,.14,2.3,iron);
     for(let j=0;j<3;j++){
       let Z=z+j-.97;
       if(i<8)for(let k=0;k<4;k++)box(x+2+4*k,7.98+Math.abs(k-1.5)*.23,Z,4.02,.024,.024,'#292f30',0,lit,(k-1.5)*.046);
     }
   }
 }
 for(let i=0;i<24;i++){
  let r=tau*i/24;
  shape(foliage,30+138*Math.sin(r),-6,116*Math.cos(r),40,18+rand()*27,43,pick(['#728c83','#7c9d90','#6c9089']))
 }
 finish(lit,T.MeshLambertMaterial);finish(unlit,T.MeshBasicMaterial);
 return [{name:'商店停车场',x:0,z:0,yaw:0},{name:'车位驶出',x:7.925,z:2.575,yaw:q},{name:'住宅街',x:-31.875,z:13,yaw:0},{name:'环路练习',x:5,z:28.125,yaw:-q}];
}
