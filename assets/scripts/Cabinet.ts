import { _decorator, Component, Node, Label, Color, Graphics, Material, EffectAsset, UITransform, view } from 'cc';
import { Day, Order, herbs, products } from './Day';
import { DrawerModel, CabinetArt, loadArt } from './DrawerModel';
import { cabinetLayout, pull, ribbonY, toolbarY } from './CabinetLayout';
const { ccclass, property } = _decorator;
const tint = (hex: string) => new Color().fromHEX(hex);
export type CabinetSnapshot = {serial:number, amounts:number[]}[];

// 铜包边与木托原有把手对齐，只在中间嵌一道浅金色箭纹。
function paintArrow(handle:Node,dir:number,pressed=false){
    const g=handle.getComponent(Graphics)!;
    g.clear();
    const rim=(w:number,h:number,y:number,hex:string)=>{
        g.fillColor=tint(hex);
        g.roundRect(-w/2,y-h/2,w,h,7);
        g.fill();
    };
    rim(32,56,-1,'#481f12');
    rim(29,52,0,'#a66929');
    rim(26,49,0,pressed?'#512213':'#733019');
    for(const y of [-19,19]){
        g.fillColor=tint('#cf9540');
        g.circle(0,y,1.6);g.fill();
    }
    const chevron=(offset:number,width:number,hex:string)=>{
        g.lineWidth=width;g.strokeColor=tint(hex);
        g.moveTo(-5*dir,10+offset);
        g.lineTo(5*dir,offset);
        g.lineTo(-5*dir,-10+offset);
        g.stroke();
    };
    chevron(-1.5,6,'#401b0f');
    chevron(pressed?-1:0,4.5,pressed?'#d29a4e':'#f8cf79');
}

// 面板只管理临时取药篮。回到铺面保留同一单的份数，确认时交给 Day 一次核销。
@ccclass('Cabinet')
export class Cabinet extends Component {
    @property(Node) frame: Node = null!;
    @property(Node) side: Node = null!;
    @property(Node) wrapping: Node = null!;
    @property(Node) heat: Node = null!;
    @property([Node]) drawers: Node[] = [];
    @property(Node) herbHit: Node = null!;
    @property(Node) prevPage: Node = null!;
    @property(Node) nextPage: Node = null!;
    @property(Label) paperHint: Label = null!;
    @property([Node]) stacks: Node[] = [];
    @property([Label]) counts: Label[] = [];
    private sheet=0;
    private visibleIds:number[]=[];
    private pickedIds:number[]=[];
    @property(Node) trayFace: Node = null!;
    @property([Label]) names: Label[] = [];
    @property([Label]) lines: Label[] = [];
    @property([Label]) quantities: Label[] = [];
    @property(Label) heading: Label = null!;
    @property(Label) note: Label = null!;
    @property(Label) basket: Label = null!;
    @property(Node) clearButton: Node = null!;
    @property(Node) confirmButton: Node = null!;
    @property(Node) backButton: Node = null!;
    @property(Node) modelRoot: Node = null!;
    private model!: DrawerModel;
    private opened = -1;
    private screenWidth=0;
    private screenHeight=0;
    private heating=false;
    private paged=false;

    private art!:CabinetArt;
    load(effect:EffectAsset,done:()=>void,fail:(msg:string)=>void){
        loadArt(effect,art=>{this.art=art;done()},fail);
    }

    build(mesh: (parent:Node,data:any,name:string,material?:Material)=>Node, shade:Material) {
        this.model = new DrawerModel(this.modelRoot,mesh,shade,this.art);
    }

    update(dt:number) {
        if(this.resize())this.placeStacks();
        this.model.layout(dt,this.opened,this.names);
    }

    // HUD 和柜子分属两台相机，缩放及中心必须一起变。只在屏幕或状态栏改变时重排。
    private resize(){
        const {width,height}=view.getVisibleSize();
        const heating=this.heat.active,paged=this.nextPage.active;
        if(!width||!height||(width===this.screenWidth&&height===this.screenHeight&&heating===this.heating&&paged===this.paged))return false;
        this.screenWidth=width;this.screenHeight=height;this.heating=heating;this.paged=paged;
        const layout=cabinetLayout(width,height,paged);
        const {cabinetX,cabinetY,scale,sideX,column,backX,backY,cellWidth}=layout;
        this.frame.setPosition(cabinetX,cabinetY,0);
        this.frame.setScale(scale,scale,1);
        this.side.setPosition(sideX,0,0);
        this.side.getComponent(UITransform)!.width=column;
        this.backButton.setPosition(backX,backY,0);
        const paperY=heating?-167:-145,paperHeight=heating?130:146;
        this.wrapping.setPosition(0,paperY,0);
        this.wrapping.getComponent(UITransform)!.setContentSize(column,paperHeight);
        this.stacks.forEach((n,i)=>{
            n.getComponent(UITransform)!.setContentSize(cellWidth,102);
            this.counts[i].node.getComponent(UITransform)!.width=cellWidth-4;
        });
        this.heat.setPosition(0,ribbonY,0);
        this.heat.getComponent(UITransform)!.width=column-32;
        this.prevPage.setPosition(-layout.arrowX,0,0);
        this.nextPage.setPosition(layout.arrowX,0,0);
        const resetWidth=Math.round(column*.38);
        this.clearButton.getComponent(UITransform)!.width=resetWidth;
        this.clearButton.setPosition((resetWidth-column)/2,toolbarY,0);
        this.confirmButton.getComponent(UITransform)!.width=column-resetWidth-14;
        this.confirmButton.setPosition((resetWidth+14)/2,toolbarY,0);
        this.model.resize(layout,paperY,paperHeight);
        return true;
    }

    onDisable() {
        if(this.modelRoot)this.modelRoot.active=false;
    }
    onDestroy(){
        if(!this.art)return;
        for(const key of ['cabinet','tray','herbs','desk'] as const){
            this.art[key].brass?.destroy();
            this.art[key].paint.destroy();
        }
    }

    private day!: Day;
    private order: Order | null = null;
    private selected = herbs.map(() => 0);
    private drafts=new WeakMap<Order,number[]>();
    private onDraftChanged?:()=>void;

    hasDraft(order:Order){
        return order.stage==='accepted'&&!!this.drafts.get(order)?.some(n=>n>0);
    }
    // 换到已煎好的单子时和点「回药铺」走同一条路径，纸上份数仍归原单。
    leaveForSoup(){
        if(!this.node.activeInHierarchy||!this.order)return;
        const serial=this.order.serial;
        this.closePanel(false);
        return serial;
    }

    // 抓错或多抓的药也在纸上，不能只保存方笺所列的药味。新接单会锁定
    // 一部分库存，和重新打开药柜一样，只保留本单当前仍能取到的量。
    snapshot(day:Day):CabinetSnapshot {
        const saved:CabinetSnapshot=[];
        for(const order of day.orders){
            if(order.stage!=='accepted')continue;
            const draft=this.drafts.get(order);
            if(!draft)continue;
            const amounts=draft.map((n,i)=>Math.min(n,day.available(i,order)));
            if(amounts.some(n=>n>0))saved.push({serial:order.serial,amounts});
        }
        return saved;
    }

    static decode(raw:unknown,day:Day):CabinetSnapshot {
        if(!Array.isArray(raw)||raw.length>day.orders.length)throw Error('取药记录无效');
        const seen=new Set<number>();
        return Array.from(raw,item=>{
            const serial=item?.serial,amounts=item?.amounts;
            if(!Number.isSafeInteger(serial)||seen.has(serial)||serial<1||serial>day.orders.length)
                throw Error('取药记录的客号无效');
            seen.add(serial);
            const order=day.orders[serial-1];
            if(order.stage!=='accepted'||!Array.isArray(amounts)||amounts.length!==herbs.length)
                throw Error('取药记录与在办药单不符');
            for(let i=0;i<herbs.length;i++){
                const n=amounts[i];
                if(!Number.isSafeInteger(n)||n<0||n>day.available(i,order))
                    throw Error('取药份数与可用库存不符');
            }
            return {serial,amounts:amounts.slice()};
        });
    }

    restore(day:Day,value:CabinetSnapshot|null){
        this.day=day;
        this.order=null;
        this.opened=-1;
        this.sheet=0;
        this.pickedIds=[];
        this.visibleIds=[];
        this.selected=herbs.map(()=>0);
        // 客号只在当天有效。用还原后的药单对象重新绑定草稿，不再扣库存。
        this.drafts=new WeakMap();
        for(const {serial,amounts} of value??[])this.drafts.set(day.orders[serial-1],amounts.slice());
    }

    private available(id:number){
        return this.day.available(id,this.order!);
    }
    private closePanel!: (done: boolean) => void;
    private sound!: () => void;

    bind(close: (done: boolean) => void, sound: () => void, onDraftChanged?:()=>void) {
        this.closePanel = close;
        this.sound = sound;
        this.onDraftChanged=onDraftChanged;
        const tap = (n: Node, fn: () => void) => n.on(Node.EventType.TOUCH_END, () => {
            if (!this.order || !n.activeInHierarchy) return;
            this.sound();
            fn();
        });
        this.drawers.forEach((n,i) => {
            this.names[i].string = herbs[i].name;
            tap(n, () => {
                this.opened = this.opened === i ? -1 : i;
                this.render();
            });
        });
        tap(this.herbHit,()=>this.change(this.opened,1));
        this.stacks.forEach((n,j)=>tap(n,()=>this.change(this.visibleIds[j],-1)));
        for(const [handle,dir] of [[this.prevPage,-1],[this.nextPage,1]] as const){
            handle.on(Node.EventType.TOUCH_START,()=>paintArrow(handle,dir,true));
            handle.on(Node.EventType.TOUCH_CANCEL,()=>paintArrow(handle,dir));
            tap(handle,()=>{
                const pages=Math.ceil(this.pickedIds.length/this.stacks.length);
                if(pages<2)return;
                this.sheet=(this.sheet+dir+pages)%pages;
                this.render();
            });
        }
        tap(this.trayFace,()=>{this.opened=-1;this.render();});
        tap(this.clearButton, () => {
            if(!this.selected.some(Boolean))return;
            this.selected.fill(0);
            this.render();
            this.onDraftChanged?.();
        });
        tap(this.backButton, () => this.closePanel(false));
        tap(this.confirmButton, () => this.confirm());
    }

    open(day: Day, order: Order) {
        this.selected=this.drafts.get(order)??herbs.map(()=>0);
        this.drafts.set(order,this.selected);
        this.selected.forEach((n,i)=>this.selected[i]=Math.min(n,day.available(i,order)));
        this.sheet=0;
        this.pickedIds=[];
        this.day = day;
        this.order = order;
        this.heading.string = `${order.serial}号 · ${order.recipe.name} · ${products[order.kind].name}`;
        order.items.forEach((id,i) => {
            this.lines[i].string = herbs[id].name;
        });
        this.opened=-1;
        this.modelRoot.active=true;
        this.model.layout(1,-1,this.names);
        this.render();
    }

    private change(id: number, delta: number) {
        if (id==null || id<0 || (delta>0 && this.opened !== id)) return;
        const amount = this.selected[id] + delta;
        if (amount < 0 || amount > this.available(id)) {
            this.feedback(herbs[id].name + (amount < 0 ? '尚未取用' : '已无余量'));
            return;
        }
        this.selected[id] = amount;
        if(delta>0){
            const index=this.pickedIds.indexOf(id);
            this.sheet=Math.floor((index<0?this.pickedIds.length:index)/this.stacks.length);
        }
        this.render();
        this.onDraftChanged?.();
    }

    private feedback(text: string) {
        this.note.string = text;
        this.note.color = tint('#a33420');
    }

    private confirm() {
        const o = this.order!;
        // 取错或取多时翻到要退的那一页，避免小屏上反复查找。
        const wrong=this.pickedIds.findIndex(i=>this.selected[i]>o.need[i]);
        if(wrong>=0){
            this.sheet=Math.floor(wrong/this.stacks.length);
            this.render();
            return;
        }
        for (const id of o.items) {
            const diff = this.selected[id] - o.need[id];
            if (diff<0) return this.feedback(herbs[id].name+'还差'+(-diff)+'份');
        }
        if (!this.day.pick(o, this.selected)) return this.feedback('请重新核对库存');
        this.drafts.delete(o);
        this.order = null;
        this.closePanel(true);
    }

    private render() {
        const o=this.order!;
        // 只提示本单尚缺的药味。退回、清空、切单续抓都由当前纸上的实际份数决定。
        herbs.forEach((_,i)=>this.model.fill(i,this.available(i)-this.selected[i],this.selected[i]<o.need[i]));
        const id=this.opened;
        this.herbHit.active=this.trayFace.active=id>=0;
        if(id>=0){
            const {x,y}=this.drawers[id].position;
            this.herbHit.setPosition(x,y-9,0);
            this.trayFace.setPosition(x,y-pull-2,0);
        }
        this.pickedIds=this.pickedIds.filter(i=>this.selected[i]>0);
        this.selected.forEach((n,i)=>{if(n&&this.pickedIds.indexOf(i)<0)this.pickedIds.push(i)});
        const capacity=this.stacks.length;
        const pages=Math.max(1,Math.ceil(this.pickedIds.length/capacity));
        this.sheet=Math.min(this.sheet,pages-1);
        this.visibleIds=this.pickedIds.slice(this.sheet*capacity,(this.sheet+1)*capacity);
        this.prevPage.active=this.nextPage.active=pages>1;
        if(pages>1){
            paintArrow(this.prevPage,-1);
            paintArrow(this.nextPage,1);
        }
        this.paperHint.node.active=!this.pickedIds.length;
        this.resize();
        this.placeStacks();
        let required=0;
        o.items.forEach((i,j)=>{
            const n=this.selected[i],need=o.need[i];
            required+=need;
            this.quantities[j].string=n+'/'+need+' 份';
            const ink=n>need?'#a33420':n===need?'#146048':'#48271a';
            this.quantities[j].color=tint(ink);
            this.lines[j].color=tint(ink);
        });
        const total=this.selected.reduce((a,b)=>a+b,0);
        const extra=this.pickedIds.find(i=>this.selected[i]>o.need[i]);
        this.basket.string='已取 '+total+'/'+required+' 份';
        this.basket.color=tint(extra!=null?'#a33420':'#254737');
        this.note.color=tint('#265647');
        this.note.string=id<0?'':herbs[id].name+'余'+(this.available(id)-this.selected[id])+'份';
        if(extra!=null)this.feedback(herbs[extra].name+(o.need[extra]?'多取了':'不在方中'));
        else if(total===required)this.note.string='药已配齐';
    }

    private placeStacks(){
        // 每味的模型和文字共用同一热区，避免手机上点数量却误退另一味。
        const width=this.stacks[0].getComponent(UITransform)!.width;
        const spacing=this.visibleIds.length===2?width*1.35:width;
        const middle=(this.visibleIds.length-1)/2;
        this.stacks.forEach((n,j)=>{
            const i=this.visibleIds[j];
            n.active=i!=null;
            if(!n.active)return;
            n.setPosition((j-middle)*spacing,0,0);
            this.counts[j].string=herbs[i].name+'×'+this.selected[i];
            this.counts[j].color=tint(this.selected[i]>this.order!.need[i]?'#a33420':'#492719');
        });
        herbs.forEach((_,i)=>{
            const slot=this.visibleIds.indexOf(i);
            this.model.paper(i,this.stacks[slot],this.selected[i]);
        });
    }

}
