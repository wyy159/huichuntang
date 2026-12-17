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
 const baked=Array.isArray(t);
 for(const [i,[x,y,z]] of [a,b,c].entries()){
  const pigment=baked?t[i]:t;
  assert(Number.isInteger(pigment)&&pigment>=0&&pigment<=0xffffff);
  const rgb=[pigment>>16,(pigment>>8)&255,pigment&255];
  const f=lit*(ground?ambient(x,z):.86+.14*Math.min(1,Math.max(0,y*2.5)));
  const point=[x,y,z].map(round),color=baked?rgb.map(v=>round(v/255)):rgb.map((q,i)=>round(Math.min(1,(q*f*[1.01,1,.98][i]+[8,12,21][i]*Math.max(0,1-f))/255)));
  const key=point+'|'+color;
  if(!vertices.has(key)){vertices.set(key,positions.length/3);positions.push(...point);colors.push(...color,1);}
  indices.push(vertices.get(key));
 }
}
function quad(a,b,c,d,t,...args){
 if(Array.isArray(t)){
  tri(a,b,c,[t[0],t[1],t[2]]);tri(a,c,d,[t[0],t[2],t[3]]);
 }else{
  tri(a,b,c,t,...args);tri(a,c,d,t,...args);
 }
}
const craft=require('./craft.cjs')({tri,quad,tau});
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
require('./timber.cjs')({box,tri,quad,tau,shade,...craft});
part('百子柜与诊室');
require('./furnishings.cjs')({box,tri,quad,tau,shade,rand,...craft});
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
function surface(x,z,w,d,color,k,n,m,y=0){
 const p=(a,b)=>[x+w*a/n,y,z+d*b/m];
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),color,k,true);
}
require('./garden.cjs')({part,box,lathe,tri,quad,shade,surface,rand,tau,gold,ivory});
require('./floor.cjs')({part,box,quad,tri,shade,ambient,rand,...craft});
for(const mesh of [room,...room.parts]){
 const {positions,colors,indices}=mesh,n=positions.length/3;
 assert(Number.isInteger(n)&&n>0&&n<65000&&colors.length===4*n);
 assert(positions.every(Number.isFinite)&&colors.every(c=>c>=0&&c<=1));
 assert(indices.length%3===0&&indices.every(i=>Number.isInteger(i)&&i>=0&&i<n));
 console.log(`${mesh.name||'堂屋'} ${indices.length/3} triangles, ${n} vertices`);
}
const file=path.join(__dirname,'../assets/resources/hall/room.json');
fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(room));
