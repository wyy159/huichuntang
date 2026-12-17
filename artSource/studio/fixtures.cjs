// Furniture export for the fixed orthographic view. Geometry from Spring.blend
// is split BEFORE rasterisation, so moving a prop exposes real floor and walls.
const {createCanvas}=require('@napi-rs/canvas');

// World pivots of the original sets in hall.py. Local +z faces the street,
// and each successive quarter-turn maps (x,z) to (-z,x).
const origins={
    stove:   [ 3.8,   0,     -3.3],
    desk:    [-3,     0,      0],
    cabinet: [-4,     0,     -3.475],
    seating: [ 3.2,   0,      1.5],
    plant:   [-6.182, .006,  -3.438],
};

function partition(data){
    // The old export does not include collection names. The first four
    // collections precede the plaster back wall. The rugs share a collection
    // but belong to different workstations. dispensary.cjs appends its brass
    // scale, paper, herbs and parcels AFTER the original scene records.
    const wall=data.findIndex(([paint])=>paint==='f8e7c3');
    const plants=data.flatMap(([paint],i)=>paint==='668c88m'?[i]:[]);
    if(wall<1 || plants.length!==2 || plants[0]<=wall)
        throw Error('Spring.blend 的分组或材质已改变，请更新活动家具的拆分范围');
    const shell=[], items={stove:[],desk:[],cabinet:[],seating:[],plant:[]};
    const onWorktop=p=>p.every((v,i)=>i%3===0 ? v>=-4.4 && v<=-1.65 :
        i%3===1 ? v>=.9 && v<=1.7 : Math.abs(v)<=.65);
    data.forEach((record,i)=>{
        const p=record[1];
        if(i<wall){
            const group=p[0]<0 ? (p[2]<-2?'cabinet':'desk') : (p[2]<-2?'stove':'seating');
            items[group].push(record);
        }else if(onWorktop(p)){
            items.desk.push(record);
        }else{
            shell.push(record);
            // The pair of potted orchids stays by the wall. Reuse one as a
            // freestanding decoration, including all its leaves and blooms.
            if(i>=plants[0] && i<plants[1])items.plant.push(record);
        }
    });
    return {shell,items};
}

function localMesh(records,[ox,oy,oz],turn){
    const c=[1,0,-1,0][turn],s=[0,1,0,-1][turn];
    return records.map(([paint,p,indices,str])=>{
        const local=[];
        for(let i=0;i<p.length;i+=3){
            const x=p[i]-ox,z=p[i+2]-oz;
            local.push(c*x-s*z,p[i+1]-oy,s*x+c*z);
        }
        return [paint,local,indices,str];
    });
}

// Extend the closest edge colours outside the mesh silhouette. This padding
// prevents black seams on thin chair legs and leaves during linear filtering.
function padEdges({width:w,height:h,data:p}){
    const stride=w*4;
    for(let band=255;band>251;band--){
        for(let row=1;row<h-1;row++)for(let col=1;col<w-1;col++){
            const k=row*stride+4*col;
            if(p[k+3])continue;
            const q=p[k-4+3]===band?k-4:p[k+4+3]===band?k+4:
                p[k-stride+3]===band?k-stride:p[k+stride+3]===band?k+stride:-1;
            if(q<0)continue;
            p[k]=p[q];p[k+1]=p[q+1];p[k+2]=p[q+2];p[k+3]=band-1;
        }
    }
    for(let i=3;i<p.length;i+=4)if(p[i])p[i]=255;
}

function tile(records,key,turn,bake){
    // A little more resolution than the hall (130 px/m), for close placement.
    const density=176;
    const {canvas,batches,axes:m}=bake(localMesh(records,origins[key],turn),7,7,density,turn);
    if(batches.length!==1 || !batches[0].i.length)throw Error('家具网格为空或超出单批顶点上限 '+key);
    const mesh=batches[0],p=mesh.p,uv=mesh.uv=[];
    let u0=Infinity,v0=Infinity,u1=-Infinity,v1=-Infinity;
    for(let j=0;j<p.length;j+=3){
        const x=p[j]/10000,y=p[j+1]/10000,z=p[j+2]/10000;
        const u=canvas.width*.5+density*(x*m[0]+y*m[1]+z*m[2]);
        const v=canvas.height*.5-density*(x*m[4]+y*m[5]+z*m[6]);
        uv.push(u,v);
        u0=Math.min(u0,u);v0=Math.min(v0,v);u1=Math.max(u1,u);v1=Math.max(v1,v);
    }
    const left=Math.floor(u0)-6,top=Math.floor(v0)-6;
    const w=Math.ceil(u1)+6-left,h=Math.ceil(v1)+6-top;
    if(left<0||top<0||left+w>canvas.width||top+h>canvas.height)
        throw Error('家具超出离线相机范围 '+key);
    const pixels=canvas.getContext('2d').getImageData(left,top,w,h);
    padEdges(pixels);
    return {mesh,pixels,left,top,w,h};
}

function buildAtlas(items,bake){
    // Keep the four orientations of a set together. Crop to projected vertex
    // bounds rather than world AABBs to leave room for the rugs and flowers.
    const tiles=[],fixtures={};
    let width=0,height=0;
    for(const [key,records] of Object.entries(items)){
        let x=0,rowHeight=0;
        fixtures[key]=[];
        for(let turn=0;turn<4;turn++){
            const t=tile(records,key,turn,bake);
            tiles.push({...t,x,y:height});
            fixtures[key].push(t.mesh);
            x+=t.w;rowHeight=Math.max(rowHeight,t.h);
        }
        width=Math.max(width,x);
        height+=rowHeight;
    }
    const aligned=n=>Math.ceil(n/4)*4;
    width=aligned(width);height=aligned(height);
    if(width>4096||height>4096)throw Error('家具图集大于 4096，请降低烘焙密度');
    const atlas=createCanvas(width,height),context=atlas.getContext('2d');
    const quantize=t=>Math.round(t*1e7)/1e7;
    for(const {mesh:{uv},pixels,left,top,x,y} of tiles){
        context.putImageData(pixels,x,y);
        for(let k=0;k<uv.length;k+=2){
            uv[k]=quantize((uv[k]-left+x)/width);
            uv[k+1]=quantize((uv[k+1]-top+y)/height);
        }
    }
    return {atlas,fixtures};
}

module.exports={partition,buildAtlas};
