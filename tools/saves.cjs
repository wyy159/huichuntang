// 存档簿沿用药市和手记的木框、漆牌与纸张，全部交互节点在场景中可编辑。
module.exports=({overlay,hud,node,ui,tag,plate,label,objects})=>{
 const jade='#16483d',pine='#103e36',gold='#f9d68f',red='#a83c26',tea='#7d5031';
 const ink='#4e301f',paper='#fff1d1',muted='#79583a';
 const box=(parent,name,x,y,w,h,fill,bordered=false)=>plate(parent,name,{x,y,w,h,fill,bordered}).rootId;
 function txt(parent,name,x,y,w,size,str,color=ink,left=false,brush=false){
  const id=node(name,parent,{x,y});ui(id,w,size+12);
  const entry=objects[label(id,{text:str,size,color,bold:true})];
  if(left)entry._horizontalAlign=0;
  if(brush)entry._fontFamily='KaiTi';
 }
 function btn(parent,name,x,y,w,h,str,fill=jade,size=21){
  return tag(parent,name,{x,y,w,h,fill,size,text:str,bold:true,shadow:true,bordered:true}).rootId;
 }
 const button=btn(hud,'SaveButton',210,321,102,46,'存档',jade,21);
 const panel=node('Saves',overlay,{active:false});ui(panel,1280,720);
 box(panel,'Shade',0,0,4000,4000,'#0b221ece');
 box(panel,'Cover',0,0,1052,608,'#60331f',true);
 box(panel,'Lip',0,0,1036,592,'#bd8743');
 box(panel,'Paper',0,0,1024,580,paper);
 const head=box(panel,'Head',0,241,982,66,pine,true);
 const seal=box(head,'Seal',-447,0,46,46,red,true);
 txt(seal,'Stamp',0,0,41,29,'存',paper,false,true);
 txt(head,'Title',-265,0,286,32,'回春堂 · 存档簿',gold,true,true);
 txt(head,'Subtitle',98,0,402,19,'本机存档',paper);
 btn(head,'Back',395,0,153,43,'回药铺',tea,20);

 const auto=box(panel,'Auto',0,139,982,108,jade,true);
 txt(auto,'Type',-414,16,136,24,'自动存档',gold,false,true);
 txt(auto,'Time',-414,-16,140,17,'本机',paper);
 box(auto,'Edge',-332,0,2,70,'#e0bc7b');
 txt(auto,'Summary',-5,19,601,26,'第一日 · 清晨备货',paper,true);
 txt(auto,'Detail',-5,-19,601,18,'已处理 0 / 7 位',gold,true);
 btn(auto,'Action',377,0,186,60,'继续经营',red,25);
 txt(panel,'Manual',-395,53,192,22,'手 动 存 档',tea,true,true);
 box(panel,'Rule',70,53,838,2,'#dab779');
 for(let i=1;i<=3;i++){
  const row=box(panel,'Slot'+i,0,0-(i-1)*84,982,76,i%2?'#f3dfba':'#f8e9ca');
  const index=box(row,'Index',-445,0,54,54,tea);
  txt(index,'Number',0,0,52,27,'一二三'[i-1],paper,false,true);
  txt(row,'Summary',-125,15,540,22,'空白存档',ink,true);
  txt(row,'Detail',-125,-15,540,17,'可写入当前进度',muted,true);
  btn(row,'Write',214,0,100,46,'保存',tea,20);
  btn(row,'Load',326,0,100,46,'读取',jade,20);
  btn(row,'Delete',431,0,86,46,'删除','#884431',19);
 }
 box(panel,'FootRule',0,-219,976,2,'#dab779');
 txt(panel,'Notice',-107,-251,745,18,'存档保存在当前浏览器中，清除站点数据会丢失。',muted,true);
 btn(panel,'New',390,-251,190,46,'重新开局',tea,21);

 const modal=node('Confirm',panel,{active:false});ui(modal,1280,720);
 box(modal,'Shade',0,0,4000,4000,'#0d2824c2');
 box(modal,'Cover',0,0,660,268,'#663c24',true);
 box(modal,'Paper',0,0,644,252,paper);
 txt(modal,'Question',0,76,594,30,'重新开局？',jade,false,true);
 txt(modal,'Reason',0,24,598,21,'将覆盖当前的自动存档。',ink);
 txt(modal,'Note',0,-12,598,18,'手动存档会保留。',muted);
 btn(modal,'No',-133,-75,225,53,'取消',jade,22);
 btn(modal,'Yes',133,-75,225,53,'确认开局',red,22);
 return {panel,button};
};
