// Offline orthographic light bake. This is the only camera orientation used in Hall.ts.
const THREE = require('three'),fs=require('node:fs'),path=require('node:path');
const {createCanvas, GlobalFonts}=require('@napi-rs/canvas');
const folder=path.resolve(__dirname,'../../assets/resources/hall');
const data=require('./counter.cjs')(require('./dispensary.cjs')(require('./workmesh.json')));
const {partition,buildAtlas}=require('./fixtures.cjs');
const {sin,cos,max,min,sqrt,abs,round,floor,exp,pow}=Math;
const span=26,high=18,S=130;
const eye=new THREE.Vector3(10,19,22).normalize();
const sun=new THREE.Vector3(.96,1.36,.17).normalize();
const shadow=new Float32Array(4096*4096);
GlobalFonts.registerFromPath('C:/Windows/Fonts/simkai.ttf','Brush');

// Bake the shop shell and each furniture orientation independently. A single
// shadow buffer suffices since each pass has its own set of shadow casters.
function bake(data,span,high,S,rotation=0){
const W=span*S,H=high*S;
const scene=new THREE.Scene();
const colors=[],letters=[];
let tris=0;
for(const [paint,xyz,idx,letter] of data){
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
 geo.setIndex(idx);
 const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:'#'+paint.slice(0,6)}));
 if(letter){
  geo.computeBoundingBox();
  letters.push([letter,geo.boundingBox,paint]);
  continue;
 }
 mesh.userData.base=tris; mesh.userData.code=paint[6]||'';
 scene.add(mesh);tris+=idx.length/3;
}
scene.updateMatrixWorld();
function camera(dir,w,h){
 const cam=new THREE.OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,120);
 cam.position.copy(dir).multiplyScalar(60);cam.lookAt(0,0,0);cam.updateMatrixWorld();
 return cam;
}
const cam=camera(eye,span,high),lamp=camera(sun,32,32);
const depth=new Float32Array(W*H).fill(-99);
shadow.fill(-99);
const face=new Uint32Array(W*H),normals=new Float32Array(3*(tris+1)),paints=new Uint16Array(tris+1);
function raster(view,width,height,pixels,lit){
 const M=view.matrixWorldInverse.elements;
 const scale=width/(view.right-view.left);
 for(const mesh of scene.children){
  const geo=mesh.geometry,ix=geo.index.array,p=geo.attributes.position.array,v=new Float32Array(p.length);
  const pigment=mesh.material.color.getHexString()+mesh.userData.code;
  let palette=colors.findIndex(t=>t[0]===pigment);
  if(palette<0)palette=colors.push([pigment,...Buffer.from(pigment.slice(0,6),'hex'),mesh.userData.code])-1;
  for(let k=0;k<p.length;k+=3){
   const x=p[k],y=p[k+1],z=p[k+2];
   v[k]=width*.5-.5+scale*(M[0]*x+M[4]*y+M[8]*z);
   v[k+1]=height*.5-.5-scale*(M[1]*x+M[5]*y+M[9]*z);
   v[k+2]=M[2]*x+M[6]*y+M[10]*z;
  }
  for(let j=0;j<ix.length;j+=3){
   const a=3*ix[j],b=3*ix[j+1],c=3*ix[j+2],x=v[a],y=v[a+1],z=v[a+2];
   const x0=max(0,Math.ceil(min(x,v[b],v[c]))),x1=min(width-1,floor(max(x,v[b],v[c])));
   const y0=max(0,Math.ceil(min(y,v[b+1],v[c+1]))),y1=min(height-1,floor(max(y,v[b+1],v[c+1])));
   if(x1<x0||y1<y0)continue;
   const dx=v[b]-x,dy=v[b+1]-y,du=v[c]-x,dv=v[c+1]-y,det=dx*dv-dy*du;
   if(abs(det)<1e-7)continue;
   const id=mesh.userData.base+j/3+1;
   if(lit){
    const ab=new THREE.Vector3().fromArray(p,b).sub(new THREE.Vector3().fromArray(p,a));
    const ac=new THREE.Vector3().fromArray(p,c).sub(new THREE.Vector3().fromArray(p,a));
    const n=ab.cross(ac).normalize();
    if(n.dot(eye)<0)n.negate();
    n.toArray(normals,id*3);paints[id]=palette;
   }
   for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
    const u=((col-x)*dv-(row-y)*du)/det,t=((row-y)*dx-(col-x)*dy)/det;
    if(u<-.00001||t<-.00001||u+t>1.00001)continue;
    const q=col+row*width,h=z+u*(v[b+2]-z)+t*(v[c+2]-z);
    if(h<=pixels[q])continue;
    pixels[q]=h;
    if(lit)face[q]=id;
   }
  }
 }
}
raster(lamp,4096,4096,shadow,false);
raster(cam,W,H,depth,true);
const C=cam.matrixWorld.elements,L=lamp.matrixWorldInverse.elements;
const canvas=createCanvas(W,H),ctx=canvas.getContext('2d'),image=ctx.createImageData(W,H),out=image.data;
const offsets=[-1,1,-W,W,-W-1,-W+1,W+1,W-1,-2,2,-W*2,W*2];
const rays=Array.from({length:18},(_,j)=>{
 const r=(.018+.176*(j/18)**2)*S;
 const x=round(r*cos(j*2.4)),y=round(r*sin(j*2.4));
 return [x+y*W,r/S,x/S,-y/S];
});
const visible=new Uint8Array(tris+1);
const saturate=x=>max(0,min(1,x));
const shadeOffsets=[0,1,-1,4096,-4096,8193,-8193,8191,-8191,3,-3,12288,-12288];
for(let row=0;row<H;row++)for(let col=0;col<W;col++){
 const k=row*W+col,id=face[k],z=depth[k];
 if(!id)continue;
 visible[id]=1;
 const [,r,g,b,kind]=colors[paints[id]],n=id*3,nx=normals[n],ny=normals[n+1],nz=normals[n+2];
 const u=(col+.5-W/2)/S,v=(H/2-row-.5)/S;
 const X=C[0]*u+C[4]*v+C[8]*z,Y=C[1]*u+C[5]*v+C[9]*z,Z=C[2]*u+C[6]*v+C[10]*z;
 const x=round(2047.5+128*(L[0]*X+L[4]*Y+L[8]*Z)),y=round(2047.5-128*(L[1]*X+L[5]*Y+L[9]*Z));
 const sunZ=L[2]*X+L[6]*Y+L[10]*Z,incidence=nx*sun.x+ny*sun.y+nz*sun.z;
 let shade=0,occlusion=0,stroke=0;
 const noInk=kind==='p'||kind==='s'||kind==='g'||kind==='f';
 if(incidence>.025){
  const bias=.012+.017*(1-incidence),p=y*4096+x;
  for(let a=0;a<shadeOffsets.length;a++)shade+=shadow[p+shadeOffsets[a]]>sunZ+bias?1:0;
  shade/=shadeOffsets.length;
 }
 const N=nx*C[8]+ny*C[9]+nz*C[10],R=nx*C[0]+ny*C[1]+nz*C[2],U=nx*C[4]+ny*C[5]+nz*C[6];
 for(let j=0;j<rays.length;j++){
  const [offset,rad,dx,dy]=rays[j];
  const dz=depth[k+offset]-z;
  if(abs(dz)>.51)continue;
  occlusion+=max(0,(N*dz+dx*R+dy*U)/sqrt(dz*dz+rad*rad)-.04)*(1-abs(dz)/.51);
 }
 if(!noInk){
  for(let j=0;j<offsets.length;j++){
   const q=k+offsets[j],other=face[q];
   if(other===id)continue;
   const diff=z-depth[q],w=j<4?1:j<8?.78:.49;
   if(diff>.048)stroke=max(stroke,w*min(1,.61+diff));
   else if(j<4&&paints[other]!==paints[id]&&diff>=-.001)stroke=max(stroke,.39);
  }
 }
 let sunlit=max(0,incidence)*(1-shade*.99);
 let strength=.748+.105*ny+.265*sunlit+.046*nz;
 let spec=0;
 if(kind==='w'||kind==='p'){
  const a=(abs(nx)>.72?Z:X),d=(abs(ny)>.65?Z:Y);
  const phase=d*81+sin(a*3+d*6)*.71+sin(a*7.2+d*15)*.209;
  const g1=sin(phase)+.54*sin(phase*2.71)+sin(phase*.381);
  strength+=g1*(kind==='w'?.016:.008);
  if(kind==='p'){
   const glow=sin(1.163*X+.82*Z);
   strength+=.028*glow-.067*saturate((abs(X)-4.2)/2.6)-.085*saturate((-Z-1.97)/2.1);
  }
 }else if(kind==='m'){
  spec=48*pow(max(0,.477*nx+.73*ny+.489*nz),21);
 }else if(kind==='f')strength+=(sin(X*288)+sin(Z*296))*.018;
 else if(kind==='s'||kind==='g')strength+=.023*sin(3.9*X+1.292*Z)+.026*cos(X-7*Z);
 else if(kind==='l'){strength=.93+.21*incidence+.038*ny;spec=19}
 strength*=1-.56*min(.74,occlusion/18);
 const air=saturate((Math.hypot(u*.727,v)-5.7)/6.9)*.37;
 const edge=stroke*.72,ambient=1-strength;
 const paper=(sin(k*6.138)*1.27+cos(k*7.72)*.97);
 const channel=(base,tint,mist,boost,line)=>{
  const a=base*strength+ambient*tint+spec*boost+paper;
  return (a*(1-edge)+min(a*.86,line)*edge)*(1-air)+mist*air;
 };
 out[4*k]=channel(r,11,167,1,63);out[4*k+1]=channel(g,15,187,.95,37);
 out[4*k+2]=channel(b,37,153,.77,34);out[4*k+3]=255;
}
ctx.putImageData(image,0,0);
ctx.textAlign='center';ctx.textBaseline='middle';
for(const [str,box,paint] of letters){
 // Only the front and right-facing rotations expose the drawer labels.
 if(rotation===1||rotation===2)continue;
 const a=box.min,b=box.max;
 const center=box.getCenter(new THREE.Vector3());
 if(rotation===3)center.x=b.x;else center.z=b.z;
 const p=center.clone().project(cam);
 const x=(p.x+1)*W/2,y=(1-p.y)*H/2;
 if(depth[round(x)+W*round(y)]>eye.dot(center)+.017)continue;
 ctx.save();ctx.translate(x,y);
 if(rotation===3)ctx.transform(-C[2],C[6],-C[1],C[5],0,0);
 else ctx.transform(C[0],-C[4],-C[1],C[5],0,0);
 ctx.font=round((b.y-a.y)*S)+'px Brush';ctx.fillStyle='#'+paint.slice(0,6);
 ctx.fillText(str,0,0,(rotation===3?b.z-a.z:b.x-a.x)*S);ctx.restore();
}
// Keep real world-space surfaces where actors can walk behind, beside or over a prop.
// The distant garden uses a far plane under the room, sampled from the very same bake.
const batches=[];let packet;
function begin(){packet={p:[],i:[]};batches.push(packet)}
begin();
for(const mesh of scene.children){
 const geo=mesh.geometry,ix=geo.index.array,p=geo.attributes.position.array;
 geo.computeBoundingBox();const bounds=geo.boundingBox;
 if(bounds.max.x<-7.02||bounds.min.x>7.02||bounds.max.z< -4.61||bounds.min.z>6.77||bounds.max.y<-.06)continue;
 if(packet.p.length/3+p.length/3>57000)begin();
 const map=new Map();
 for(let i=0;i<ix.length;i+=3){
  if(!visible[mesh.userData.base+i/3+1])continue;
  for(let j=i;j<i+3;j++){
   const t=ix[j];
   if(!map.has(t)){
    map.set(t,packet.p.length/3);
    for(let l=0;l<3;l++)packet.p.push(round(p[3*t+l]*10000));
   }
   packet.i.push(map.get(t));
  }
 }
}
return {canvas,batches,axes:C};
}

const {shell,items}=partition(data);
const {canvas,batches}=bake(shell,span,high,S);
const {atlas,fixtures}=buildAtlas(items,bake);
const meta={eye:[10,19,22],span,high,batches,fixtures};
fs.writeFileSync(path.join(folder,'spring-paint.jpg'),canvas.toBuffer('image/jpeg',91));
fs.writeFileSync(path.join(folder,'fixtures-paint.png'),atlas.toBuffer('image/png'));
fs.writeFileSync(path.join(folder,'spring.json'),JSON.stringify(meta));
console.log('Baked shell',canvas.width,canvas.height,'and furniture atlas',atlas.width,atlas.height);
if(!process.argv.includes('--runtime-only')){
 const proof=bake(data,span,high,S).canvas;
 const preview=createCanvas(1376,852);
 preview.getContext('2d').drawImage(proof,(proof.width-18*S)/2,(proof.height-11.15*S)/2,18*S,11.15*S,0,0,1376,852);
 fs.writeFileSync(path.join(__dirname,'proof.png'),preview.toBuffer('image/png'));
}
