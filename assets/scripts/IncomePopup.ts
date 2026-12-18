import {Camera,Color,Graphics,instantiate,Label,Node,UIOpacity,UITransform,Vec2,Vec3} from 'cc';
import {Media} from './Media';

const sides=[-1,1];

function child(parent:Node,name:string){
    const n=new Node(name);
    n.layer=parent.layer;
    parent.addChild(n);
    n.addComponent(UITransform);
    return n;
}

// 每个客人挂点首次成交时创建一次。浮字独立于交药后立即隐藏的客号牌。
export class IncomePopup {
    private readonly root:Node;
    private readonly opacity:UIOpacity;
    private readonly row:Node;
    private readonly amount:Label;
    private readonly coins:Node[];
    private readonly glints:Node[];
    private readonly head=new Vec3();
    private readonly screen=new Vec3();
    private start=0;
    private halfWidth=0;

    constructor(hud:Node,private media:Media){
        this.root=child(hud,'收款');
        this.opacity=this.root.addComponent(UIOpacity);
        this.row=child(this.root,'入账');
        const label=this.amount=child(this.row,'金额').addComponent(Label);
        label.node.setPosition(23,0);
        label.fontSize=37;
        label.lineHeight=46;
        label.isBold=true;
        label.color=new Color(255,232,104);
        label.enableOutline=true;
        label.outlineWidth=3;
        label.outlineColor=new Color(100,42,9);
        label.enableShadow=true;
        label.shadowColor=new Color(68,28,7,210);
        label.shadowOffset=new Vec2(0,-2);
        label.shadowBlur=1;
        media.icon(label,'coin',0,42);
        const icon=this.row.getChildByName('icon')!;
        this.coins=sides.map(()=>{
            const n=instantiate(icon);
            this.root.addChild(n);
            return n;
        });
        this.row.setSiblingIndex(-1);
        this.glints=sides.map(()=>{
            const n=child(this.root,'金光');
            const g=n.addComponent(Graphics);
            g.fillColor=new Color(255,249,179);
            g.strokeColor=new Color(230,129,26);
            g.lineWidth=1.5;
            g.moveTo(0,11);g.lineTo(2,2);g.lineTo(8,0);g.lineTo(2,-2);
            g.lineTo(0,-11);g.lineTo(-2,-2);g.lineTo(-8,0);g.lineTo(-2,2);
            g.close();g.fill();g.stroke();
            return n;
        });
        this.root.active=false;
    }

    play(fee:number,time:number){
        this.start=time;
        this.root.active=true;
        this.amount.string='+'+fee;
        this.amount.updateRenderData(true);
        const width=this.amount.node.getComponent(UITransform)!.width;
        this.halfWidth=width/2+23;
        this.media.icon(this.amount,'coin',-width/2+3,42);
    }

    // 使用营业中的场景时钟。暂停时保持当前帧，客人离店或读档换人时清除。
    update(time:number,camera:Camera,overlay:Node,position:Readonly<Vec3>,height:number,sold:boolean){
        if(!this.root.active)return;
        const t=time-this.start;
        if(!sold||t>=1.2){this.root.active=false;return}
        this.head.set(position.x,height,position.z);
        camera.convertToUINode(this.head,overlay,this.screen);
        const pop=Math.min(1,t/.25);
        const scale=1-.48*(1-pop)**3+.17*Math.sin(Math.PI*pop);
        // 客人向左下方离店，略向右错开，给左边的排队客人留出空间。
        const lift=17*(1-(1-pop)**2)+22*t;
        this.root.setPosition(this.screen.x+16,this.screen.y+lift,0);
        this.row.setScale(scale,scale,1);
        this.opacity.opacity=255*Math.min(1,(1.2-t)/.33);

        // 后两枚钱跟随音效的第二、三次碰响，沿抛物线向外翻转。
        sides.forEach((side,i)=>{
            const coin=this.coins[i];
            const u=(t-(i===0 ? .089 : .19))/.52;
            coin.active=u>0&&u<1;
            if(coin.active){
                const size=.62*Math.min(1,u*6,(1-u)*4);
                coin.setPosition(side*(12+(this.halfWidth+18)*u),8+196*u*(1-u),0);
                coin.setScale(size*(.15+.85*Math.abs(Math.cos(2*Math.PI*u))),size,1);
                coin.setRotationFromEuler(0,0,side*(25-70*u));
            }
            const sparkle=this.glints[i],phase=(t-.26-i*.21)/.46;
            sparkle.active=phase>0&&phase<1;
            if(sparkle.active){
                const k=Math.sin(phase*Math.PI);
                sparkle.setPosition(side*(this.halfWidth+7),i?17:-9,0);
                sparkle.setScale(k,k,1);
            }
        });
    }
}
