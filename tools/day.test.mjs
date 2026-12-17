// Node 24 直接加载规则模块。运行 node --test tools/day.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {readFileSync} from 'node:fs';
import module from './load-day.cjs';
import { settings, applySettings } from '../assets/scripts/Settings.ts';
const {Day, herbs, products, capacity, recipes}=module;

// 仅在检查原始轮换和固定成本时关闭复购，不影响其他用例。
function baseline(t){
    const boost=settings.rumorBoost;
    settings.rumorBoost=0;
    t.after(()=>{ settings.rumorBoost=boost; });
}

// 按本次生成的实际订单在清晨一次备齐；营业期间不改库存。
function prepared(day){
    const amounts=day.stock.map(n=>-n);
    assert.equal(day.rumor.orders.length,day.target);
    for(const r of day.rumor.orders){
        r.items.forEach((id,i)=>amounts[id]+=r.quantities[i]);
    }
    assert.ok(day.trade(amounts));
    return business(day);
}

function business(day=new Day()) {
    assert.equal(day.phase,'morning');
    assert.ok(day.open());
    assert.equal(day.phase,'business');
    return day;
}

function waiting(day) {
    const order = day.admit();
    assert.ok(order);
    assert.equal(order.stage, 'enter');
    day.joinLine(order);
    assert.equal(order.stage, 'waiting');
    return order;
}

function sell(day, order) {
    assert.equal(day.accept(order), true);
    assert.equal(day.pick(order,order.need), true);
    assert.equal(day.prepare(order), true);
    day.elapse(products[order.kind].duration);
    assert.equal(order.stage,'ready');
    assert.equal(day.deliver(order), true);
}

test('进店以三人为限，排队先到先接，婉拒后按原序补位', () => {
    const day = business();
    assert.equal(capacity, 3);
    const first = day.admit(), second = waiting(day), third = waiting(day);
    assert.equal(day.admit(), null);
    assert.deepEqual(day.queue, [first, second, third]);
    assert.equal(day.accept(second), false);
    assert.equal(day.decline(second), false);
    day.joinLine(first);
    assert.equal(day.accept(third), false);
    assert.equal(day.decline(third), false);
    assert.ok(day.decline(first));
    assert.equal(day.front, second);
    const fourth=waiting(day);
    assert.deepEqual(day.queue.map(o=>o.serial), [2,3,4]);
    assert.ok(day.accept(second));
    assert.equal(day.front, third);
    assert.equal(day.decline(fourth), false);
    assert.equal(day.admit(), null);
    assert.deepEqual(day.queue,[third,fourth]);
    assert.ok(day.decline(third));
    assert.equal(day.active,second);
    assert.equal(day.front,fourth);
});

test('长时间停留不会催单、扣钱、流失或关店', t => {
    t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'] });
    const day = business();
    const one = waiting(day), two = waiting(day);
    t.mock.timers.tick(120_000);
    assert.equal(one.stage, 'waiting');
    assert.ok(day.accept(one));
    assert.ok(day.pick(one,one.need));
    assert.ok(day.prepare(one));
    assert.ok(day.finish(one));
    t.mock.timers.tick(3_600_000);
    assert.equal(day.closed, false);
    assert.equal(day.arrived, 2);
    assert.equal(day.resolved, 0);
    assert.equal(day.cash, 100);
    assert.equal(two.stage, 'waiting');
    assert.ok(day.deliver(one));
    sell(day, two);
});

test('单张药单必须依次接单、取药、制作、备妥、交付，不能越阶段或重复执行', () => {
    const day = business();
    const a = day.admit(), b = waiting(day);
    assert.equal(day.accept(a), false);
    assert.equal(day.decline(a), false);
    day.joinLine(a);
    const foreign = waiting(business());
    assert.equal(day.accept(foreign), false);
    assert.equal(day.decline(foreign), false);
    for (const [method, stage] of [
        ['accept', 'accepted'], ['pick', 'picked'], ['prepare', 'processing'],
        ['finish', 'ready'], ['deliver', 'sold'],
    ]) {
        if (method !== 'deliver') assert.equal(day.deliver(a), false);
        if (method !== 'accept') {
            assert.equal(day.active, a);
            if(a.stage==='processing')assert.equal(day.accept(b), false);
            assert.equal(day.decline(a), false);
            assert.equal(day[method](b), false);
        }
        assert.ok(day[method](a,method==='pick'?a.need:undefined));
        assert.equal(a.stage, stage);
        assert.equal(day[method](a,method==='pick'?a.need:undefined), false);
    }
    assert.equal(day.active, null);
    assert.equal(day.served, 1);
    assert.equal(day.gross, 19);
    assert.equal(day.cash, 119);
    assert.deepEqual(day.consumed.slice(0,6), [2, 1, 0, 0, 0, 0]);
    assert.deepEqual(day.stock.slice(0,6), [0, 0, 1, 2, 0, 0]);
    sell(day, b);
});

test('首日按需进货后够做七单，三类商品按成本加加工费收款，最后一单交付才结账', () => {
    const day = new Day();
    assert.equal(day.target, 7);
    assert.ok(day.trade([1,3,1,1,4,3,...Array(24).fill(0)]));
    assert.deepEqual(day.stock.slice(0,6), [3, 4, 2, 3, 4, 3]);
    assert.equal(day.cash, 43);
    business(day);
    for (let i = 1; i <= 7; i++) {
        const order = waiting(day);
        assert.equal(day.closed, false);
        assert.equal(order.serial, i);
        assert.deepEqual(day.missing(order), []);
        assert.equal(order.fee, [5,7,10][order.kind] +
            order.items.reduce((sum, id) => sum + herbs[id].cost * order.need[id], 0));
        if (i === 7) assert.equal(day.admit(), null);
        sell(day, order);
    }
    assert.equal(day.closed, true);
    assert.equal(day.admit(), null);
    assert.equal(day.served, 7);
    assert.equal(day.declined, 0);
    assert.deepEqual(day.counts, [3, 2, 2]);
    assert.deepEqual(day.consumed.slice(0,6), [3, 4, 2, 3, 4, 3]);
    assert.deepEqual(day.stock.slice(0,6), [0, 0, 0, 0, 0, 0]);
    assert.equal(day.phase,'evening');
    assert.equal(day.purchases, 57);
    assert.equal(day.materialCost,83);
    assert.equal(day.profit,49);
    assert.equal(day.net, 75);
    assert.equal(day.cash, 175);
});

test('成交和婉拒合并计入当日进度，只按成交收款', () => {
    const day = business();
    const first = waiting(day), second = waiting(day);
    assert.ok(day.decline(first));
    sell(day, second);
    for (let i = 0; i < 4; i++) assert.ok(day.decline(waiting(day)));
    const last=waiting(day);
    assert.equal(day.arrived, 7);
    assert.equal(day.resolved, 6);
    assert.equal(day.closed, false);
    assert.ok(day.decline(last));
    assert.equal(day.closed, true);
    assert.equal(day.served, 1);
    assert.equal(day.declined, 6);
    assert.equal(day.cash, 100+second.fee);
});

test('即使钱足够，开门后也不能买药、付钱绕过缺货或重复统计缺口',()=>{
    const d=new Day();
    assert.ok(d.trade([-1,-1,...Array(28).fill(0)]));
    business(d);
    const o=waiting(d),cash=d.cash,stock=d.stock.slice();
    assert.deepEqual(d.missing(o),[0,1]);
    assert.equal(d.accept(o),false);
    assert.equal(d.accept(o,18),false);
    assert.equal(d.trade(o.need),false);
    assert.equal(d.active,null);
    assert.ok(d.defer(o));
    assert.equal(d.defer(o),false);
    assert.equal(d.decline(o),false);
    assert.deepEqual(d.shortages.slice(0,2),[1,1]);
    assert.deepEqual(d.stock,stock);
    assert.equal(d.cash,cash);
    assert.equal(d.profit,0);
});

test('空柜缺货，婉拒算一次处理，不计成交，不会卡在关店前', () => {
    const day = business();
    day.stock.fill(0);
    day.cash = 1;
    for (let i = 0; i < 7; i++) {
        const order = waiting(day);
        assert.equal(day.accept(order), false);
        assert.equal(order.stage, 'waiting');
        assert.equal(day.active, null);
        assert.ok(day.decline(order));
        assert.equal(order.stage, 'declined');
        assert.equal(day.decline(order), false);
        assert.equal(day.resolved, i + 1);
        assert.equal(day.closed, i === 6);
    }
    assert.equal(day.served, 0);
    assert.equal(day.declined, 7);
    assert.equal(day.purchases, 0);
    assert.equal(day.cash, 1);
    assert.ok(day.stock.every(n => n === 0));
    assert.equal(day.admit(), null);
    const next = business(new Day(2, day));
    assert.ok(next.missing(waiting(next)).length>0);
    assert.deepEqual(next.stock, day.stock);
});

test('伙计次日开放，雇用和升级只扣一次，制作中和结账后不能雇用', () => {
    const first = business();
    first.cash = 240;
    assert.equal(first.hire(1), false);
    const day = new Day(2);
    assert.ok(day.trade([0,0,0,0,1,...Array(25).fill(0)]));
    business(day);
    day.cash = 99;
    assert.equal(day.hire(1), false);
    assert.equal(day.cash, 99);
    day.cash = 240;
    assert.equal(day.hire(3), false);
    assert.ok(day.hire(1));
    assert.equal(day.hire(1), false);
    assert.equal(day.cash, 140);
    assert.equal(day.hireCost(2), 140);
    const order = waiting(day);
    assert.ok(day.accept(order));
    assert.equal(day.hire(2), false);
    assert.equal(day.staff, 1);
    assert.equal(day.wages, 100);
    const direct = business(new Day(2));
    direct.cash = 240;
    assert.ok(direct.hire(2));
    assert.equal(direct.cash, 0);
    const closed = business(new Day(2));
    closed.cash = 240;
    for (let i = 0; i < 10; i++) assert.ok(closed.decline(waiting(closed)));
    assert.equal(closed.hire(1), false);
    assert.equal(closed.cash, 240);
});

test('次日起十位客人，跨日保留资金、伙计和库存，空屉不再免费补货，账簿独立', t => {
    baseline(t);
    const first = prepared(new Day());
    for (let i = 0; i < 7; i++) sell(first, waiting(first));
    const day = new Day(2,first);
    assert.equal(day.target,10);
    assert.deepEqual(day.stock,first.stock);
    assert.equal(day.cash,175);
    prepared(day);
    for (let i=0;i<10;i++){
        if(i===8)assert.ok(day.hire(1));
        sell(day,waiting(day));
    }
    assert.equal(day.closed,true);
    assert.equal(day.admit(),null);
    assert.equal(day.wages,100);
    assert.equal(day.purchases,119);
    assert.equal(day.profit,day.net);
    assert.equal(day.cash, first.cash + day.net);
    const previous = day.stock.slice();
    assert.ok(previous.includes(0));
    const next = business(new Day(3, day));
    assert.equal(next.target, 10);
    assert.equal(next.staff, 1);
    assert.equal(next.cash, day.cash);
    assert.equal(next.arrived + next.resolved, 0);
    assert.equal(next.gross + next.purchases + next.wages, 0);
    assert.ok(next.consumed.every(n => n === 0));
    assert.deepEqual(next.stock, previous);
    assert.ok(next.defer(waiting(next)));
    assert.deepEqual(day.stock, previous);
    assert.equal(day.served, 10);
});


test('取错、取少、取多和遗漏均不得扣药，只有整单正确才能过柜',()=>{
    const d=business(),o=waiting(d);
    d.accept(o);
    const stock=d.stock.slice();
    for(const attempt of [[],[2,1],[1,1,0,0,0,0],[3,1,0,0,0,0],[2,1,0,0,1,0]]){
        assert.equal(d.pick(o,attempt.length===6?[...attempt,...Array(24).fill(0)]:attempt),false);
        assert.deepEqual(d.stock,stock);
    }
    assert.ok(d.pick(o,[2,1,...Array(28).fill(0)]));
    assert.deepEqual(d.stock.slice(0,6), [0,0,1,2,0,0]);
});


test('百子柜三十屉位置、药名独立，基础轮换五天内全部入单',t=>{
    baseline(t);
    assert.equal(new Set(herbs.map(h=>h.name)).size,30);
    assert.deepEqual(herbs.map(h=>h.slot).sort((a,b)=>a-b),Array.from({length:30},(_,i)=>i));
    const seen=new Set();
    let d;
    for(let i=1;i<=5;i++){
        d=prepared(new Day(i,d));
        while(!d.closed){
            const o=waiting(d);
            o.items.forEach(id=>seen.add(id));
            sell(d,o);
        }
        if(i===1)assert.equal(seen.size,6);
    }
    assert.equal(seen.size,30);
});

test('清晨整单买卖，不允许超额、越界、非整数或部分成交，开门后不可进货',()=>{
    const d=new Day();
    const items=herbs.map(()=>0);
    assert.equal(d.cash,100);
    assert.equal(d.admit(),null);
    assert.deepEqual(d.stock.slice(0,6),[2,1,1,2,0,0]);
    const stock=d.stock.slice();
    for(const invalid of [[],items,[...items,1], [0,-2], [1,0,-1.5], [11], [10,10,9], [Infinity], [NaN]]) {
        const delta=invalid.length>0&&invalid.length<items.length
            ?items.map((_,i)=>invalid[i]??0):invalid;
        assert.equal(d.trade(delta),false);
        assert.deepEqual(d.stock,stock);
        assert.equal(d.cash,100);
        assert.equal(d.purchases,0);
        assert.equal(d.bought,0);
    }
    items[0]=-2;
    items[29]=12;
    assert.ok(d.trade(items));
    assert.equal(d.bought,12);
    assert.equal(d.stock[0],0);
    assert.equal(d.stock[29],12);
    assert.equal(d.cash,50);
    assert.equal(d.profit,0);
    assert.ok(d.trade(items.map(n=>-n)));
    assert.equal(d.bought,14);
    assert.equal(d.morningSpent,0);
    assert.equal(d.cash,100);
    assert.deepEqual(d.stock,stock);
    business(d);
    assert.equal(d.open(),false);
    assert.equal(d.trade(items),false);
});

test('早客仅占当日一个名额，可以按早市价备货，等开门再接单',()=>{
    const d=new Day(2);
    const early=waiting(d);
    assert.equal(d.phase,'morning');
    assert.equal(d.admit(),null);
    assert.equal(d.accept(early),false);
    const delta=d.stock.map((n,id)=>Math.max(0,early.need[id]-n));
    assert.deepEqual(d.missing(early),[4]);
    assert.ok(d.trade(delta));
    assert.equal(d.morningSpent,4);
    assert.equal(d.defer(early),false);
    assert.equal(d.accept(early),false);
    business(d);
    sell(d,early);
    assert.equal(d.purchases,4);
    for(let i=1;i<d.target;i++)assert.ok(d.decline(waiting(d)));
    assert.equal(d.arrived,10);
    assert.equal(d.closed,true);
    assert.equal(d.trade(delta),false);
    assert.equal(d.open(),false);
});

test('小道消息只抽一次，实际来客对所提药材的需求增加，不改变早客和当天人数',t=>{
    baseline(t);
    const original=new Day(2,undefined,assert.fail).rumor;
    assert.equal(original.changed,0);
    for(const boost of [1,2,3]){
        settings.rumorBoost=boost;
        for(const draw of [0,.5,.999]){
            let draws=0;
            const d=new Day(2,undefined,()=>{draws++;return draw});
            const {orders,herb,line,changed}=d.rumor;
            assert.equal(draws,1);
            assert.ok(line.includes(herbs[herb].name));
            assert.equal(changed,boost);
            assert.equal(orders[0],original.orders[0]);
            const early=waiting(d);
            assert.equal(early.recipe,original.orders[0]);
            assert.ok(d.trade(d.stock.map(n=>-n)));
            business(d);
            assert.ok(d.decline(early));
            while(!d.closed)assert.ok(d.decline(waiting(d)));
            assert.equal(draws,1);
            assert.equal(d.arrived,d.target);
            const replaced=d.orders.filter((o,i)=>o.recipe!==original.orders[i]);
            assert.equal(replaced.length,changed);
            d.orders.forEach((order,i)=>{
                assert.equal(order.recipe,orders[i]);
                const old=original.orders[i];
                const before=old.quantities[old.items.indexOf(herb)]??0;
                if(order.recipe!==old)assert.ok(order.need[herb]>before);
            });
        }
    }
});

test('首日按教学顺序提示备货，只有一位客人时消息仍指向真实用药',t=>{
    t.after(()=>applySettings({}));
    assert.equal(applySettings({经营:{每日客数:1,小道消息影响单数:3}}),'');
    const first=new Day(1,undefined,assert.fail);
    assert.equal(first.rumor.changed,0);
    assert.deepEqual(first.rumor.orders,recipes[0]);
    const day=new Day(2,undefined,assert.fail);
    assert.equal(day.rumor.changed,0);
    assert.equal(day.admit(),null);
    const only=waiting(business(day));
    assert.ok(only.need[day.rumor.herb]>0);
    assert.ok(day.rumor.line.includes(herbs[day.rumor.herb].name));
    assert.ok(day.decline(only));
    assert.ok(day.closed);
});

test('清晨消息只影响普通来客，七位回头客保留原单，余下三人最多新增两单复购',t=>{
    t.after(()=>applySettings({}));
    assert.equal(applySettings({经营:{小道消息影响单数:3}}),'');
    const first=new Day();
    assert.ok(first.trade(first.stock.map(n=>-n)));
    business(first);
    while(!first.closed)assert.ok(first.defer(waiting(first)));
    const next=new Day(2,first,()=>.5);
    assert.equal(next.rumor.changed,2);
    assert.equal(next.admit(),null);
    business(next);
    for(const [i,old] of first.deferred.entries()){
        const back=waiting(next);
        assert.ok(back.returning);
        assert.equal(next.rumor.orders[i],old.recipe);
        assert.equal(back.recipe,old.recipe);
        assert.ok(next.decline(back));
    }
    while(!next.closed){
        const o=waiting(next);
        assert.equal(o.returning,false);
        assert.ok(o.need[next.rumor.herb]>0);
        assert.ok(next.decline(o));
    }
});

test('清晨缺货可约明日，原客原方先到，不可重复约、不重复记收入和耗用',()=>{
    const d=new Day(2);
    const a=waiting(d);
    a.portrait=3;
    const stock=d.stock.slice();
    assert.ok(d.defer(a));
    assert.equal(d.defer(a),false);
    assert.equal(d.decline(a),false);
    assert.equal(d.phase,'morning');
    assert.equal(d.admit(),null);
    business(d);
    const b=waiting(d);
    assert.ok(d.defer(b));
    for(let i=2;i<d.target;i++)assert.ok(d.decline(waiting(d)));
    assert.ok(d.closed);
    assert.equal(d.deferred.length,2);
    assert.equal(d.resolved,10);
    assert.equal(d.gross+d.materialCost+d.purchases,0);
    assert.deepEqual(d.stock,stock);
    const next=new Day(3,d);
    assert.equal(next.returns.length,2);
    assert.ok(next.trade(next.stock.map((n,i)=>Math.max(0,a.need[i]-n))));
    business(next);
    const first=waiting(next),second=waiting(next);
    assert.ok(first.returning&&second.returning);
    assert.equal(first.portrait,3);
    assert.equal(first.recipe,a.recipe);
    assert.deepEqual(second.need,b.need);
    assert.equal(next.defer(second),false);
    assert.equal(next.missing(first).length,0);
    sell(next,first);
    assert.ok(next.defer(second));
    for(let i=2;i<next.target;i++)assert.ok(next.decline(waiting(next)));
    const later=new Day(4,next);
    assert.equal(later.returns.length,1);
    assert.equal(later.admit(),null);
    assert.equal(waiting(business(later)).recipe,b.recipe);
    assert.equal(a.stage,'deferred');
    assert.deepEqual(d.stock,stock);
});

test('十单全约回也能闭店，隔日只办约单，按原序接待且无额外来客',t=>{
    baseline(t);
    const d=new Day(3);
    assert.ok(d.trade(d.stock.map(n=>-n)));
    business(d);
    for(let i=0;i<10;i++)assert.ok(d.defer(waiting(d)));
    assert.equal(d.closed,true);
    assert.equal(d.net,26);
    assert.equal(d.profit,0);
    const next=prepared(new Day(4,d));
    for(const o of d.deferred){
        const back=waiting(next);
        assert.equal(back.recipe,o.recipe);
        assert.ok(back.returning);
        sell(next,back);
    }
    assert.ok(next.closed);
    assert.equal(next.arrived,next.target);
    assert.equal(next.admit(),null);
    assert.equal(next.cash,next.openingCash+next.net);
});

test('利润只扣耗药和雇工，现金按实际采购和回款结转，余货继续使用',()=>{
    const d=new Day();
    const basket=[1,3,1,1,4,3,...Array(24).fill(0)];
    basket[27]=5;
    assert.ok(d.trade(basket));
    business(d);
    for(let n=0;n<7;n++)sell(d,waiting(d));
    assert.equal(d.materialCost,83);
    assert.equal(d.gross,132);
    assert.equal(d.profit,49);
    assert.equal(d.cash,d.openingCash+d.net);
    assert.equal(d.cash,160);
    assert.equal(d.stock[27],5);
    assert.equal(d.cash+5*herbs[27].cost,100+26+d.profit);
    const next=new Day(2,d);
    assert.equal(next.stock[27],5);
    assert.ok(next.hire(1));
    assert.equal(next.profit,-100);
    assert.equal(next.net,-100);
    next.stock.fill(0);
    next.cash=140;
    assert.equal(next.hire(2),false);
    assert.equal(next.staff,1);
});

test('加工费配置同时影响方笺、订单和到账金额，错误配置不会被部分应用',()=>{
    const config=JSON.parse(readFileSync(new URL('../build-templates/web-mobile/settings.json',import.meta.url),'utf8'));
    assert.equal(applySettings(config),'');
    try{
        for(const r of recipes.flat())assert.equal(r.fee-r.cost,config.加工费[products[r.kind].name]);
        assert.equal(applySettings({加工费:{药包:1,香贴:0,代煎:8}}),'');
        assert.ok(applySettings({加工费:{药包:3,香贴:-1,代煎:10}}));
        const d=business(),o=waiting(d);
        assert.equal(o.recipe.fee,15);
        assert.equal(o.fee,15);
        sell(d,o);
        assert.equal(d.profit,1);
        assert.equal(d.cash,115);
    }finally{applySettings({});}
});

test('同一味药预留后只供本单抓取，另一客人可约回，切单与抓错不扣库存',()=>{
    const d=new Day();
    assert.ok(d.trade([0,0,0,0,2,1,...Array(24).fill(0)]));
    business(d);
    const a=waiting(d),b=waiting(d),c=waiting(d);
    assert.ok(d.accept(a));
    assert.ok(d.accept(b));
    assert.ok(d.accept(c));
    assert.equal(d.jobs.length,3);
    assert.equal(new Set(d.jobs.map(o=>o.seat)).size,3);
    assert.equal(d.admit(),null);
    assert.equal(d.active,c);
    assert.equal(d.stock[4],2);
    assert.equal(d.reserved[4],2);
    assert.equal(d.available(4,c),2);
    assert.equal(d.available(4,b),0);
    assert.equal(d.select(waiting(business())),false);
    assert.ok(d.select(a));
    assert.equal(d.pick(a,b.need),false);
    assert.deepEqual(d.reserved,d.stock);
    assert.ok(d.pick(a,a.need));
    assert.equal(d.pick(a,a.need),false);
    assert.ok(d.prepare(a));
    d.elapse(a.remaining);
    assert.ok(d.deliver(a));
    assert.equal(a.seat,-1);
    assert.equal(d.select(a),false);
    const fourth=waiting(d);
    assert.deepEqual(d.missing(fourth),[3,4]);
    assert.equal(d.accept(fourth),false);
    assert.equal(d.available(4),0);
    assert.ok(d.defer(fourth));
    assert.deepEqual(d.shortages.slice(0,6),[0,0,0,1,1,0]);
    assert.ok(d.select(c));
    assert.ok(d.pick(c,c.need));
    assert.equal(d.stock[4],0);
    assert.equal(d.reserved[4],0);
    assert.ok(d.pick(b,b.need));
    assert.equal(d.active,c);
    assert.ok(d.reserved.every(n=>n===0));
    assert.ok(d.stock.every(n=>n===0));
});

test('三单共用甘草和红枣，后接的先抓也只释放自己的预留量',()=>{
    const d=new Day();
    assert.ok(d.trade([0,0,0,1,3,1,...Array(24).fill(0)]));
    business(d);
    assert.ok(d.decline(waiting(d)));
    const second=waiting(d),third=waiting(d),fourth=waiting(d);
    for(const o of [second,third,fourth])assert.ok(d.accept(o));
    assert.equal(d.available(3),0);
    assert.equal(d.available(4),0);
    assert.equal(d.available(3,second),2);
    assert.equal(d.available(4,third),2);
    assert.equal(d.available(3,fourth),1);
    assert.equal(d.available(4,fourth),1);
    assert.ok(d.pick(fourth,fourth.need));
    assert.deepEqual(d.reserved.slice(3,5),[2,2]);
    assert.deepEqual(d.stock.slice(3,5),[2,2]);
    for(const o of [third,second]){
        assert.ok(d.select(o));
        assert.deepEqual(d.missing(o),[]);
        assert.ok(d.pick(o,o.need));
    }
    assert.ok(d.reserved.every(n=>n===0));
    assert.deepEqual(d.stock.slice(3,5),[0,0]);
    assert.deepEqual(d.consumed.slice(3,5),[3,3]);
});

test('药炉和配药台同时完工，优先保留手上的药单，随后自动选中另一份成品',()=>{
    const d=prepared(new Day());
    assert.ok(d.decline(waiting(d)));
    assert.ok(d.decline(waiting(d)));
    const stove=waiting(d),desk=waiting(d);
    for(const o of [stove,desk]){
        assert.ok(d.accept(o));
        assert.ok(d.pick(o,o.need));
        assert.ok(d.prepare(o));
        if(o===stove)d.elapse(o.remaining-products[desk.kind].duration);
    }
    assert.equal(stove.remaining,desk.remaining);
    d.elapse(desk.remaining);
    assert.equal(stove.stage,'ready');
    assert.equal(desk.stage,'ready');
    assert.equal(d.active,desk);
    assert.equal(d.deliver(stove),false);
    assert.ok(d.deliver(desk));
    assert.equal(d.active,stove);
    assert.ok(d.deliver(stove));
    assert.equal(d.gross,desk.fee+stove.fee);
    assert.equal(d.jobs.length,0);
});

test('煎药时可另接单、抓药、包药并先交，两个工作站各计时一次，不丢在办单',()=>{
    const d=prepared(new Day());
    sell(d,waiting(d));sell(d,waiting(d));
    const third=waiting(d),fourth=waiting(d),fifth=waiting(d);
    assert.ok(d.accept(third));
    assert.ok(d.pick(third,third.need));
    assert.ok(d.prepare(third));
    assert.equal(d.processing('stove'),third);
    assert.equal(third.remaining,20);
    assert.equal(d.active,null);
    assert.equal(d.select(third),false);
    for(const bad of [0,-1,NaN,Infinity])d.elapse(bad);
    assert.equal(third.remaining,20);
    assert.ok(d.accept(fourth));
    assert.ok(d.pick(fourth,fourth.need));
    assert.ok(d.prepare(fourth));
    assert.equal(d.processing('desk'),fourth);
    assert.equal(d.accept(fifth),false);
    assert.equal(d.decline(fifth),false);
    d.elapse(2.25);
    assert.equal(third.remaining,17.75);
    assert.equal(fourth.remaining,.25);
    d.elapse(.25);
    assert.equal(fourth.stage,'ready');
    assert.equal(third.stage,'processing');
    assert.ok(d.deliver(fourth));
    assert.equal(d.deliver(fourth),false);
    assert.ok(d.accept(fifth));
    d.elapse(18);
    assert.equal(third.stage,'ready');
    assert.equal(d.active,fifth);
    assert.equal(d.deliver(third),false);
    assert.ok(d.select(third));
    assert.ok(d.deliver(third));
    assert.equal(d.active,fifth);
    assert.equal(d.served,4);
});

test('两单代煎共用药炉，第二单可以先抓，禁止抢炉或双扣药',()=>{
    const d=prepared(new Day());
    sell(d,waiting(d));sell(d,waiting(d));
    const third=waiting(d);
    assert.ok(d.accept(third));
    assert.ok(d.pick(third,third.need));
    assert.ok(d.prepare(third));
    assert.ok(d.decline(waiting(d)));
    assert.ok(d.decline(waiting(d)));
    const sixth=waiting(d);
    assert.ok(d.accept(sixth));
    assert.ok(d.pick(sixth,sixth.need));
    const remainingStock=d.stock.slice();
    assert.ok(d.blocked(sixth));
    assert.equal(d.prepare(sixth),false);
    assert.equal(d.processing('stove'),third);
    d.elapse(20);
    assert.equal(d.blocked(sixth),false);
    assert.ok(d.select(sixth));
    assert.ok(d.prepare(sixth));
    assert.equal(d.active,third);
    assert.ok(d.deliver(third));
    assert.ok(d.decline(waiting(d)));
    assert.equal(d.closed,false);
    assert.equal(d.resolved,6);
    d.elapse(200);
    assert.equal(d.active,sixth);
    assert.deepEqual(d.stock,remainingStock);
    assert.ok(d.deliver(sixth));
    assert.ok(d.closed);
    assert.equal(d.served,4);
    assert.equal(d.jobs.length,0);
    assert.equal(d.active,null);
});

test('调参后初始库存、客数、进价、各品类独立制作时长和招工成本均生效',t=>{
    t.after(()=>applySettings({}));
    assert.equal(applySettings({
        经营:{启动资金:250,首日客数:3,每日客数:5},
        制作秒数:{包药:.6,装贴:3.75,煎药:45},
        药材:{白芍:{进价:8,初始库存:3}},
        雇工:{开放日:1,抓药伙计:55,熟练伙计:110}
    }), '');
    const d=new Day();
    assert.equal(d.cash,250);
    assert.equal(d.target,3);
    assert.equal(d.stock[0],3);
    assert.ok(d.hire(1));
    assert.equal(d.hireCost(2),55);
    prepared(d);
    for(const duration of [.6,3.75,45]){
        const o=waiting(d);
        if(o.serial===1){
            assert.equal(o.recipe.cost,20);
            assert.equal(o.fee,25);
        }
        assert.ok(d.accept(o));
        assert.ok(d.pick(o,o.need));
        assert.ok(d.prepare(o));
        assert.equal(o.remaining,duration);
        d.elapse(duration-.1);
        assert.equal(o.stage,'processing');
        d.elapse(.1);
        assert.equal(o.stage,'ready');
        assert.ok(d.deliver(o));
    }
    assert.equal(d.closed,true);
    assert.equal(new Day(2,d).target,5);
});

test('首日预约数高于后续客数时分批回访，无丢单和额外来客',t=>{
    t.after(()=>applySettings({}));
    assert.equal(applySettings({经营:{首日客数:5,每日客数:2}}),'');
    const d=new Day();
    assert.ok(d.trade(d.stock.map(n=>-n)));
    business(d);
    for(let i=0;i<5;i++)assert.ok(d.defer(waiting(d)));
    let previous=d;
    for(let day=2;day<=4;day++){
        const next=new Day(day,previous);
        const start=(day-2)*2;
        assert.deepEqual(next.returns,d.deferred.slice(start,start+2));
        assert.deepEqual(next.carry,d.deferred.slice(start+2));
        business(next);
        for(let i=0;i<2;i++){
            const o=waiting(next);
            assert.equal(o.returning,start+i<5);
            if(o.returning)assert.equal(o.recipe,d.deferred[start+i].recipe);
            assert.ok(next.decline(o));
        }
        assert.ok(next.closed);
        assert.equal(next.arrived,2);
        previous=next;
    }
});
