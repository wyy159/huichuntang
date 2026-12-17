import {Color, EventTouch, Graphics, KeyCode, Label, Node, UITransform, Vec3} from 'cc';
import {Badge} from './Badge';
import {accessPoints, Conflict, doorway, footprint, Layout, names, originalLayout, Piece, Point, pointAt, Rect, routeLength, rug, validateLayout, stations, workPath} from './Routes';
import {Furniture} from './Furniture';
import {LayoutBook} from './LayoutBook';
import {paintTool} from './LayoutIcons';

const jade='#17473e',amber='#976026',wood='#78452b',red='#aa3d24',muted='#635b4e';
const color=(hex:string)=>new Color().fromHEX(hex);
const title=(slot:number)=>slot?'乙图':'甲图';
const furniture=['cabinet','desk','stove','seating'];
type Gesture={id:number,anchor:Point,start:Point,piece?:Piece,fromObject:boolean,moving:boolean};
type Confirm='leave'|'reset'|'copy';
type Close=(applied:boolean,persisted:boolean)=>void;

// 与正交相机共用一个比例。投影以面板中心为原点，坐标与 UI 缩放、设备像素比无关。
export const editScale=53, editCenter=.83;
export class LayoutEditor {
    private g:Graphics;
    private confirm:Node;
    private dialog:Confirm|null=null;
    private selection='';
    private drag:Gesture|null=null;
    private preview:Layout|null=null;
    private fine=true;
    private route:'stove'|'desk'|null=null;
    private startLength={stove:0,desk:0};
    private lastPosition='';
    private otherIssue='';
    private readonly transform:UITransform;
    private readonly slopeX:number;
    private readonly slopeZ:number;

    constructor(private panel:Node,private room:Furniture,private book:LayoutBook,
                private right:Vec3,private up:Vec3,eye:Vec3,private tap:()=>void,private close:Close){
        this.g=this.node('Footprints').getComponent(Graphics)!;
        this.transform=panel.getComponent(UITransform)!;
        this.slopeX=eye.x/eye.y;this.slopeZ=eye.z/eye.y;
        this.confirm=this.node('Confirm');
        const floor=this.node('Floor');
        floor.on(Node.EventType.TOUCH_START,(e:EventTouch)=>this.startDrag(e));
        floor.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>this.moveDrag(e));
        floor.on(Node.EventType.TOUCH_END,(e:EventTouch)=>this.endDrag(e));
        floor.on(Node.EventType.TOUCH_CANCEL,(e:EventTouch)=>{
            if(this.drag?.id===(e.getID()??0))this.cancelDrag();
        });
        const bind=(name:string,fn:()=>void,parent=panel)=>{
            const button=parent.getChildByName(name)!;
            button.on(Node.EventType.TOUCH_END,()=>{
                if(this.drag||!button.activeInHierarchy||!!this.dialog!==(parent===this.confirm))return;
                this.tap();fn();
            });
        };
        for(const name of ['Title','Message','Toolbox','Nudge']){
            this.node(name).on(Node.EventType.TOUCH_START,()=>{});
        }
        const pad=this.node('Nudge');
        bind('Up',()=>this.nudge(0,-1),pad);
        bind('Down',()=>this.nudge(0,1),pad);
        bind('Left',()=>this.nudge(-1,0),pad);
        bind('Right',()=>this.nudge(1,0),pad);
        bind('Clear',()=>this.choose(''));
        bind('Fit',()=>this.fit());
        for(const id of furniture)bind(id,()=>this.choose(id));
        bind('plant',()=>this.addPlant());
        bind('SelectPlant',()=>{
            const pots=this.layout.filter(p=>p.kind==='plant');
            if(pots.length)this.choose(pots[(pots.findIndex(p=>p.id===this.selection)+1)%pots.length].id);
        });
        bind('Turn',()=>this.rotate());
        bind('Stow',()=>this.stow());
        bind('Snap',()=>{this.fine=!this.fine;this.room.grid(true,this.fine);this.refresh()});
        bind('Route',()=>this.toggleRoutes());
        for(const via of ['stove','desk'] as const){
            bind(via==='stove'?'Distance':'DeskDistance',()=>{
                this.route=this.route===via?null:via;this.refresh();
            });
        }
        bind('Undo',()=>this.history(false));
        bind('Redo',()=>this.history(true));
        for(const index of [0,1])bind('Plan'+index,()=>{
            this.book.index=index;
            this.otherIssue=validateLayout(this.book.other);
            this.choose('');
        });
        bind('Apply',()=>this.apply());
        bind('Copy',()=>this.ask('copy'));
        bind('Exit',()=>this.leave());
        bind('Reset',()=>this.ask('reset'));
        this.confirm.getChildByName('Shade')!.on(Node.EventType.TOUCH_START,()=>{});
        bind('No',()=>this.dismiss(),this.confirm);
        bind('Yes',()=>this.acceptDialog(),this.confirm);
    }

    private node(key:string){return this.panel.getChildByName(key)!}
    private label(key:string,name='Label'){return this.node(key).getChildByName(name)!.getComponent(Label)!}
    private paint(key:string,hex:string){
        const badge=this.node(key).getComponent(Badge)!,next=color(hex);
        if(!badge.fill.equals(next))badge.setFill(next);
    }
    private get draft(){return this.book.draft}
    private get layout(){return this.preview??this.draft.value}
    private get selected(){return this.layout.find(p=>p.id===this.selection)}
    open(){
        for(const button of this.panel.children)if(button.getChildByName('Icon'))paintTool(button);
        this.book.begin();
        this.otherIssue=validateLayout(this.book.other);
        for(const via of ['stove','desk'] as const)this.startLength[via]=routeLength(workPath(this.book.layout,via));
        this.drag=null;this.preview=null;this.dismiss();
        this.room.grid(true,this.fine);
        this.choose('');
    }
    private finish(applied:boolean,persisted:boolean){
        this.preview=null;this.drag=null;
        this.room.grid(false);
        this.room.show(this.book.layout);
        this.close(applied,persisted);
    }
    private apply(){
        if(validateLayout(this.draft.value)){this.refresh();return}
        this.finish(true,this.book.commit());
    }
    private leave(){
        if(this.book.dirty)this.ask('leave');
        else this.finish(false,false);
    }
    private ask(action:Confirm){
        const [question,reason,yes]=action==='leave'?
            ['放弃这次布置？','两张图本次的修改都会丢失，营业中的布局保持不变。','放弃并退出']:
            action==='reset'?
            ['恢复原铺？','只重置'+title(this.book.index)+'，也会收起这张图上新添的兰花。','恢复原铺']:
            ['照搬'+title(1-this.book.index)+'？','将另一张图的摆放复制到'+title(this.book.index)+'，可用撤销还原。','确认照搬'];
        this.dialog=action;
        this.confirm.active=true;
        this.label('Confirm','Question').string=question;
        this.label('Confirm','Reason').string=reason;
        this.confirm.getChildByName('Yes')!.getChildByName('Label')!.getComponent(Label)!.string=yes;
    }
    private dismiss(){this.dialog=null;this.confirm.active=false}
    private acceptDialog(){
        const action=this.dialog;
        this.dismiss();
        if(action==='leave'){this.finish(false,false);return}
        if(action==='reset')this.draft.change(originalLayout());
        else if(action==='copy')this.book.copyFromOther();
        this.choose('');
    }
    private toggleRoutes(){
        this.route=this.route==='stove'?'desk':this.route==='desk'?null:'stove';
        this.refresh();
    }
    private choose(id:string){this.selection=id;this.refresh()}
    private change(p:Piece){
        this.draft.change(this.draft.value.map(item=>item.id===p.id?p:item));
        this.refresh();
    }
    private history(redo:boolean){
        if(redo)this.draft.redo();else this.draft.undo();
        if(!this.selected)this.selection='';
        this.refresh();
    }
    private rotate(){
        const p=this.selected;
        if(!p){this.message('先在铺里点选一件家具');return}
        this.change({...p,r:(p.r+1)%4});
    }
    private stow(){
        const p=this.selected;
        if(!p||p.kind!=='plant'){this.message('四件必备家具需要留在铺内，可收起新添的兰花');return}
        this.draft.change(this.layout.filter(item=>item!==p));
        this.choose('');
    }
    private addPlant(){
        const id=[1,2,3,4,5,6].map(i=>'plant'+i).find(k=>!this.layout.some(p=>p.id===k));
        if(!id){this.message('六盆兰花已摆齐，点选一盆可以移动或收起');return}
        // 优先在铺边寻找可行位置，免得新添的花盆挡住工作站。
        if(validateLayout(this.layout)){this.message('请先解决当前摆放冲突，再添加兰花',true);return}
        const p:Piece={id,kind:'plant',r:0,x:5.75,z:0};
        const search=this.fine?[5.75,-5.75,4.5,-4.5,3.25,-3.25,2,-2,.75,-.75,0]:
            [6,-6,5,-5,4,-4,3,-3,2,-2,1,-1,0];
        const rows=this.fine?[0,2.75,-1.75,1.25,-.75,2,-2.75,3.25]:[0,2.5,-1.5,1,-1,2,-2.5,3];
        const free=search.some(x=>rows.some(z=>{
            p.x=x;p.z=z;
            return !validateLayout([...this.layout,p]);
        }));
        if(!free){this.message('请先挪开冲突的家具，给兰花留一块空地',true);return}
        this.draft.change([...this.layout,p]);this.choose(p.id);
    }

    private project(x:number,z:number):Point{
        return [(this.right.x*x+this.right.z*z)*editScale,
                (this.up.x*x+this.up.z*z-editCenter)*editScale];
    }
    private plane(e:EventTouch):Point{
        const pt=e.getUILocation();
        const pos=this.transform.convertToNodeSpaceAR(new Vec3(pt.x,pt.y,0));
        const u=pos.x/editScale,v=pos.y/editScale+editCenter;
        const det=this.right.x*this.up.z-this.right.z*this.up.x;
        return [(u*this.up.z-v*this.right.z)/det,(v*this.right.x-u*this.up.x)/det];
    }
    private startDrag(e:EventTouch){
        if(this.drag||this.dialog)return;
        const here=this.plane(e),[x,z]=here;
        const hit=this.room.pick(this.layout,x,z,this.slopeX,this.slopeZ);
        if(hit)this.choose(hit.id);
        const piece=hit??this.selected;
        this.lastPosition='';
        this.drag={id:e.getID()??0,anchor:here,start:hit?[hit.x,hit.z]:here,piece,fromObject:!!hit,moving:false};
    }
    private get step(){return this.fine?.25:.5}
    private nudge(dx:number,dz:number){
        const p=this.selected;
        if(!p)return;
        // 只吸附移动的轴，保留原铺家具贴墙时的偏移量。
        const next=(n:number,d:number)=>!d?n:
            (d>0?Math.floor(n/this.step)+1:Math.ceil(n/this.step)-1)*this.step;
        this.change({...p,x:Math.max(-6.75,Math.min(6.75,next(p.x,dx))),
            z:Math.max(-4,Math.min(4,next(p.z,dz)))});
    }
    private fit(){
        const p=this.selected;
        if(!p||!validateLayout(this.layout))return;
        // 保持朝向，按距离从近到远尝试两米内的格点。不会挪动其他物品。
        const candidates:Point[]=[],s=this.step;
        const cost=([x,z]:Point)=>(x-p.x)**2+(z-p.z)**2;
        for(let x=Math.ceil((p.x-2)/s)*s;x<=p.x+2;x+=s){
            for(let z=Math.ceil((p.z-2)/s)*s;z<=p.z+2;z+=s){
                if(cost([x,z])<=4)candidates.push([x,z]);
            }
        }
        const candidate={...p},plan=this.layout.map(it=>it===p?candidate:it);
        for(const [x,z] of candidates.sort((a,b)=>cost(a)-cost(b))){
            candidate.x=x;candidate.z=z;
            if(!validateLayout(plan)){
                this.change(candidate);
                this.message('已移到最近的可用格。点撤销可回到原位。');
                return;
            }
        }
        this.message('两米内没有合适的位置。试试转向或挪开其他家具。',true);
    }
    private movePiece(p:Piece,x:number,z:number):Piece{
        const snap=(n:number,edge:number)=>Math.max(-edge,Math.min(edge,Math.round(n/this.step)*this.step));
        return {...p,x:snap(x,6.75),z:snap(z,4)};
    }
    private moveDrag(e:EventTouch){
        const d=this.drag;
        if(!d||d.id!==(e.getID()??0)||!d.piece)return;
        const [x,z]=this.plane(e);
        const dx=x-d.anchor[0],dz=z-d.anchor[1];
        if(!d.moving&&Math.hypot(dx,dz)*editScale<7)return;
        d.moving=true;
        const p=this.movePiece(d.piece,d.start[0]+dx,d.start[1]+dz);
        const hash=p.x+','+p.z;
        if(this.lastPosition===hash)return;
        this.lastPosition=hash;
        this.preview=this.draft.value.map(item=>p.id===item.id?p:item);
        this.refresh();
    }
    private endDrag(e:EventTouch){
        const d=this.drag;
        if(!d||d.id!==(e.getID()??0))return;
        const [x,z]=this.plane(e);
        this.drag=null;
        if(this.preview){
            this.draft.change(this.preview);this.preview=null;
            this.tap();this.refresh();return;
        }
        if(!d.piece){
            if(Math.abs(x)<1.65&&Math.abs(z)<1.12)this.message('交单、取药共用固定柜台，请选其他家具');
            return;
        }
        this.tap();
        if(!d.fromObject){
            if(Math.abs(x)>6.95||Math.abs(z)>4.2){this.choose('');return}
            this.change(this.movePiece(d.piece,x,z));
        }
    }
    private cancelDrag(){this.drag=null;this.preview=null;this.refresh()}
    key(code:KeyCode){
        if(this.drag){if(code===KeyCode.ESCAPE)this.cancelDrag();return}
        if(this.dialog){if(code===KeyCode.ESCAPE)this.dismiss();return}
        const p=this.selected;
        switch(code){
            case KeyCode.ESCAPE:if(p)this.choose('');else this.leave();break;
            case KeyCode.ENTER:this.apply();break;
            case KeyCode.KEY_R:this.rotate();break;
            case KeyCode.KEY_Z:this.history(false);break;
            case KeyCode.KEY_Y:this.history(true);break;
            case KeyCode.KEY_G:this.toggleRoutes();break;
            case KeyCode.DELETE:this.stow();break;
            case KeyCode.ARROW_UP:case KeyCode.ARROW_DOWN:case KeyCode.ARROW_LEFT:case KeyCode.ARROW_RIGHT:
                if(!p)break;
                const dx=Number(code===KeyCode.ARROW_RIGHT)-Number(code===KeyCode.ARROW_LEFT);
                const dz=Number(code===KeyCode.ARROW_DOWN)-Number(code===KeyCode.ARROW_UP);
                this.nudge(dx,dz);break;
        }
    }
    private message(text:string,bad=false){
        this.paint('Message',bad?red:'#123b34f5');
        this.label('Message','Text').string=text;
    }
    private refresh(){
        const plan=this.layout,p=this.selected;
        this.room.show(plan);
        const conflict:Conflict={};
        const error=validateLayout(plan,conflict);
        for(const i of [0,1]){
            const key='Plan'+i,chosen=this.book.index===i;
            const issue=chosen?error:this.otherIssue;
            this.paint(key,chosen?jade:wood);
            this.label(key).string=title(i)+(issue?' · 待调':this.book.active===i?' · 在用':chosen?' · 预览':'');
        }
        this.label('Copy').string='照搬'+title(1-this.book.index);
        this.paint('Apply',error?muted:red);
        this.label('Apply').string=error?'请调整位置':'保存并启用';
        this.node('Nudge').active=this.node('Clear').active=!!p;
        this.node('Fit').active=!!p&&!!error;
        this.label('Message','Title').string=p?names[p.kind]+'  ·  '+p.r*90+'°':error?'布局待调':'摆放方法';
        for(const id of furniture)this.paint(id,p?.kind===id?red:jade);
        this.paint('plant',p?.kind==='plant'?red:jade);
        this.label('plant').string='添兰花 '+(plan.length-4)+'/6';
        this.node('SelectPlant').active=plan.length>4;
        this.label('SelectPlant').string=p?.kind==='plant'&&plan.length>5?'下一盆兰花':'选中兰花';
        this.paint('Undo',this.draft.canUndo?jade:muted);
        this.paint('Redo',this.draft.canRedo?jade:muted);
        this.paint('Turn',p?amber:muted);
        this.paint('Stow',p?.kind==='plant'?wood:muted);
        this.paint('Route',this.route?jade:wood);
        this.label('Route').string=this.route==='stove'?'代煎路线':this.route==='desk'?'配药路线':'路线';
        this.label('Snap').string=this.fine?'细格 0.25':'大格 0.5';
        let path:Point[]=[];
        for(const via of ['stove','desk'] as const){
            const stove=via==='stove',key=stove?'Distance':'DeskDistance',active=this.route===via;
            const leg=error?[]:workPath(plan,via);
            if(active)path=leg;
            const distance=routeLength(leg),diff=distance-this.startLength[via];
            this.paint(key,active?amber:'#173f38f5');
            this.label(key,'Total').string=(stove?'代煎':'包药与装贴')+'  '+(error?'待调整':distance.toFixed(1)+' 米');
            this.label(key,'Change').string=error?'调整后再查看路线':
                Math.abs(diff)<.05?(active?'已显示路线 · 点此隐藏':'轻点查看路线'):
                (diff<0?'比原来少走 ':'比原来多走 ')+Math.abs(diff).toFixed(1)+' 米';
        }
        if(error)this.message(error+'。请留出红叉处的空间。',true);
        else if(p)this.message(p.kind==='plant'?'拖动或点空地移位。点「收起」可移除这盆兰花。':
            p.kind==='seating'?'三个箭头是入座方向。请给每位客人留出通道。':'箭头是掌柜操作位，金点是伙计站位。点空地移位。');
        else this.message('直接拖动家具，或先选家具再点空地。点击左上角里程查看路线。');
        this.outlines(path,error?conflict:undefined);
    }
    private outlines(path:Point[],bad?:Conflict){
        const g=this.g;g.clear();
        const line=(points:Point[],hex:string,w:number,close=false)=>{
            g.lineWidth=w;g.strokeColor=color(hex);
            g.moveTo(points[0][0],points[0][1]);
            for(let i=1;i<points.length;i++)g.lineTo(points[i][0],points[i][1]);
            if(close)g.close();
            g.stroke();
        };
        const ring=(x:number,y:number,hex:string,r:number)=>{
            g.fillColor=color(hex);g.circle(x,y,r);g.fill();
        };
        const polygon=([a,b,c,d]:Rect)=>[this.project(a,c),this.project(b,c),this.project(b,d),this.project(a,d)];
        const fill=(poly:Point[],hex:string)=>{
            g.fillColor=color(hex);
            g.moveTo(...poly[0]);for(let i=1;i<poly.length;i++)g.lineTo(...poly[i]);g.close();g.fill();
        };
        const frame=(piece:Piece,strong:boolean)=>{
            const poly=polygon(footprint(piece));
            const ink=bad?'#982e1a':'#14574a',bright=bad?'#ff8e67':'#9affd6';
            if(!strong){line(poly,'#fff1be99',1.5,true);return}
            const mat=rug(piece);
            if(mat)line(polygon(mat),'#ffe8af',1.5,true);
            fill(poly,bad?'#ef493530':'#57e1ad1d');
            line(poly,ink,5,true);line(poly,bright,2.5,true);
            for(const q of poly){ring(...q,ink,5);ring(...q,'#ffe7a4',3)}
            if(piece.kind==='plant')return;
            const side=piece.kind==='desk'?-1:1;
            for(const [i,q] of accessPoints(piece).entries()){
                if(i>0&&piece.kind!=='seating'){
                    const pos=this.project(...q);
                    ring(...pos,ink,6);ring(...pos,'#ffe7a4',3.5);
                    continue;
                }
                const mark=(x:number,z:number)=>{
                    const [a,b]=pointAt(piece,x,side*z);
                    return this.project(q[0]+a-piece.x,q[1]+b-piece.z);
                };
                const arrow=[mark(-.18,.12),mark(0,-.15),mark(.18,.12)];
                line(arrow,ink,8);line(arrow,bright,4);
            }
        };
        for(const p of this.layout)if(p.id!==this.selection)frame(p,false);
        // 即使店里没有人，也标明柜台前后和排队处要留出的站位。
        if(this.selected||bad){
            for(const q of [stations.reception,stations.handoff,stations.pickup,...stations.queue]){
                const [x,y]=this.project(...q);
                g.lineWidth=2;g.strokeColor=color('#8a431cce');
                g.ellipse(x,y,12,7);g.stroke();
                g.strokeColor=color('#fff0bd');g.ellipse(x,y,10,5);g.stroke();
            }
            line(polygon(doorway),'#ffe9b8',2,true);
        }
        if(this.selected)frame(this.selected,true);
        if(bad?.area){
            const area=polygon(bad.area);
            fill(area,'#f0422577');line(area,'#ffbe91',2,true);
        }
        for(const q of bad?.points??[]){
            const [x,y]=this.project(...q);
            ring(x,y,'#fff3d4',13);ring(x,y,'#a52e1d',11);
            for(const s of [-1,1])line([[x-5,y-5*s],[x+5,y+5*s]],'#fff3d4',3);
        }
        if(this.route&&path.length){
            const trail=path.map(q=>this.project(...q));
            line(trail,'#15463cdb',6);line(trail,'#ffe6a0',2.5);
            for(let i=1;i<trail.length;i++){
                const [x,y]=trail[i-1],dx=trail[i][0]-x,dy=trail[i][1]-y;
                const len=Math.hypot(dx,dy);
                if(len<32)continue;
                const u=dx/len,v=dy/len;
                for(let j=20;j<len-8;j+=46){
                    const a=x+u*j,b=y+v*j;
                    line([[a-5*u-4*v,b-5*v+4*u],[a,b],[a-5*u+4*v,b-5*v-4*u]],'#ffe6a0',3);
                }
            }
            for(const q of [stations.reception,stations.handoff,
                accessPoints(this.layout.find(p=>p.kind==='cabinet')!)[0],
                accessPoints(this.layout.find(p=>p.kind===this.route)!)[0]]){
                const pos=this.project(...q);
                ring(...pos,'#114339',7);ring(...pos,'#ffcf6b',4.5);
            }
        }
    }
}
