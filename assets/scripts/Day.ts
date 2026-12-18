// 日经营与各张药单的状态。时间由场景推进，纯规则可独立测试。
import {settings} from './Settings';
import {makeRumor} from './Rumor';
import type {Rumor} from './Rumor';
export const capacity = 3;
export const herbs = [
    { name: '白芍', slot: 24 },
    { name: '陈皮', slot: 27 },
    { name: '茯苓', slot: 26 },
    { name: '甘草', slot: 29 },
    { name: '红枣', slot: 23 },
    { name: '山药', slot: 13 },
    { name: '菊花', slot: 0 },
    { name: '薄荷', slot: 1 },
    { name: '枸杞', slot: 2 },
    { name: '莲子', slot: 3 },
    { name: '玫瑰', slot: 4 },
    { name: '山楂', slot: 5 },
    { name: '桂皮', slot: 6 },
    { name: '金银花', slot: 7 },
    { name: '紫苏', slot: 8 },
    { name: '麦冬', slot: 9 },
    { name: '乌梅', slot: 10 },
    { name: '百合', slot: 11 },
    { name: '杏仁', slot: 12 },
    { name: '桑叶', slot: 14 },
    { name: '桂花', slot: 15 },
    { name: '党参', slot: 16 },
    { name: '龙眼', slot: 17 },
    { name: '茶叶', slot: 18 },
    { name: '生姜', slot: 19 },
    { name: '当归', slot: 20 },
    { name: '白术', slot: 21 },
    { name: '黄精', slot: 22 },
    { name: '苍术', slot: 25 },
    { name: '黄芪', slot: 28 },
].map(h=>({...h,get cost(){return settings.herbs[h.name].cost;},get initial(){return settings.herbs[h.name].initial;},drawer: '一二三四五'[Math.floor(h.slot/6)]+'排'+'一二三四五六'[h.slot%6]+'屉'}));

// 按药单上的份数消耗游戏库存。售价为实际耗药成本加一笔加工费。
export const products = [
    { name: '药包', icon: 'pack', work: '包药', station: 'desk', get duration(){return settings.duration[0]} },
    { name: '香贴', icon: 'patch', work: '装贴', station: 'desk', get duration(){return settings.duration[1]} },
    { name: '代煎', icon: 'bowl', work: '煎制', station: 'stove', get duration(){return settings.duration[2]} },
] as const;
const requests = [
    { kind: 0, items: [0, 1], quantities: [2,1] },
    { kind: 1, items: [2, 3], quantities: [1,2] },
    { kind: 2, items: [4, 5], quantities: [2,1] },
    { kind: 0, items: [3, 4], quantities: [1,1] },
    { kind: 1, items: [1, 2], quantities: [2,1] },
    { kind: 2, items: [0, 5], quantities: [1,2] },
    { kind: 0, items: [1, 4], quantities: [1,1] },
];
// 风物名和功用为游戏内委托设定。每一册都能在早市查到，对应同一套订单数据。
const names = [
    ['春和散','松风贴','枣香饮','暖春包','橘香贴','白露饮','橘枣包'],
    ['秋风散','莲心贴','绛霞饮','花信包','薄荷贴','金菊饮','花间包'],
    ['桂香散','青枝贴','梅雪饮','月影包','流芳贴','玉桂饮','银花包'],
    ['杏林散','金桂贴','龙眼饮','远山包','桑香贴','杏花饮','青桑包'],
    ['茶山散','白术贴','苍山饮','丰年包','姜香贴','云雾饮','春雨包'],
];
const uses=['行旅提神','随身留香','暖身解乏','驱寒御风','醒神解倦','安眠好梦','舒缓疲惫'];
export const recipes = names.map((group,g)=>requests.map(({kind,items,quantities},i)=>{
    const ids=items.map(id=>id+6*g);
    return {name:group[i],effect:uses[i],kind,items:ids,quantities,
        get cost(){return ids.reduce<number>((s,id,k)=>s+herbs[id].cost*quantities[k],0);},
        get fee():number{return this.cost+settings.fees[kind];}};
}));
export type Recipe = typeof recipes[number][number];

type Stage = 'deferred' | 'enter' | 'waiting' | 'accepted' | 'picked' | 'processing' | 'ready' | 'sold' | 'declined';
export interface Order {
    readonly serial: number;
    readonly recipe: Recipe;
    readonly returning: boolean;
    portrait: number;
    seat: number;
    remaining: number;
    readonly kind: number;
    readonly items: readonly number[];
    readonly need: readonly number[];
    readonly fee: number;
    stage: Stage;
}

export const dailyLimit = (day: number) => day === 1 ? settings.firstGuests : settings.guests;

// 方笺与药材数量由目录决定。只保存方名和变化的部分，读档后仍使用同一个 Recipe 实例。
type OrderSnapshot = Pick<Order,'serial'|'returning'|'portrait'|'seat'|'remaining'|'stage'> & {recipe:string};
export interface DaySnapshot {
    number:number;
    target:number;
    phase:Day['phase'];
    arrivalRemaining:number;
    openingCash:number;
    cash:number;
    staff:number;
    wages:number;
    bought:number;
    morningSpent:number;
    stock:number[];
    shortages:number[];
    rumor:{line:string,herb:number,changed:number,orders:string[]};
    returns:OrderSnapshot[];
    carry:OrderSnapshot[];
    orders:OrderSnapshot[];
    active:number|null;
}

const recipeIndex=new Map<string,Recipe>();
for(const group of recipes)for(const recipe of group)recipeIndex.set(recipe.name,recipe);

function createOrder(recipe:Recipe,serial:number,returning:boolean,portrait:number):Order {
    const {kind,items,quantities,fee}=recipe;
    const need=herbs.map(()=>0);
    items.forEach((id,i)=>need[id]=quantities[i]);
    return {kind,items,need,fee,serial,stage:'enter',seat:-1,remaining:0,recipe,returning,portrait};
}
function snapshotOrder(o:Order):OrderSnapshot {
    return {serial:o.serial,recipe:o.recipe.name,returning:o.returning,portrait:o.portrait,
        seat:o.seat,stage:o.stage,remaining:o.remaining};
}

function check(ok:unknown,field:string):asserts ok {
    if(!ok)throw Error('经营存档异常 · '+field);
}
const integer=(v:number,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function readRecipe(name:string) {
    const recipe=recipeIndex.get(name);
    check(recipe,'方笺');
    return recipe;
}
const stages:Stage[]=['deferred','enter','waiting','accepted','picked','processing','ready','sold','declined'];
function readOrder(s:OrderSnapshot):Order {
    check(s&&integer(s.serial,1,Math.max(settings.firstGuests,settings.guests))&&
        typeof s.returning==='boolean'&&integer(s.portrait,-1,4)&&stages.indexOf(s.stage)>=0,'药单');
    const o=createOrder(readRecipe(s.recipe),s.serial,s.returning,s.portrait);
    const working=s.stage==='accepted'||s.stage==='picked'||s.stage==='processing'||s.stage==='ready';
    check(working?integer(s.seat,0,capacity-1):s.seat===-1,'候药座位');
    check(s.stage==='processing'?
        Number.isFinite(s.remaining)&&s.remaining>0&&s.remaining<=products[o.kind].duration:s.remaining===0,'制作计时');
    o.stage=s.stage;
    o.seat=s.seat;
    o.remaining=s.remaining;
    return o;
}

export class Day {
    readonly number: number;
    readonly target: number;
    readonly orders: Order[] = [];
    readonly stock: number[];
    readonly counts = products.map(() => 0);
    readonly consumed = herbs.map(() => 0);
    readonly shortages = herbs.map(() => 0);
    readonly openingCash:number;
    readonly featured:number;
    readonly returns:Order[];
    readonly deferred:Order[]=[];
    readonly carry:Order[];
    phase:'morning'|'business'|'evening'='morning';
    arrivalRemaining=0;
    readonly rumor:Rumor;
    readonly reserved=herbs.map(()=>0);
    bought=0;
    morningSpent=0;
    cash:number;
    staff = 0; // 0 掌柜独自经营，1 伙计备料，2 熟手兼送货
    gross = 0;

    wages = 0;
    declined = 0;
    active: Order | null = null;
    // 场景在帧末合并同帧的存档请求。倒计时由定时存档捕获，归零时再递增。
    revision = 0;

    constructor(number = 1, previous?: Day, random:()=>number=Math.random,
                saved?:Pick<Day,'openingCash'|'stock'|'returns'|'carry'|'rumor'>) {
        this.number = number;
        this.target = dailyLimit(number);
        this.featured=number===1?0:1+(number-2)%4;
        if(saved){
            // 不经过新日抽单或跨日递延；上次确认的采购已反映在库存里。
            this.openingCash=this.cash=saved.openingCash;
            this.stock=saved.stock.slice();
            this.returns=saved.returns;
            this.carry=saved.carry;
            this.rumor=saved.rumor;
            return;
        }
        this.cash=this.openingCash=previous?.cash??settings.cash;
        this.stock=previous?previous.stock.slice():herbs.map(h=>h.initial);
        this.staff=previous?.staff??0;
        // 只带上次约回的单子，回访时重新分配当日客号。
        const booked=previous?[...previous.carry,...previous.deferred]:[];
        this.returns=booked.slice(0,this.target);
        this.carry=booked.slice(this.target);
        this.rumor=makeRumor(number,this.featured,this.target,this.returns,recipes,herbs,settings.rumorBoost,random);
    }
    hasRecipe(name:string){return recipeIndex.has(name)}

    snapshot():DaySnapshot {
        const {number,target,phase,openingCash,cash,staff,wages,bought,morningSpent,rumor}=this;
        return {number,target,phase,openingCash,cash,staff,wages,bought,morningSpent,
            arrivalRemaining:this.arrivalRemaining,
            stock:this.stock.slice(),shortages:this.shortages.slice(),
            rumor:{line:rumor.line,herb:rumor.herb,changed:rumor.changed,orders:rumor.orders.map(r=>r.name)},
            returns:this.returns.map(snapshotOrder),carry:this.carry.map(snapshotOrder),
            orders:this.orders.map(snapshotOrder),active:this.active?.serial??null};
    }

    /** 由外层先还原本局经营参数。整份检查完毕才返回新对象，不修改现有营业日。 */
    static restore(raw:unknown):Day {
        const s=raw as DaySnapshot;
        check(s&&integer(s.number,1,Number.MAX_SAFE_INTEGER-1)&&s.target===dailyLimit(s.number),'营业日');
        check(s.phase==='morning'||s.phase==='business'||s.phase==='evening','营业阶段');
        check(integer(s.openingCash)&&integer(s.cash)&&integer(s.bought)&&Number.isSafeInteger(s.morningSpent),'收支');
        check(integer(s.staff,0,2)&&(!s.staff||s.number>=settings.hireDay)&&
            settings.hireFees.slice(0,s.staff+1).some(cost=>settings.hireFees[s.staff]-cost===s.wages),'雇工');
        for(const row of [s.stock,s.shortages]){
            check(Array.isArray(row)&&row.length===herbs.length,'药材数量');
            for(const n of row)check(integer(n),'药材份数');
        }
        check(Array.isArray(s.orders)&&s.orders.length<=s.target&&Array.isArray(s.returns)&&
            Array.isArray(s.carry)&&s.returns.length<=s.target&&(!s.carry.length||s.returns.length===s.target)&&
            s.returns.length+s.carry.length<=Math.max(settings.firstGuests,settings.guests)&&
            (s.number>1||!s.returns.length),'客人名册');
        const returns=Array.from(s.returns,readOrder),carry=Array.from(s.carry,readOrder);
        check([...returns,...carry].every(o=>o.stage==='deferred'),'预约');
        const r=s.rumor;
        check(r&&typeof r.line==='string'&&r.line.length>0&&r.line.length<=128&&
            integer(r.herb,-1,herbs.length-1)&&integer(r.changed,0,settings.rumorBoost)&&
            Array.isArray(r.orders)&&r.orders.length===s.target,'小道消息');
        const rumor={line:r.line,herb:r.herb,changed:r.changed,orders:Array.from(r.orders,readRecipe)};
        check(returns.every((o,i)=>o.recipe===rumor.orders[i]),'预约方笺');
        const d=new Day(s.number,undefined,undefined,{openingCash:s.openingCash,stock:s.stock,returns,carry,rumor});
        d.phase=s.phase;
        d.cash=s.cash;d.staff=s.staff;d.wages=s.wages;
        d.bought=s.bought;d.morningSpent=s.morningSpent;
        d.shortages.splice(0,d.shortages.length,...s.shortages);
        d.orders.push(...Array.from(s.orders,readOrder));
        d.rebuildTotals(s.active);
        // 旧档没有进店计时，沿用原先的进店资格，不重新等待一次。
        const wait=s.arrivalRemaining===undefined?0:s.arrivalRemaining;
        check(Number.isFinite(wait)&&wait>=0&&wait<=d.arrivalDelay,'进店计时');
        d.arrivalRemaining=wait;
        return d;
    }

    // 从到店记录一次重建预留、耗用、已售和递延。不可调用 accept / pick / deliver 重扣药或重复入账。
    private rebuildTotals(active:number|null){
        const seats=new Set<number>(),portraits=new Set<number>(),busy=new Set<string>();
        const unfilled=herbs.map(()=>0);
        let queued=false;
        for(const [i,o] of this.orders.entries()){
            const booking=this.returns[i];
            check(o.serial===i+1&&o.recipe===this.rumor.orders[i]&&o.returning===!!booking&&
                (!booking||booking.portrait<0||o.portrait===booking.portrait),'到店顺序');
            if(o.stage==='waiting'||o.stage==='enter')queued=true;
            else check(!queued,'排队顺序');
            if(o.seat>=0){
                check(!seats.has(o.seat),'重复占座');
                seats.add(o.seat);
            }
            if(o.portrait>=0&&(o.seat>=0||queued)){
                check(!portraits.has(o.portrait),'客人重复');
                portraits.add(o.portrait);
            }
            if(o.stage==='processing'){
                const station=products[o.kind].station;
                check(!busy.has(station),'工作站占用');
                busy.add(station);
            }
            if(o.stage==='deferred')this.deferred.push(o);
            if(o.stage==='declined')this.declined++;
            if(o.stage==='sold'){
                this.counts[o.kind]++;
                this.gross+=o.fee;
            }
            for(const id of o.items){
                if(o.stage==='accepted')this.reserved[id]+=o.need[id];
                else if(o.stage==='declined'||o.stage==='deferred')unfilled[id]+=o.need[id];
                else if(o.seat>=0||o.stage==='sold')this.consumed[id]+=o.need[id];
            }
        }
        check(this.stock.every((n,i)=>this.reserved[i]<=n&&n+this.consumed[i]<=settings.stockLimit&&
            this.shortages[i]<=unfilled[i]),'库存或缺货记录');
        check(this.cash===this.openingCash+this.net,'账本余额');
        check(this.arrived-this.resolved<=capacity&&this.closed===(this.resolved===this.target),'结账进度');
        if(this.phase==='morning'&&this.arrived){
            check(this.number%2===0&&this.target>1&&!this.returns.length&&this.arrived===1&&
                !this.jobs.length&&!this.served,'早客');
        }
        if(active!==null){
            check(integer(active,1,this.arrived),'当前客号');
            this.active=this.orders[active-1];
            check(this.active.seat>=0&&this.active!==this.processing('stove'),'当前药单');
        }else check(!this.nextJob(),'未选药单');
        const table=this.processing('desk');
        check(!table||this.active===table,'配药台操作');
    }
    open(){
        if(this.phase!=='morning')return false;
        this.phase='business';
        this.arrivalRemaining=this.arrivalDelay;
        this.revision++;
        return true;
    }
    // 进退货整篮结算。按原进价回收存药，误购仍能在下个清晨换货。
    trade(delta:readonly number[]){
        if(this.phase!=='morning'||delta.length!==herbs.length)return false;
        let cost=0;
        for(let i=0;i<herbs.length;i++){
            const next=this.stock[i]+delta[i];
            if(!Number.isInteger(delta[i])||next<0||next>settings.stockLimit)return false;
            cost+=delta[i]*herbs[i].cost;
        }
        if(cost>this.cash||!delta.some(n=>n!==0))return false;
        delta.forEach((n,i)=>this.stock[i]+=n);
        this.cash-=cost;
        this.morningSpent+=cost;
        this.bought+=delta.reduce((sum,n)=>sum+Math.max(0,n),0);
        this.revision++;
        return true;
    }
    get purchases(){return this.morningSpent;}
    get materialCost(){return this.consumed.reduce((s,n,i)=>s+n*herbs[i].cost,0);}
    get profit(){return this.gross-this.materialCost-this.wages;}
    get arrived() { return this.orders.length; }
    get served() { return this.counts.reduce((a, b) => a + b, 0); }
    get resolved() { return this.served + this.declined + this.deferred.length; }
    get closed() { return this.phase==='evening'; }
    private checkClosing(){if(this.resolved===this.target)this.phase='evening';}
    get net() { return this.gross - this.purchases - this.wages; }

    // 订单序号终日不变。排队顺序与桌椅、角色挂点均无关。
    get queue() { return this.orders.filter(o => o.stage === 'enter' || o.stage === 'waiting'); }
    get front() { return this.orders.find(o => o.stage === 'enter' || o.stage === 'waiting'); }

    private get arrivalDelay(){
        if(this.phase!=='business'||this.arrived>=this.target)return 0;
        // 已约回或婉拒的早客仍占首位名额。后续间隔从正式开门时起算。
        return this.arrived===0?settings.firstGuestDelay:settings.guestInterval;
    }
    // 店满时只等到零，不积攒进店名额。场景还要等门口让开再放行。
    elapseArrival(seconds:number){
        if(this.phase!=='business'||this.arrivalRemaining<=0||!Number.isFinite(seconds)||seconds<=0)return;
        this.arrivalRemaining-=seconds;
        if(this.arrivalRemaining<1e-6){
            this.arrivalRemaining=0;
            this.revision++;
        }
    }

    // 隔日有一位早客，已有预约时专心备货。开门后沿用同一队列和当日名额。
    get canAdmit(){
        const early=this.phase==='morning' && this.target>1 && this.number%2===0 && !this.returns.length && !this.arrived;
        return (early||this.phase==='business') && this.arrived<this.target && this.arrived-this.resolved<capacity;
    }
    admit(): Order | null {
        if (!this.canAdmit) return null;
        const returning=this.returns[this.arrived];
        const recipe=returning?.recipe??this.rumor.orders[this.arrived];
        const order=createOrder(recipe,this.arrived+1,!!returning,returning?.portrait??-1);
        this.orders.push(order);
        this.arrivalRemaining=this.arrivalDelay;
        this.revision++;
        return order;
    }

    private owns(order: Order) {
        return this.orders[order.serial - 1] === order;
    }

    joinLine(order: Order) {
        if (this.owns(order) && order.stage === 'enter') {
            order.stage = 'waiting';
            this.revision++;
        }
    }

    available(id:number,own?:Order){
        const locked=own?.stage==='accepted'&&this.owns(own)?own.need[id]:0;
        return this.stock[id]-this.reserved[id]+locked;
    }
    missing(order: Order) {
        return order.items.filter(id => this.available(id,order)<order.need[id]);
    }

    get jobs(){return this.orders.filter(o=>o.seat>=0);}
    processing(station:'desk'|'stove'){
        return this.orders.find(o=>o.stage==='processing'&&products[o.kind].station===station);
    }
    // 抓好的药包可以在炉旁候制。桌面一次只能做一张方。
    blocked(o:Order){
        return o.stage==='picked'&&!!this.processing(products[o.kind].station);
    }
    select(o:Order){
        if(!this.owns(o)||o.seat<0||o.stage==='processing'||this.processing('desk'))return false;
        if(this.active!==o)this.revision++;
        this.active=o;
        return true;
    }
    nextJob(){
        const jobs=this.jobs;
        return jobs.find(o=>o.stage==='ready')??jobs.find(o=>o.stage!=='processing'&&!this.blocked(o))??null;
    }
    // 同一时刻炉、案可各运行一单。煎好后等待交付，不打断掌柜手上的工作。
    elapse(seconds:number){
        if(seconds<=0||!Number.isFinite(seconds))return;
        for(const o of this.orders){
            if(o.stage!=='processing')continue;
            o.remaining=Math.max(0,o.remaining-seconds);
            if(o.remaining<1e-6)this.finish(o);
        }
    }

    private recordShortage(order:Order){
        for(const id of this.missing(order))this.shortages[id]+=order.need[id]-this.available(id,order);
    }

    // 缺货只能约回或婉拒。接单不会改变库存或扣款。
    accept(order: Order) {
        if (this.phase!=='business'||this.processing('desk') || this.front !== order || order.stage !== 'waiting') return false;
        if (this.missing(order).length) return false;
        // 预留至确认抓药时才正式出库。给每位在办客人分配独立的候药座。
        let seat=0;
        while(this.orders.some(o=>o.seat===seat))seat++;
        order.seat=seat;
        for(const id of order.items)this.reserved[id]+=order.need[id];
        order.stage = 'accepted';
        this.active = order;
        this.revision++;
        return true;
    }

    decline(order: Order) {
        if (this.processing('desk') || this.front !== order || order.stage !== 'waiting') return false;
        this.recordShortage(order);
        order.stage = 'declined';
        this.declined++;
        this.checkClosing();
        this.revision++;
        return true;
    }

    defer(order:Order){
        if(this.processing('desk')||this.front!==order||order.stage!=='waiting'||!this.missing(order).length)return false;
        this.recordShortage(order);
        order.stage='deferred';
        this.deferred.push(order);
        this.checkClosing();
        this.revision++;
        return true;
    }

    pick(order: Order, amounts: readonly number[]) {
        if (!amounts || amounts.length !== herbs.length || order.need.some((n,i) => amounts[i] !== n)) return false;
        if (!this.owns(order) || order.stage !== 'accepted' || this.missing(order).length) return false;
        for (const id of order.items) {
            this.reserved[id]-=order.need[id];
            this.stock[id] -= order.need[id];
            this.consumed[id] += order.need[id];
        }
        order.stage = 'picked';
        this.revision++;
        return true;
    }

    prepare(order: Order) {
        if (this.active !== order || order.stage !== 'picked'||this.blocked(order)) return false;
        order.stage = 'processing';
        order.remaining=products[order.kind].duration;
        if(products[order.kind].station==='stove')this.active=this.nextJob();
        this.revision++;
        return true;
    }

    finish(order: Order) {
        if (!this.owns(order) || order.stage !== 'processing') return false;
        order.remaining=0;
        order.stage = 'ready';
        if(!this.active||this.blocked(this.active))this.active=order;
        this.revision++;
        return true;
    }

    deliver(order: Order) {
        if (this.active !== order || order.stage !== 'ready') return false;
        this.cash += order.fee;
        this.gross += order.fee;
        this.counts[order.kind]++;
        order.stage = 'sold';
        order.seat=-1;
        this.active=this.nextJob();
        this.checkClosing();
        this.revision++;
        return true;
    }

    hireCost(level: number) {
        return settings.hireFees[level] - settings.hireFees[this.staff];
    }

    canHire(level: number) {
        if (this.number < settings.hireDay || this.closed || this.jobs.length || level <= this.staff ||
            (level !== 1 && level !== 2)) return false;
        const fee = this.hireCost(level);
        // 留出至少一份基础单的可变现资产，避免雇工后空柜又无钱采购。
        return this.cash>=fee && this.stock.reduce((s,n,i)=>s+n*herbs[i].cost,this.cash-fee)>=settings.reserve;
    }
    hire(level:number){
        if(!this.canHire(level))return false;
        const fee=this.hireCost(level);
        this.cash -= fee;
        this.wages += fee;
        this.staff = level;
        this.revision++;
        return true;
    }
}
