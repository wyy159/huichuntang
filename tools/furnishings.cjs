'use strict';

module.exports = function furnishings({box,tri,quad,tau,shade,rand,turn,slab,tone,pipe,panel}){
 const {sin,cos}=Math;
 const walnut=0x653331,oak=0xaa5435,honey=0xe99853,ebony=0x41272b;
 const brass=0xeab465,gilt=0xffdf91,ivory=0xffedbf,jade=0x347d72;
 function jars(x,y,z,r,glaze){
  const lid=glaze===ivory?0x397169:0x993c29;
  const rows=[[0,.64],[.13,.69,walnut],[.18,.77,glaze],[.37,.87,glaze],[1.1,1,glaze],
   [1.43,.95,glaze],[1.65,.74,glaze],[1.69,.67,brass],[1.82,.67,lid],
   [1.87,.78,brass],[2.01,.72,lid],[2.09,.34,lid],[2.1,.15,walnut],[2.22,.20,brass],[2.27,.11,brass]];
  turn(x,y,z,rows.map(([h,w,t])=>[r*h,r*w,t]),12,1,.23);
  const mark=glaze===ivory?0xac3829:ivory;
  panel(x,y+r,z+r,.79*r,.94*r,mark);
  panel(x,y+r,z+r+.004,.17*r,.6*r,glaze===ivory?brass:walnut);
 }
 function cabinet(){
  const x0=-4,z0=-3.5;
  shade(-3.94,-3.27,3.69,1.86,.49);
  shade(-4,-2.94,3.28,.44,.44);
  box(x0,1.14,z0,3.06,2.12,.94,ebony);
  slab(x0,0,z0,3.19,1.094,[[0,.04],[.067,.014,walnut],[.12,.014,oak],[.14,.025,brass],[.175,.061,walnut]]);
  slab(x0,2.125,z0,3.31,1.19,[[0,.115],[.052,.093,walnut],[.073,.092,brass],[.115,.044,oak],
    [.146,0,walnut],[.19,0,oak],[.209,.024,honey],[.217,.052,0xb66840]],.09);
  for(const s of [-1,1]){
   const x=x0+s*1.496;
   box(x,1.16,-3.482,.12,2.016,1.008,oak);
   panel(x,1.15,-2.975,.073,1.96,0x813d2d,0xb16135);
   for(const y of [.24,2.05]){
    box(x,y,-2.969,.12,.128,.045,brass);
    panel(x,y,-2.943,.04,.038,walnut);
   }
  }
  // A shallow chamfer around every drawer catches light from the left.
  for(let j=0;j<5;j++)for(let i=0;i<7;i++){
   const x=x0+(i-3)*.41,y=.363+j*.393;
   const open=(i===1&&j===3)||(i===5&&j===1);
   const z=open?-2.855:-2.965;
   const t=tone(0xb26139,.935+.134*rand());
   if(open)box(x,y,z-.104,.364,.33,.168,walnut);
   const corners=(w,h,d)=>[[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>[x+u,y+v,d]);
   const back=corners(.195,.184,z-.04),face=corners(.17,.157,z);
   const base=[.59,.76,1.22,1.04];
   for(let k=0;k<4;k++){
    const b=(k+1)%4,v=tone(t,base[k]);
    quad(back[k],back[b],face[b],face[k],[v,v,v,v]);
   }
   panel(x,y,z,.34,.314,tone(t,.79),tone(t,1.045));
   panel(x,y+.059,z+.003,.263,.132,walnut);
   panel(x,y+.06,z+.006,.235,.106,0xe3b774,ivory);
   for(let k=-1;k<=1;k++)panel(x+.058*k,y+.06,z+.009,.026,.037+.033*rand(),walnut);
   // Inset escutcheon and a hanging bow pull.
   panel(x,y-.053,z+.006,.117,.065,ebony);
   const bow=[[x-.058,y-.041,z+.02],[x-.051,y-.092,z+.05],[x,y-.107,z+.058],
     [x+.051,y-.092,z+.05],[x+.058,y-.041,z+.02]];
   pipe(bow,.0155,brass,5);
   panel(x,y-.045,z+.022,.067,.038,gilt);
  }
  for(const [x,r,z,c] of [[-5.305,.165,-3.45,jade],[-4.947,.126,-3.29,ivory],[-4.52,.168,-3.56,0xb95838],
   [-4.1,.185,-3.49,ivory],[-3.54,.153,-3.42,jade],[-3.056,.176,-3.53,ivory],[-2.685,.121,-3.32,jade]]){
   jars(x,2.342,z,r,c);
  }
 }
 function hearth(){
  // The stove mouth is kept clear of the animated coals at z = -2.575.
  const x=3.8,z=-3.3,iron=0x353538,clay=0x9d4532,celadon=0x296c67;
  shade(3.86,-3.24,2.02,1.92,.54);
  shade(3.8,-2.63,1.68,.54,.37);
  shade(4.97,-3.18,1.05,1,.39);
  slab(x,0,z,1.64,1.447,[[0,.05],[.052,.006,0x4a4a46],[.134,0,0x74807c],[.172,.047,0xa4a58e]],.215,4);
  slab(x,.153,z,1.49,1.291,[[0,.05],[.06,0,walnut],[.105,.012,0xda7645],
   [.46,.055,clay],[.506,.05,0xce6737],[.538,.037,brass],[.579,0,walnut]],.29,5);
  slab(x,.716,z,1.62,1.395,[[0,.054],[.03,.002,iron],[.09,0,0x51635f],[.124,.034,0x879183]],.31,5);
  const arch=[[x-.39,.184,-2.6]];
  for(let i=0;i<=14;i++)arch.push([x-.39*cos(i*tau/28),.36+.286*sin(i*tau/28),-2.6]);
  arch.push([x+.39,.184,-2.6]);
  for(let i=1;i<arch.length;i++)tri([x,.184,-2.6],arch[i-1],arch[i],[0x813322,iron,ebony]);
  pipe(arch,.056,0x532f2a,8);
  pipe(arch.map(([u,v,w])=>[u,v,w+.039]),.022,0xd1894d);
  for(let i=-2;i<=2;i++){
   turn(x+i*.129,.194,-2.579,[[0,.071],[.047,.081,0x9e3624],[.091,.058,0xe35a23],[.105,.03,0xffb74e]],7,.59,.01);
  }
  for(const s of [-1,1]){
   const u=x+s*.548;
   panel(u,.443,-2.674,.077,.159,walnut);
   panel(u,.444,-2.665,.036,.11,brass);
   pipe([[x+s*.49,1.14,z],[x+s*.695,1.2,z],[x+s*.793,1.346,z],[x+s*.772,1.431,z],
    [x+s*.694,1.456,z],[x+s*.492,1.392,z]],.052,0xb6793f,8,1.28);
   pipe([[x+s*.767,1.425,z],[x+s*.689,1.452,z],[x+s*.595,1.423,z]],.064,walnut,8,1.22);
  }
  turn(x,.838,z,[[0,.63],[.034,.635,iron],[.065,.537,0x644537],[.094,.443,brass]],26,1,.03);
  // Glazed belly and a distinct lip, lid and finial.
  turn(x,.89,z,[[0,.347],[.047,.425,iron],[.13,.519,0x204441],[.225,.577,celadon],
    [.34,.596,celadon],[.384,.588,brass],[.483,.559,celadon],[.543,.504,celadon],
    [.566,.507,ebony],[.581,.565,brass],[.618,.576,0xeac178],[.63,.537,iron],
    [.677,.482,0x25564e],[.764,.317,celadon],[.789,.196,celadon],[.805,.135,brass],
    [.831,.09,walnut],[.876,.117,0xd6904b],[.906,.083,gilt],[.916,.029,brass]],32,1,.245);
  // A small raised plum-blossom motif below the rim.
  for(let i=0;i<5;i++){
   const a=tau*i/5;
   turn(x+.066*sin(a),1.16+.066*cos(a),z+.594,[[0,.019],[.034,.044,brass],[.075,.013,gilt]],7,.48);
  }
  turn(x,1.16,z+.609,[[0,.02],[.031,.033,clay],[.058,.018,clay]],7,.45);
 }
 function seat(x){
  const z=1.5;
  shade(x+.045,z+.09,1.55,1.14,.355);
  shade(x+.12,z-.32,1.37,.55,.19);
  for(const s of [-1,1]){
   const u=x+s*.46;
   for(const v of [1.245,1.765]){
    shade(u,v,.35,.31,.48);
    turn(u,0,v,[[0,.062],[.048,.072,walnut],[.072,.071,brass],[.121,.05,oak],
     [.261,.054,walnut],[.294,.077,oak],[.354,.074,oak]],8,1,.055);
   }
   box(u,.165,z,.058,.055,.491,walnut);
   turn(u,.381,1.227,[[0,.058],[.39,.048,walnut],[.515,.064,oak],[.548,.069,brass]],10);
   pipe([[x+s*.283,.408,1.239],[x+s*.25,.601,1.223],[x+s*.304,.825,1.219]],.025,oak);
  }
  slab(x,.26,z,1.176,.712,[[0,.13],[.038,.078,walnut],[.079,.055,oak],[.102,.012,walnut],
    [.12,.009,brass],[.152,0,oak],[.18,.018,0xb76739]],.099,3);
  slab(x,.434,1.552,.975,.524,[[0,.031],[.02,0,0x265750],[.033,0,0xd6c381],[.058,.025,0x579e83],[.069,.07,0x6ab298]],.102,3);
  // S-curved splat, bowed top rail and a jade medallion.
  pipe([[x,.423,1.23,.91],[x,.602,1.183,.54],[x,.72,1.168,.68],[x,.868,1.187,1.1]],.154,oak,10,.29);
  const crest=[];
  for(let i=-8;i<=8;i++){
   const t=i/8;
   crest.push([x+.594*t,.925-.047*t*t+.087*t**6,1.176+.085*t*t,1-.3*t**8]);
  }
  pipe(crest,.088,oak,10,.85);
  pipe(crest.map(([a,b,c,f])=>[a,b+.067*f,c+.016,f]),.022,honey,7,1.5);
  for(const p of [crest[0],crest.at(-1)])turn(p[0],p[1]-.064,p[2],[[0,.04],[.062,.069,brass],[.124,.042,brass]],8);
  turn(x,.715,1.238,[[0,.055],[.048,.11,walnut],[.131,.124,brass],[.211,.078,brass],[.224,.047,gilt]],12,.4);
  turn(x,.753,1.27,[[0,.037],[.05,.077,jade],[.12,.067,0x58b498],[.148,.032,0x94d0a5]],10,.45);
 }
 cabinet();
 hearth();
 for(const x of [1.5,3.2,4.9])seat(x);
};
