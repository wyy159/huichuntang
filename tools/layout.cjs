// 建造界面共用铺内的墨绿漆牌和木框。平面预览和交互只绑定到此面板。
module.exports=({overlay,hud,node,ui,tag,plate,label,graphics,objects})=>{
 const jade='#17473e',pine='#113c35',tea='#795036',red='#ac4124',paper='#fff1ce',gold='#f4cf87';
 function icon(parent,x,y,w=38){
  const id=node('Icon',parent,{x,y});ui(id,w,w);graphics(id);
 }
 function text(parent,name,x,y,w,size,str,col=paper,brush=false){
  const id=node(name,parent,{x,y});ui(id,w,size+10);
  const type=objects[label(id,{text:str,color:col,size,bold:true})];
  if(brush)type._fontFamily='KaiTi';
 }
 const open=tag(hud,'LayoutButton',{x:100,y:321,w:192,h:46,fill:'#805029',text:'布置药铺',size:22,labelX:18,labelW:133,bold:true}).rootId;
 icon(open,-61,0,32);
 const panel=node('Layout',overlay,{active:false});ui(panel,1280,720);
 const ground=node('Floor',panel);ui(ground,4000,4000);
 const paint=node('Footprints',panel);ui(paint,1280,720);graphics(paint);
 function card(name,x,y,w,h,fill=jade){
  return plate(panel,name,{x,y,w,h,fill,bordered:true,shadow:true}).rootId;
 }
 function button(name,x,y,w,h,str,fill=jade,size=20,parent=panel){
  return tag(parent,name,{x,y,w,h,text:str,fill,size,bold:true,bordered:true,shadow:true}).rootId;
 }
 const title=card('Title',-525,318,196,54,pine);
 text(title,'Text',17,0,145,26,'布置药铺',gold,true);icon(title,-63,0,34);
 button('Plan0',-351,318,126,50,'甲图 · 在用');
 button('Plan1',-217,318,126,50,'乙图',tea);
 button('Copy',-84,318,122,50,'照搬甲图',tea,19);
 for(const [name,x,str] of [['Undo',52,'撤销'],['Redo',164,'重做']]){
  const t=tag(panel,name,{x,y:318,w:103,h:50,fill:pine,text:str,labelX:15,labelW:63,size:19,bold:true}).rootId;
  icon(t,-26,0,27);
 }
 button('Exit',367,318,122,50,'退出',tea);
 button('Apply',533,318,181,54,'保存并启用',red,23);

 // 留出高柜顶部和前排地格。提示放到网格右侧，移动时不遮住家具。
 const tip=card('Message',521,210,204,140,'#123b34f5');
 text(tip,'Title',0,45,190,21,'摆放方法',gold,true);
 const hint=node('Text',tip,{y:-16});ui(hint,184,92);
 objects[label(hint,{text:'拖动家具移位，或先选家具再点空地',color:paper,size:18,bold:true,lineHeight:23})]._enableWrapText=true;
 const nudge=card('Nudge',521,38,204,172,'#4f2d1df5');
 for(const [name,x,y,str] of [['Left',-64,0,'←'],['Right',64,0,'→'],['Up',0,54,'↑'],['Down',0,-54,'↓']])
  button(name,x,y,58,50,str,jade,30,nudge);
 text(nudge,'Step',0,0,68,17,'微调',gold);
 button('Clear',521,-89,204,50,'取消选中',tea);
 button('Fit',521,-151,204,54,'就近摆放',red,22);
 for(const [name,y,str] of [['Distance',242,'代煎'],['DeskDistance',161,'包药与装贴']]){
  const distance=card(name,-494,y,256,71,'#173f38f5');
  text(distance,'Total',0,13,238,20,str,gold);
  text(distance,'Change',0,-14,238,17,'点此查看路线');
 }
 button('SelectPlant',-527,84,190,50,'切换兰花',tea);
 const bar=card('Toolbox',0,-307,1250,88,'#4f2d1df5');
 plate(bar,'Lining',{w:1238,h:76,fill:'#74432a'});
 const tools=[
  ['cabinet','百子柜'],['desk','配药台'],['stove','药炉'],['seating','候药席'],['plant','添兰花'],
  ['Turn','转向'],['Stow','收起'],['Snap','半格'],['Route','路线'],['Reset','原铺']
 ];
 for(let i=0;i<tools.length;i++){
  const [name,str]=tools[i],first=i<5;
  const x=first?-548+i*119:83+(i-5)*116;
  const t=tag(panel,name,{x,y:-307,w:first?111:107,h:68,fill:first?jade:tea,text:str,size:18,bold:true,
      labelW:101,labelY:-18,labelH:27,bordered:true,shadow:false}).rootId;
  icon(t,0,12,36);
 }
 const modal=node('Confirm',panel,{active:false});ui(modal,1280,720);
 plate(modal,'Shade',{w:4000,h:4000,fill:'#0c211eb9'});
 plate(modal,'Case',{w:560,h:234,fill:'#61391f',bordered:true,shadow:true});
 plate(modal,'Page',{w:544,h:218,fill:'#ffedc9'});
 text(modal,'Question',0,58,500,29,'放弃这次布置？',jade,true);
 text(modal,'Reason',0,9,508,19,'退出会丢弃本次对两张图的修改。',tea);
 button('No',-114,-55,192,52,'继续布置',jade,21,modal);
 button('Yes',114,-55,192,52,'放弃并退出',red,21,modal);
 return {open,panel};
};
