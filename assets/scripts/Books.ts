import {Color, Label, Node, UITransform} from 'cc';
import {Day, herbs, recipes, Recipe, products, Order} from './Day';
import {settings} from './Settings';
import {Badge} from './Badge';

// 早市和账本的版面均由 tools/books.cjs 写入场景，运行时只绑定和更新。
const jade='#15483e', warm='#805038', red='#a43b22', ink='#512f20';
const money=(n:number)=> (n>0?'+':'')+n+' 文';
const needText=(r:Recipe)=>r.items.map((id,i)=>herbs[id].name+'×'+r.quantities[i]).join('   ');
const leaf=(root:Node,name:string)=>root.getChildByName(name)!;
function text(root:Node,key:string,value:string,c?:string){
    const n=leaf(root,key);
    const label=n.getComponent(Label)||leaf(n,'Label').getComponent(Label)!;
    label.string=value;
    if(c)label.color=new Color().fromHEX(c);
}
function tone(root:Node,key:string,c:string){
    leaf(root,key).getComponent(Badge)!.setFill(c);
}

class Book {
    protected day!:Day;
    constructor(readonly node:Node,private sound:()=>void){
        leaf(node,'Shade').on(Node.EventType.TOUCH_END,()=>{});
    }
    protected click(name:string,fn:()=>void,root=this.node){
        leaf(root,name).on(Node.EventType.TOUCH_END,()=>{
            if(!this.node.activeInHierarchy)return;
            this.sound();
            fn();
        });
    }
}

export class Market extends Book {
    private delta=herbs.map(()=>0);
    private group=0;
    private reserved=false;
    private sheet=0;
    private readonly titles=['常备药材','花果药材','芳香药材','山野药材','根茎药材'];
    constructor(node:Node,sound:()=>void,back:()=>void){
        super(node,sound);
        this.click('Back',()=>{this.delta.fill(0);back()});
        this.click('Reset',()=>{this.delta.fill(0);this.draw()});
        this.click('Prev',()=>this.turn(-1));
        this.click('Next',()=>this.turn(1));
        this.click('Common',()=>{this.reserved=false;this.draw()});
        this.click('Reserved',()=>{
            const pages=Math.ceil(this.day.returns.length/7);
            this.sheet=this.reserved&&pages>1?(this.sheet+1)%pages:0;
            this.reserved=true;
            this.draw();
        });
        for(let i=0;i<6;i++){
            this.click('Minus'+i,()=>this.change(i,-1));
            this.click('Plus'+i,()=>this.change(i,1));
        }
        for(let i=0;i<7;i++)this.click('Recipe'+i,()=>this.add(i));
        this.click('Buy',()=>{
            if(!this.day.trade(this.delta)){
                this.draw(this.cost>this.day.cash?'现银不足，请减少采购或退回余货':'请先选好要进退的药材');
                return;
            }
            this.delta.fill(0);
            this.draw('已结清，药材簿已更新');
        });
    }
    show(day:Day,early?:Order){
        this.day=day;
        this.delta.fill(0);
        this.sheet=0;
        this.reserved=!!day.returns.length;
        const first=early||day.returns[0];
        this.group=first?Math.floor(first.items[0]/6):0;
        if(early)this.add(recipes[this.group].indexOf(early.recipe));
        else this.draw();
    }
    private turn(step:number){
        this.group=(this.group+step+recipes.length)%recipes.length;
        this.draw();
    }
    private after(id:number){return this.day.stock[id]+this.delta[id]}
    private get cost(){return this.delta.reduce((sum,n,i)=>sum+n*herbs[i].cost,0)}
    private change(i:number,by:number){
        const id=this.group*6+i;
        const amount=this.after(id)+by;
        if(amount<0||amount>settings.stockLimit){
            this.draw(amount<0?'这一味已无库存可退':'每味最多存放 '+settings.stockLimit+' 份');
            return;
        }
        this.delta[id]+=by;
        this.draw();
    }
    private list(){
        return this.reserved?this.day.returns.map(o=>o.recipe):recipes[this.group];
    }
    // 预约按先后扣减可用量，重复用同一种药的两张方子不会虚报库存。
    private needs(index:number){
        const need=herbs.map(()=>0);
        const list=this.list();
        for(let j=this.reserved?0:index;j<=index;j++){
            const r=list[j];
            r.items.forEach((id,k)=>need[id]+=r.quantities[k]);
        }
        return need;
    }
    private add(row:number){
        const index=row+(this.reserved?this.sheet*7:0);
        const r=this.list()[index];
        if(!r)return;
        const need=this.needs(index);
        let added=0;
        need.forEach((n,i)=>{
            const gap=Math.max(0,Math.min(n,settings.stockLimit)-this.after(i));
            this.delta[i]+=gap;
            added+=gap;
        });
        this.group=Math.floor(r.items[0]/6);
        const change=added?'添 '+added+' 份':'已备齐';
        const msg=this.reserved?(added?'已为预约单添加 '+added+' 份，确认后入柜':'预约单所需药材已备齐'):
            `${r.name} · ${change}   售 ${r.fee} 文，按早市价毛利 ${r.fee-r.cost} 文`;
        this.draw(need.some(n=>n>settings.stockLimit)?'部分用料超出柜容量，请优先备齐前几单':msg);
    }
    private draw(message=''){
        const d=this.day,p=this.node;
        const part=d.featured?'第一、'+'一二三四五'[d.featured]:'第一';
        const hot=d.rumor.herb;
        const focus=hot<0?'':(d.rumor.changed?'走俏 ':'留意 ')+herbs[hot].name+'  ·  ';
        text(p,'Focus',part+'册  ·  '+focus+'开门后停市');
        text(p,'Cash','现银 '+d.cash+' 文');
        text(p,'Group',this.titles[this.group]+'     '+(this.group+1)+' / 5');
        for(let i=0;i<6;i++){
            const id=6*this.group+i,n=this.delta[id],h=herbs[id];
            text(p,'Herb'+i,id===hot?h.name+'↑':h.name,id===hot?red:ink);
            text(p,'Price'+i,h.cost+' 文');
            text(p,'Have'+i,String(d.stock[id]));
            text(p,'Delta'+i,(n>0?'+':'')+n,n<0?red:n?jade:warm);
            text(p,'After'+i,String(this.after(id)),this.after(id)?jade:red);
        }
        const pages=Math.ceil(d.returns.length/7);
        text(p,'Reserved',pages>1&&this.reserved?'回头客 '+(this.sheet+1)+'/'+pages+' · 翻页':'回头客 · '+d.returns.length);
        tone(p,'Common',this.reserved?warm:jade);
        tone(p,'Reserved',this.reserved?jade:warm);
        const list=this.list();
        text(p,'Guide',!list.length?'暂无预约，点「常见方笺」查阅配方':this.reserved?'点一单，备齐从首单到此单所缺的药材':'点一张方笺，把一单所缺药材加入清单');
        for(let j=0;j<7;j++){
            const i=j+(this.reserved?this.sheet*7:0),r=list[i],row=leaf(p,'Recipe'+j);
            row.active=!!r;
            if(!r)continue;
            const missing=this.needs(i).reduce((s,n,id)=>s+Math.max(0,n-this.after(id)),0);
            const count=Math.min(...r.items.map((id,k)=>Math.floor(this.after(id)/r.quantities[k])));
            const early=d.front?.recipe===r;
            text(row,'Name',early?'早客·'+r.name:r.name,early?red:ink);
            text(row,'Need',needText(r),r.items.indexOf(hot)>=0?red:ink);
            text(row,'Status',missing?'缺 '+missing+' 份':this.reserved?'已备齐':'可配 '+count,missing?red:jade);
        }
        text(p,'Tip',this.reserved?'预约先到先办，缺量按前面各单累计':'可配数量按单方独立估算，同类药材共用库存');
        const cost=this.cost,balance=d.cash-cost;
        const add=this.delta.reduce((a,n)=>a+Math.max(0,n),0),ret=this.delta.reduce((a,n)=>a+Math.max(0,-n),0);
        text(p,'Total',`进 ${add} 份    退 ${ret} 份     ${cost<0?'应收':'应付'} ${Math.abs(cost)} 文`);
        text(p,'Balance',balance<0?'还差 '+(-balance)+' 文':'结余 '+balance+' 文',balance<0?red:jade);
        text(p,'Notice',message||'每味限存 '+settings.stockLimit+' 份，可按进价退货。返回将取消未结清单。',message?jade:warm);
        tone(p,'Buy',balance<0||!(add+ret)?'#796354':red);
        text(p,'Buy',ret?'确认进退货':'确认进货');
    }
}

export class Closing extends Book {
    private page=0;
    constructor(node:Node,sound:()=>void,sleep:()=>void,back:()=>void){
        super(node,sound);
        this.click('Back',back);
        this.click('Sleep',sleep);
        this.click('Summary',()=>this.draw(false));
        this.click('Detail',()=>{this.page=0;this.draw(true)});
        this.click('Page',()=>{
            this.page=(this.page+1)%Math.max(1,Math.ceil(this.day.orders.length/5));
            this.draw(true);
        },leaf(node,'Transactions'));
    }
    show(day:Day){
        this.day=day;
        this.draw(false);
    }
    private draw(detail:boolean){
        const d=this.day,p=this.node,v=leaf(p,'Overview'),rows=leaf(p,'Transactions');
        text(p,'Title',`回春堂   ·   第 ${d.number} 日账`);
        v.active=!detail;
        rows.active=detail;
        tone(p,'Summary',detail?warm:'#25755d');
        tone(p,'Detail',detail?'#25755d':warm);
        if(detail){
            for(let i=0;i<5;i++){
                const o=d.orders[5*this.page+i];
                const sold=o?.stage==='sold';
                const cost=sold?o.recipe.cost:0;
                const values=o?[(o.returning?'回访 ':'')+o.serial+' 号',o.recipe.name,needText(o.recipe),
                    sold?'成交':o.stage==='deferred'?'约明日再来':'婉拒',
                    sold?`${o.fee} / ${cost} 文`:'—']:[];
                for(let k=0;k<5;k++)text(rows,'Cell'+i+'_'+k,values[k]||'',k===3?(sold?jade:red):ink);
            }
            const pages=Math.ceil(d.orders.length/5);
            leaf(rows,'Page').active=pages>1;
            text(rows,'Page',(this.page+1===pages?'回首页':'下一页')+'   '+(this.page+1)+' / '+pages);
            return;
        }
        text(v,'Profit',money(d.profit),d.profit<0?red:jade);
        [d.gross,-d.materialCost,d.gross-d.materialCost,-d.wages].forEach((n,i)=>text(v,'Cost'+i,money(n),i%2?ink:jade));
        text(v,'Guests',`到店 ${d.arrived} 位    成交 ${d.served}    约回 ${d.deferred.length}    婉拒 ${d.declined}`);
        const sums=products.map((_,i)=>d.orders.reduce((s,o)=>s+(o.kind===i&&o.stage==='sold'?o.fee:0),0));
        products.forEach((item,i)=>{
            text(v,'Kind'+i,item.name+'  '+d.counts[i]+' 单');
            text(v,'Revenue'+i,sums[i]+' 文');
            const bar=leaf(v,'Bar'+i);
            bar.active=!!sums[i];
            const w=291*sums[i]/Math.max(1,...sums);
            bar.getComponent(UITransform)!.width=w;
            bar.setPosition(222+(w-291)/2,bar.position.y,0);
        });
        text(v,'ChartTitle','各类销售收入  ·  合计 '+d.gross+' 文');
        const hot=d.rumor.herb;
        if(hot>=0){
            const demand=d.orders.reduce((n,o)=>n+o.need[hot],0);
            text(v,'NewsReview',`晨间消息 · ${herbs[hot].name}    今日共需 ${demand} 份，售出 ${d.consumed[hot]} 份`);
        }else text(v,'NewsReview','');
        const value=d.stock.reduce((s,n,i)=>s+n*herbs[i].cost,0);
        const top=d.shortages.map((n,i)=>({n,name:herbs[i].name})).filter(h=>h.n>0)
            .sort((a,b)=>b.n-a.n).slice(0,3).map(h=>h.name+'×'+h.n).join('、');
        const tip=top?'缺货较多的药材   '+top:'未用药材留在柜中，不计入今日成本';
        text(v,'Insight',`余货值 ${value} 文   ·   ${tip}`);
        const morning=d.morningSpent>=0?'进货 '+d.morningSpent:'退货 '+(-d.morningSpent);
        text(v,'Cashflow',`期初 ${d.openingCash}   ${morning}   雇工 ${d.wages}   售药 ${d.gross}   ｜   现银 ${money(d.net)}    结余 ${d.cash} 文`);
    }
}
