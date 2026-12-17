import {Color, Label, Node} from 'cc';
import {Badge} from './Badge';
import type {Day} from './Day';

const chapters=['初掌药铺','三样手艺','渐有起色','布置药铺'];
// 名称、提示、目标值。目标均可提前达成，未完成的条目不会卡住后面的章节。
const goals: [string,string,number][]=[
    ['购进一批药材','清晨进药市，添购至少一份药材。',1],
    ['开门迎客','备货完毕后，点「开门迎客」。',1],
    ['按方抓药','接下药单，在百子柜按方取齐药材。',1],
    ['交付第一单','把制好的药送到柜台，交给客人。',1],
    ['售出药包','在配药台包好药材，交付一份药包。',1],
    ['售出香贴','在配药台装好香贴，交给客人。',1],
    ['完成代煎','去药炉煎药，煎好后送到取药处。',1],
    ['收铺盘账','处理完当天所有来客，进入闭店经营。',1],
    ['累计成交十单','各日累计交付十笔药单。',10],
    ['熟悉六张方笺','累计交付六种不同方名的药单。',6],
    ['同时照看两单','手上有一单时，点左下药单再接一单。',2],
    ['请位好帮手','在「伙计」中招募一位伙计。',1],
    ['挪动家具','清晨或闭店时，移动或转动一件家具并保存。',1],
    ['置一盆兰花','挑个不挡路的空位，摆上兰花并保存。',1],
    ['调整药炉位置','移动药炉或改变朝向，留出取汤的通道。',1],
    ['新炉位交付代煎','用调整过的药炉煎好一单，交给客人。',1],
];
const layoutTasks=[12,13,14];
const jade='#16493e',tea='#845435',red='#a13d26',paper='#fff0cf';
const child=(p:Node,n:string)=>p.getChildByName(n)!;
function text(p:Node,n:string,s:string,color?:string){
    const label=child(p,n).getComponent(Label)!;
    label.string=s;
    if(color)label.color=new Color().fromHEX(color);
}

export class Journal {
    private readonly panel:Node;
    private readonly button:Node;
    readonly completedOn=goals.map(()=>0);
    private progress=goals.map(()=>0);
    private chapter=0;
    private day:Day|null=null;
    private priorSales=0;
    private names=new Set<string>();
    private flashUntil=0;
    private flash='';
    private earned:number[]=[];
    private flashedGoal=-1;
    private hintIndex=0;
    private lastHint='';
    get doneCount(){return this.completedOn.filter(Boolean).length}

    constructor(panel:Node,button:Node,sound:()=>void,back:()=>void){
        this.panel=panel;
        this.button=button;
        child(panel,'Shade').on(Node.EventType.TOUCH_END,()=>{});
        child(panel,'Back').on(Node.EventType.TOUCH_END,()=>{sound();back()});
        chapters.forEach((_,i)=>child(panel,'Chapter'+i).on(Node.EventType.TOUCH_END,()=>{
            sound();this.chapter=i;this.draw();
        }));
    }

    show(day:Day,time:number){
        this.refresh(day,time);
        const layoutFlash=time<this.flashUntil&&this.flashedGoal>=12;
        this.chapter=Math.floor((layoutFlash?this.flashedGoal:this.hintIndex)/4);
        this.draw();
    }

    // 只接收确认后的布局与成交事件。恢复已保存的布局时直接记入，不重播达成提示。
    recordLayout(day:Day,adjusted:boolean,planted:boolean,movedStove:boolean):void{
        if(adjusted||movedStove)this.complete(day,12);
        if(planted)this.complete(day,13);
        if(movedStove)this.complete(day,14);
    }

    recordBrewSale(day:Day):void{
        if(day.counts[2]>0)this.complete(day,15);
    }

    private complete(day:Day,index:number){
        if(this.completedOn[index])return;
        this.completedOn[index]=day.number;
        this.progress[index]=goals[index][2];
        if(this.day===day)this.earned.push(index);
    }

    refresh(day:Day,time:number){
        if(this.day!==day){
            if(this.day)this.priorSales+=this.day.served;
            this.day=day;
            this.flashUntil=0;
            this.earned.length=0;
        }
        let concurrent=0,grabbed=false;
        for(const o of day.orders){
            if(o.stage==='sold')this.names.add(o.recipe.name);
            if(o.stage==='picked'||o.stage==='processing'||o.stage==='ready'||o.stage==='sold')grabbed=true;
            if(o.stage==='accepted'||o.stage==='picked'||o.stage==='processing'||o.stage==='ready')concurrent++;
        }
        const total=this.priorSales+day.served;
        const now=[day.bought,Number(day.phase!=='morning'),Number(grabbed),total,
            ...day.counts,Number(day.closed),total,this.names.size,concurrent,day.staff];
        for(let i=0;i<now.length;i++){
            if(this.completedOn[i])continue;
            this.progress[i]=Math.max(this.progress[i],now[i]);
            if(this.progress[i]>=goals[i][2])this.complete(day,i);
        }
        const count=this.earned.length;
        if(count){
            this.flashedGoal=this.earned[0];
            this.flash='已达成 · '+goals[this.flashedGoal][0]+(count>1?' 等'+count+'项':'');
            this.flashUntil=time+2.8;
            this.earned.length=0;
        }
        // 第一次上炉时就提醒玩家穿插接单，别等汤药交付后才介绍这项任务。
        const next=day.front;
        const canOverlap=!this.completedOn[10]&&day.processing('stove')&&next?.stage==='waiting'&&!day.missing(next).length;
        const priority=day.phase==='morning'?[0,1,...layoutTasks,11]:
            day.closed?[7,...layoutTasks]:[2,3,4,5,6,10,8,9,7,11];
        if(day.phase==='business'&&this.completedOn[14])priority.push(15);
        const pending=canOverlap?10:priority.find(i=>!this.completedOn[i])??this.completedOn.findIndex(d=>!d);
        this.hintIndex=pending<0?goals.length-1:pending;
        const layoutPending=layoutTasks.indexOf(pending)>=0;
        const prompt=pending<0?'四卷俱全 · 查看手记':
            layoutPending&&day.phase==='business'?'收铺后可布置药铺':
            day.closed&&!layoutPending?'回看手记 · 明日再续':goals[pending][0];
        const earned=time<this.flashUntil;
        const hint=earned?this.flash:prompt;
        if(hint===this.lastHint)return;
        this.lastHint=hint;
        text(this.button,'Count',this.doneCount+' / '+goals.length);
        text(this.button,'Hint',hint,earned?'#ffed96':paper);
        this.button.getComponent(Badge)!.setFill(earned?'#984323':'#173f38f5');
    }

    private draw(){
        text(this.panel,'Progress','已完成 '+this.doneCount+' / '+goals.length+' 项');
        text(this.panel,'Heading','卷'+'一二三四'[this.chapter]+'　'+chapters[this.chapter]);
        chapters.forEach((name,i)=>{
            const tab=child(this.panel,'Chapter'+i);
            const done=this.completedOn.slice(i*4,i*4+4).filter(Boolean).length;
            tab.getComponent(Badge)!.setFill(i===this.chapter?jade:tea);
            text(tab,'Label',name);
            text(tab,'Score',done+' / 4');
        });
        for(let j=0;j<4;j++){
            const i=this.chapter*4+j;
            const row=child(this.panel,'Row'+j),mark=child(row,'Mark'),date=this.completedOn[i];
            const [name,tip,target]=goals[i];
            mark.getComponent(Badge)!.setFill(date?jade:'#e5ca94');
            text(mark,'Tick',date?'✓':String(j+1),date?paper:tea);
            text(row,'Title',name,date?jade:'#522f20');
            text(row,'Tip',tip);
            text(row,'Status',date?'第 '+date+' 日完成':this.progress[i]+' / '+target,date?jade:red);
        }
    }
}
