// Transparent painted sign for the opening view.
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas'),fs=require('node:fs'),path=require('node:path');
GlobalFonts.registerFromPath('C:/Windows/Fonts/simkai.ttf','Brush');
const canvas=createCanvas(1056,524),p=canvas.getContext('2d');
p.scale(2,2);
const honey='#f2c978',dark='#43292a',wood='#8a412f',gold='#dd994f';
function rect(x,y,w,h,r,c){p.fillStyle=c;p.beginPath();p.roundRect(x,y,w,h,r);p.fill()}
function line(c,w,...points){p.beginPath();p.strokeStyle=c;p.lineWidth=w;points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.stroke()}
function dot(x,y,r,c){p.beginPath();p.arc(x,y,r,0,2*Math.PI);p.fillStyle=c;p.fill()}
function write(t,x,y,size,c){p.textAlign='center';p.textBaseline='middle';p.font=size+'px Brush';p.fillStyle=c;p.fillText(t,x,y)}
for(const x of [104,424]){
 rect(x-4,-3,8,77,3,dark);rect(x-1,-3,3,77,1,gold);
 for(let y=7;y<55;y+=9)line('#b07840',2,[x-3,y],[x+3,y+4]);
}
for(const x of [43,485]){
 rect(x-2,167,4,63,1,wood);dot(x,212,8,dark);dot(x,211,6,honey);
 for(let j=-4;j<=4;j++)line(j%3?'#b43c28':'#df6432',2.6,[x+j,218],[x+j*2,245-Math.abs(j)]);
 rect(x-6,217,12,6,2,gold);
}
for(const [x,y,w,h,r,c] of [[13,49,502,142,13,dark],[16,46,496,138,9,wood],[24,52,480,124,9,'#552b22'],[29,57,470,114,5,'#cb8846'],[32,60,464,108,4,'#12332d'],[37,65,454,98,3,'#204b41']])rect(x,y,w,h,r,c);
for(let j=0;j<36;j++){
 const u=39+(Math.sin(j*41)+1)*100;
 line('#c3d5920a',1.25,[u,66+j*2.66],[u+122,68+j*2.66],[u+224,66+j*2.66]);
}
for(const y of [48,181]){
 rect(5,y-6,518,13,6,dark);rect(6,y-5,516,9,5,'#aa5833');rect(8,y-4,512,2,1,'#e2a565');
 for(const x of [23,505])rect(x-6,y-5,12,11,2,honey);
}
for(const s of [-1,1]){
 p.save();p.translate(264,114);p.scale(s,1);
 for(const b of [-1,1]){
  line(gold,2,[154,39*b],[207,39*b],[207,25*b],[192,25*b],[192,32*b],[221,32*b],[221,10*b]);
 }
 dot(207,0,5,gold);dot(206,-1,2,honey);
 p.restore();
}
for(const [i,t] of [...'回春堂'].entries()){
 const x=145+i*98;
 write(t,x+2,121,91,'#0c2621');
 p.lineWidth=1.55;p.strokeStyle='#fff2c0';write(t,x,116,91,'#fff2c0');p.strokeText(t,x,116);
}
rect(405,102,28,45,4,'#c74729');
write('杏',419,114,19,'#fff1c7');write('林',419,134,19,'#fff1c7');
fs.writeFileSync(path.resolve(__dirname,'../../assets/resources/icons/shop.png'),canvas.toBuffer('image/png'));
