// CPU depth-buffer fallback for browsers without WebGL2. Uses the same cameras and meshes.
import * as T from 'three'
export class Soft {
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.rt=null;this.pixel=1}
 setPixelRatio(v){this.pixel=v}
 setSize(w,h){let s=Math.min(this.pixel,1030/w);this.canvas.width=w*s;this.canvas.height=h*s}
 setRenderTarget(t){this.rt=t}
 render(scene,cam){
 let dst=this.rt||this.canvas,W=dst.width,H=dst.height
 if(!dst.buf||dst.buf.width!==W||dst.buf.height!==H){dst.buf=new ImageData(W,H);dst.pixels=new Uint32Array(dst.buf.data.buffer);dst.depth=new Float32Array(W*H)}
 let pix=dst.pixels,depth=dst.depth;depth.fill(0)
 for(let j=0;j<H;j++){let a=Math.min(1,j/H*2.2);pix.fill((255<<24)|(251<<16)|((172+62*a)<<8)|(95+117*a),j*W,(j+1)*W)}
 scene.updateMatrixWorld();cam.updateMatrixWorld()
 let vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 let mat=new T.Matrix4(),norm=new T.Matrix3(),n=new T.Vector3(),col=new T.Color(),tmp=new T.Color()
 function raster(a,b,c,rgb,tex){
 let ax=a.x,ay=a.y,bx=b.x,by=b.y,cx=c.x,cy=c.y
 let u=by-cy,v=cx-bx,m=cy-ay,l=ax-cx,det=u*(ax-cx)+v*(ay-cy)
 if(det>=-1e-6)return
 let x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)))
 let y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(H-1,Math.floor(Math.max(ay,by,cy)))
 if(x1<x0||y1<y0)return
 let k=1/det
 for(let y=y0;y<=y1;y++){
 let p=(u*(x0-cx)+v*(y-cy))*k,q=(m*(x0-cx)+l*(y-cy))*k
 for(let x=x0,i=y*W+x0;x<=x1;x++,i++,p+=u*k,q+=m*k){
 if(p<-.00001||q<-.00001||p+q>1.00001)continue
 let aa=a.iz*p,bb=b.iz*q,cc=c.iz*(1-p-q),z=aa+bb+cc
 if(depth[i]>=z)continue
 if(tex){
 let tx=(a.u*aa+b.u*bb+c.u*cc)/z,ty=(a.v*aa+b.v*bb+c.v*cc)/z
 let j=Math.min(tex.width-1,Math.max(0,Math.floor((tex.rev?1-tx:tx)*tex.width)))+Math.min(tex.height-1,Math.max(0,Math.floor((1-ty)*tex.height)))*tex.width
 rgb=tex.pixels[j];if(!(rgb>>>31))continue
 }
 pix[i]=rgb;depth[i]=z
 }}}
 function proj(v){v.iz=1/v.z;v.x=(1+v.a*v.iz)*W*.5;v.y=(1-v.b*v.iz)*H*.5;return v}
 function cut(a,b){let t=(cam.near-a.z)/(b.z-a.z);return proj({a:a.a+(b.a-a.a)*t,b:a.b+(b.b-a.b)*t,z:cam.near,u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t})}
 scene.traverseVisible(mesh=>{
 if(!mesh.isMesh||mesh.material.isShaderMaterial)return
 const geo=mesh.geometry,{position:P,normal:N,color:C,uv:U}=geo.attributes,I=geo.index?.array,M=mesh.material,map=M.map
 let tex=null
 if(map?.isRenderTargetTexture){tex=map.cpu}
 else if(map?.image?.getContext&&map.wrapS!==T.RepeatWrapping){
 if(map.cpu?.version!==map.version){
 let {width,height}=map.image;map.cpu={version:map.version,width,height,pixels:new Uint32Array(map.image.getContext('2d').getImageData(0,0,width,height).data.buffer)}
 }tex=map.cpu}
 const e=mat.multiplyMatrices(vp,mesh.matrixWorld).elements;norm.getNormalMatrix(mesh.matrixWorld)
 const V=geo.cacheV??=Array.from({length:P.count},()=>({}))
 for(let i=0;i<P.count;i++){
 let x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=V[i]
 a.a=e[0]*x+e[4]*y+e[8]*z+e[12];a.b=e[1]*x+e[5]*y+e[9]*z+e[13];a.z=e[3]*x+e[7]*y+e[11]*z+e[15]
 a.u=U?U.getX(i):0;a.v=U?U.getY(i):0
 let f=a.z;a.mask=(f<cam.near?1:0)|(a.a<-f?2:0)|(a.a>f?4:0)|(a.b<-f?8:0)|(a.b>f?16:0)|(f>cam.far?32:0)
 if(f>=cam.near)proj(a)
 }
 for(let i=0;i<(I?.length||P.count);i+=3){
 let j=I?I[i]:i,a=V[j],b=V[I?I[i+1]:i+1],c=V[I?I[i+2]:i+2]
 if(a.mask&b.mask&c.mask)continue
 let clip=(a.mask|b.mask|c.mask)&1
 if(!clip&&M.side!==T.DoubleSide&&(b.x-a.x)*(c.y-a.y)>=(b.y-a.y)*(c.x-a.x))continue
 col.copy(M.color)
 if(C)col.multiply(tmp.fromBufferAttribute(C,j))
 if(!M.isMeshBasicMaterial){
 n.fromBufferAttribute(N,j).applyNormalMatrix(norm)
 col.multiplyScalar(.58+.63*Math.max(0,-.55*n.x+.76*n.y+.36*n.z)+.11*n.y)
 }
 if(map?.wrapS===T.RepeatWrapping)col.multiplyScalar(.15)
 col.lerp(tmp.setHex(0xdaebfa),map?.wrapS===T.RepeatWrapping?0:1-Math.exp(-.00009*a.z*a.z)).convertLinearToSRGB()
 let rgb=0xff000000|(Math.min(255,col.b*255)<<16)|(Math.min(255,col.g*255)<<8)|Math.min(255,col.r*255)
 if(!clip){raster(a,b,c,rgb,tex);if(M.side===T.DoubleSide)raster(c,b,a,rgb,tex)}
 else{
 let out=[],prev=c;for(let v of [a,b,c]){if((prev.z<cam.near)!==(v.z<cam.near))out.push(cut(prev,v));if(v.z>=cam.near)out.push(v);prev=v}
 for(let j=2;j<out.length;j++)raster(out[0],out[j-1],out[j],rgb,tex)
 }
 }
 })
 if(this.rt)dst.texture.cpu={width:W,height:H,pixels:pix,rev:true}
 else this.ctx.putImageData(dst.buf,0,0)
 }
}
