import {Camera,Color,Graphics,Label,Node,Vec3,view} from 'cc';
import {Badge} from './Badge';
import {Order,products} from './Day';
import {Media} from './Media';
import {stations} from './Routes';

const ink=(hex:string)=>new Color().fromHEX(hex);
const brass=ink('#efbf67'),dark=ink('#0c2a24');
const heatGreen='#184337',heatRed='#923a20';

// 炉火、汤碗和药柜从同一批未取药单生成。倒计时永远只属于正在煎的那一单。
export class HearthView {
    private readonly progress:Graphics;
    private progressWidth=-1;
    private hotState='';
    private readonly anchor=new Vec3();
    private readonly projected=new Vec3();
    private readonly bowlScreen=new Vec3();
    private readonly tag:Node;
    private readonly tickets:Node[];
    private readonly heat:Node;

    constructor(private camera:Camera,private overlay:Node,private media:Media,
                private timer:Label,private ready:Label[],private bowlTarget:Node,private cabinet:Label){
        this.tag=timer.node.parent!;
        this.progress=this.tag.getChildByName('Progress')!.getComponent(Graphics)!;
        this.tickets=ready.map(l=>l.node.parent!);
        this.heat=cabinet.node.parent!;
        media.icon(timer,'stove',-66,33);
        for(const ticket of ready)media.icon(ticket,'bowl',-65,34);
    }

    private meter(pot:Order){
        this.timer.string=pot.serial+' 号 · '+Math.ceil(pot.remaining)+' 秒';
        const filled=Math.round(124*(1-pot.remaining/products[pot.kind].duration));
        if(filled===this.progressWidth)return;
        this.progressWidth=filled;
        const g=this.progress;
        g.clear();
        g.fillColor=dark;g.roundRect(-62,-2,124,4,2);g.fill();
        if(filled>0){
            g.fillColor=brass;g.roundRect(-62,-2,filled,4,Math.min(2,filled/2));g.fill();
        }
    }

    shop(pot:Order|undefined,bowls:Order[],serving:Readonly<Vec3>){
        const count=bowls.length+Number(!!pot);
        this.tag.active=!!pot;
        this.bowlTarget.active=!!bowls.length;
        this.tickets.forEach((row,i)=>row.active=i<bowls.length);
        if(!count)return;

        const k=this.overlay.scale.x,v=view.getVisibleSize(),halfW=v.width/(2*k),halfH=v.height/(2*k);
        const [x,z]=stations.stoveTag;
        this.anchor.set(x,2.05,z);
        this.camera.convertToUINode(this.anchor,this.overlay,this.projected);
        const limit=halfW-106;
        const centerX=Math.max(-limit,Math.min(limit,this.projected.x));
        const top=centerX < -halfW+Math.max(78,halfW*.13)+326?194:263;
        const bottom=Math.max(-halfH+144,Math.min(top-(count-1)*54,this.projected.y+26));
        // 先靠近炉子排取汤签，煎药进度在上。取走一份后余下的签自动补位。
        for(let i=0;i<bowls.length;i++){
            this.ready[i].string=bowls[i].serial+' 号 · 取汤 ›';
            this.tickets[i].setPosition(centerX,bottom+i*54,0);
        }
        if(pot){
            this.tag.setPosition(centerX,bottom+bowls.length*54,0);
            this.meter(pot);
        }
        if(bowls.length){
            this.camera.convertToUINode(serving,this.overlay,this.bowlScreen);
            // 热区不吸附到屏幕边缘。放大后汤碗在画面外时仍可点炉边的签。
            this.bowlTarget.setPosition(this.bowlScreen.x,this.bowlScreen.y,0);
        }
    }

    inCabinet(pot:Order|undefined,bowls:Order[],partial:boolean){
        const bowl=bowls[0];
        this.heat.active=!!(pot||bowl);
        if(!this.heat.active)return;
        const state=bowl?'bowl':'stove';
        if(this.hotState!==state){
            this.media.icon(this.cabinet,state,-132,32);
            this.heat.getComponent(Badge)!.setFill(bowl?heatRed:heatGreen);
            this.hotState=state;
        }
        if(!bowl){
            this.cabinet.string=pot!.serial+' 号煎药中 · 还需 '+Math.ceil(pot!.remaining)+' 秒';
        }else if(pot){
            this.cabinet.string=bowl.serial+' 号取汤 ›     '+pot.serial+' 号煎制 '+Math.ceil(pot.remaining)+' 秒';
        }else if(bowls.length>1){
            this.cabinet.string=bowls.map(o=>o.serial).join('、')+' 号煎好 · 取 '+bowl.serial+' 号 ›';
        }else{
            this.cabinet.string=bowl.serial+' 号煎好 · '+(partial?'先取汤再续抓':'点此去取汤')+' ›';
        }
    }
}
