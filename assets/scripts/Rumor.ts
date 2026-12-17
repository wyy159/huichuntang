import type { Order, Recipe } from './Day';

export interface Rumor {
    readonly line: string;
    /** 今日消息提到的药材。-1 表示没有可用的需求线索。 */
    readonly herb: number;
    readonly orders: Recipe[];
    /** 被改成复购的客单数，供平衡测试使用。 */
    readonly changed: number;
}

// 只在生成新的一天时抽一次。进出药市、切换页面、暂缓接单不会重抽。
export function makeRumor(day:number, featured:number, target:number, returns:readonly Order[],
    recipes:readonly Recipe[][], herbs:readonly {name:string}[], boost:number,
    random:()=>number=Math.random):Rumor{
    const orders=Array.from({length:target},(_,i)=>{
        const group=recipes[i%2?featured:0];
        return returns[i]?.recipe??group[(i+(day-1)*3)%group.length];
    });
    const booked=Math.min(returns.length,target);
    const ordinary=orders.slice(booked);
    const demand=(r:Recipe,id:number)=>r.quantities[r.items.indexOf(id)]??0;
    const repeat=day===1?0:Math.min(3,Math.max(0,Math.floor(boost)));
    if(repeat&&ordinary.length>1){
        // 选当天真实会卖的一张方，让后面的客人跟着买。避开预约和已经露面的早客。
        // 仅替换原本用量更低的单子，消息指向的药味才会确实多卖。
        const options=ordinary.map(r=>{
            const amount=Math.max(...r.quantities);
            const id=r.items[r.quantities.indexOf(amount)];
            const slots:number[]=[];
            for(let j=orders.length-1;j>=Math.max(1,booked)&&slots.length<repeat;j--){
                if(demand(orders[j],id)<amount)slots.push(j);
            }
            return {r,id,slots};
        });
        const most=Math.max(...options.map(o=>o.slots.length));
        if(most){
            const choices=options.filter(o=>o.slots.length===most);
            const chosen=choices[Math.floor(random()*choices.length)]??choices[0];
            const {r,id,slots}=chosen;
            for(const slot of slots)orders[slot]=r;
            const news=['赶集的货郎想捎些药包','绣坊的姑娘们来买香贴','茶棚里好几桌都要代煎'];
            return {orders,herb:id,changed:slots.length,line:news[r.kind]+'，'+herbs[id].name+'要多备些。'};
        }
    }
    // 首日保留教学顺序。需求稳定、全为回头客或只有一位时，按真实需要提示。
    if(!orders.length)return {orders,herb:-1,changed:0,line:'今日街上清静，先去盘盘库存。'};
    const amounts=herbs.map((_,id)=>orders.reduce((s,r)=>s+demand(r,id),0));
    const herb=amounts.indexOf(Math.max(...amounts));
    const source=booked===target?'回头客带了约好的方子':day===1?'街坊听说新铺开张':'今早街坊捎来口信';
    return {orders,herb,changed:0,line:source+'，记得备些'+herbs[herb].name+'。'};
}
