import {sys} from 'cc';
import {Layout, Piece, originalLayout, validateLayout} from './Routes';

const storageKey='hct-floorplans-v1';
export type Plans={active:number,slots:Layout[]};
const copy=(layout:Layout)=>layout.map(p=>({...p}));
export const samePlacement=(a:Piece,b:Piece)=>a.x===b.x&&a.z===b.z&&a.r===b.r;
export function changed(a:Layout,b:Layout){
    return a.length!==b.length||a.some(p=>!b.some(q=>p.id===q.id&&samePlacement(p,q)));
}

// Only the approved plan drives the shop. A second, unfinished sketch can be kept for later.
function defaults():Plans {
    const first=originalLayout(),second=originalLayout();
    const stove=second.find(p=>p.kind==='stove')!;
    stove.x=.25;stove.z=-3.25;
    return {active:0,slots:[first,validateLayout(second)?copy(first):second]};
}
function decode(raw:unknown):Layout|null {
    if(!Array.isArray(raw)||raw.length<4||raw.length>10)return null;
    const ids=new Set<string>(),out:Layout=[];
    for(const p of raw){
        if(!p||typeof p.id!=='string'||ids.has(p.id))return null;
        if(p.kind==='plant'?!/^plant[1-6]$/.test(p.id):
            (p.kind!==p.id||['cabinet','desk','stove','seating'].indexOf(p.id)<0))return null;
        if(!Number.isInteger(p.r)||p.r<0||p.r>3||
           !Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.abs(p.x)>6.75||Math.abs(p.z)>4)return null;
        ids.add(p.id);
        out.push({kind:p.kind,id:p.id,x:p.x,z:p.z,r:p.r});
    }
    return originalLayout().every(p=>ids.has(p.id))?out:null;
}

// 每次拖拽松手只记一步，不把经过的每格都存成一条撤销记录。
class Draft {
    private past:Layout[]=[];
    private future:Layout[]=[];
    value:Layout;
    constructor(source:Layout){this.value=copy(source)}
    get canUndo(){return !!this.past.length}
    get canRedo(){return !!this.future.length}
    change(next:Layout){
        if(!changed(next,this.value))return;
        if(this.past.length>=60)this.past.shift();
        this.past.push(this.value);
        this.future=[];
        this.value=next;
    }
    undo(){
        if(!this.canUndo)return;
        this.future.push(this.value);
        this.value=this.past.pop()!;
    }
    redo(){
        if(!this.canRedo)return;
        this.past.push(this.value);
        this.value=this.future.pop()!;
    }
}

export class LayoutBook {
    private saved=defaults();
    private drafts:Draft[]=[];
    warning='';
    index=0;

    constructor(){
        try {
            const raw=sys.localStorage.getItem(storageKey);
            if(!raw)return;
            const data=JSON.parse(raw),slot=data?.active;
            if(data?.version!==1||!(slot===0||slot===1)||!Array.isArray(data.slots))throw Error();
            const plans=this.saved.slots;
            for(const i of [0,1]){
                const group=decode(data.slots[i]);
                if(group)plans[i]=group;
                else this.warning='布置记录不完整，已恢复对应样板';
            }
            if(validateLayout(plans[slot])){
                this.warning='旧布局通道不通，当前方案已恢复为原铺';
                plans[slot]=originalLayout();
            }
            this.saved.active=slot;
        }catch{
            this.warning='未能读取本机布置，已使用原铺';
        }
    }
    get active(){return this.saved.active}
    get layout(){return this.saved.slots[this.active]}
    // 经营档只引用已确认的两张图，编辑中的预览和撤销栈不进入档案。
    snapshot():Plans{return {active:this.active,slots:this.saved.slots.map(copy)}}
    static decode(raw:unknown):Plans{
        const plans=raw as Plans;
        if(!plans||![0,1].includes(plans.active)||!Array.isArray(plans.slots)||plans.slots.length!==2)
            throw Error('布置记录不完整');
        const a=decode(plans.slots[0]),b=decode(plans.slots[1]);
        if(!a||!b||validateLayout(plans.active?b:a))throw Error('存档内的铺面不可营业');
        return {active:plans.active,slots:[a,b]};
    }
    restore(plans:Plans){
        this.saved={active:plans.active,slots:plans.slots.map(copy)};
        this.index=plans.active;
        this.drafts=[];
        this.warning='';
    }
    get draft(){return this.drafts[this.index]}
    get other(){return this.drafts[1-this.index].value}
    get dirty(){return this.drafts.some((d,i)=>changed(d.value,this.saved.slots[i]))}
    begin(){
        this.index=this.active;
        this.drafts=this.saved.slots.map(p=>new Draft(p));
    }
    copyFromOther(){this.draft.change(copy(this.other))}
    commit():boolean{
        if(validateLayout(this.draft.value))throw Error('无法启用未完成的布局');
        this.saved={active:this.index,slots:this.drafts.map(d=>copy(d.value))};
        try {
            sys.localStorage.setItem(storageKey,JSON.stringify({version:1,...this.saved}));
            return true;
        }catch{
            // Browser storage can be unavailable. The current session can still use both plans.
            return false;
        }
    }
}
