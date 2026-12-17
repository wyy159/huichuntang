// node tools/makeCast.cjs — independent of Creator and external assets.
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const round = n => Math.round(n * 10000) / 10000;
const gold='ffca64', silk='fff2cf', ink='352333', jade='58d6ac';
// Robe, border, sash, hair, complexion, stature
const designs = {
  doctor:['31a78f','125660','db4434','fff4d8','ffca94',1],
  guest0:['d87838','7e392e','284756','492b2c','eda56f',1],
  guest1:['ea7783','983754','6e405a','37243c','ffcfac',.98],
  guest2:['7694ca','364873','a9653b','687080','f3b785',1.01],
  guest3:['ab76d0','522f72','e14a66','30243f','ffcca2',.97],
  guest4:['689854','234d45','b04d2a','392c2c','d99462',1.025],
  helper:['efac36','226664','ca482b','402c33','ffc393',.89]
};
function make(id,[robe,trim,sash,hair,skin,k]) {
  const doc=id==='doctor', kid=id==='helper', tired=id==='guest0', lady=id==='guest1', elder=id==='guest2';
  const plum=id==='guest3', picker=id==='guest4';
  const accent=plum?'ffb5cd':lady?'fce4ad':picker?'ffd269':kid?'fa563c':jade;
  let part, head=false;
  const cast={};
  function joint(name,x,y,z) {
    part=cast[name]={positions:[],colors:[],indices:[],pivot:[x,y,z].map(v=>round(v*k))};
  }
  const tau=2*Math.PI;
  // Reuse each ring across both adjacent strips. Keep flat caps separate so
  // their normals never flatten the highlight along a curved silhouette.
  function vertex(c,[x,y,z],[nx,ny,nz],occlusion=1) {
    if(head) {
      [y,z]=[1.261+.92106*y+.38942*z,.92106*z-.38942*y];
      [ny,nz]=[.92106*ny+.38942*nz,.92106*nz-.38942*ny];
    } else {
      const underChin=Math.max(0,1-Math.abs(.9-y)*4);
      occlusion*=1-.19*underChin-.08*Math.max(0,1-y*5);
    }
    const inv=1/Math.hypot(nx,ny,nz);
    const diffuse=(-.45*nx+.79*ny+.58*nz)*inv;
    const sheen=Math.max(0,(-.19*nx+.7*ny+.69*nz)*inv);
    const metallic=c===gold||c===jade;
    const shine=metallic ? .27*sheen**12 : c===hair ? .125*sheen**6 : .035*sheen**10;
    const light=(.855+.11*ny*inv+.17*diffuse)*occlusion;
    const rgb=parseInt(c,16),i=part.positions.length/3;
    part.positions.push(...[x,y,z].map((t,j)=>round(t*k-part.pivot[j])));
    for(const channel of [rgb>>16,rgb>>8&255,rgb&255]) {
      part.colors.push(round(Math.min(1,channel/255*light+shine)));
    }
    part.colors.push(1);
    return i;
  }
  function face(c,...p) {
    const [u,v,w]=p[1].map((q,i)=>q-p[0][i]), [a,b,d]=p[2].map((q,i)=>q-p[0][i]);
    const start=part.positions.length/3;
    for(const point of p) vertex(c,point,[v*d-w*b,w*a-u*d,u*b-v*a]);
    for(let i=2;i<p.length;i++) part.indices.push(start,start+i-1,start+i);
  }
  function connect(a,b) {
    for(let i=0;i<a.length;i++) {
      const h=(i+1)%a.length;
      part.indices.push(a[i],a[h],b[h],a[i],b[h],b[i]);
    }
  }
  // Each row gives height, width/depth radii, optional centre and contact shade.
  function loft(c,N,...rows) {
    // Skip hidden caps at stitched garment edges.
    const cap=typeof rows[0]==='string'?rows.shift():'both';
    const rings=rows.map(([y,r,s,x=0,z=0])=>Array.from({length:N},(_,i)=>{
      const t=tau*i/N;
      return [x+r*Math.sin(t),y,z+s*Math.cos(t)];
    }));
    let prev;
    for(const [j,ring] of rings.entries()) {
      const lower=rings[Math.max(0,j-1)], upper=rings[Math.min(rings.length-1,j+1)];
      const row=ring.map((p,i)=>{
        const t=tau*i/N, nx=Math.sin(t)/rows[j][1], nz=Math.cos(t)/rows[j][2];
        const [dx,dy,dz]=upper[i].map((v,k)=>v-lower[i][k]);
        return vertex(c,p,[nx,-(nx*dx+nz*dz)/dy,nz],rows[j][5]);
      });
      if(prev) connect(prev,row);
      prev=row;
    }
    if(cap==='both'||cap==='bottom') face(c,...rings[0].reverse());
    if(cap==='both'||cap==='top') face(c,...rings.at(-1));
  }
  // Ellipsoids with explicit poles avoid dark flat spots on buns and cheeks.
  function bead(c,x,y,z,r,h,s,N=8,M=Math.max(3,Math.round(N*.46))) {
    const low=vertex(c,[x,y-h,z],[0,-1,0]),high=vertex(c,[x,y+h,z],[0,1,0]);
    let prev;
    for(let j=1;j<M;j++) {
      const a=Math.PI*(j/M-.5), v=Math.sin(a), f=Math.cos(a);
      const row=Array.from({length:N},(_,i)=>{
        const u=f*Math.sin(tau*i/N), w=f*Math.cos(tau*i/N);
        return vertex(c,[x+r*u,y+h*v,z+s*w],[u/r,v/h,w/s]);
      });
      if(prev) connect(prev,row);
      for(let i=0;i<N;i++) {
        const next=row[(i+1)%N];
        if(j===1) part.indices.push(low,next,row[i]);
        if(j===M-1) part.indices.push(high,row[i],next);
      }
      prev=row;
    }
  }
  function jewel(c,x,y,z,r,h,d=.008,n=4) {
    const mid=vertex(c,[x,y,z+d],[0,0,1]);
    for(let i=0;i<n;i++) {
      const u=Math.cos(tau*i/n),v=Math.sin(tau*i/n);
      vertex(c,[x+r*u,y+h*v,z],[u*d/r,v*d/h,1]);
      part.indices.push(mid,mid+i+1,mid+(i+1)%n+1);
    }
  }
  function blossom(x,y,z,r,c) {
    for(let i=0;i<5;i++) {
      const a=i*2*Math.PI/5;
      jewel(c,x+r*.56*Math.sin(a),y+r*.56*Math.cos(a),z,.43*r,.46*r,.015,5);
    }
    jewel(gold,x,y,z+.016,.35*r,.35*r,.011,7);
  }
  function stroke(c,x,y,X,Y,z,w,Z=z) {
    const a=Math.atan2(Y-y,X-x), dx=-Math.sin(a)*w,dy=Math.cos(a)*w;
    face(c,[x-dx,y-dy,z],[X-dx,Y-dy,Z],[X+dx,Y+dy,Z],[x+dx,y+dy,z]);
  }
  joint('body',0,0,0);
  loft(robe,12,'top',[.27,.275,.198],[.325,.281,.205],[.51,.232,.17,0,0,.8],
    [.56,.219,.162],[.724,.25,.188],[.858,.198,.127],[.889,.111,.088]);
  loft(trim,12,'bottom',[.238,.264,.197],[.247,.28,.204],[.292,.286,.21],[.304,.281,.207]);
  loft(gold,12,'none',[.3,.284,.208],[.314,.284,.208]);
  // Wrap silk and piping around the robe instead of floating flat tabs.
  function lapel(c,s,width,lift) {
    let last;
    for(let i=0;i<=6;i++) {
      const t=i/6*(s>0?1:.54);
      const x=s*(.134-.25*t),y=.847-.27*t;
      const edge=[-width,width].map(w=>{
        const a=x+w,b=y-w*s*.9;
        const z=.189-.34*Math.max(0,b-.744)-.138*Math.max(0,.728-b);
        const depth=z*Math.sqrt(Math.max(.04,1-(a/.245)**2));
        return vertex(c,[a,b,depth+lift],[a/.245,.15,depth/.19]);
      });
      if(last)part.indices.push(last[0],edge[0],edge[1],last[0],edge[1],last[1]);
      last=edge;
    }
  }
  for(const s of [-1,1]) {
    lapel(trim,s,.042,s>0?.022:.01);
    lapel(silk,s,.024,s>0?.028:.016);
  }
  loft(sash,12,'none',[.485,.238,.173],[.496,.25,.188],[.574,.236,.183],[.591,.226,.174]);
  loft(gold,12,'none',[.535,.246,.191],[.546,.244,.19]);
  bead(gold,0,.537,.193,.066,.056,.027,7);
  bead(accent,0,.537,.211,.045,.039,.024,7);
  jewel(silk,-.013,.55,.234,.011,.008);
  stroke(sash,.103,.535,.132,.395,.18,.021,.199);
  bead(gold,.132,.397,.202,.031,.029,.022,7);
  loft(sash,7,'bottom',[.294,.035,.016,.146,.195],[.305,.042,.024,.145,.196],[.378,.016,.018,.132,.202]);
  for(const s of [-1,1]) {
    jewel(gold,s*.066,.271,.205,.024,.018);
  }
  for(const s of [-1,1]) {
    const side=s===-1?'left':'right', x=.116*s;
    joint(side+'Leg',x,.377,0);
    loft(trim,8,'none',[.104,.078,.08,x],[.226,.1,.103,x],[.39,.1,.115,x]);
    loft(silk,8,'none',[.102,.085,.091,x],[.16,.091,.094,x]);
    // The sole faces the player when seated.
    loft('854833',9,'bottom',[0,.093,.132,x,.031],[.012,.108,.151,x,.031],[.035,.109,.151,x,.031]);
    loft('deb27a',9,'none',[.029,.11,.152,x,.031],[.047,.111,.153,x,.031]);
    loft(ink,9,'top',[.042,.11,.151,x,.031],[.079,.108,.149,x,.032],[.113,.099,.132,x,.028],[.138,.072,.09,x]);
    joint(side+'Arm',s*.228,.777,0);
    loft(robe,9,'top',[.44,.142,.144,s*.301,.061],
      [.6,.125,.13,s*.283,.024],[.734,.115,.116,s*.25,0],[.805,.085,.088,s*.229],[.835,.046,.051,s*.225]);
    loft(trim,9,'bottom',[.383,.127,.134,s*.302,.08],[.4,.142,.149,s*.302,.072],[.451,.144,.15,s*.301,.061],[.468,.136,.143,s*.3,.058]);
    loft(gold,9,'none',[.445,.146,.153,s*.301,.063],[.46,.145,.152,s*.3,.06]);
    loft(silk,8,'bottom',[.365,.105,.114,s*.305,.086],[.397,.12,.128,s*.302,.077]);
    bead(skin,s*.304,.339,.108,.083,.094,.093,8);
    bead(skin,s*.25,.348,.175,.04,.049,.042,6);
    jewel(accent,s*.302,.422,.222,.034,.019);
  }
  part=cast.body; head=true;
  // Use one curved surface for the upper face, lids, cheeks and brows.
  const faceZ=(x,y)=>.013+.37*Math.sqrt(Math.max(0,1-(x/.404)**2-((y+.008)/.372)**2));
  bead(skin,0,-.008,.013,.404,.372,.37,20,10);
  function mark(c,x,y,r,h,offset=0,n=12) {
    const draw=(u,v,lift)=>vertex(c,[u,v,faceZ(u,v)+offset+lift],[u/.404,(v+.008)/.372,(faceZ(u,v)-.013)/.37]);
    const mid=draw(x,y,.01);
    for(let i=0;i<n;i++) {
      draw(x+r*Math.cos(tau*i/n),y+h*Math.sin(tau*i/n),.003);
      part.indices.push(mid,mid+i+1,mid+(i+1)%n+1);
    }
  }
  // Quadratic portrait strokes taper smoothly at each end.
  function arc(c,x,y,mX,mY,X,Y,w,lift=.012) {
    for(let j=0;j<=6;j++) {
      const t=j/6,u=1-t,a=u*u*x+2*u*t*mX+t*t*X,b=u*u*y+2*u*t*mY+t*t*Y;
      const dx=u*(mX-x)+t*(X-mX),dy=u*(mY-y)+t*(Y-mY);
      const scale=w*(.28+.72*Math.sin(t*Math.PI))/Math.hypot(dx,dy);
      for(const sign of [-1,1]) {
        const px=a+sign*dy*scale, py=b-sign*dx*scale;
        const i=vertex(c,[px,py,faceZ(px,py)+lift],[0,.1,1]);
        if(j&&sign===1) part.indices.push(i-3,i-1,i,i-3,i,i-2);
      }
    }
  }
  // Wrap a single hair cap around the back of the skull with a swept hairline.
  let prev;
  const segments=18, crown=vertex(hair,[0,.396,-.034],[0,1,0]);
  const layers=picker||elder||doc?4:6;
  for(let j=0;j<layers;j++) {
    const hem=[];
    const row=Array.from({length:segments},(_,i)=>{
      const t=tau*i/segments;
      const edge=(tired?.4:.42+.1*Math.cos(3*t))-1.51*Math.pow((1-Math.cos(t))/2,1.3);
      const a=edge+(Math.PI/2-edge)*j/layers;
      const nx=Math.sin(t)*Math.cos(a),ny=Math.sin(a),nz=Math.cos(t)*Math.cos(a);
      const hat=picker||elder;
      const scale=hat?1-.17*Math.max(0,Math.min(1,ny*3-.3)):1;
      const hz=tired||doc?-.012+.424*nz:-.034+.439*nz;
      if(!j) hem.push(vertex(hair,[.35*nx,.39*ny,-.028+.35*nz],[0,-1,0]));
      return vertex(hair,[.425*nx*scale,.396*ny,hz*scale],[nx,ny,nz],j===0?.77:1);
    });
    if(prev) connect(prev,row);
    else connect(hem,row);
    prev=row;
  }
  for(let i=0;i<segments;i++) part.indices.push(prev[i],prev[(i+1)%segments],crown);
  const brow=doc?'a37657':elder?'55424a':hair;
  const gloss=doc?'fffbec':elder?'a4aec5':lady||plum?'70516b':'79504a';
  bead('f7966a',0,-.083,.374,.033,.024,.026,7);
  for(const s of [-1,1]) {
    bead(skin,.397*s,-.071,.042,.063,.088,.061,7);
    bead('ef906f',.411*s,-.073,.091,.028,.046,.016,6);
    if(lady||plum) {
      bead(gold,.411*s,-.15,.075,.026,.042,.024,6);
      jewel(plum?jade:silk,.411*s,-.194,.079,.029,.041,.019,8);
    }
    loft(hair,7,'bottom',[-.126,.012,.016,s*.36,.14],[-.065,.043,.068,s*.359,.14],
      [.056,.069,.108,s*.351,.13],[.156,.079,.119,s*.319,.119],[.244,.07,.098,s*.26,.11]);
    if(lady||kid||plum) {
      const tip=lady||kid?.055:.105;
      loft(hair,6,'bottom',[tip,.011,.016,s*.278,.259],[tip+.038,.062,.056,s*.244,.258],
        [.207,.132,.096,s*.17,.25],[.271,.125,.093,s*.126,.211],[.337,.084,.062,s*.089,.173],[.376,.046,.048,s*.042,.126]);
      stroke(gloss,s*.142,.257,s*.231,.176,.305,.009,.332);
      stroke(gloss,s*.231,.176,s*.272,tip+.035,.332,.006,.307);
    }
    mark(lady||plum?'fa8681':'f59170',s*.242,-.113,.062,.032);
    const x=s*.145;
    if(tired||elder) {
      arc(ink,s*.081,-.041,x,tired?-.096:.001,s*.212,-.048,.015);
      if(tired) arc('b76c51',s*.113,-.099,s*.15,-.113,s*.205,-.088,.007);
      if(elder) {
        for(let i=0;i<16;i++) {
          const a=i*Math.PI/8,b=a+Math.PI/8;
          stroke(gold,x+.099*Math.cos(a),-.049+.079*Math.sin(a),x+.099*Math.cos(b),-.049+.079*Math.sin(b),.389-s*.031*Math.cos(a),.009,.389-s*.031*Math.cos(b));
        }
        stroke(gold,0,-.042,s*.049,-.052,.419,.009,.42);
        stroke(gold,s*.243,-.048,s*.387,-.036,.358,.009,.097);
      }
    } else {
      mark(ink,x,-.031,.049,.068,.008,16);
      mark(plum?'b87696':'b7673f',x,-.065,.031,.022,.02,10);
      mark('fffdf1',x-.012,-.008,.017,.02,.027,10);
      if(plum||lady) arc(ink,s*.155,.015,s*.186,-.012,s*.219,.017,.012,.024);
      if(picker||kid) for(let i=0;i<3;i++) mark('b15e44',s*(.209+.027*i),-.11+.016*(i%2),.008,.008,.012,6);
    }
    arc(brow,s*.077,lady||tired?.096:.067,s*.139,lady||tired?.105:.122,s*.211,lady||tired?.055:.072,doc?.025:.016);
    if(doc||elder) loft(hair,8,[-.183,.012,.013,.147*s,.336],[-.147,.074,.034,.083*s,.355],[-.107,.047,.032,.045*s,.368]);
    if(doc||elder) stroke(gloss,s*.055,-.237,s*.02,-.37,.353,.008,.279);
  }
  if(lady||elder) mark('913544',0,-.165,.036,.032,.006);
  else {
    const w=plum?.047:.065;
    arc('893738',-w,-.153,0,tired?-.108:-.213,w,-.153,.014);
  }
  if(doc||elder) loft(hair,8,[-.414,.022,.025,0,.222],[-.333,.081,.053,0,.251],[-.212,.109,.042,0,.313]);
  if(doc) {
    loft(trim,14,'top',[.273,.324,.324],[.341,.302,.302],[.429,.202,.198],[.46,.099,.098]);
    loft('26374a',14,'bottom',[.266,.329,.327],[.324,.317,.317]);
    loft(gold,14,'none',[.322,.32,.321],[.337,.315,.315]);
    bead(gold,0,.304,.311,.059,.057,.022);
    bead(jade,0,.307,.332,.036,.035,.016,6);
    bead('dc4934',0,.469,0,.05,.034,.051,6);
  } else if(plum) {
    bead(hair,-.063,.395,-.112,.209,.142,.174,12,6);
    loft(sash,12,'none',[.36,.212,.178,-.063,-.112],[.41,.215,.181,-.063,-.112]);
    stroke(gold,-.19,.264,.396,.411,.203,.014,.112);
    bead(jade,.401,.414,.112,.04,.04,.039,6);
    blossom(.253,.272,.255,.115,'fa638a');
    blossom(.347,.205,.232,.061,silk);
    stroke(gold,.389,.19,.418,.01,.23,.007,.15);
    jewel(jade,.418,-.005,.15,.029,.052,.021,6);
    mark('d3314b',0,.084,.018,.03,.007,4);
  } else if(picker) {
    loft('e1a04a',20,'top',[.186,.471,.45],[.222,.471,.45],[.404,.165,.158],[.448,.054,.051]);
    loft('89472c',20,'bottom',[.179,.474,.453],[.208,.474,.453]);
    loft(sash,16,'none',[.369,.236,.225],[.399,.18,.173]);
    for(const s of [-1,1]) {
      stroke(trim,s*.404,.182,s*.362,-.137,.161,.012,.19);
      stroke(trim,s*.362,-.137,s*.186,-.293,.19,.012,.237);
      stroke(trim,s*.186,-.293,0,-.353,.237,.012,.189);
    }
    bead(trim,0,-.353,.189,.023,.023,.024,6);
    for(let i=0;i<12;i++) {
      const p=(y,r,t)=>[r*Math.sin(t),y,.956*r*Math.cos(t)],a=i*Math.PI/6;
      face('ffcf6c',p(.223,.473,a-.021),p(.223,.473,a+.021),p(.365,.24,a));
    }
  } else if(kid||lady) {
    for(const s of [-1,1]) {
      bead(hair,s*.287,.288,-.108,.157,.149,.149,12,6);
      bead(sash,s*.299,.301,.025,.079,.069,.043,6);
      if(lady) blossom(s*.299,.308,.078,.064,silk);
      else {
        jewel(gold,s*.299,.308,.071,.04,.038,.017,6);
        stroke(sash,s*.34,.30,s*.443,.197,.045,.025,.044);
      }
    }
    if(kid) loft(hair,7,'bottom',[.042,.014,.019,.03,.355],[.158,.085,.045,0,.333],[.277,.066,.059,-.056,.262]);
  } else if(tired) {
    loft(trim,16,'none',[.125,.38,.38],[.135,.419,.427],[.206,.406,.406],[.245,.371,.39],[.254,.307,.293]);
    loft('da874c',16,'none',[.145,.423,.43],[.168,.42,.427]);
    bead(trim,-.366,.186,.119,.078,.063,.068,7);
    stroke(trim,-.376,.173,-.449,.023,.144,.033,.102);
    mark('86deef',.28,.004,.031,.06,.012,7);
    bead(hair,0,.385,-.132,.152,.115,.14,12,6);
    loft(sash,10,'none',[.345,.162,.143,0,-.132],[.386,.165,.15,0,-.132]);
  } else {
    loft('344465',16,[.181,.401,.388],[.296,.35,.344],[.392,.226,.221],[.44,.084,.081]);
    loft(trim,16,[.161,.41,.402],[.239,.389,.375]);
    bead(gold,0,.201,.393,.047,.046,.027,8);
  }
  return cast;
}
const result={};
for(const [name,design] of Object.entries(designs)) {
  const model=result[name]=make(name,design);
  const xs=[],ys=[]; let tris=0;
  for(const {positions:p,indices:i,colors:c,pivot} of Object.values(model)) {
    assert(p.length%3===0 && c.length===p.length/3*4 && p.every(Number.isFinite));
    assert(c.every(t=>t>=0&&t<=1));
    assert(i.length%3===0 && i.every(t=>Number.isInteger(t)&&t>=0&&t<p.length/3));
    tris+=i.length/3;
    for(let j=0;j<p.length;j+=3) { xs.push(p[j]+pivot[0]); ys.push(p[j+1]+pivot[1]); }
  }
  const height=round(Math.max(...ys)),width=round(Math.max(...xs)-Math.min(...xs));
  console.log(name,{height,width,tris,vertices:xs.length});
  assert(tris<3000 && xs.length<2300 && round(Math.min(...ys))===0 && height<1.85 && height>1.44 && width<.98);
}
const dir=path.join(__dirname,'../assets/resources/hall');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'cast.json'),JSON.stringify(result));
