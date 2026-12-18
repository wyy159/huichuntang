import {sys} from 'cc';
import {Day, products} from './Day';
import {applySettings, settings, settingsSnapshot} from './Settings';
import {Cabinet, CabinetSnapshot} from './Cabinet';
import {Journal, JournalSnapshot} from './Journal';
import {LayoutBook, Plans} from './LayoutBook';
import type {Point} from './Routes';

export type ServiceState={
    keeper:Point;
    helper:Point;
    guests:{serial:number,at:Point}[];
    collected:number[];
    receiving:number|null;
    exchange:number;
    walking:boolean;
    steppedBack:boolean;
    paused:boolean;
    zoom:number;
};
export type Progress={
    day:Day;
    journal:JournalSnapshot;
    cabinet:CabinetSnapshot;
    plans:Plans;
    service:ServiceState;
};
export type Resume=Progress & {rules:typeof settings, savedAt:number};
export type SaveSlot={
    id:number;
    raw:string|null;
    game?:Resume;
    backup?:string;
    problem?:string;
};
const key=(id:number)=>'hct-business-v1-'+(id===0?'auto':id);
const backupKey=key(0)+'-previous';
const unavailable='本机存储不可用，请检查浏览器权限或剩余空间';
const conflict='其他页面已更新存档，请重新打开存档簿。可先另存到手动档';
const inconsistent='经营记录不完整，未写入本次进度，旧档已保留';

// 校验意外截断或损坏。内容只含游戏数据，不保存节点、材质或回调。
function checksum(payload:string){
    let sum=2166136261;
    for(let i=0;i<payload.length;i++)sum=Math.imul(sum^payload.charCodeAt(i),16777619);
    return (sum>>>0).toString(16);
}
function contents(progress:Progress){
    return JSON.stringify({...progress,day:progress.day.snapshot(),rules:settingsSnapshot()});
}
function pack(payload:string){
    const savedAt=Date.now();
    return JSON.stringify({version:1,savedAt,payload,checksum:checksum(savedAt+payload)});
}
function serviceState(value:unknown,day:Day):ServiceState{
    const state=value as ServiceState;
    const point=(p:Point)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&
        Math.abs(p[0])<=6.46&&p[1]>=-3.55&&p[1]<=6.91;
    if(!state||!point(state.keeper)||!point(state.helper)||
        ![state.walking,state.steppedBack,state.paused].every(b=>typeof b==='boolean')||
        !Number.isFinite(state.zoom)||state.zoom<.85||state.zoom>1.26||
        !Number.isFinite(state.exchange)||state.exchange<0||state.exchange>.481||
        (state.exchange>0&&day.active?.stage!=='ready')||
        (state.receiving!==null&&(state.receiving!==day.front?.serial||day.front?.stage!=='waiting')))
        throw Error('经营状态不完整');
    const guests=day.orders.filter(o=>o.seat>=0||o.stage==='enter'||o.stage==='waiting');
    if(!Array.isArray(state.guests)||state.guests.length!==guests.length||
        !guests.every(o=>o.portrait>=0&&state.guests.some(g=>g?.serial===o.serial&&point(g.at))))
        throw Error('到店客人与药单不符');
    if(!Array.isArray(state.collected)||new Set(state.collected).size!==state.collected.length||
        !state.collected.every(serial=>guests.some(o=>o.serial===serial&&o.stage==='ready'&&products[o.kind].station==='stove')))
        throw Error('取汤记录与药单不符');
    return state;
}

function unpack(raw:string):Resume{
    const envelope=JSON.parse(raw);
    if(envelope?.version!==1||typeof envelope.payload!=='string'||checksum(envelope.savedAt+envelope.payload)!==envelope.checksum)
        throw Error('存档版本或内容异常');
    const data=JSON.parse(envelope.payload);
    if(!Number.isSafeInteger(envelope.savedAt)||envelope.savedAt<=0||envelope.savedAt>8640000000000000)
        throw Error('存档日期异常');
    // 订单单价与配方 getter 读取当前配置。仅在同步解码期间借用该档的参数，
    // 每一格单独校验，浏览其他档案不会更改正在经营的参数。
    const before={...settings};
    try {
        if(applySettings(data.rules))throw Error('经营参数有误');
        const day=Day.restore(data.day);
        return {day,rules:{...settings},savedAt:envelope.savedAt,plans:LayoutBook.decode(data.plans),
            journal:Journal.decode(data.journal,day),cabinet:Cabinet.decode(data.cabinet,day),
            service:serviceState(data.service,day)};
    }finally{
        Object.assign(settings,before);
    }
}

export class SaveBook {
    // 记录本页面实际加载或写入的版本。查看列表不自动取得其他标签页的写权限。
    private head:string|null|undefined;
    private lastGood:string|null=null;

    private read(id:number):SaveSlot{
        const slot:SaveSlot={id,raw:null};
        try{
            const raw=slot.raw=sys.localStorage.getItem(key(id));
            if(raw!==null){
                try{slot.game=unpack(raw)}
                catch{slot.problem='记录损坏或版本不兼容'}
            }
            if(id===0&&!slot.game){
                const previous=sys.localStorage.getItem(backupKey);
                if(previous!==null){
                    try{
                        slot.game=unpack(previous);
                        slot.backup=previous;
                        slot.problem=undefined;
                    }catch{slot.problem='自动档和备份均无法读取'}
                }
            }
        }catch{slot.problem=unavailable}
        return slot;
    }
    list():SaveSlot[]{return [0,1,2,3].map(id=>this.read(id))}

    // 点击继续、读档或确认新局后，才允许替换列表上看到的自动档。
    begin(auto:SaveSlot,chosen?:SaveSlot):string{
        try{
            if(sys.localStorage.getItem(key(0))!==auto.raw||
                (auto.backup&&sys.localStorage.getItem(backupKey)!==auto.backup)||
                (chosen&&sys.localStorage.getItem(key(chosen.id))!==chosen.raw))return conflict;
            this.head=auto.raw;
            this.lastGood=auto.game?(auto.backup??auto.raw):null;
            return '';
        }catch{
            // 浏览器完全禁用本机存储时，仍允许在内存中开一局。
            if(!chosen&&auto.raw===null&&!auto.game){
                this.head=undefined;this.lastGood=null;
                return '';
            }
            return unavailable;
        }
    }

    auto(progress:Progress,force=false):string{
        try{
            const store=sys.localStorage;
            if(this.head===undefined)return unavailable;
            if(store.getItem(key(0))!==this.head)return conflict;
            const payload=contents(progress);
            // 切到后台再回来或仅打开菜单时，不要用同一份进度挤掉上一份备份。
            if(!force&&this.head&&this.head===this.lastGood&&JSON.parse(this.head).payload===payload)return '';
            const next=pack(payload);
            try{unpack(next)}catch{return inconsistent}
            // 先备份已知有效的旧档。即使空间不足，本次失败也不会清空旧记录。
            if(store.getItem(key(0))!==this.head)return conflict;
            if(this.lastGood&&this.lastGood===this.head)store.setItem(backupKey,this.lastGood);
            store.setItem(key(0),next);
            if(store.getItem(key(0))!==next)return unavailable;
            this.head=this.lastGood=next;
            return '';
        }catch{return unavailable}
    }
    manual(slot:SaveSlot,progress:Progress|null):string{
        if(slot.id<1||slot.id>3)return '只能修改手动档';
        try{
            const name=key(slot.id),store=sys.localStorage;
            if(store.getItem(name)!==slot.raw)return conflict;
            if(progress){
                const next=pack(contents(progress));
                try{unpack(next)}catch{return inconsistent}
                if(store.getItem(name)!==slot.raw)return conflict;
                store.setItem(name,next);
                if(store.getItem(name)!==next)return unavailable;
            }else{
                store.removeItem(name);
                if(store.getItem(name)!==null)return unavailable;
            }
            return '';
        }catch{return unavailable}
    }
}
