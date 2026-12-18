import {Color,KeyCode,Label,Node} from 'cc';
import {Progress, Resume, SaveBook, SaveSlot} from './SaveBook';
import {settings} from './Settings';
import {herbs,products} from './Day';

const node=(p:Node,name:string)=>p.getChildByName(name)!;
function text(p:Node,name:string,value:string,color?:string){
    const n=node(p,name);
    const label=n.getComponent(Label)??node(n,'Label').getComponent(Label)!;
    label.string=value;
    if(color)label.color=new Color().fromHEX(color);
}
function stamp(ms:number){
    const date=new Date(ms),two=(n:number)=>n<10?'0'+n:String(n);
    return two(date.getMonth()+1)+'/'+two(date.getDate())+' '+two(date.getHours())+':'+two(date.getMinutes());
}
function summary(game:Resume){
    const d=game.day;
    const phase=d.closed?'闭店账本':d.phase==='morning'?'清晨备货':game.service.paused?'暂停营业':'营业中';
    return '第 '+d.number+' 日 · '+phase+'     '+d.cash+' 文     '+(game.plans.active?'乙图':'甲图');
}
function detail(game:Resume){
    const d=game.day,stove=d.processing('stove');
    const profit=d.gross-d.wages-d.consumed.reduce((sum,n,i)=>sum+n*game.rules.herbs[herbs[i].name].cost,0);
    const ready=d.jobs.filter(o=>products[o.kind].station==='stove'&&o.stage==='ready'&&!game.service.collected.includes(o.serial));
    const line=ready.length?ready.map(o=>o.serial).join('、')+' 号待取':'';
    const work=stove?[line,stove.serial+' 号煎药 '+Math.ceil(stove.remaining)+' 秒'].filter(Boolean).join('  '):
        line?line:d.closed?'今日利润 '+profit+' 文':d.phase==='morning'?'预约 '+d.returns.length+' 位':
        !d.jobs.length&&!d.front&&d.arrivalRemaining>0?'进店还需 '+Math.ceil(d.arrivalRemaining)+' 秒':'在办 '+d.jobs.length+' 单';
    return '已处理 '+d.resolved+'/'+d.target+' 位  ·  '+['独自经营','抓药伙计','熟练伙计'][d.staff]+'  ·  '+work;
}
const title=(id:number)=>id?'手动档'+('一二三'[id-1]):'自动档';
type Action='new'|'load'|'save'|'delete';

export class SavePanel {
    private slots:SaveSlot[]=[];
    private starting=false;
    private confirm:Node;
    private pending:(()=>void)|null=null;
    private autoError='';
    constructor(private root:Node,private book:SaveBook,private capture:()=>Progress,private saveNow:()=>string,
                private start:(game?:Resume)=>void,private back:()=>void,private tap:()=>void){
        this.confirm=node(root,'Confirm');
        const click=(p:Node,name:string,action:()=>void)=>{
            const n=node(p,name);
            n.on(Node.EventType.TOUCH_END,()=>{
                if(!n.activeInHierarchy||Boolean(this.pending)!==(p===this.confirm))return;
                this.tap();action();
            });
        };
        for(const n of [root,this.confirm])node(n,'Shade').on(Node.EventType.TOUCH_START,()=>{});
        click(node(root,'Head'),'Back',back);
        click(root,'New',()=>this.ask('new',this.slots[0]));
        click(node(root,'Auto'),'Action',()=>{
            const auto=this.slots[0];
            if(this.starting&&auto.game)this.load(auto);
            else if(!this.starting&&this.autoError&&auto.game)this.ask('load',auto);
            else if(!this.starting)this.save(auto);
        });
        for(let i=1;i<=3;i++){
            const row=node(root,'Slot'+i);
            click(row,'Write',()=>{
                const slot=this.slots[i];
                if(slot.raw!==null)this.ask('save',slot);
                else this.save(slot);
            });
            click(row,'Load',()=>this.ask('load',this.slots[i]));
            click(row,'Delete',()=>this.ask('delete',this.slots[i]));
        }
        click(this.confirm,'No',()=>this.dismiss());
        click(this.confirm,'Yes',()=>{
            const fn=this.pending;
            this.dismiss();fn?.();
        });
    }

    show(slots:SaveSlot[],starting:boolean,ledger:boolean,error:string){
        this.slots=slots;
        this.starting=starting;
        this.autoError=error;
        this.dismiss();
        const header=node(this.root,'Head');
        node(header,'Back').active=!starting;
        text(header,'Back',ledger?'回到账本':'回药铺');
        text(header,'Subtitle',starting?'选择一份进度，接着打理药铺':'已暂停  ·  正在查看本机存档');
        const current=slots[0];
        const changed=current.game&&JSON.stringify(current.game.rules)!==JSON.stringify(settings);
        this.draw(error|| (current.backup?'自动档异常，继续经营将使用上一份备份。':
            changed?'配置有变，继续经营沿用原参数。重新开局使用新参数。':''),!!error||!!current.backup);
    }
    key(code:KeyCode){
        if(code===KeyCode.ESCAPE||code===KeyCode.KEY_M){
            if(this.pending)this.dismiss();
            else if(!this.starting)this.back();
        }
        if(code===KeyCode.ENTER&&this.starting&&!this.pending&&this.slots[0].game)this.load(this.slots[0]);
    }
    private dismiss(){this.pending=null;this.confirm.active=false}
    private ask(action:Action,slot:SaveSlot){
        const name=title(slot.id),previous=slot.game?summary(slot.game):name;
        const [question,reason,note,yes]=action==='new'?
            ['重新开局？','从第一日开始，覆盖自动档，按最新配置经营。','保留当前甲乙两图和三个手动档。','确认开局']:
            action==='load'?
            ['读取'+name+'？',previous,'将切换到所选进度和布局，替换当前自动档。手动档保留。','读取存档']:
            action==='delete'?
            ['删除'+name+'？',previous,'删除后无法找回，其他存档不受影响。','确认删除']:
            ['覆盖'+name+'？',previous,'将用当前进度和两张布局替换这份手动档。','确认覆盖'];
        this.confirm.active=true;
        text(this.confirm,'Question',question);text(this.confirm,'Reason',reason);
        text(this.confirm,'Note',note);text(this.confirm,'Yes',yes);
        this.pending=()=>{
            if(action==='new')this.load();
            else if(action==='load')this.load(slot);
            else if(action==='delete')this.remove(slot);
            else this.save(slot);
        };
    }

    private load(slot?:SaveSlot){
        if(slot&&!slot.game)return;
        const error=this.book.begin(this.slots[0],slot);
        if(error){this.update(error,true);return}
        this.start(slot?.game);
    }
    private save(slot:SaveSlot){
        if(this.starting)return;
        const error=slot.id?this.book.manual(slot,this.capture()):this.saveNow();
        if(!slot.id)this.autoError=error;
        this.update(error||('已写入'+title(slot.id)+'，可以从这里继续经营。'),!!error);
    }
    private remove(slot:SaveSlot){
        const error=this.book.manual(slot,null);
        this.update(error||('已删除'+title(slot.id)),!!error);
    }
    private update(message:string,bad:boolean){
        this.slots=this.book.list();
        this.draw(message,bad);
    }
    private draw(message:string,bad:boolean){
        const current=this.slots[0],auto=node(this.root,'Auto'),game=current.game;
        text(auto,'Type',current.backup?'上次备份':'自动存档');
        text(auto,'Time',game?stamp(game.savedAt):'本机');
        text(auto,'Summary',game?summary(game):current.problem||'暂无自动存档');
        text(auto,'Detail',game?detail(game):this.starting?'可读取手动档或重新开局':'请手动保存重要进度');
        node(auto,'Action').active=!!game||!this.starting;
        text(auto,'Action',this.starting?'继续经营':this.autoError&&game?'读取自动档':'立即保存');
        for(const slot of this.slots.slice(1)){
            const row=node(this.root,'Slot'+slot.id),value=slot.game;
            const used=slot.raw!==null;
            text(row,'Summary',value?summary(value):slot.problem||'空白存档',slot.problem?'#9e311e':'#4e301f');
            text(row,'Detail',value?stamp(value.savedAt)+'   '+detail(value):
                slot.problem?'其他存档仍可独立使用':this.starting?'进入药铺后可以在此留档':'保存本次进度和两张布局');
            node(row,'Write').active=!this.starting;
            text(row,'Write',used?'覆盖':'保存');
            node(row,'Load').active=!!value;
            node(row,'Load').setPosition(this.starting?294:326,0);
            node(row,'Delete').active=used;
        }
        text(this.root,'Notice',message||'仅保存在当前浏览器。清除站点数据会丢失存档。',bad?'#a53821':'#79583a');
    }
}
