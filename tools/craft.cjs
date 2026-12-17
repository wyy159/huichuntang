// Small mouldings are coloured per vertex so a whole room still shares one material.
module.exports = function craft({tri,quad,tau}){
 const {sin,cos,max,min,round}=Math;
 function tone(c,f,shine=0){
  const channel=(q,k)=>max(0,min(255,round(q*f+shine*k)));
  return (channel(c>>16,1)<<16)+(channel((c>>8)&255,.87)<<8)+channel(c&255,.66);
 }
 // Revolved profiles: height, radius, glaze, optional brightness and centre x offset.
 function turn(x,y,z,rows,N=16,depth=1,gloss=.1){
  const rings=rows.map(([h,r,,,dx=0])=>Array.from({length:N},(_,i)=>{
   const a=tau*i/N;
   return [x+dx+r*sin(a),y+h,z+r*depth*cos(a)];
  }));
  function colour(i,j,c,f){
   const [h,r]=rows[max(0,j-1)], [H,R]=rows[min(rows.length-1,j+1)];
   const a=tau*i/N, slope=Math.atan2(r-R,H-h), nx=cos(slope)*sin(a),ny=sin(slope),nz=cos(slope)*cos(a);
   const sun=-.44*nx+.79*ny+.43*nz;
   const shine=gloss*(max(0,-.32*nx+.64*ny+.696*nz)**16+.34*max(0,.75*nx+.57*ny+.331*nz)**22);
   return tone(c,(.856+.13*ny+.185*sun)*f,255*shine);
  }
  for(let j=1;j<rows.length;j++){
   const lo=rings[j-1],hi=rings[j],c=rows[j][2],f=rows[j][3]??1,colors=(i,k)=>colour(i,k,c,f);
   for(let i=0;i<N;i++){
    const b=(i+1)%N;
    quad(lo[i],lo[b],hi[b],hi[i],[colors(i,j-1),colors(b,j-1),colors(b,j),colors(i,j)]);
   }
  }
  const last=rings.at(-1),[h,,,f=1,dx=0]=rows.at(-1);
  const t=tone(rows.at(-1)[2],1.115*f);
  for(let i=0;i<N;i++)tri([x+dx,y+h,z],last[i],last[(i+1)%N],[t,t,t]);
 }
 // Rounded rectangular horizontal sections, with individual finishes per layer.
 function slab(x,y,z,w,d,rows,r=.055,n=2){
  let prev;
  for(const [height,inset,t,k=1] of rows){
   const loop=[],colors=[];
   const radius=max(.002,min(r-inset,w/2-inset-.001,d/2-inset-.001));
   for(const [s,b,angle] of [[1,1,0],[1,-1,1],[-1,-1,2],[-1,1,3]]){
    for(let i=0;i<=n;i++){
     const a=(angle+i/n)*tau/4;
     loop.push([x+s*(w/2-inset-radius)+radius*sin(a),y+height,z+b*(d/2-inset-radius)+radius*cos(a)]);
     colors.push(tone(t,k*(.84-.105*sin(a)+.08*cos(a))));
    }
   }
   if(prev)for(let i=0;i<loop.length;i++){
    const b=(i+1)%loop.length;
    quad(prev[i],prev[b],loop[b],loop[i],[colors[i],colors[b],colors[b],colors[i]]);
   }
   prev=loop;
  }
  const [h,,c,k=1]=rows.at(-1),t=tone(c,k*1.03);
  for(let i=0;i<prev.length;i++)tri([x,y+h,z],prev[i],prev[(i+1)%prev.length],[t,t,t]);
 }
 // A round or flattened section swept in the facade plane.
 function pipe(path,r,c,N=7,depth=1){
  let prev,base;
  for(let j=0;j<path.length;j++){
   const p=path[max(0,j-1)],q=path[min(path.length-1,j+1)],a=Math.atan2(q[1]-p[1],q[0]-p[0]);
   const [x,y,z,f=1]=path[j],ring=[],colors=[];
   for(let i=0;i<N;i++){
    const u=tau*i/N,nx=-sin(a)*sin(u),ny=cos(a)*sin(u),nz=cos(u);
    ring.push([x+nx*r*f,y+ny*r*f,z+nz*r*f*depth]);
    colors.push(tone(c,.83-.135*nx+.255*ny+.121*nz,24*max(0,.68*ny+.69*nz-.245*nx)**10));
   }
   if(prev)for(let i=0;i<N;i++){
    const b=(i+1)%N;
    quad(prev[i],prev[b],ring[b],ring[i],[base[i],base[b],colors[b],colors[i]]);
   }
   prev=ring;base=colors;
  }
 }
 function panel(x,y,z,w,h,c,top=c){
  quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],[c,c,top,top]);
 }
 return {tone,turn,slab,pipe,panel};
};
