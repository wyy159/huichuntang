// 早市摊账和闭店账册。所有静态按钮与文本均留在 Hall.scene 可编辑。
module.exports=({overlay,openingMenu,node,ui,plate,tag,label,objects})=>{
 const jade='#15483e',green='#24715d',paper='#ffefcd',ink='#4e301f',faded='#885730',gold='#f8cf7d',red='#a33a23';
 const panel=name=>{
  const id=node(name,overlay,{active:false});
  ui(id,1280,720);
  plate(id,'Shade',{w:4000,h:2400,fill:'#0d241fb0'});
  return id;
 };
 const card=(p,n,x,y,w,h,fill,bordered=false)=>plate(p,n,{x,y,w,h,fill,bordered}).rootId;
 const txt=(p,n,x,y,w,size,text,color=ink,bold=false,style=false)=>{
  const id=node(n,p,{x,y});ui(id,w,size+10);
  const l=label(id,{text,size,color,bold});
  if(style)objects[l]._fontFamily='KaiTi';
  return id;
 };
 const btn=(p,n,x,y,w,text,fill=jade,size=21,h=46)=>tag(p,n,{x,y,w,h,fill,size,text,bold:true}).rootId;
 const rule=(p,x,y,w)=>card(p,'Rule',x,y,w,1.5,'#d6b177');
 const frame=(p,w,y,h)=>{
  card(p,'Case',0,y,w,h,'#60351f',true);
  card(p,'Lip',0,y,w-12,h-12,'#ba8643',true);
  card(p,'Paper',0,y,w-20,h-20,paper);
  for(const x of [-w/2+26,w/2-26])for(const t of [-1,1]){
   card(p,'Corner',x,y+t*(h/2-23),24,4,'#ba8643');
   card(p,'Corner',x+Math.sign(x)*10,y+t*(h/2-33),4,22,'#ba8643');
  }
 };
 // 晨间信笺。标签和正文分开，便于在编辑器内单独调节字号和边距。
 const letter=plate(openingMenu,'StreetNews',{x:0,y:218,w:580,h:76,fill:'#fff0ce',bordered:true,shadow:true}).rootId;
 const stamp=card(letter,'Stamp',-221,0,110,48,red);
 txt(stamp,'Caption',0,0,104,22,'小道消息',paper,true,true);
 const line=node('Rumor',letter,{x:56,y:0});
 ui(line,439,52);
 const rumor=label(line,{text:'街坊听说新铺开张，记得备些陈皮。',size:21,color:ink,bold:true});
 const market=panel('Market');
 frame(market,1180,-24,598);
 card(market,'Header',0,226,1120,60,jade,true);
 txt(market,'Title',-468,226,164,29,'清 晨 药 市',paper,true,true);
 txt(market,'Focus',-139,226,478,20,'常见方收在第一册',gold);
 txt(market,'Cash',248,226,250,22,'现银 100 文',paper,true);
 btn(market,'Back',482,226,120,'回药铺','#815132',19,40);
 card(market,'StockSheet',-262,-11,593,392,'#fae6bc');
 card(market,'RecipeSheet',306,-11,504,392,'#f5deb0');
 btn(market,'Prev',-518,153,52,'‹',jade,30,40);
 btn(market,'Next',-10,153,52,'›',jade,30,40);
 txt(market,'Group',-264,153,422,23,'第一册 · 常备药材',jade,true);
 for(const [i,x] of [-497,-399,-309,-182,-30].entries())
   txt(market,'Column'+i,x,110,105,17,['药材','进价','库存','增减份数','入柜后'][i],faded,true);
 for(let i=0;i<6;i++){
  const y=68-i*48;
  if(i%2===0)card(market,'Stripe',-263,y,574,46,'#fff3d8');
  txt(market,'Herb'+i,-497,y,100,23,'白芍',ink,true,true);
  txt(market,'Price'+i,-399,y,89,20,'5 文',faded);
  txt(market,'Have'+i,-309,y,75,21,'2');
  btn(market,'Minus'+i,-237,y,48,'−','#8b5b39',25,39);
  txt(market,'Delta'+i,-182,y,59,21,'0',jade,true);
  btn(market,'Plus'+i,-127,y,48,'＋',green,22,39);
  txt(market,'After'+i,-30,y,90,22,'2',jade,true);
 }
 btn(market,'Common',188,153,224,'常见方笺');
 btn(market,'Reserved',423,153,224,'回头客 · 0','#815132');
 txt(market,'Guide',306,108,487,17,'点方笺将一单所缺药材加入清单',faded);
 for(let i=0;i<7;i++){
  const y=71-37*i;
  const row=card(market,'Recipe'+i,306,y,478,36,i%2===0?'#fff3d8':'#f5deb0');
  txt(row,'Name',-169,0,121,21,'春和散',ink,true,true);
  txt(row,'Need',1,0,218,19,'白芍×2  陈皮×1');
  txt(row,'Status',177,0,115,18,'可配 1',green,true);
 }
 txt(market,'Tip',305,-188,477,17,'库存按整笔进退货计算',faded);
 rule(market,0,-216,1100);
 txt(market,'Notice',-299,-241,531,18,'每味最多十二份。可按进价退回库存。',faded);
 txt(market,'Total',-300,-278,537,23,'进 0 份   退 0 份    共付 0 文',jade,true);
 btn(market,'Reset',46,-263,125,'重选','#86634d');
 txt(market,'Balance',248,-263,245,22,'结余 100 文',jade,true);
 btn(market,'Buy',460,-263,184,'确认进货',red,23,52);

 const closing=panel('Closing');
 frame(closing,1108,-12,574);
 card(closing,'Header',0,225,1048,60,jade,true);
 txt(closing,'Title',-330,225,345,29,'回春堂 · 初一日账',paper,true,true);
 btn(closing,'Summary',182,225,174,'经营概览',green,20,41);
 btn(closing,'Detail',392,225,174,'交易明细','#825434',20,41);
 const summary=node('Overview',closing);ui(summary,1080,400);
 card(summary,'ProfitSheet',-310,20,407,312,'#f5dfb2');
 txt(summary,'NetTitle',-310,145,360,21,'今日净利润',faded,true);
 txt(summary,'Profit',-310,92,377,51,'+ 100 文',jade,true);
 rule(summary,-310,48,351);
 ['卖药收入','药材耗用','售药毛利','雇工支出'].forEach((t,i)=>{
    txt(summary,'CostTitle'+i,-419,22-40*i,155,20,t,faded);
    txt(summary,'Cost'+i,-209,22-40*i,177,21,'0 文',ink,true);
 });
 txt(summary,'Guests',209,149,615,23,'到店 7 位',jade,true);
 rule(summary,213,119,571);
 txt(summary,'ChartTitle',213,94,562,19,'各类销售收入',faded);
 for(let i=0;i<3;i++){
  const y=47-i*54;
  txt(summary,'Kind'+i,-4,y,151,21,'药包 3 单',ink,true);
  card(summary,'Track'+i,222,y,291,17,'#e7cca0');
  card(summary,'Bar'+i,222,y,291,17,[green,'#c28c39','#b75334'][i]);
  txt(summary,'Revenue'+i,446,y,127,21,'120 文',ink,true);
 }
 txt(summary,'NewsReview',209,-96,608,17,'晨间消息回看',jade,true);
 txt(summary,'Insight',209,-121,608,17,'',faded);
 card(summary,'CashCard',0,-179,1021,60,jade,true);
 txt(summary,'Cashflow',0,-179,997,21,'开铺现银',paper,true);
 const details=node('Transactions',closing);ui(details,1080,400);
 for(const [i,x] of [-453,-296,-37,211,391].entries())
  txt(details,'Column'+i,x,158,200,19,['客号','方名','用料（份）','处置','收入 / 成本'][i],faded,true);
 for(let i=0;i<5;i++){
  const y=106-i*54;
  if(!(i%2))card(details,'Stripe',0,y,1035,50,'#f5dfb2');
  [-453,-296,-37,211,391].forEach((x,j)=>txt(details,'Cell'+i+'_'+j,x,y,[125,175,326,140,195][j],20,'',ink,j===1));
 }
 txt(details,'Footer',-152,-181,715,18,'每单成本按药材进价计算，雇工费另计。',faded);
 btn(details,'Page',380,-181,228,'下一页',jade,20,42);
 btn(closing,'Back',-407,-249,200,'回铺查看','#815132',21,48);
 btn(closing,'Layout',-171,-249,224,'布置药铺',jade,21,48);
 btn(closing,'Save',66,-249,202,'存档',jade,21,48);
 btn(closing,'Sleep',362,-249,292,'歇业就寝',red,22,48);
 return {market,closing,rumor};
};
