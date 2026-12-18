// 试玩时只改 build-templates/web-mobile/settings.json。
// 内置值用于 Creator 编辑器、未提供的字段和配置读取失败的情况。
const herbGroups = [
    ['白芍','陈皮','茯苓','甘草','红枣','山药'],
    ['菊花','薄荷','枸杞','莲子','玫瑰','山楂'],
    ['桂皮','金银花','紫苏','麦冬','乌梅','百合'],
    ['杏仁','桑叶','桂花','党参','龙眼','茶叶'],
    ['生姜','当归','白术','黄精','苍术','黄芪'],
];

function defaults() {
    const herbs: Record<string,{cost:number, initial:number}> = {};
    herbGroups.forEach((group,g)=>group.forEach((name,i)=>{
        herbs[name]={ cost:[5,4,6,3,4,5][i], initial:g===0?[2,1,1,2,0,0][i]:0 };
    }));
    return {
        keeperSpeed:5, helperSpeed:4, guestSpeed:2.6, exitSpeed:2.9,
        duration:[2.5,2.5,20], fees:[5,7,10],
        cash:100, firstGuests:7, guests:10, rumorBoost:2, stockLimit:12,
        firstGuestDelay:3, guestInterval:6,
        hireDay:2, hireFees:[0,100,240], reserve:16, herbs,
    };
}
export const settings=defaults();

// 存下当局实际使用的完整参数。读档继续走 applySettings 的范围和字段校验。
export function settingsSnapshot(){
    const s=settings;
    const 药材:Record<string,{进价:number,初始库存:number}>={};
    for(const name of Object.keys(s.herbs)){
        const h=s.herbs[name];
        药材[name]={进价:h.cost,初始库存:h.initial};
    }
    return {
        移动速度:{掌柜:s.keeperSpeed,伙计:s.helperSpeed,顾客:s.guestSpeed,离店:s.exitSpeed},
        制作秒数:{包药:s.duration[0],装贴:s.duration[1],煎药:s.duration[2]},
        加工费:{药包:s.fees[0],香贴:s.fees[1],代煎:s.fees[2]},
        经营:{启动资金:s.cash,首日客数:s.firstGuests,每日客数:s.guests,
            首客等待秒数:s.firstGuestDelay,进店间隔秒数:s.guestInterval,
            小道消息影响单数:s.rumorBoost,每味库存上限:s.stockLimit},
        雇工:{开放日:s.hireDay,抓药伙计:s.hireFees[1],熟练伙计:s.hireFees[2],保留资产:s.reserve},
        药材,
    };
}

function dict(value:unknown,key:string):Record<string,unknown> {
    if(!value || typeof value!=='object' || Array.isArray(value)) throw Error(key+'须为对象');
    return value as Record<string,unknown>;
}

// 所有字段校验通过后才替换整组配置，避免只更改进价却保留旧的订单或售价。
export function applySettings(input:unknown):string {
    try {
        const cfg=dict(input,'设置');
        const next=defaults();
        const groups:{path:string,row:Record<string,unknown>,keys:string[]}[]=[];
        function group(name:string, source=cfg, path=name){
            const row=dict(source[name]===undefined?{}:source[name],path);
            const keys:string[]=[];
            groups.push({path,row,keys});
            return (key:string, fallback:number, min:number, max:number, integer=true)=>{
                keys.push(key);
                const n=row[key]===undefined?fallback:row[key];
                if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))
                    throw Error(path+' / '+key+' 需为 '+min+' 至 '+max+' 的'+(integer?'整数':'数值'));
                return n;
            };
        }
        const speed=group('移动速度'), time=group('制作秒数'), fee=group('加工费');
        const day=group('经营'), hire=group('雇工');
        next.keeperSpeed=speed('掌柜',next.keeperSpeed,0.2,12,false);
        next.helperSpeed=speed('伙计',next.helperSpeed,0.2,12,false);
        next.guestSpeed=speed('顾客',next.guestSpeed,0.2,12,false);
        next.exitSpeed=speed('离店',next.exitSpeed,0.2,12,false);
        next.duration=['包药','装贴','煎药'].map((k,i)=>time(k,next.duration[i],0.1,600,false));
        next.fees=['药包','香贴','代煎'].map((k,i)=>fee(k,next.fees[i],0,999));
        next.cash=day('启动资金',next.cash,0,99999);
        next.firstGuests=day('首日客数',next.firstGuests,1,20);
        next.guests=day('每日客数',next.guests,1,20);
        next.firstGuestDelay=day('首客等待秒数',next.firstGuestDelay,0,60,false);
        next.guestInterval=day('进店间隔秒数',next.guestInterval,0,60,false);
        next.rumorBoost=day('小道消息影响单数',next.rumorBoost,0,3);
        next.stockLimit=day('每味库存上限',next.stockLimit,2,99);
        next.hireDay=hire('开放日',next.hireDay,1,999);
        next.hireFees[1]=hire('抓药伙计',next.hireFees[1],0,9999);
        next.hireFees[2]=hire('熟练伙计',next.hireFees[2],0,9999);
        next.reserve=hire('保留资产',next.reserve,0,9999);
        if(next.hireFees[2]<next.hireFees[1]) throw Error('熟练伙计费用不能低于抓药伙计');
        const herbs=dict(cfg.药材===undefined?{}:cfg.药材,'药材');
        const names=Object.keys(next.herbs);
        for(const name of names){
            const herb=group(name,herbs,'药材 / '+name), h=next.herbs[name];
            h.cost=herb('进价',h.cost,1,999);
            h.initial=herb('初始库存',h.initial,0,next.stockLimit);
        }
        function checkKeys(row:Record<string,unknown>, allowed:string[], path:string){
            for(const k of Object.keys(row)){
                if(allowed.indexOf(k)<0) throw Error('无法识别 '+path+k);
            }
        }
        checkKeys(cfg,['移动速度','制作秒数','加工费','经营','雇工','药材'],'');
        checkKeys(herbs,names,'药材 / ');
        for(const {path,row,keys} of groups)checkKeys(row,keys,path+' / ');
        Object.assign(settings,next);
        return '';
    } catch(e) {
        return e instanceof Error?e.message:'配置无效';
    }
}

export async function loadSettings():Promise<string> {
    try {
        const response=await fetch('./settings.json',{cache:'no-store'});
        if(!response.ok)return '无法读取 settings.json（'+response.status+'）';
        return applySettings(await response.json());
    } catch {
        return '请检查 settings.json 路径和 JSON 格式';
    }
}
