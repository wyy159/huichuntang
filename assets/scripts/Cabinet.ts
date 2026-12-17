import { _decorator, Component, Node, Label, Color, Material, EffectAsset, UITransform } from 'cc';
import { Day, Order, herbs, products } from './Day';
import { DrawerModel, CabinetArt, loadArt } from './DrawerModel';
const { ccclass, property } = _decorator;
const tint = (hex: string) => new Color().fromHEX(hex);

// 面板只管理临时取药篮。回到铺面保留同一单的份数，确认时交给 Day 一次核销。
@ccclass('Cabinet')
export class Cabinet extends Component {
    @property([Node]) drawers: Node[] = [];
    @property(Node) herbHit: Node = null!;
    @property(Node) page: Node = null!;
    @property(Label) pageLabel: Label = null!;
    @property(Label) paperHint: Label = null!;
    @property([Node]) stacks: Node[] = [];
    @property([Label]) counts: Label[] = [];
    private sheet=0;
    private visibleIds:number[]=[];
    private pickedIds:number[]=[];
    @property(Node) trayFace: Node = null!;
    @property([Label]) names: Label[] = [];
    @property(Label) amount: Label = null!;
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

    private art!:CabinetArt;
    load(effect:EffectAsset,done:()=>void,fail:(msg:string)=>void){
        loadArt(effect,art=>{this.art=art;done()},fail);
    }

    build(mesh: (parent:Node,data:any,name:string,material?:Material)=>Node, shade:Material) {
        this.model = new DrawerModel(this.modelRoot,mesh,shade,this.art);
    }

    update(dt:number) {
        this.model.layout(dt,this.opened,this.names);
    }

    onDisable() {
        if(this.modelRoot)this.modelRoot.active=false;
    }

    private day!: Day;
    private order: Order | null = null;
    private selected = herbs.map(() => 0);
    private readonly drafts=new WeakMap<Order,number[]>();
    private available(id:number){
        return this.day.available(id,this.order!);
    }
    private closePanel!: (done: boolean) => void;
    private sound!: () => void;

    bind(close: (done: boolean) => void, sound: () => void) {
        this.closePanel = close;
        this.sound = sound;
        const tap = (n: Node, fn: () => void) => n.on(Node.EventType.TOUCH_END, () => {
            if (!this.order || !this.node.activeInHierarchy) return;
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
        tap(this.page,()=>{this.sheet=(this.sheet+1)%Math.ceil(this.pickedIds.length/this.stacks.length);this.render()});
        tap(this.trayFace,()=>{this.opened=-1;this.render();});
        tap(this.clearButton, () => { this.selected.fill(0); this.render(); });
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
            this.quantities[i].string = `${order.need[id]} 份`;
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

    }

    private feedback(text: string) {
        this.note.string = text;
        this.note.color = tint('#a33420');
    }

    private confirm() {
        const o = this.order!;
        const wrong = this.selected.findIndex((n,i) => n > 0 && !o.need[i]);
        if (wrong >= 0) return this.feedback('药单上没有' + herbs[wrong].name);
        for (const id of o.items) {
            const diff = this.selected[id] - o.need[id];
            if (diff) return this.feedback(herbs[id].name + (diff > 0 ? '多取了 ' : '还差 ') + Math.abs(diff) + ' 份');
        }
        if (!this.day.pick(o, this.selected)) return this.feedback('请重新核对库存');
        this.drafts.delete(o);
        this.order = null;
        this.closePanel(true);
    }

    private render() {
        herbs.forEach((_,i)=>this.model.fill(i,this.available(i)-this.selected[i]));
        const id=this.opened;
        this.herbHit.active=this.trayFace.active=id>=0;
        if(id>=0){
            const slot=herbs[id].slot;
            const x=(slot%6-2.5)*122*.76,y=84+(2-Math.floor(slot/6))*90*.76*Math.cos(Math.PI/18);
            this.herbHit.setPosition(x,y-15);
            this.trayFace.setPosition(x,y-60);
        }
        this.amount.string=id<0?'点药名拉开抽屉':herbs[id].name+'   可取 '+(this.available(id)-this.selected[id])+' 份';
        this.pickedIds=this.pickedIds.filter(i=>this.selected[i]>0);
        this.selected.forEach((n,i)=>{if(n&&this.pickedIds.indexOf(i)<0)this.pickedIds.push(i)});
        const capacity=this.stacks.length;
        const pages=Math.max(1,Math.ceil(this.pickedIds.length/capacity));
        this.sheet=Math.min(this.sheet,pages-1);
        this.visibleIds=this.pickedIds.slice(this.sheet*capacity,(this.sheet+1)*capacity);
        this.page.active=pages>1;
        if(pages>1)this.pageLabel.string=`翻页   ${this.sheet+1} / ${pages}  ›`;
        this.paperHint.node.active=!this.pickedIds.length;
        // 每页以实际味数居中。药堆和份数共用同一个点击节点作为定位基准。
        const width=this.stacks[0].getComponent(UITransform)!.width;
        // 少量药堆留出手指宽的间隔，满页时恰好用完六格宽的安全区域。
        const spacing=Math.min(120,width*capacity/Math.max(1,this.visibleIds.length));
        const middle=(this.visibleIds.length-1)/2;
        this.stacks.forEach((n,j)=>{
            const i=this.visibleIds[j];
            n.active=i!=null;
            if(!n.active)return;
            n.setPosition((j-middle)*spacing,this.paperHint.node.position.y,0);
            this.counts[j].string=herbs[i].name+'×'+this.selected[i];
        });
        herbs.forEach((_,i)=>{
            const slot=this.visibleIds.indexOf(i);
            this.model.paper(i,this.stacks[slot],this.selected[i]);
        });
        const total=this.selected.reduce((a,b)=>a+b,0);
        this.basket.string=total?`已取${this.pickedIds.length}味 · ${total}份`:'尚未取药';
        this.note.color = tint('#32624f');
        this.note.string = this.opened<0?'请按药单取药':'点纸上药材退回';
    }

}
