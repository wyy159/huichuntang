import {EffectAsset, Material, Mesh, MeshRenderer, Node, Texture2D, Vec4, utils} from 'cc';
import {Kind, Layout, Piece, names} from './Routes';

type Packet={p:number[],i:number[],uv:number[]};
type Atlas=Record<Kind,Packet[]>;
type MeshMaker=(parent:Node,data:any,name:string,material:Material)=>Node;
type Shape={positions:number[],indices:number[],colors:number[]};
function geometry():Shape{return {positions:[],indices:[],colors:[]}}
function quad(g:Shape,x:number,z:number,w:number,d:number,color:number[],height:number){
    const k=g.positions.length/3;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        g.positions.push(x+u*w,height,z+v*d);
        g.colors.push(...color);
    }
    g.indices.push(k,k+1,k+2,k,k+2,k+3);
}

// 在地面画线，家具和墙会挡住后方的线条。每个大格可以再细分为四格。
function floorGrid(fine:boolean){
    const g=geometry();
    quad(g,-6.75,-4,13.5,8,[.05,.21,.17,.13],.016);
    for(const axis of [0,1]){
        const edge=axis?16:27;
        for(let i=-edge;i<=edge;i++){
            if(!fine && i%2 && Math.abs(i)!==edge)continue;
            const major=i%4===0||Math.abs(i)===edge;
            const width=major?.035:i%2===0?.024:.015;
            const color=major?[.30,.145,.065,.52]:[.31,.155,.08,i%2?.22:.32];
            const at=i*.25-width/2;
            if(axis)quad(g,-6.75,at,13.5,width,color,.019);
            else quad(g,at,-4,width,8,color,.019);
        }
    }
    for(let i=-6;i<=6;i++)for(let j=-4;j<=4;j++)
        quad(g,i-.038,j-.038,.076,.076,[1,.86,.55,.88],.021);
    return g;
}

// A feathered contact patch for each set of legs. The rug itself is just above the floor.
function contact(kind:Kind){
    const g=geometry();
    const oval=(x:number,z:number,w:number,d:number,alpha:number,box=false)=>{
        const base=g.positions.length/3;
        const count=24;
        g.positions.push(x,.014,z);
        g.colors.push(.19,.065,.027,alpha);
        for(const [scale,a] of [[.69,.98],[.89,.63],[1.08,0]]){
            const start=g.positions.length/3;
            for(let j=0;j<count;j++){
                const angle=j*2*Math.PI/count;
                const shape=(v:number)=>box?Math.sign(v)*Math.pow(Math.abs(v),.29):v;
                g.positions.push(x+shape(Math.cos(angle))*w*scale,.014,z+shape(Math.sin(angle))*d*scale);
                g.colors.push(.19,.065,.027,a*alpha);
                const u=start+j,v=start+(j+1)%count;
                if(start===base+1)g.indices.push(base,u,v);
                else g.indices.push(u-count,v-count,u,u,v-count,v);
            }
        }
    };
    if(kind==='plant')oval(0,0,.46,.40,.57);
    if(kind==='cabinet')oval(0,-.07,1.90,.75,.53,true);
    if(kind==='stove'){
        oval(0,0,1.01,.84,.52,true);
        for(const x of [-1.25,1.17])oval(x,.07,.51,.46,.33,true);
    }
    if(kind==='desk'){
        oval(0,.02,1.42,.63,.27,true);
        for(const x of [-1.08,1.08])for(const z of [-.406,.406])oval(x,z,.23,.16,.48);
    }
    if(kind==='seating'){
        for(const x of [-1.7,0,1.7])oval(x,.04,.71,.49,.36,true);
        for(const x of [-.85,.85])oval(x,0,.33,.46,.34,true);
    }
    return g;
}

type Model={root:Node,body:MeshRenderer,shadow:Node,turn:number};
export class Furniture {
    private paint=new Material();
    private meshes=new Map<string,Mesh>();
    private models=new Map<string,Model>();
    private grids:Node[]=[];
    constructor(private root:Node,private atlas:Atlas,effect:EffectAsset,texture:Texture2D,
                private make:MeshMaker,private shadowPaint:Material){
        this.paint.initialize({effectAsset:effect});
        this.paint.setProperty('mainTexture',texture);
    }
    light(value:Vec4){this.paint.setProperty('daylight',value)}
    grid(visible:boolean,fine=false){
        const id=Number(fine);
        if(visible&&!this.grids[id])this.grids[id]=this.make(this.root,floorGrid(fine),'铺面方格',this.shadowPaint);
        this.grids.forEach((n,index)=>n.active=visible&&id===index);
    }
    // 四个方向共用一个图集。换向只替换网格，平移仅更新根节点。
    private shape(p:Piece){
        const key=p.kind+p.r;
        let model=this.meshes.get(key);
        if(!model){
            const packet=this.atlas[p.kind][p.r];
            model=utils.createMesh({positions:packet.p.map(n=>n/10000),indices:packet.i,uvs:packet.uv},undefined,{calculateBounds:true});
            this.meshes.set(key,model);
        }
        return model;
    }
    show(layout:Layout){
        for(const [id,item] of this.models)if(!layout.some(p=>p.id===id))item.root.active=false;
        for(const p of layout){
            let item=this.models.get(p.id);
            if(!item){
                const root=new Node(names[p.kind]+' · '+p.id);
                root.layer=this.root.layer;
                this.root.addChild(root);
                const shadow=this.make(root,contact(p.kind),'落地影',this.shadowPaint);
                const body=root.addComponent(MeshRenderer);
                body.mesh=this.shape(p);
                body.setMaterial(this.paint,0);
                item={root,body,shadow,turn:-1};
                this.models.set(p.id,item);
            }
            item.root.active=true;
            item.root.setPosition(p.x,0,p.z);
            if(item.turn!==p.r){
                item.body.mesh=this.shape(p);
                item.shadow.setRotationFromEuler(0,-90*p.r,0);
                item.turn=p.r;
            }
        }
    }
    // 沿正交视线拾取实际可见三角形。高柜顶部、椅背也能直接拖动。
    pick(layout:Layout,x:number,z:number,slopeX:number,slopeZ:number){
        let chosen:Piece|undefined,highest=-1;
        for(const p of layout){
            const a=x-p.x,b=z-p.z;
            const {p:xyz,i}=this.atlas[p.kind][p.r];
            for(let k=0;k<i.length;k+=3){
                const u=i[k]*3,v=i[k+1]*3,w=i[k+2]*3;
                const x0=xyz[u]-slopeX*xyz[u+1],z0=xyz[u+2]-slopeZ*xyz[u+1];
                const ax=xyz[v]-slopeX*xyz[v+1]-x0,az=xyz[v+2]-slopeZ*xyz[v+1]-z0;
                const bx=xyz[w]-slopeX*xyz[w+1]-x0,bz=xyz[w+2]-slopeZ*xyz[w+1]-z0;
                const det=ax*bz-bx*az;
                if(Math.abs(det)<.001)continue;
                const dx=a*10000-x0,dz=b*10000-z0;
                const t=(dx*bz-dz*bx)/det,s=(dz*ax-dx*az)/det;
                if(t<0||s<0||t+s>1)continue;
                const height=(1-t-s)*xyz[u+1]+t*xyz[v+1]+s*xyz[w+1];
                if(height>highest){highest=height;chosen=p}
            }
        }
        return chosen;
    }
    destroy(){
        for(const mesh of this.meshes.values())mesh.destroy();
        this.paint.destroy();
    }
}
