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

    constructor(number = 1, previous?: Day, random:()=>number=Math.random) {
        this.number = number;
        this.target = dailyLimit(number);
        this.cash=this.openingCash=previous?.cash??settings.cash;
        this.stock=previous?previous.stock.slice():herbs.map(h=>h.initial);
        this.staff=previous?.staff??0;
        this.featured=number===1?0:1+(number-2)%4;
        // 只带上次约回的单子，回访时重新分配当日客号。
        const booked=previous?[...previous.carry,...previous.deferred]:[];
        this.returns=booked.slice(0,this.target);
        this.carry=booked.slice(this.target);
        this.rumor=makeRumor(number,this.featured,this.target,this.returns,recipes,herbs,settings.rumorBoost,random);
    }
    open(){
        if(this.phase!=='morning')return false;
        this.phase='business';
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

    // 隔日有一位早客，已有预约时专心备货。开门后沿用同一队列和当日名额。
    get canAdmit(){
        const early=this.phase==='morning' && this.target>1 && this.number%2===0 && !this.returns.length && !this.arrived;
        return (early||this.phase==='business') && this.arrived<this.target && this.arrived-this.resolved<capacity;
    }
    admit(): Order | null {
        if (!this.canAdmit) return null;
        const returning=this.returns[this.arrived];
        const recipe=returning?.recipe??this.rumor.orders[this.arrived];
        const {kind,items,quantities,fee}=recipe;
        const need = herbs.map(() => 0);
        items.forEach((id,i)=>need[id]=quantities[i]);
        const order:Order={kind,items,need,fee,serial:this.arrived+1,stage:'enter',seat:-1,remaining:0,
            recipe,returning:!!returning,portrait:returning?.portrait??-1};
        this.orders.push(order);
        return order;
    }

    private owns(order: Order) {
        return this.orders[order.serial - 1] === order;
    }

    joinLine(order: Order) {
        if (this.owns(order) && order.stage === 'enter') order.stage = 'waiting';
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
        return true;
    }

    decline(order: Order) {
        if (this.processing('desk') || this.front !== order || order.stage !== 'waiting') return false;
        this.recordShortage(order);
        order.stage = 'declined';
        this.declined++;
        this.checkClosing();
        return true;
    }

    defer(order:Order){
        if(this.processing('desk')||this.front!==order||order.stage!=='waiting'||!this.missing(order).length)return false;
        this.recordShortage(order);
        order.stage='deferred';
        this.deferred.push(order);
        this.checkClosing();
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
        return true;
    }

    prepare(order: Order) {
        if (this.active !== order || order.stage !== 'picked'||this.blocked(order)) return false;
        order.stage = 'processing';
        order.remaining=products[order.kind].duration;
        if(products[order.kind].station==='stove')this.active=this.nextJob();
        return true;
    }

    finish(order: Order) {
        if (!this.owns(order) || order.stage !== 'processing') return false;
        order.remaining=0;
        order.stage = 'ready';
        if(!this.active||this.blocked(this.active))this.active=order;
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
        return true;
    }
}
