// Node 24 运行 node --test tools/journal.test.mjs，无需启动 Creator。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
import rules from './load-day.cjs';
const {Day}=rules;

// 仅替代引擎的显示接口。手记节点、标签和按钮绑定取自实际场景。
const ui=`export const Node={EventType:{TOUCH_END:'tap'}},Label='cc.Label',Badge='Badge';
          export class Color{fromHEX(value){return value}}`;
const hook=registerHooks({
    resolve(name,ctx,next){
        if(ctx.parentURL?.endsWith('/Journal.ts') && (name==='cc'||name==='./Badge'))
            return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(ui)};
        return next(name,ctx);
    }
});
const {Journal}=await import('../assets/scripts/Journal.ts').finally(()=>hook.deregister());
const scene=JSON.parse(readFileSync(new URL('../assets/scenes/Hall.scene',import.meta.url),'utf8'));
const hall=scene.find(o=>o.journalPanel&&o.journalButton);
function setup(){
    function make(ref){
        const n=scene[ref.__id__],children=n._children.map(make);
        return {
            name:n._name,
            getChildByName(name){return children.find(c=>c.name===name)},
            getComponent(type){
                if(type==='cc.Label')assert.ok(n._components.some(c=>scene[c.__id__].__type__===type),n._name);
                return this;
            },
            setFill(){},
            on(event,callback){this[event]=callback},
        };
    }
    const panel=make(hall.journalPanel),button=make(hall.journalButton);
    const journal=new Journal(panel,button,()=>{},()=>{});
    return {journal,panel,button};
}

function order(day){
    const o=day.admit();
    assert.ok(o);
    day.joinLine(o);
    return o;
}
function stock(day,n=day.target){
    const basket=day.stock.map(qty=>-qty);
    for(const r of day.rumor.orders.slice(0,n))r.items.forEach((id,k)=>basket[id]+=r.quantities[k]);
    assert.ok(day.trade(basket));
}
function sell(day,o){
    assert.ok(day.accept(o));
    assert.ok(day.pick(o,o.need));
    assert.ok(day.prepare(o));
    day.elapse(o.remaining);
    assert.ok(day.deliver(o));
}

test('退货、婉拒与约回不计入采购、交付或并行任务，次日清晨清除昨晚达成提示',()=>{
    const {journal,button}=setup();
    const day=new Day();
    assert.ok(day.trade(day.stock.map(n=>-n)));
    journal.refresh(day,0);
    assert.equal(journal.doneCount,0);
    day.open();
    const a=order(day),b=order(day);
    journal.refresh(day,1);
    assert.ok(day.defer(a));
    assert.ok(day.decline(b));
    while(!day.closed)assert.ok(day.decline(order(day)));
    journal.refresh(day,8);
    assert.deepEqual(journal.completedOn,[0,1,0,0,0,0,0,1,0,0,0,0,0,0,0,0]);
    assert.match(button.getChildByName('Hint').string,/收铺盘账/);
    journal.refresh(new Day(2,day),8);
    assert.equal(button.getChildByName('Hint').string,'购进一批药材');
});

test('煎药时提示并行接单，等待不算在办，药煎好后仍须交付才算成交',()=>{
    const {journal,button,panel}=setup();
    const d=new Day();
    stock(d);
    d.open();
    sell(d,order(d));
    sell(d,order(d));
    const third=order(d),fourth=order(d);
    assert.ok(d.accept(third)&&d.pick(third,third.need)&&d.prepare(third));
    journal.refresh(d,0);
    journal.show(d,3);
    assert.equal(button.getChildByName('Hint').string,'同时照看两单');
    assert.equal(panel.getChildByName('Row2').getChildByName('Status').string,'1 / 2');
    assert.ok(d.accept(fourth));
    journal.refresh(d,4);
    assert.equal(journal.completedOn[10],1);
    d.elapse(third.remaining);
    journal.refresh(d,25);
    assert.equal(journal.completedOn[6],0);
    assert.ok(d.select(third)&&d.deliver(third));
    journal.refresh(d,26);
    assert.equal(journal.completedOn[6],1);
});

test('连续营业并布置药铺完成四卷十六项，翻页和多次刷新不重复计单，保留首次完成日期',()=>{
    const {journal,button,panel}=setup();
    const d=new Day();
    stock(d);
    d.open();
    const a=order(d),b=order(d);
    assert.ok(d.accept(a));
    assert.ok(d.accept(b));
    journal.refresh(d,1);
    for(const o of [b,a]){
        assert.ok(d.select(o)&&d.pick(o,o.need)&&d.prepare(o));
        d.elapse(o.remaining);
        assert.ok(d.deliver(o));
    }
    while(!d.closed)sell(d,order(d));
    journal.refresh(d,2);
    assert.equal(journal.doneCount,10);
    journal.recordLayout(d,true,false,true);
    journal.refresh(d,2.5);
    const next=new Day(2,d,()=>0);
    journal.show(next,3);
    assert.equal(button.getChildByName('Hint').string,'置一盆兰花');
    journal.recordLayout(next,true,true,true);
    assert.ok(next.hire(1));
    stock(next,3);
    next.open();
    for(let i=0;i<3;i++){
        const o=order(next);
        sell(next,o);
        if(o.kind===2)journal.recordBrewSale(next);
        journal.refresh(next,4+i);
        journal.show(next,4+i);
        assert.equal(journal.completedOn[8],i<2?0:2);
    }
    assert.deepEqual(journal.completedOn,[1,1,1,1,1,1,1,1,2,1,1,2,1,2,1,2]);
    for(let i=0;i<4;i++){
        const tab=panel.getChildByName('Chapter'+i);
        tab.tap();
        assert.equal(tab.getChildByName('Score').string,'4 / 4');
        assert.equal(panel.getChildByName('Row0').getChildByName('Status').string,i===2?'第 2 日完成':'第 1 日完成');
    }
    journal.refresh(next,10);
    assert.equal(button.getChildByName('Count').string,'16 / 16');
    assert.equal(button.getChildByName('Hint').string,'四卷俱全 · 查看手记');
});
