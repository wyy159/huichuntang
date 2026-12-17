import { Node, Layers, Camera, view, Material, JsonAsset, resources, Texture2D, EffectAsset, instantiate } from 'cc';
import { Shape } from './Props';
import { herbs } from './Day';

type Batch = {positions:number[],indices:number[],uvs:number[]};
type Mesh = (parent:Node,data:Batch | Shape['data'],name:string,material?:Material)=>Node;
type Asset = { parts:Record<string,Batch[]>, paint:Material };
export type CabinetArt = { cabinet:Asset, tray:Asset, herbs:Asset, desk:Asset };

export function loadArt(effect:EffectAsset,ready:(art:CabinetArt)=>void,fail:(msg:string)=>void){
    const art={} as CabinetArt;
    let pending=4;
    for(const key of ['cabinet','tray','herbs','desk'] as const){
        resources.load('hall/'+key,JsonAsset,(err,file)=>{
            if(err)return fail(err.message);
            resources.load('hall/'+key+'-paint/texture',Texture2D,(err,texture)=>{
                if(err)return fail(err.message);
                const paint=new Material();
                paint.initialize({effectAsset:effect});
                paint.setProperty('mainTexture',texture);
                art[key]={parts:file.json as Asset['parts'],paint};
                if(!--pending)ready(art);
            });
        });
    }
}

function group(parent:Node,name:string) {
    const n=new Node(name);
    n.layer=Layers.Enum.DEFAULT;
    parent.addChild(n);
    return n;
}

// Stand-off shadows under the chamfered board and tray. The camera looks down -Z.
function paperPropShadows() {
    const {data}=new Shape();
    for(const [x,y,w,h] of [[470,82,144,167],[4,-231,324,86]]) {
        const center=data.positions.length/3;
        data.positions.push(x,y,70);
        data.colors.push(.09,.035,.016,.48);
        for(const [pad,alpha] of [[-4,.48],[2,.32],[8,.08],[14,0]]){
            const a=w+pad,b=h+pad,r=14+pad*.55;
            const start=data.positions.length/3;
            const ring=[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]];
            ring.forEach(([dx,dy],i)=>{
                data.positions.push(x+dx,y+dy,70);
                data.colors.push(.09,.035,.016,alpha);
                const u=start+i,v=start+(i+1)%8;
                if(start===center+1)data.indices.push(center,u,v);
                else data.indices.push(u-8,u,v,v,v-8,u-8);
            });
        }
    }
    return data;
}

const pitch=10*Math.PI/180;
const smooth=(n:number)=>n*n*(3-2*n);
const paperTilt=65;
// 原点在 Blender 的落料位置。按俯视投影后的外廓置中，避免切片、叶、果实各自偏向一侧。
function scoopBounds(parts:Batch[]){
    const a=paperTilt*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for(const {positions:p} of parts){
        for(let k=0;k<p.length;k+=3){
            const x=p[k], y=p[k+1]*c-p[k+2]*s;
            left=Math.min(left,x);right=Math.max(right,x);
            bottom=Math.min(bottom,y);top=Math.max(top,y);
        }
    }
    return {x:(left+right)/2,y:(bottom+top)/2,w:right-left,h:top-bottom};
}

// 同一个柔边阴影网格跟随每份药材，透明边缘透出纸纹。
function contactShadow(){
    const shadow=new Shape();
    const edge=(i:number):[number,number,number]=>[Math.cos(i*Math.PI/10),Math.sin(i*Math.PI/10),0];
    for(let i=0;i<20;i++){
        const k=shadow.data.colors.length;
        shadow.tri([0,0,0],edge(i),edge(i+1),0x48250f,false);
        shadow.data.colors[k+3]=.52;
        shadow.data.colors[k+7]=shadow.data.colors[k+11]=0;
    }
    return shadow.data;
}

// 每份的横移、纵移与角度；三份时用三角形，四份时错开摆放。
const portions=[
    [[0,0,0]],
    [[-16,3,-7],[16,-3,11]],
    [[0,12,-6],[-16,-12,9],[16,-12,-11]],
    [[-16,12,8],[15,13,-9],[-15,-13,-6],[16,-12,10]],
];

export class DrawerModel {
    private boxes:Node[]=[];
    private piles:Node[][]=[];
    private contents:Node[]=[];
    private tray:Node;
    private camera:Camera;
    private paperPiles:Node[][]=[];
    private current=-1;
    private progress=0;
    constructor(root:Node,mesh:Mesh,shade:Material,art:CabinetArt){
        this.camera=root.getComponentInChildren(Camera)!;
        const dim=new Shape();
        dim.quad([-4000,-2500,-600],[4000,-2500,-600],[4000,2500,-600],[-4000,2500,-600],0x201714,false);
        for(let i=3;i<dim.data.colors.length;i+=4)dim.data.colors[i]=.72;
        mesh(root,dim.data,'柜后暗景',shade);
        const mount=(parent:Node,asset:Asset,id:string,name:string)=>{
            const n=group(parent,name);
            for(const part of asset.parts[id])mesh(n,part,name,asset.paint);
            return n;
        };
        const frame=mount(root,art.cabinet,'架','百子柜');
        frame.setPosition(0,84,0);
        frame.setScale(.76,.76,.76);
        mesh(root,paperPropShadows(),'托盘与夹板投影',shade);
        mount(root,art.desk,'paper','药单与包药纸');
        frame.setRotationFromEuler(10,0,0);
        // 共享一个高精度屉身，闭合状态使用各自的漆面。药材网格每味只创建一次。
        this.tray=mount(root,art.tray,'架','开屉');
        this.tray.active=false;
        const recess=new Shape();
        const shadow=mesh(root,contactShadow(),'药材投影',shade);
        herbs.forEach(({name,slot},i)=>{
            const x=(slot%6-2.5)*122,y=(2-Math.floor(slot/6))*90;
            recess.box(x,y,-2,117,85,1,0x321610);
            const face=mount(frame,art.cabinet,String(slot),name);
            face.setPosition(x,y,0);
            this.boxes.push(face);
            const container=group(this.tray,name);
            this.contents.push(container);
            container.active=false;
            const unit=mount(container,art.herbs,String(i),'份');
            const bounds=scoopBounds(art.herbs.parts[String(i)]);
            this.paperPiles.push([0,1,2,3].map(j=>{
                const pivot=group(root,name+'·纸上');
                pivot.active=false;
                const contact=i===0&&j===0?shadow:instantiate(shadow);
                contact.setParent(pivot);
                contact.setScale(bounds.w*.65,bounds.h*.64,1);
                contact.setPosition(1.5,-3,0);
                const scoop=instantiate(unit);
                pivot.addChild(scoop);
                scoop.setRotationFromEuler(paperTilt,0,0);
                scoop.setPosition(-bounds.x,-bounds.y,51+28*j);
                return pivot;
            }));
            this.piles.push([0,1,2,3].map(j=>{
                const n=j===0?unit:instantiate(unit);
                if(j)container.addChild(n);
                n.setPosition(j%2?23:-23,17+j%2,j<2?-42:-79);
                return n;
            }));
        });
        mesh(frame,recess.data,'屉孔');
    }
    fill(i:number,amount:number){
        this.piles[i].forEach((n,j)=>n.active=j<amount);
    }
    paper(i:number,slot:Node|undefined,count:number){
        const layout=portions[Math.min(count,portions.length)-1];
        this.paperPiles[i].forEach((n,j)=>{
            n.active=!!slot && j<count;
            if(!slot||!n.active)return;
            const [dx,dy,angle]=layout[j];
            const scale=count===1 ? 1.25 : count===2 ? .94 : .82;
            n.setScale(scale,scale,1);
            n.setRotationFromEuler(0,0,angle);
            n.setPosition(slot.position.x+dx,slot.position.y+17+dy,141);
        });
    }
    layout(dt:number,opened:number,names:LabelNode[]){
        const v=view.getVisibleSize();
        this.camera.orthoHeight=Math.max(360,640*v.height/v.width);
        if(this.current!==opened){
            if(this.current>=0){
                this.boxes[this.current].active=true;
                this.contents[this.current].active=false;
            }
            this.current=opened;
            this.progress=0;
        }
        this.tray.active=opened>=0;
        this.progress=Math.min(1,this.progress+dt*6);
        const t=smooth(this.progress);
        this.boxes.forEach((box,i)=>{
            const {x,y}=box.position;
            const dy=y*Math.cos(pitch);
            names[i].node.active=opened<0 || herbs[i].slot!==herbs[opened].slot+6;
            names[i].node.setPosition(x,dy+(i===opened?12-77*t:12),0);
            if(i!==opened)return;
            box.active=false;
            this.contents[i].active=true;
            this.tray.setPosition(x*.76,84+(dy-74*t)*.76,150+90*t);
            this.tray.setRotationFromEuler(10+28*t,0,0);
            this.tray.setScale(.76,.76,.76);
        });
    }
}
type LabelNode={node:Node};
