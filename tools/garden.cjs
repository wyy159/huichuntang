'use strict';

// Coordinates follow makeHall: metres, +Y up, +Z toward the street.
module.exports = function garden({part, box, lathe, tri, quad, shade, surface, rand, tau, gold, ivory}) {
  const {sin, cos, hypot} = Math;
  const mix = (a,b,f) => {
    f=Math.max(0,Math.min(1,f));
    let rgb=0;
    for(const k of [0,8,16]) rgb |= Math.round(((a>>k)&255)*(1-f)+((b>>k)&255)*f)<<k;
    return rgb;
  };

  // Ring vertices carry baked colours. Shared edges interpolate across each surface.
  function join(lower,upper) {
    for(let i=0;i<lower.length;i++){
      const j=(i+1)%lower.length;
      const [a,b,c,d]=[lower[i],upper[i],upper[j],lower[j]];
      quad(a.p,b.p,c.p,d.p,[a.c,b.c,c.c,d.c]);
    }
  }
  function cap(row,p,c) {
    row.forEach((a,i)=>{
      const b=row[(i+1)%row.length];
      tri(a.p,p,b.p,[a.c,c,b.c]);
    });
  }

  // Bend the cross sections around the centre line so even the horizontal limbs taper.
  function branch(path,n=6) {
    let previous;
    path.forEach(([x,y,z,r],i)=>{
      const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=hypot(dx,dy),m=hypot(l,dz);
      const row=Array.from({length:n},(_,j)=>{
        const t=tau*j/n, u=cos(t),v=sin(t);
        const nx=(dy*u-dx*dz*v/m)/l,ny=(-dx*u-dy*dz*v/m)/l,nz=l*v/m;
        const f=.46-.23*nx+.4*ny+.31*nz+.06*cos(j*2.5)-.25*Math.max(0,1-2*y);
        return {p:[x+r*nx,y+r*ny,z+r*nz],c:mix(0x482e30,0xb87248,f)};
      });
      if(previous) join(previous,row);
      previous=row;
    });
  }

  // The outline, low flattened underside and small fans read as pine even at game scale.
  function bough(x,y,z,r,level) {
    const phase=rand()*tau,n=30;
    const base=mix(0x174f4a,0x276858,level), mid=mix(0x388264,0x65a35e,level);
    const tips=mix(0x79b574,0xb0ce72,level);
    let prev;
    for(const [h,w,t] of [[-.16,.58,0],[-.045,1,.15],[.11,.91,.46],[.235,.68,.77]]){
      const row=Array.from({length:n},(_,i)=>{
        const a=i*tau/n,u=cos(a),v=sin(a), wave=cos(5*a+phase)+.69*sin(9*a-phase);
        const d=r*w*(1+.107*wave+.131*sin(3*a+phase));
        const f=t-.145*u+.065*v+.055*wave;
        const c=f<.5?mix(base,mid,f*2):mix(mid,tips,(f-.5)*2);
        return {p:[x+d*u,y+r*(h+.05*wave+.058*u),z+.68*d*v],c};
      });
      if(prev) join(prev,row);
      else cap(row,[x,y-.22*r,z],base);
      prev=row;
    }
    cap(prev,[x-.09*r,y+.315*r,z-.04*r],tips);
    for(let i=0;i<9;i++){
      const a=phase+i*tau/9,u=cos(a),v=sin(a);
      const px=x+.59*r*u,py=y+r*(.13+.05*u),pz=z+.41*r*v;
      const color=mix(mid,tips,.4-.25*u+.3*rand());
      for(const j of [-1,0,1]){
        const t=a+.53*j,d=r*(.4+.1*rand());
        tri([px-.09*r*v,py,pz+.09*r*u],[px+.09*r*v,py,pz-.09*r*u],
          [px+d*cos(t),py+r*(j?.04:.12),pz+.68*d*sin(t)],[mid,mid,color]);
      }
    }
  }

  function pine(x,z,s,scale) {
    const skew=rand()*.13-.065;
    const local=([u,h,v,r])=>[x+s*(u+h*skew)*scale,h*scale,z+v*scale,r*scale];
    const grow=(points,n)=>branch(points.map(local),n);
    shade(x+.18,z-.24,2.85,2.52,.39);
    shade(x,z,1.15,.92,.58);
    grow([[0,-.06,0,.285],[-.07,.24,.018,.193],[-.14,.53,.02,.167],
      [-.1,.78,0,.15],[.07,1.04,-.04,.134],[.17,1.32,-.06,.119],
      [.12,1.54,-.04,.105],[-.07,1.76,-.015,.089],[-.17,1.97,0,.076],
      [-.1,2.2,.02,.061],[.12,2.46,.03,.047]],9);
    for(const a of [.33,1.64,2.79,4.5]){
      const u=cos(a),v=sin(a);
      grow([[-.06,.23,0,.097],[.23*u,.09,.22*v,.078],[.51*u,-.041,.43*v,.051]],5);
    }
    grow([[.08,1,-.04,.094],[-.21,1.15,.05,.079],[-.56,1.16,.15,.059],
      [-.71,1.26,.18,.046],[-.81,1.52,.17,.025]]);
    grow([[-.48,1.16,.13,.045],[-.45,1.32,.14,.033],[-.54,1.55,.18,.017]],5);
    grow([[.13,1.44,-.04,.085],[.39,1.6,-.03,.071],[.65,1.6,-.01,.049],
      [.81,1.73,.02,.037],[.86,1.91,0,.023]]);
    grow([[.49,1.6,-.02,.041],[.56,1.75,.02,.027],[.49,1.92,.02,.017]],5);
    grow([[-.15,1.9,0,.061],[-.37,1.99,-.08,.049],[-.54,2.02,-.14,.034],
      [-.65,2.21,-.16,.024]]);
    for(const [u,h,v,r,light] of [[-.71,1.49,.18,.54,.05],[.7,1.91,0,.55,.32],
        [-.57,2.14,-.16,.51,.52],[.1,2.52,.03,.7,.95]]) {
      bough(...local([u,h,v,r]),light);
    }
  }

  function stone(x,z,r,h) {
    shade(x+.045,z,2.58*r,1.96*r,.38);
    const tilt=.74*rand()-.37,phase=rand()*tau,n=7;
    const radii=Array.from({length:n},()=>.78+.4*rand());
    let prev;
    for(const [y,w,f] of [[-.1,.85,0],[.31,1,.19],[.77,.89,.67],[.96,.58,.94]]){
      const row=radii.map((k,i)=>{
        const a=phase+i*tau/n,u=cos(a),v=sin(a);
        const c=mix(0x3a5657,0xbac4a7,f-.23*u+.06*v+.29*sin(3*a));
        return {p:[x+r*(u*w*k+tilt*y),h*y*(1+.12*sin(2*a)+.15*v),z+.81*r*v*k*w],c};
      });
      if(prev) join(prev,row);
      prev=row;
    }
    cap(prev,[x+r*tilt,h,z],0xafbda1);
  }

  function lamp(x,z,k) {
    shade(x+.035,z,1.33*k,1.22*k,.48);
    const stone=0x84968a,light=0xb2b69c,edge=0x485f59,roof=0x376860;
    const rows=[[0,.38],[.12,.36,stone],[.17,.29,light],[.19,.22,edge],[.27,.16,stone],
      [.68,.116,light],[.74,.19,stone],[.81,.34,edge],[.875,.34,light],[.91,.27,stone],
      [.95,.25,edge],[1.13,.24,0xffcb72],[1.34,.246,0xffefaf],[1.38,.29,edge],
      [1.42,.46,edge],[1.48,.46,roof],[1.52,.31,0x548e76],[1.68,.125,roof],
      [1.72,.111,light],[1.77,.082,edge],[1.85,.105,gold],[1.91,.025,gold]];
    lathe(x,-.035,z,rows.map(([h,r,c])=>[h*k,r*k,c]),8);
    for(const i of [-1,1]) for(const j of [-1,1]){
      box(x+.172*i*k,1.11*k-.035,z+.172*j*k,.05*k,.47*k,.05*k,edge);
    }
    for(const i of [-1,1]) {
      box(x+.25*i*k,1.11*k-.035,z,.032*k,.43*k,.034*k,edge);
      box(x,1.11*k-.035,z+.25*i*k,.034*k,.43*k,.032*k,edge);
    }
  }

  function herb(x,z,r,flower) {
    shade(x,z,2.3*r,1.75*r,.33);
    for(let i=0;i<8;i++){
      const a=i*2.4+z,u=cos(a),v=sin(a),l=r*(.52+.54*rand()),h=r*(.45+.81*rand());
      const p=[x,-.03,z],q=[x+u*l,h,z+v*l],m=[x+u*l*.42,.82*h,z+v*l*.42];
      const tip=i%3?0x9cbe63:0xc1cf74;
      for(const s of [-1,1]){
        const b=[m[0]-s*v*r*.19,m[1]-.13*r,m[2]+s*u*r*.19],c=s>0?0x649955:0x44815a;
        tri(p,b,m,[0x285f51,c,0x92bb69]);
        tri(m,b,q,[0x92bb69,c,tip]);
      }
    }
    if(!flower)return;
    const h=r*1.42;
    tri([x-.02,0,z],[x+.02,0,z],[x,h,z],0x427355);
    for(let i=0;i<5;i++){
      const a=i*tau/5;
      const at=(d,b,y)=>[x+r*d*sin(b),h+r*(y+.32*d*cos(b)),z-r*d*cos(b)];
      const rim=mix(flower,ivory,.55);
      quad(at(0,a,0),at(.32,a-.55,.14),at(.44,a,.18),at(.32,a+.55,.14),
        [flower,flower,rim,flower]);
      tri(at(.14,a-.65,.073),at(.14,a+.65,.073),at(0,a,.16),[gold,gold,0xffeb9d]);
    }
  }

  for(const s of [-1,1]) {
    part(s<0?'西庭松石':'东庭花木');
    box(s*8.14,-.21,0,2.28,.33,14,0x63826a);
    shade(s*6.96,0,.49,7.95,.38);
    for(const z of [-3.48,5.35]) {
      pine(s*8.15,z,s,z<0?1:.94);
      stone(s*8.64,z+.21,.367,.53);
      stone(s*8.37,z+.48,.25,.26);
      stone(s*7.66,z-.13,.32,.34);
      herb(s*7.69,z+.39,.33,ivory);
      herb(s*8.71,z-.3,.39,0);
    }
    const offset=.28*s;
    lamp(s*7.83,.33+offset,.94);
    lamp(s*7.51,6.24,.65);
    stone(s*8.63,.14+offset,.35,.79);
    stone(s*8.88,.41+offset,.231,.37);
    stone(s*7.52,2.37,.32,.38);
    stone(s*7.79,2.67,.22,.22);
    stone(s*8.87,-5.84,.27,.28);
    for(const [u,v] of [[7.55,-6.52],[8.26,-6.1],[7.4,-5.13],[8.65,-4.72],
        [8.33,-2.48],[7.62,-2.08],[8.95,-1.38],[8.55,-.91],[7.4,-.98],
        [8.26,.84+offset],[8.92,1.35],[7.53,1.45],[8.41,2.19],[8.86,2.71],
        [7.56,3.11],[8.11,3.48],[8.83,4.13],[7.46,4.31],[8.82,6.23],[8.17,6.58]]){
      const c=[0,0,ivory,0xffa172,0xffdc71][Math.floor(rand()*5)];
      herb(s*(u+.11*(rand()-.5)),v+.22*(rand()-.5),.22+.16*rand(),c);
    }
    surface(s*8.14-1.14,-7,2.28,14,0x98b779,1,12,70,-.039);
    for(let i=0;i<23;i++) {
      const x=s*(5.34+1.61*rand()),z=4.39+rand()*2.51,r=.032+rand()*.047;
      quad([x-r,.005,z],[x,.005,z+r*.66],[x+r,.005,z],[x,.005,z-r*.66],i%3?0xf7b692:ivory);
    }
  }
};
