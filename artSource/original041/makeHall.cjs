// Run with node tools/makeHall.cjs. Units are metres; y up, +z towards the street.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const tau=Math.PI*2, round=v=>Math.round(v*10000)/10000;
const room={positions:[],colors:[],indices:[],parts:[]}, vertices=new Map();
let {positions,colors,indices}=room;
function part(name){
 const mesh={name,positions:[],colors:[],indices:[]};room.parts.push(mesh);
 ({positions,colors,indices}=mesh);vertices.clear();
}
let seed=712;
const rand=()=> (seed=seed*16807%2147483647)/2147483647;
const oak=0xa86242, red=0xc4523d, ink=0x603939, amber=0xd99657, gold=0xf2c378, jade=0x347c72, mint=0x69ae92, ivory=0xffefc7, slate=0x718684, black=0x3a3336;
const shadows=[];
function shade(x,z,w,d,str=.45){shadows.push([x,z,w/2,d/2,str]);}
function ambient(x,z){let f=1;
 for(const [a,b,w,d,k] of shadows){const r=((x-a)/w)**2+((z-b)/d)**2;if(r<2.25)f*=1-k*(1-r/2.25)**2;}
  return Math.max(.48,f);
}
function tri(a,b,c,t,tone=1,ground=false){
 const [u,v,w]=b.map((x,i)=>x-a[i]),[l,m,n]=c.map((x,i)=>x-a[i]);
 const X=v*n-w*m,Y=w*l-u*n,Z=u*m-v*l,h=Math.hypot(X,Y,Z);assert(h>1e-8);
 const sun=Math.max(0,(-.48*X+.79*Y+.37*Z)/h),lit=(.73+.32*sun+.05*Y/h)*tone;
 const rgb=[t>>16,(t>>8)&255,t&255];
 for(const [x,y,z] of [a,b,c]){
  const f=lit*(ground?ambient(x,z):.86+.14*Math.min(1,Math.max(0,y*2.5)));
  const point=[x,y,z].map(round),color=rgb.map((q,i)=>round(Math.min(1,(q*f*[1.01,1,.98][i]+[8,12,21][i]*Math.max(0,1-f))/255)));
  const key=point+'|'+color;
  if(!vertices.has(key)){vertices.set(key,positions.length/3);positions.push(...point);colors.push(...color,1);}
  indices.push(vertices.get(key));
 }
}
function quad(a,b,c,d,...args){tri(a,b,c,...args);tri(a,c,d,...args);}
function box(x,y,z,w,h,d,t=oak,k=1){const p=[];
 for(const j of [-1,1])for(const i of [[-1,-1],[-1,1],[1,1],[1,-1]])p.push([x+i[0]*w/2,y+j*h/2,z+i[1]*d/2]);
 for(let i=0;i<4;i++){let j=(i+1)%4;quad(p[i],p[j],p[j+4],p[i+4],t,k);}
 quad(p[4],p[5],p[6],p[7],t,k);quad(p[3],p[2],p[1],p[0],t,k);
}
// Turn a profile, with independently coloured bands and slightly flared rims.
function lathe(x,y,z,profile,N=10,stretch=1){let prev;
 for(const [dy,r,t] of profile){const row=Array.from({length:N},(_,i)=>[x+r*Math.cos(i*tau/N),y+dy,z+r*Math.sin(i*tau/N)*stretch]);
 for(let i=0;i<N;i++){const j=(i+1)%N;if(prev)quad(prev[j],prev[i],row[i],row[j],t);if(profile.at(-1)[0]===dy)tri([x,y+dy,z],row[j],row[i],t);}
 prev=row;}}
function gem(x,y,z,r,h,t,N=7){lathe(x,y,z,[[-h,.38*r],[0,r,t],[.73*h,.78*r,t],[h,.32*r,t]],N,.86);}
function jar(x,y,z,r,t){
 lathe(x,y,z,[[0,.7*r],[.23*r,.87*r,t],[r*1.25,r,t],[1.7*r,.65*r,t],[1.86*r,.71*r,gold],[2*r,.69*r,red],[2.1*r,.24*r,red],[2.28*r,.21*r,gold]],9);
 box(x,y+r,z+r*.95,r*.8,r*.8,.012,t===ivory?red:ivory);
 box(x,y+r,z+r*.95+.009,r*.16,r*.45,.01,t===ivory?gold:ink);
}
function lantern(x,y,z,r){lathe(x,y,z,[[-1.9*r,.09*r],[-1.25*r,.13*r,red],[-1.19*r,.43*r,gold],[-r,.53*r,ink],[-.62*r,.91*r,red],[.45*r,r,0xff662f],[.89*r,.66*r,red],[r,.49*r,gold],[1.1*r,.47*r,ink]],10);}
// Plinth, painted dado and lattice windows. Keep the camera side entirely open.
box(0,-.205,0,14,.34,8.6,oak);box(0,1.4,-4.39,14,2.8,.18,0xffdda1);
box(0,.36,-4.24,14,.72,.12,oak);
for(const y of [.13,.73,2.61,2.76])box(0,y,-4.16,14,.105,.15,y===2.61?gold:ink);
for(const x of [-6.9,-2.16,2.16,6.9]){
 box(x,1.4,-4.12,.23,2.8,.25,red);for(const y of [.16,2.51,2.68])box(x,y,-4.12,.29,.09,.31,gold);
}
for(const x of [-1.36,1.36,3.65,5.62]){
 box(x,1.67,-4.21,1.29,1.62,.09,ink);box(x,1.67,-4.154,1.13,1.48,.03,0xfff1cc,1.17);
 box(x,.86,-4.09,1.42,.085,.24,oak);
 for(const s of [-1,1])for(const j of [-1,1]){
  box(x+s*.35,1.67+j*.535,-4.07,.25,.038,.04,amber);
  box(x+s*.25,1.67+j*.58,-4.07,.038,.125,.04,amber);
 }
 for(const i of [-2,-1,1,2])box(x+i*.2,1.67,-4.119,.04,1.48,.05,oak);
 for(const i of [-1,1])box(x,1.67+i*.43,-4.09,1.16,.05,.05,oak);
}
// Hanging scroll with stylized golden gourd.
box(0,1.65,-4.1,1.02,1.82,.08,jade);box(0,1.65,-4.04,.86,1.67,.05,red);
for(const y of [.73,2.57])box(0,y,-4.06,1.15,.08,.12,gold);
for(const [y,r] of [[1.45,.29],[1.93,.21]])lathe(0,y,-3.99,[[-r,r*.3],[0,r,gold],[r*.82,r*.7,gold],[r,r*.3,gold]],8,.29);
box(.035,2.19,-3.98,.085,.18,.06,gold);
for(const s of [-1,1]){
 box(6.91*s,.33,0,.18,.66,8.6,oak);box(6.91*s,.7,0,.23,.1,8.6,jade);
 for(const z of [-2.7,-1.3,.1,1.5,2.9,4.17]){box(6.9*s,.43,z,.26,.86,.26,red);box(6.9*s,.87,z,.28,.08,.28,gold);}
 lantern(s*2.16,2.06,-3.79,.265);box(s*2.16,2.61,-3.79,.03,.59,.03,ink);
}
// Upswept tiled eave, just along the rear wall.
for(let i=-23;i<=23;i++){
 const x=i*.31,y=2.85+.31*(i/23)**8;
 for(let j=0;j<3;j++){
  const z=-3.89-j*.32;
  box(x,y+j*.114,z,.309,.13,.38,(i+j)%3?0x306762:0x39746e);
  box(x-.136,y+.084+j*.114,z,.057,.056,.38,mint);
 }
  box(x,y-.092,-3.87,.31,.106,.25,ink);
  if(i%4===0){box(x,y-.18,-3.96,.32,.08,.46,oak);box(x,y-.25,-4,.19,.09,.33,amber);}
 }
part('百子柜与诊室');
// Apothecary drawers, paper labels, brass pulls.
shade(-3.89,-3.38,3.85,1.84,.57);
box(-4,1.13,-3.5,2.98,2.26,.94,ink);
for(let i=0;i<7;i++)for(let j=0;j<5;j++){
 const x=-5.23+.41*i,y=.36+j*.393;
  const front=-2.976+((j===3&&i===1)||(j===1&&i===5)?.088:0);
  box(x,y,front-.08,.376,.353,.16,rand()>.48?oak:0xb67549);
  box(x,y+.065,front+.01,.208,.095,.018,ivory);
  for(let m=-1;m<=1;m++)box(x+m*.05,y+.065,front+.022,.024,.031+rand()*.03,.009,ink);
  box(x,y-.065,front+.017,.115,.094,.03,ink);
  gem(x,y-.057,front+.057,.044,.036,gold,6);
 }
for(const x of [-5.49,-2.51]){box(x,1.15,-2.976,.068,2.03,.099,oak);for(const y of [.24,2.06])box(x,y,-2.92,.073,.12,.025,gold);}
for(const y of [.11,2.19,2.28])box(-4,y,-3.5,3,y===2.19?.043:.12,1,y===2.19?gold:oak);
for(let i=-3;i<=3;i++)jar(-4+i*.385,2.34,-3.43,.132+(i%2)*.023,i%2?jade:ivory);
// Hearth with glowing coals, bronze cauldron, lid and two ears.
shade(3.91,-3.18,2.31,2.05,.53);
box(3.8,.38,-3.3,1.52,.76,1.32,slate);
for(const y of [.1,.76])box(3.8,y,-3.3,1.6,.16,1.4,0x899087);
box(3.8,.42,-2.623,.86,.45,.054,black);
for(let i=-2;i<=2;i++)gem(3.8+i*.13,.33,-2.59,.086,.12+.09*rand(),i%2?0xff6631:gold,5);
lathe(3.8,.84,-3.3,[[0,.42],[.22,.59,black],[.53,.56,0x804632],[.57,.59,gold],[.63,.59,ink],[.79,.32,oak],[.81,.08,amber],[.93,.1,gold]],14);
for(const s of [-1,1])box(3.8+s*.64,1.32,-3.3,.24,.089,.21,gold);
// Furniture tops are specified at their actual seat/work height.
function table(x,z,w,d,h){
 shade(x+.06,z+.07,w*1.42,d*1.74,.41);
 for(const i of [-1,1])for(const j of [-1,1]){
  const a=x+i*(w/2-.11),b=z+j*(d/2-.1);shade(a,b,.35,.32,.43);
  box(a,h/2-.04,b,.113,h-.08,.113,ink);box(a,.054,b,.127,.082,.127,amber);
 }
  box(x,h-.16,z,w-.08,.16,d-.08,red);box(x,h-.106,z,w,.035,d,gold);box(x,h-.044,z,w,.088,d,oak);
  for(const s of [-1,1]){
   box(x+s*(w/2-.11),h*.31,z,.062,.065,d-.16,oak);
   box(x+s*(w/2-.159),h-.23,z+d/2-.068,.19,.123,.068,oak);
  }
}
// The Blender desk is loaded independently, retain its baked contact shadows.
shade(-2.94,.07,3.408,1.74,.41);
for(const x of [-4.09,-1.91])for(const z of [-.4,.4])shade(x,z,.35,.32,.43);
if(process.argv.includes('--legacy-desk')){
table(-3,0,2.4,1,.85);
box(-3,.864,.02,.78,.024,.56,ivory);
for(let i=0;i<6;i++)for(let j=0;j<5;j++)box(-3.29+i*.11,.882,-.15+j*.075,.02+rand()*.031,.014,.047,ink);
box(-2.7,.882,.2,.091,.013,.083,red);
// Ink stone, bamboo brush, and a stack of thread-bound manuals.
lathe(-3.96,.85,.19,[[0,.165],[.053,.17,slate],[.067,.132,black]],9,.68);
box(-3.65,.873,.143,.031,.034,.42,amber);box(-3.65,.874,.33,.034,.035,.082,ink);
for(let i=0;i<2;i++){
 const x=-2.28+.04*i,y=.85+.086*i;
 box(x,y+.038,-.226,.47,.074,.287,ivory);box(x,y+.08,-.226,.49,.014,.3,i?0x48687c:jade);
 box(x-.176,y+.091,-.226,.014,.01,.3,gold);box(x+.154,y+.091,-.226,.083,.01,.206,ivory);
}
for(const x of [-3.98,-3.71])jar(x,.85,-.2,.114,x<-3.9?jade:ivory);
box(-2.24,.903,.15,.59,.106,.29,jade);for(const x of [-2.46,-2.02])box(x,.912,.15,.048,.109,.294,gold);
}
for(const x of [1.5,3.2,4.9]){
 table(x,1.5,1.14,.66,.44);
 for(const i of [-1,1])box(x+i*.47,.67,1.215,.096,.56,.096,ink);
 box(x,.856,1.215,1.14,.19,.12,oak);box(x,.955,1.215,1.16,.04,.14,amber);
  box(x,.856,1.28,.21,.12,.03,gold);
  for(const s of [-1,1])box(x+s*.235,.643,1.214,.043,.345,.067,oak);
  box(x,.447,1.54,.88,.014,.474,0x709e87);
}
// Garden edges with scholar stones, layered pine crowns and stone lanterns.
function sprig(x,y,z,r,flower){
 for(let i=0;i<9;i++){
  const a=i*2.4+x,u=Math.cos(a),v=Math.sin(a),l=r*(.52+.61*rand()),h=r*(.34+rand());
  const p=[x,y,z],q=[x+u*l,y+h,z+v*l],m=[x+u*l*.52,y+h*.76,z+v*l*.52];
  for(const s of [-1,1]){
   const b=[m[0]-s*v*r*.2,m[1]-.15*r,m[2]+s*u*r*.2],t=s>0?0x95c563:0x53a477;
   tri(p,b,m,t);tri(m,b,q,t);
  }
 }
 if(!flower)return;
 const h=y+r*1.3;
 box(x,(y+h)/2,z,.019,h-y,.019,jade);
 for(let j=0;j<5;j++){
  const a=j*tau/5;
  gem(x+r*.21*Math.cos(a),h,z+r*.21*Math.sin(a),r*.18,r*.12,flower,5);
 }
 gem(x,h+r*.084,z,r*.14,r*.12,gold,5);
}
function surface(x,z,w,d,color,k,n,m,y=0){
 const p=(a,b)=>[x+w*a/n,y,z+d*b/m];
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),color,k,true);
}
for(const s of [-1,1]){
  part(s<0?'西庭松石':'东庭花木');
  box(s*8.14,-.21,0,2.28,.33,14,0x668467);
  shade(s*6.96,0,.49,7.95,.38);
  for(let i=0;i<28;i++){
   const x=s*(7.28+rand()*1.67),z=-6.57+i*.48;
   shade(x,z,.87,.74,.29);
   if(i%3===0)gem(x,.12,z,.34+rand()*.22,.21+rand()*.19,i%2?0x649e68:0x40846b);
   sprig(x,-.032,z,.23+rand()*.22,i%3===0?0:i%4===1?ivory:i%2?0xff947a:0xffce60);
  }
  for(const z of [-3.46,5.3]){
   const x=s*8.21;
   shade(x+.29,z-.29,3.34,2.9,.46);shade(x,z,.94,.86,.56);
   shade(s*7.41,z-.92,1.34,1.25,.49);
   lathe(x,-.05,z,[[0,.32],[.43,.185,ink],[2.24,.089,oak]],8);
   const scale=z>0?.87:1;
   for(const [dx,dy,dz,r] of [[-.53,1.53,.1,.76],[.55,1.89,.2,.73],[.08,2.22,-.25,.94],[-.11,2.72,0,.64]]){
    const a=x+s*dx,b=dy*scale,c=z+dz;
    gem(a,b,c,r,r*.56,dy>2?0x72ae68:0x398666,9);
    for(let j=0;j<4;j++)gem(a+Math.cos(j*1.57)*r*.54,b+r*(.22+rand()*.21),c+Math.sin(j*1.57)*r*.47,r*.52,r*.32,dy>2?0x9bca68:j%2?0x64af70:0x519968);
   }
  for(let i=0;i<5;i++)gem(x+(rand()-.5)*1.56,.18,z+rand()*.7,.24+rand()*.22,.2+rand()*.21,i%2?slate:0x98a396,6);
   lathe(s*7.41,0,z-.92,[[0,.34],[.14,.31,slate],[.24,.16,0xa5a98d],[.72,.13,slate],[.83,.32,slate],[.88,.275,jade],[1.27,.22,ivory],[1.31,.39,ink],[1.56,.11,jade],[1.65,.068,gold]],8);
   for(const i of [-1,1])for(const j of [-1,1])box(s*7.41+.166*i,1.075,z-.92+.166*j,.05,.4,.05,ink);
  }
  surface(s*8.14-1.14,-7,2.28,14,0x91b477,1,12,70,-.039);
  for(let i=0;i<23;i++){
   const z=4.39+rand()*2.51,x=s*(5.34+1.61*rand()),r=.032+rand()*.047;
   quad([x-r,.005,z],[x,.005,z+r*.66],[x+r,.005,z],[x,.005,z-r*.66],i%3?0xf7b692:ivory);
  }
}
// Bake contact shading across the plank mesh. Stagger end joints and tint boards.
part('木地板与青石庭院');
shade(0,-4.27,17,1.17,.42);
box(0,-.028,0,14,.05,8.6,0x835038);
for(let i=0;i<20;i++){
 const z=-4.3+.43*i;
 for(let a=0;a<70;a++){
  const x=-7+a*.2+(a%14===(i%2)*7?.012:0),b=-7+(a+1)*.2;
  const k=.96+.055*Math.sin(i*17+Math.floor((a+7*(i%2))/14)*29);
  for(let j=0;j<2;j++){
   const c=z+j*.215,d=c+.215-(j?.009:0);
    quad([x,0,c],[x,0,d],[b,0,d],[b,0,c],0xdeb180,k,true);
  }
 }
}
box(0,-.075,5.65,14,.112,2.7,slate);
for(let j=0;j<6;j++)for(let i=-1;i<14;i++){
 const x=Math.max(-7,-7+i+.5*(j%2)),b=Math.min(7,-6+i+.5*(j%2));if(b<=x)continue;
  const z=4.3+j*.45,w=b-x-.016,k=.93+.078*rand();
  const t=j===0?0xdbc099:[0xb6b8aa,0xbabfb2,0xc3c4b7,0xb0b8af][(i+3*j+4)%4];
  surface(x,z,w,.407,t,k,4,2);
  surface(x,z+.407,w,.027,t,k*.85,4,1);
 }
for(const mesh of [room,...room.parts]){
 const {positions,colors,indices}=mesh,n=positions.length/3;
 assert(Number.isInteger(n)&&n>0&&n<65000&&colors.length===4*n);
 assert(positions.every(Number.isFinite)&&colors.every(c=>c>=0&&c<=1));
 assert(indices.length%3===0&&indices.every(i=>Number.isInteger(i)&&i>=0&&i<n));
 console.log(`${mesh.name||'堂屋'} ${indices.length/3} triangles, ${n} vertices`);
}
const file=path.join(__dirname,'../assets/resources/hall/room.json');
fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(room));
