// 掌柜手记与 HUD 提示，全部静态节点留在 Hall.scene 中。
module.exports=({overlay,hud,node,ui,plate,tag,label,objects})=>{
 const ink='#522f20',tea='#845435',jade='#16493e',gold='#f4ce82',paper='#fff0cf',red='#a13d26';
 const card=(p,n,x,y,w,h,fill,bordered=false)=>plate(p,n,{x,y,w,h,fill,bordered}).rootId;
 const txt=(p,n,x,y,w,size,text,color=ink,left=false,bold=false,brush=false)=>{
  const root=node(n,p,{x,y});
  ui(root,w,size+9);
  const entry=objects[label(root,{text,size,color,bold})];
  if(left)entry._horizontalAlign=0;
  if(brush)entry._fontFamily='KaiTi';
 };
 const journalButton=plate(hud,'JournalButton',{x:-481,y:252,w:278,h:66,fill:'#173f38f5',shadow:true,bordered:true}).rootId;
 txt(journalButton,'Title',-44,14,158,19,'掌 柜 手 记',gold,true,true,true);
 txt(journalButton,'Count',77,14,72,17,'0 / 16',paper);
 txt(journalButton,'Arrow',120,5,24,25,'›',gold,false,true);
 txt(journalButton,'Hint',-6,-13,234,18,'到药市购进药材',paper,true);
 const journalPanel=node('Journal',overlay,{active:false});
 ui(journalPanel,1280,720);
 const p=journalPanel;
 card(p,'Shade',0,0,4000,2400,'#0d241fb5');
 card(p,'Case',0,-13,1044,564,'#643822',true);
 card(p,'Binding',0,-13,1030,550,'#b98b4e');
 card(p,'Paper',0,-13,1020,540,paper);
 card(p,'Header',0,206,982,70,jade,true);
 txt(p,'Title',-356,206,218,34,'掌 柜 手 记',paper,true,true,true);
 txt(p,'Progress',-32,206,376,20,'已完成 0 / 16 项',gold,false,true);
 tag(p,'Back',{x:398,y:206,w:142,h:42,fill:tea,size:20,text:'回药铺',bold:true});
 card(p,'Index',-360,-51,262,408,'#efdbb0');
 txt(p,'IndexTitle',-360,115,224,23,'·　卷 目　·',tea,false,true,true);
 ['初掌药铺','三样手艺','渐有起色','布置药铺'].forEach((name,i)=>{
  const t=tag(p,'Chapter'+i,{x:-360,y:55-i*69,w:230,h:57,fill:i?tea:jade,size:22,text:name,bold:true,labelX:-33,labelW:150}).rootId;
  txt(t,'Score',70,0,66,18,'0 / 4',paper);
 });
 txt(p,'Saved',-360,-218,243,17,'完成即记入，跨日保留',tea);
 txt(p,'Heading',136,123,655,28,'卷一　初掌药铺',jade,true,true,true);
 card(p,'Rule',139,94,664,2,'#c69858');
 for(let i=0;i<4;i++){
  const y=49-85*i, row=card(p,'Row'+i,139,y,672,78,i%2?'#f8e4ba':'#fff6de');
  const mark=card(row,'Mark',-296,0,42,42,'#e3c58a');
  txt(mark,'Tick',0,0,36,22,'一',paper,false,true);
  txt(row,'Title',-42,14,418,22,'购进一批药材',ink,true,true);
  txt(row,'Tip',-42,-14,418,17,'在药市购进至少一份药材',tea,true);
  txt(row,'Status',245,0,164,18,'0 / 1',red,false,true);
 }
 return {journalPanel,journalButton};
};
