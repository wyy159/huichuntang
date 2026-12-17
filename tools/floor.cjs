'use strict';

module.exports = function floor({part,box,quad,tri,shade,ambient,rand,tone,slab}){
 const {max,min,sin,cos,abs}=Math;
 part('木地板与青石庭院');
 shade(0,-4.24,17,1.39,.53);
 for(const s of [-1,1])shade(6.97*s,0,.68,9.62,.34);
 box(0,-.045,0,14,.058,8.6,0x805038);
 // Sun through the paper windows. The same lighting is sampled on the grain.
 function light(x,z){
  const u=x-.46*(z+4), v=z+.133*x;
  const pools=[-1.36,1.36,3.65,5.62].reduce((a,c)=>a+Math.exp(-(((u-c)/.82)**4)),0);
  const streaks=.74+.26*cos(u*11.9);
  const window=pools*streaks*Math.exp(-(((v+1.85)/1.77)**4));
  const warm=.93+.052*cos(.54*z-.37*x)+.022*sin(x*2.08-z);
  const edge=.15*max(0,1-(7-abs(x))/1.07);
  return ambient(x,z)*(warm-edge+.151*window);
 }
 function colour(base,x,z,f=1){return tone(base,light(x,z)*f)}
 const wood=[0xdeb07c,0xe2b782,0xe5b885,0xdbae7d,0xe6bb8e,0xe5b582,0xe0b585];
 for(let j=0;j<18;j++){
  const z=-4.3+j*8.6/18,d=8.6/18;
  let start=-7,end=-7;
  for(let k=0;start<6.9999;k++){
   end=min(7,start+(k===0?1.37+(j*1.93)%2.3:2.71+rand()*1.36));
   if(7-end<.71)end=7;
   const width=end-start,base=wood[Math.floor(rand()*wood.length)];
   const n=Math.ceil(width/.215),bias=.98+.042*rand();
   let last;
   for(let i=0;i<=n;i++){
    const x=start+width*i/n;
    const row=[[0,.836],[.032,1.038],[.46,.997],[.946,1],[1,.877]].map(([f,g])=>{
     const v=z+d*f;
     return {p:[x,0,v],c:colour(base,x,v,g*bias*(i===0?.96:1))};
    });
    if(last)for(let a=1;a<row.length;a++){
     const t=[last[a-1],last[a],row[a],row[a-1]];
     quad(...t.map(o=>o.p),t.map(o=>o.c));
    }
    last=row;
   }
   // Tapered streaks rather than a repeated tile. Faint enough to read at normal zoom.
   for(let i=0;i<5;i++){
    const a=start+rand()*.36*width,b=a+(.27+.68*rand())*(end-a);
    const v=z+d*(.14+.72*rand()),h=.007+.012*rand(),phase=rand()*6;
    const f=bias*(i%2?.938:1.048);
    const stripe=Array.from({length:6},(_,m)=>{
     const x=a+(b-a)*m/5,y=v+.009*sin(phase+x*5),r=h*sin(m*Math.PI/5);
     return [[x,.003,y-r],[x,.003,y+r],colour(base,x,y,f)];
    });
    for(let m=1;m<stripe.length;m++){
     const [l,r,t]=stripe[m-1],[L,R,T]=stripe[m];
     if(m===1)tri(l,R,L,[t,T,T]);
     else if(m===5)tri(l,r,L,[t,t,T]);
     else quad(l,r,R,L,[t,t,T,T]);
    }
   }
   if(start>-6.99){
    const l=z+.004,b=z+d-.004;
    quad([start,.004,l],[start,.004,b],[start+.017,.004,b],[start+.017,.004,l],
     [l,b,b,l].map(v=>colour(base,start,v,.73)));
   }
   start=end;
  }
 }
 // Stone approach with staggered joints, a highlight on the lip and a flush sill.
 box(0,-.084,5.65,14,.12,2.7,0x888f84);
 for(let j=0;j<5;j++)for(let i=-1;i<10;i++){
  const a=-7+1.4*i+(j%2)*.7,x=max(-7,a),b=min(7,a+1.4);
  if(b-x<.01)continue;
  const z=4.3+j*.54,w=b-x;
  const t=[0xb4b8ab,0xbcbfb5,0xadb5ab,0xbebfb1,0xafb7b1][Math.floor(rand()*5)];
  let last;
  for(let m=0;m<=5;m++){
   const u=x+.008+(w-.016)*m/5;
   const row=[[.004,-.011,.84],[.033,0,1.05],[.25,0,1],[.49,0,.97],[.526,-.012,.8]].map(([v,h,k])=>{
    const f=ambient(u,z+v)*(.944+.068*sin(u*.7+v)-.19*(j===0?1-v*2:0)-.18*max(0,abs(u)-6));
    return {p:[u,h,z+v],c:tone(t,k*f)};
   });
   if(last)for(let q=1;q<row.length;q++){
    const p=[last[q-1],last[q],row[q],row[q-1]];
    quad(...p.map(o=>o.p),p.map(o=>o.c));
   }
   last=row;
  }
 }
 slab(0,-.056,4.265,14,.195,[[0,.015],[.04,0,0x713d2b],[.057,.017,0xa26140]],.043);
 for(const s of [-1,1]){
  slab(s*3.98,-.039,4.315,5.97,.062,[[0,.005],[.045,0,0xe5ac60]],.02,1);
 }
};
