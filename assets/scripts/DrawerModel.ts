import { Node, Layers, Camera, Material, MeshRenderer, JsonAsset, resources, Texture2D, EffectAsset, instantiate } from 'cc';
import { Shape } from './Props';
import { herbs } from './Day';
import {CabinetLayout, drawerCenter, drawerPiles, drawerPitch, openPitch, pileY, prescriptionScale, prescriptionY, pull, scoopBounds} from './CabinetLayout';

type Batch = {positions:number[],indices:number[],uvs:number[]};
type Mesh = (parent:Node,data:Batch | Shape['data'],name:string,material?:Material)=>Node;
type Asset = { parts:Record<string,Batch[]>, paint:Material, brass?:Material };
export type CabinetArt = { cabinet:Asset, tray:Asset, herbs:Asset, desk:Asset };

export function loadArt(effect:EffectAsset,ready:(art:CabinetArt)=>void,fail:(msg:string)=>void){
    const art={} as CabinetArt;
    let pending=4;
    for(const key of ['cabinet','tray','herbs','desk'] as const){
        resources.load('hall/'+key,JsonAsset,(err,file)=>{
            if(err)return fail(err.message);
            resources.load('hall/'+key+'-paint/texture',Texture2D,(err,texture)=>{
                if(err)return fail(err.message);
                const paint=(highlight=false)=>{
                    const mat=new Material();
                    mat.initialize({effectAsset:effect,defines:{HCT_BRASS_HINT:highlight}});
                    mat.setProperty('mainTexture',texture);
                    return mat;
                };
                // 三十个抽屉共用一套材质，拉开的屉身使用自己的贴图。
                art[key]={parts:file.json as Asset['parts'],paint:paint(),
                    brass:key==='cabinet'||key==='tray'?paint(true):undefined};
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

// 在挂入药材之前只记录屉面自身的网格，避免开屉提示改变药材的材质。
function handleLight(face:Node,asset:Asset){
    const renderers=face.children.map(n=>n.getComponent(MeshRenderer)!);
    let lit=false;
    return (needed:boolean)=>{
        if(lit===needed)return;
        lit=needed;
        const paint=needed?asset.brass!:asset.paint;
        for(const renderer of renderers)renderer.setSharedMaterial(paint,0);
    };
}

// 两块木板共用图集和旧版网格。沿原稿中两块板之间的空隙分组，只做一次，
// 保留高低起伏和 UV。局部原点分别取夹板和托盘纸面的中心。
function splitBoards(parts:Batch[]){
    const batches:Batch[][]=[[],[]];
    for(const part of parts){
        const targets:Batch[]=[{positions:[],indices:[],uvs:[]},{positions:[],indices:[],uvs:[]}];
        const index:number[]=[];
        const {positions:p,uvs}=part;
        for(let i=0;i<p.length/3;i++){
            const y=p[3*i+1],wrap=y< -110;
            const dest=targets[wrap?1:0];
            index.push(dest.positions.length/3);
            dest.positions.push(p[3*i]-(wrap?0:466),y-(wrap?-219:88),p[3*i+2]);
            dest.uvs.push(uvs[2*i],uvs[2*i+1]);
        }
        for(const i of part.indices)targets[p[3*i+1]< -110?1:0].indices.push(index[i]);
        targets.forEach((batch,i)=>{if(batch.indices.length)batches[i].push(batch)});
    }
    return batches;
}

function boardShadow(x:number,y:number,w:number,h:number) {
    const {data}=new Shape();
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
            if(start===1)data.indices.push(0,u,v);
            else data.indices.push(u-8,u,v,v,v-8,u-8);
        });
    }
    return data;
}

const pitch=drawerPitch*Math.PI/180;
const smooth=(n:number)=>n*n*(3-2*n);
const paperTilt=65;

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
    private readonly needed=herbs.map(()=>false);
    private readonly faceLights:ReturnType<typeof handleLight>[]=[];
    private readonly trayLight:ReturnType<typeof handleLight>;
    private piles:Node[][]=[];
    private readonly pileLayouts:ReturnType<typeof drawerPiles>[]=[];
    private readonly visibleCounts=herbs.map(()=>0);
    private readonly trayShadows:Node[]=[];
    private contents:Node[]=[];
    private tray:Node;
    private camera:Camera;
    private cabinet:Node;
    private prescription:Node;
    private paperBoard:Node;
    private wrapping:Node;
    private paperPiles:Node[][]=[];
    private current=-1;
    private progress=0;
    constructor(root:Node,mesh:Mesh,shade:Material,art:CabinetArt){
        this.camera=root.getComponentInChildren(Camera)!;
        const dim=new Shape();
        dim.quad([-4000,-2500,-600],[4000,-2500,-600],[4000,2500,-600],[-4000,2500,-600],0x201714,false);
        for(let i=3;i<dim.data.colors.length;i+=4)dim.data.colors[i]=.81;
        mesh(root,dim.data,'柜后暗景',shade);
        const mount=(parent:Node,asset:Asset,id:string,name:string)=>{
            const n=group(parent,name);
            for(const part of asset.parts[id])mesh(n,part,name,asset.paint);
            return n;
        };
        this.cabinet=group(root,'药柜与拉屉');
        const frame=mount(this.cabinet,art.cabinet,'架','百子柜');
        frame.setRotationFromEuler(drawerPitch,0,0);
        this.prescription=group(root,'药单夹板');
        this.wrapping=group(root,'包药');
        this.paperBoard=group(this.wrapping,'包药纸');
        const [board,wrap]=splitBoards(art.desk.parts.paper);
        for(const part of board)mesh(this.prescription,part,'药单',art.desk.paint);
        for(const part of wrap)mesh(this.paperBoard,part,'纸托',art.desk.paint);
        mesh(this.prescription,boardShadow(4,-6,144,167),'夹板投影',shade);
        mesh(this.paperBoard,boardShadow(4,-12,324,86),'纸托投影',shade);
        // 共享一个高精度屉身，闭合状态使用各自的漆面。药材网格每味只创建一次。
        this.tray=mount(this.cabinet,art.tray,'架','开屉');
        this.trayLight=handleLight(this.tray,art.tray);
        this.tray.active=false;
        const recess=new Shape();
        const shadow=mesh(root,contactShadow(),'药材投影',shade);
        // 同一时间只拉开一个抽屉，所有药味共用这四片衬纸上的投影。
        for(let j=0;j<4;j++){
            const contact=instantiate(shadow);
            contact.setParent(this.tray);
            contact.setRotationFromEuler(-90,0,0);
            this.trayShadows.push(contact);
        }
        herbs.forEach(({name,slot},i)=>{
            const {x,y}=drawerCenter(slot);
            recess.box(x,y,-2,117,85,1,0x321610);
            const face=mount(frame,art.cabinet,String(slot),name);
            face.setPosition(x,y,0);
            this.boxes.push(face);
            this.faceLights.push(handleLight(face,art.cabinet));
            const container=group(this.tray,name);
            this.contents.push(container);
            container.active=false;
            const unit=mount(container,art.herbs,String(i),'份');
            const parts=art.herbs.parts[String(i)];
            const bounds=scoopBounds(parts,paperTilt);
            this.pileLayouts.push(drawerPiles(parts));
            this.paperPiles.push([0,1,2,3].map(j=>{
                const pivot=group(this.wrapping,name+'·纸上');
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
                n.active=false;
                return n;
            }));
        });
        mesh(frame,recess.data,'屉孔');
    }
    resize(layout:CabinetLayout,paperY:number,paperHeight:number){
        const {cabinetX,cabinetY,scale,sideX,column,orthoHeight}=layout;
        this.camera.orthoHeight=orthoHeight;
        this.cabinet.setPosition(cabinetX,cabinetY,0);
        this.cabinet.setScale(scale,scale,scale);
        this.prescription.setPosition(sideX,prescriptionY,0);
        this.prescription.setScale(prescriptionScale,prescriptionScale,1);
        this.wrapping.setPosition(sideX,paperY,0);
        // 只收窄托盘，药材、份数和退药热区仍按同一套未缩放的坐标摆放。
        this.paperBoard.setScale(column/650,paperHeight/173,1);
    }
    private placeContents(i:number){
        const layout=this.pileLayouts[i][this.visibleCounts[i]];
        this.piles[i].forEach((n,j)=>{
            const shadow=this.trayShadows[j];
            shadow.active=n.active=j<layout.length;
            if(!n.active)return;
            const {x,y,z,scale,shadowX,shadowZ,rx,rz}=layout[j];
            n.setScale(scale,scale,scale);
            n.setPosition(x,y,z);
            shadow.setScale(rx,rz,1);
            shadow.setPosition(shadowX,15.6,shadowZ);
        });
    }
    fill(i:number,amount:number,needed:boolean){
        const count=Math.max(0,Math.min(amount,this.piles[i].length));
        if(this.visibleCounts[i]!==count){
            this.visibleCounts[i]=count;
            if(i===this.current)this.placeContents(i);
        }
        this.needed[i]=needed;
        this.faceLights[i](needed);
        if(i===this.current)this.trayLight(needed);
    }
    paper(i:number,slot:Node|undefined,count:number){
        const layout=portions[Math.min(count,portions.length)-1];
        this.paperPiles[i].forEach((n,j)=>{
            n.active=!!slot && j<count;
            if(!slot||!n.active)return;
            const [dx,dy,angle]=layout[j];
            const scale=count===1 ? 1.08 : count===2 ? .84 : .72;
            n.setScale(scale,scale,1);
            n.setRotationFromEuler(0,0,angle);
            n.setPosition(slot.position.x+dx,slot.position.y+pileY+dy*.8,141);
        });
    }
    layout(dt:number,opened:number,names:LabelNode[]){
        if(this.current===opened&&this.progress>=1)return;
        if(this.current!==opened){
            if(this.current>=0){
                this.boxes[this.current].active=true;
                this.contents[this.current].active=false;
                names[this.current].node.setScale(1,1,1);
            }
            this.current=opened;
            if(opened>=0)this.placeContents(opened);
            this.trayLight(opened>=0&&this.needed[opened]);
            this.progress=0;
        }
        this.tray.active=opened>=0;
        this.progress=Math.min(1,this.progress+dt*6);
        const t=smooth(this.progress);
        const angle=drawerPitch+(openPitch-drawerPitch)*t,theta=angle*Math.PI/180;
        // 纸签中心相对屉面原点高 14、向外 8.5，拉出时随倾角一起投影。
        const labelY=14*Math.cos(theta)-8.5*Math.sin(theta)-pull*t;
        this.boxes.forEach((box,i)=>{
            const {x,y}=box.position;
            const dy=y*Math.cos(pitch);
            names[i].node.active=opened<0 || herbs[i].slot!==herbs[opened].slot+6;
            names[i].node.setPosition(x,dy+(i===opened?labelY:12),0);
            if(i!==opened)return;
            names[i].node.setScale(1,Math.cos(theta)/Math.cos(pitch),1);
            box.active=false;
            this.contents[i].active=true;
            this.tray.setPosition(x,dy-pull*t,150+90*t);
            this.tray.setRotationFromEuler(angle,0,0);
        });
    }
}
type LabelNode={node:Node};
