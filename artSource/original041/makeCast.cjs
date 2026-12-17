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
  // Tilt face up for a high camera. All meshes use the same model-space light.
  function world([x,y,z]) {
    return head?[x,1.261+.92106*y+.38942*z,.92106*z-.38942*y]:[x,y,z];
  }
  function face(c,...points) {
    const p=points.map(world), [a,b,d]=p;
    const [u,v,w]=b.map((t,i)=>t-a[i]), [l,m,n]=d.map((t,i)=>t-a[i]);
    const x=v*n-w*m,y=w*l-u*n,z=u*m-v*l;
    const sun=(-.45*x+.75*y+.48*z)/Math.hypot(x,y,z);
    const shade=.83+.19*sun+.095*Math.max(sun,0);
    const start=part.positions.length/3;
    const rgb=c.match(/../g).map(t=>parseInt(t,16)/255);
    for (const q of p) {
      part.positions.push(...q.map((t,i)=>round(t*k-part.pivot[i])));
      const ao=head?1:1-.125*Math.max(0,1-Math.abs(.88-q[1])*5)-.07*Math.max(0,1-q[1]*5);
      part.colors.push(...rgb.map((t,i)=>round(Math.min(1,t*shade*ao+(i===2?.035:.008)*(1-sun)))),1);
    }
    for(let i=2;i<p.length;i++) part.indices.push(start,start+i-1,start+i);
  }
  // Elliptical sections, bottom to top: [height, width radius, depth radius, x, z].
  function loft(c,N,...rows) {
    const rings=rows.map(([y,r,s,x=0,z=0])=>Array.from({length:N},(_,i)=>{
      const t=2*Math.PI*i/N;
      return [x+r*Math.sin(t),y,z+s*Math.cos(t)];
    }));
    for(let j=1;j<rings.length;j++) for(let i=0;i<N;i++) {
      const a=rings[j-1],b=rings[j],h=(i+1)%N;
      face(c,a[i],a[h],b[h],b[i]);
    }
    face(c,...rings[0].reverse()); face(c,...rings.at(-1));
  }
  function bead(c,x,y,z,r,h,s,N=8) {
    const profile=Math.max(r,h,s)<.07?[[-1,.47],[0,1],[1,.47]]:[[-1,.34],[-.62,.82],[.1,1],[.74,.73],[1,.32]];
    loft(c,N,...profile.map(([dy,f])=>[y+h*dy,r*f,s*f,x,z]));
  }
  // Faceted embroidery and gems, raised towards the viewer.
  function jewel(c,x,y,z,r,h,d=.008,n=4) {
    const edge=i=>[x+r*Math.cos(i*2*Math.PI/n),y+h*Math.sin(i*2*Math.PI/n),z];
    for(let i=0;i<n;i++) face(c,edge(i),edge(i+1),[x,y,z+d]);
  }
  function blossom(x,y,z,r,c) {
    for(let i=0;i<5;i++) {
      const a=i*2*Math.PI/5;
      jewel(c,x+r*.56*Math.sin(a),y+r*.56*Math.cos(a),z,.43*r,.46*r,.015,7);
    }
    jewel(gold,x,y,z+.016,.35*r,.35*r,.011,7);
  }
  function stroke(c,x,y,X,Y,z,w,Z=z) {
    const a=Math.atan2(Y-y,X-x), dx=-Math.sin(a)*w,dy=Math.cos(a)*w;
    face(c,[x-dx,y-dy,z],[X-dx,Y-dy,Z],[X+dx,Y+dy,Z],[x+dx,y+dy,z]);
  }
  joint('body',0,0,0);
  loft(robe,12,[.25,.27,.194],[.33,.276,.195],[.565,.20,.143],[.777,.255,.174],[.86,.203,.13]);
  loft(trim,12,[.239,.272,.196],[.30,.28,.20]);
  loft(gold,12,[.297,.281,.201],[.312,.28,.201]);
  for(const s of [-1,1]) {
    stroke(trim,.136*s,.847,-.075*s,.557,.165+.009*s,.046,.182+.009*s);
    stroke(silk,.124*s,.85,-.087*s,.56,.171+.009*s,.021,.188+.009*s);
  }
  loft(sash,12,[.502,.23,.165],[.59,.217,.159]);
  bead(gold,0,.548,.173,.06,.049,.023,6);
  jewel(accent,0,.548,.196,.035,.032,.015,6);
  stroke(sash,.109,.54,.15,.347,.157,.032,.178);
  bead(gold,.15,.365,.182,.038,.039,.017,6);
  jewel(accent,.15,.365,.20,.021,.025);
  for(let i=-1;i<=1;i++) stroke(sash,.15,.34,.15+i*.026,.277,.181,.009,.177);
  for(const s of [-1,1]) {
    // Tapered folds follow the skirt from waist to hem.
    const fold=[[.056,.511,.164],[.061,.319,.19],[.098,.319,.182]];
    if(s<0) fold.reverse();
    face(trim,...fold.map(([x,y,z])=>[s*x,y,z]));
    jewel(gold,s*.066,.27,.196,.025,.019);
    stroke(gold,s*.08,.586,s*.153,.578,.157,.006,.118);
    const side=s===-1?'left':'right';
    joint(side+'Leg',s*.116,.377,0);
    const x=.116*s;
    loft(trim,8,[.079,.075,.079,x],[.18,.085,.09,x],[.39,.106,.12,x]);
    loft(silk,8,[0,.101,.142,x,.031],[.03,.106,.147,x,.031]);
    loft(ink,8,[.026,.106,.148,x,.032],[.087,.104,.141,x,.038],[.131,.086,.094,x,.012]);
    joint(side+'Arm',s*.228,.777,0);
    loft(robe,10,[.424,.135,.141,s*.301,.061],[.56,.13,.135,s*.295,.022],[.75,.115,.115,s*.246],[.824,.068,.08,s*.225]);
    loft(trim,10,[.392,.136,.14,s*.302,.071],[.452,.14,.145,s*.301,.059]);
    loft(gold,10,[.448,.141,.146,s*.301,.059],[.464,.139,.145,s*.300,.056]);
    bead(skin,s*.304,.369,.097,.082,.092,.089);
    bead(skin,s*.253,.379,.163,.035,.045,.035,5);
    jewel(accent,s*.302,.424,.214,.034,.022);
    stroke(trim,s*.244,.664,s*.283,.484,.122,.009,.201);
    stroke(trim,s*.334,.599,s*.30,.484,.15,.007,.201);
  }
  part=cast.body; head=true;
  loft(skin,16,[-.356,.124,.139,0,.043],[-.293,.271,.247,0,.033],[-.167,.372,.338],[-.018,.398,.365],[.132,.38,.345],[.268,.302,.276],[.334,.17,.16]);
  // Back hair mass, swept hairline, temples and ear ornaments.
  bead(hair,0,-.014,-.139,.394,.357,.301,12);
  loft(hair,16,[.145,.389,.356],[.21,.373,.347],[.316,.303,.285],[.377,.199,.19],[.4,.082,.085]);
  const brow=doc?'a37657':elder?'55424a':hair;
  const gloss=doc?'fffbec':elder?'a4aec5':lady||plum?'70516b':'79504a';
  bead('f39b70',0,-.092,.357,.029,.022,.022,6);
  for(const s of [-1,1]) {
    bead(skin,.384*s,-.089,.005,.065,.081,.056,6);
    bead('ef906f',.401*s,-.085,.051,.028,.043,.014,6);
    if(lady||plum) {
      bead(gold,.401*s,-.172,.05,.026,.042,.024,5);
      jewel(plum?jade:silk,.401*s,-.214,.061,.025,.038,.019,6);
    }
    loft(hair,8,[-.145,.023,.029,s*.348,.149],[.04,.073,.111,s*.339,.126],[.205,.088,.131,s*.299,.102]);
    loft(hair,8,[lady||kid?.048:.101,.018,.026,s*.234,.273],[.18,.129,.093,s*.18,.252],[.284,.112,.082,s*.112,.223]);
    jewel(lady||plum?'f78280':'f49476',s*.226,-.106,.297,.06,.028,.02,10);
    stroke(gloss,s*.129,.247,s*.217,.167,.322,.009,.35);
    stroke(gloss,s*.217,.167,s*.235,.125,.35,.007,.326);
    stroke(gloss,s*.323,.083,s*.357,-.057,.238,.008,.208);
    const x=s*.143;
    if(tired||elder) {
      stroke(ink,s*.087,-.044,x,tired?-.068:-.028,.367,.013,.356);
      stroke(ink,x,tired?-.068:-.028,s*.208,-.049,.356,.013,.324);
      if(tired) stroke('ba7155',s*.135,-.099,s*.188,-.086,.342,.006,.321);
      if(elder) {
        for(let i=0;i<12;i++) {
          const a=i*Math.PI/6,b=a+Math.PI/6;
          stroke(gold,x+.089*Math.cos(a),-.049+.075*Math.sin(a),x+.089*Math.cos(b),-.049+.075*Math.sin(b),.379-s*.025*Math.cos(a),.007,.379-s*.025*Math.cos(b));
        }
        stroke(gold,0,-.042,s*.057,-.052,.389,.008,.403);
        stroke(gold,s*.23,-.048,s*.387,-.036,.354,.008,.057);
      }
    } else {
      bead(ink,x,-.038,.344,.043,.063,.031,8);
      jewel('fffdf1',x-.01,-.014,.377,.015,.017,.005,7);
      jewel(plum?'ca8eae':'ce8754',x+.007,-.069,.373,.021,.012,.004,7);
      if(plum||lady) stroke(ink,s*.166,-.015,s*.202,.007,.362,.009,.331);
      if(picker||kid) for(let i=0;i<3;i++) jewel('ac5f42',s*(.205+.021*i),-.107+.012*(i%2),.319,.006,.006,.003,5);
    }
    stroke(brow,s*.083,lady||tired?.097:.069,s*.203,lady||tired?.048:.081,.369,doc?.024:.014,.313);
    if(doc||elder) loft(hair,7,[-.188,.014,.011,.131*s,.336],[-.145,.064,.026,.079*s,.354],[-.117,.042,.029,.047*s,.358]);
    if(doc||kid||tired||plum||picker) stroke('883c37',0,tired?-.15:-.174,s*(plum?.039:.057),tired?-.18:plum?-.164:-.142,.349,.011,.346);
    if(doc||elder) stroke(gloss,s*.055,-.237,s*.02,-.37,.353,.008,.279);
  }
  if(lady||elder) bead('8e3b42',0,-.164,.342,.039,.031,.018,6);
  if(doc||elder) loft(hair,9,[-.414,.022,.025,0,.222],[-.333,.081,.053,0,.251],[-.212,.109,.042,0,.313]);
  if(doc) {
    loft(trim,12,[.273,.302,.302],[.341,.292,.284],[.429,.202,.198],[.46,.099,.098]);
    loft('26374a',12,[.27,.316,.309],[.324,.308,.301]);
    loft(gold,12,[.322,.309,.303],[.337,.302,.299]);
    bead(gold,0,.304,.311,.059,.057,.022);
    bead(jade,0,.307,.332,.036,.035,.016,6);
    bead('dc4934',0,.469,0,.05,.034,.051,6);
    for(const s of [-1,1]) stroke(gold,s*.09,.34,s*.024,.458,.289,.009,.107);
  } else if(plum) {
    bead(hair,-.063,.395,-.112,.209,.142,.174,10);
    loft(sash,10,[.361,.214,.18,-.063,-.112],[.404,.215,.179,-.063,-.112]);
    stroke(gold,-.19,.264,.396,.411,.203,.014,.112);
    bead(jade,.401,.414,.112,.04,.04,.039,6);
    blossom(.253,.272,.255,.115,'fa638a');
    blossom(.347,.205,.232,.061,silk);
    stroke(gold,.389,.19,.418,.01,.23,.007,.15);
    jewel(jade,.418,-.005,.15,.029,.052,.021,6);
    jewel('d3314b',0,.084,.36,.018,.03);
  } else if(picker) {
    loft('e1a04a',20,[.186,.471,.45],[.222,.471,.45],[.404,.165,.158],[.448,.054,.051]);
    loft('89472c',20,[.179,.474,.453],[.208,.474,.453]);
    loft(sash,16,[.369,.236,.225],[.399,.18,.173]);
    for(const s of [-1,1]) {
      stroke(trim,s*.404,.182,s*.362,-.137,.161,.012,.19);
      stroke(trim,s*.362,-.137,s*.082,-.332,.19,.012,.251);
    }
    for(let i=0;i<12;i++) {
      const p=(y,r,t)=>[r*Math.sin(t),y,.956*r*Math.cos(t)],a=i*Math.PI/6;
      face('ffcf6c',p(.223,.473,a-.021),p(.223,.473,a+.021),p(.365,.24,a));
    }
  } else if(kid||lady) {
    for(const s of [-1,1]) {
      bead(hair,s*.287,.288,-.108,.157,.149,.149,8);
      bead(sash,s*.299,.301,.025,.079,.069,.043,6);
      if(lady) blossom(s*.299,.308,.078,.064,silk);
      else {
        jewel(gold,s*.299,.308,.071,.04,.038,.017,6);
        stroke(sash,s*.34,.30,s*.443,.197,.045,.025,.044);
      }
    }
    if(kid) loft(hair,7,[.042,.014,.019,.03,.355],[.158,.085,.045,0,.333],[.277,.066,.059,-.056,.262]);
  } else if(tired) {
    loft(trim,14,[.154,.398,.365],[.24,.366,.34]);
    loft('da874c',14,[.157,.402,.369],[.176,.395,.364]);
    bead(trim,-.366,.186,.119,.078,.063,.068,7);
    stroke(trim,-.376,.173,-.449,.023,.144,.033,.102);
    jewel('86deef',.28,.004,.286,.031,.06,.026,6);
    bead(hair,0,.385,-.132,.152,.115,.14,10);
    loft(sash,10,[.345,.162,.143,0,-.132],[.386,.165,.15,0,-.132]);
  } else {
    loft('344465',12,[.181,.398,.363],[.305,.337,.307],[.393,.217,.192],[.406,.13,.125]);
    loft(trim,12,[.178,.405,.373],[.239,.383,.36]);
    bead(gold,0,.21,.367,.044,.041,.016,6);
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
  console.log(name,{height,width,tris});
  assert(tris<3000 && round(Math.min(...ys))===0 && height<1.85 && height>1.44 && width<.98);
}
const dir=path.join(__dirname,'../assets/resources/hall');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'cast.json'),JSON.stringify(result));
