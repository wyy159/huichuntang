import { _decorator, Component, Node, Camera, Vec3, Vec4, Color, Material, EffectAsset, Texture2D, MeshRenderer, utils, gfx, JsonAsset, resources, input, Input, KeyCode, EventTouch, EventKeyboard, Label, Graphics, view, Layers, profiler } from 'cc';
const {ccclass,property}=_decorator;
import {PREVIEW} from 'cc/env';
import {capacity, Day, Order, herbs, products} from './Day';
import {settings,loadSettings} from './Settings';
import {Journal} from './Journal';
import {Props} from './Props';
import {waypoint, walkable, chairs, stations, applyLayout, originalLayout} from './Routes';
import {Furniture} from './Furniture';
import {LayoutBook, samePlacement} from './LayoutBook';
import {Progress, Resume, SaveBook, ServiceState} from './SaveBook';
import {SavePanel} from './SavePanel';
import {LayoutEditor, editScale, editCenter} from './LayoutEditor';
import {paintTool} from './LayoutIcons';
import {Media} from './Media';
import {Physician} from './Physician';
import {Cabinet} from './Cabinet';
import {Market,Closing} from './Books';
import {Badge} from './Badge';
import {HudSkin} from './HudSkin';
import {HearthView} from './HearthView';
import {IncomePopup} from './IncomePopup';
const dist=Math.hypot;
type Actor={root:Node,parts:Record<string,Node>,step:number,scale:number,shadow:Node,gait:number,hunch:number};
type Guest={actor:Actor,tag:Label,order:Order|null,income?:IncomePopup};
type Point=[number,number];
const {cabinet,desk,stove,byDesk,byStove,helperHome,reception,handoff,pickup,queue:line}=stations;
const near=(actor:Actor,[x,z]:Point,r=.12)=>dist(actor.root.position.x-x,actor.root.position.z-z)<r;
const selectedColor=new Color().fromHEX('#89ffcd'),cream=new Color().fromHEX('#fff2ce');
const red=new Color().fromHEX('#a73921'),ink=new Color().fromHEX('#523b29');
const green=new Color().fromHEX('#165446'),paper=new Color().fromHEX('#fff2d7'),gold=new Color().fromHEX('#ffd883');
const readyAction=new Color().fromHEX('#ac4124'),waitingAction=new Color().fromHEX('#67513b');
const lightSeconds=1.4;
@ccclass('Hall')
export class Hall extends Component {
 // ── 3D 世界：场景中已挂好，运行时只往容器里填 Blender 导出的网格 ──
 @property({type:Node,tooltip:'3D 世界根节点（World）'}) world:Node=null!;
 @property({type:Camera,tooltip:'院景正交相机（World/SpringCamera）'}) cam:Camera=null!;
 @property({type:Node,tooltip:'院景网格容器（World/Courtyard）'}) courtyardRoot:Node=null!;
 @property({type:Node,tooltip:'堂屋网格容器（World/HallMesh）'}) hallRoot:Node=null!;
 @property({type:Node,tooltip:'药炉火苗、蒸汽、药具模板的容器（World/Props）'}) propsRoot:Node=null!;
 @property({type:Node,tooltip:'掌柜挂点（World/Characters/Shopkeeper）'}) keeperRoot:Node=null!;
 @property({type:Node,tooltip:'伙计挂点（World/Characters/Helper）'}) helperRoot:Node=null!;
 @property([Node]) guestRoots:Node[]=[]; // 五位客人挂点（World/Guests/Guest1..5）

 // ── UI 根节点与面板 ──
 @property({type:Node,tooltip:'UI 根节点（Overlay），运行时整体缩放适配屏幕'}) ui:Node=null!;
 @property({type:Node,tooltip:'营业界面总容器（HUD）'}) hud:Node=null!;
 @property({type:Node,tooltip:'加载中的提示牌'}) loadingHint:Node=null!;
 @property({type:Label,tooltip:'加载失败时显示错误的文字'}) loadingText:Label=null!;
 @property({type:Node,tooltip:'晨间匾额'}) openingMenu:Node=null!;
 @property({type:Node,tooltip:'闭店账本（Closing）'}) ledgerPanel:Node=null!;
 @property({type:Node,tooltip:'伙计招募面板（OffersPanel）'}) offersPanel:Node=null!;

 // ── HUD 文本与动态图形 ──
 @property({type:Label,tooltip:'底部操作提示文字（HintToast/Label）'}) hint:Label=null!;
 @property({type:Graphics,tooltip:'指向目的地的小箭头（HUD/GuideArrow）'}) arrow:Graphics=null!;
 @property([Label]) slips:Label[]=[];       // 按当天到店次序排列的药单（HUD/Slips/Slip1..3）
 @property([Label]) guestTags:Label[]=[];   // 五个客人头顶气泡（HUD/GuestTags/GuestTag1..5）
 @property({type:Label}) status:Label=null!;    // 现银
 @property({type:Label}) score:Label=null!;     // 接待人数
 @property({type:Label}) hire:Label=null!;      // 雇人按钮文字
 @property({type:Label}) mute:Label=null!;      // 静音按钮
 @property({type:Label}) helperTag:Label=null!; // 伙计头顶状态气泡
 @property({type:Label}) clock:Label=null!;     // 营业日 / 暂停按钮
 @property({type:Label}) notice:Label=null!;    // 短提示条
 @property({type:Label}) stove:Label=null!;     // 药炉状态气泡
 @property([Label]) readyTags:Label[]=[];
 @property(Node) bowlTarget:Node=null!;
 private hearthView!:HearthView;
 @property({type:Label}) post:Label=null!;      // 掌柜头顶手持物气泡

 // ── HUD 可点击节点 ──
 @property({type:Node}) hireButton:Node=null!;
 @property({type:Node}) muteButton:Node=null!;
 @property({type:Node}) clockButton:Node=null!;
 @property({type:Node}) zoomOut:Node=null!;
 @property({type:Node}) zoomIn:Node=null!;

 @property(Node) journalPanel:Node=null!;
 @property(Node) layoutPanel:Node=null!;
 @property(Node) layoutButton:Node=null!;
 @property(Node) savePanel:Node=null!;
 @property(Node) saveButton:Node=null!;
 private saves=new SaveBook();
 private saveView!:SavePanel;
 private freshRules!:typeof settings;
 private saveFromLedger=false;
 private saveError='';
 private savedRevision=-1;
 private saveElapsed=0;
 private savePending=false;
 private background=false;
 private skipElapsed=false;
 private plans=new LayoutBook();
 private furniture!:Furniture;
 private editor!:LayoutEditor;
 private fromLedger=false;
 private seatYaw=0;
 private changedStove=false;
 @property(Node) journalButton:Node=null!;
 @property(Label) rumorLabel:Label=null!;
 @property([Label]) hireTitles:Label[]=[];
 private journal!:Journal;
 @property(Node) marketPanel:Node=null!;
 @property(Node) marketButton:Node=null!;
 @property(Label) marketLabel:Label=null!;
 @property(Label) morningTip:Label=null!;
 @property(Label) phaseLabel:Label=null!;
 @property(Graphics) phaseArt:Graphics=null!;
 @property(Node) deferButton:Node=null!;
 @property(Label) effectText:Label=null!;
 private market!:Market;
 private closing!:Closing;
 private settled=false;
 private lastPhase='';
 private readonly sunlight=new Vec4();
 private readonly lightFrom=new Vec4();
 private readonly lightTo=new Vec4();
 private lightProgress=1;
 // ── 招募面板 ──
 @property({type:Node}) offersBackdrop:Node=null!;
 @property({type:Node}) offersCard:Node=null!;
 @property({type:Label}) offersHeader:Label=null!;
 @property({type:Label}) juniorBuy:Label=null!;
 @property({type:Label}) seniorBuy:Label=null!;
 @property({type:Badge}) juniorBuyBadge:Badge=null!;
 @property({type:Badge}) seniorBuyBadge:Badge=null!;
 @property({type:Node}) juniorBuyButton:Node=null!;
 @property({type:Node}) seniorBuyButton:Node=null!;
 @property({type:Node}) offersBackButton:Node=null!;



 @property({type:Label}) action:Label=null!;
 @property({type:Label}) stockLabel:Label=null!;
 @property({type:Node}) stockButton:Node=null!;
 @property({type:Node}) stockPanel:Node=null!;
 @property({type:Node}) stockBackdrop:Node=null!;
 @property({type:Node}) stockCard:Node=null!;
 @property({type:Label}) stockHeader:Label=null!;
 @property([Node]) stockPages:Node[]=[];
 private stockPage=0;
 @property([Label]) stockCells:Label[]=[];
 @property({type:Node}) stockBackButton:Node=null!;
 @property({type:Node}) orderPanel:Node=null!;
 @property({type:Node}) orderBackdrop:Node=null!;
 @property({type:Node}) orderCard:Node=null!;
 @property({type:Label}) orderHeader:Label=null!;
 @property([Label]) orderItems:Label[]=[];
 @property({type:Label}) orderNote:Label=null!;
 @property({type:Node}) acceptButton:Node=null!;
 @property({type:Label}) acceptLabel:Label=null!;
 @property({type:Node}) declineButton:Node=null!;
 @property({type:Label}) declineLabel:Label=null!;
 @property({type:Node}) orderBackButton:Node=null!;

 private media!:Media;
 private paint=new Material(); private keeper!:Actor; private helper!:Actor;
 private shadowPaint=new Material();
 private scenery=new Material();
 private physician!:Physician;
 private right=new Vec3();private upAxis=new Vec3();private eyePos=new Vec3();
 private panX=0;private panY=0;
 private guests:Guest[]=[];private time=0;private keys=new Set<number>();private stick=[0,0];private origin=[0,0];private zoom=1;
 private menu:Node|null=null;
 private day!:Day;
 private props!:Props;
 private paused=false;
 private fastBrew=false;
 private until=0;
 private started=false;
 private ready=false;
 private draft:Order|null=null;
 private confirming=false;
 @property(Cabinet) cabinetView:Cabinet=null!;
 private steppedBack=false;
 private focus=0;
 private walking=false;
 private receiving:Order|null=null;
 private collected=new WeakSet<Order>();
 @property(Label) cabinetHeat:Label=null!;
 private settingsWarning='';
 private exchangeUntil=0;
 private helperJob='待命';

 protected onLoad(){
  for(const n of [this.openingMenu,this.ledgerPanel,this.offersPanel,this.stockPanel,this.orderPanel,this.layoutPanel,this.savePanel,this.hud])n.active=false;
  this.phaseLabel.node.parent!.active=false;
  this.loadingHint.active=true;
  (window as any).__hcLoading?.stage?.('正在布置前厅与柜台…');
  this.media=new Media(this.node);
  const click=()=>this.media.sound('tap');
  const back=()=>{this.panel(null);this.hud.active=true;this.refresh()};
  this.journal=new Journal(this.journalPanel,this.journalButton,click,back);
  this.market=new Market(this.marketPanel,click,back);
  this.closing=new Closing(this.ledgerPanel,click,()=>this.sleep(),back);
  this.saveView=new SavePanel(this.savePanel,this.saves,()=>this.capture(),()=>this.saveNow(true),
    game=>this.startSession(game),()=>this.closeSaves(),click);
  this.cabinetView.node.active=false;
  this.cabinetView.bind(done=>{
   this.panel(null);this.hud.active=this.phaseLabel.node.parent!.active=true;
   this.steppedBack=!done;
   if(done)this.media.sound('ready');
   this.refresh();
  },()=>this.media.sound('tap'),()=>{this.savePending=true});
  this.bindUi();
 }
 private fail(text:string){this.loadingHint.active=true;this.loadingText.string=text;(window as any).__hcLoading?.fail?.(text)}

 private panel(next:Node|null){
  this.fastBrew=false;
  if(this.menu)this.menu.active=false;
  this.stop();this.keys.clear();
  this.menu=next;
  if(next)next.active=true;
 }
 private get playing(){return this.ready&&this.started&&!this.menu&&!this.paused&&(!this.day.closed||this.settled)}

 private visitMarket(early?:Order){
  this.media.start();this.media.sound('tap');
  this.hud.active=false;this.panel(this.marketPanel);
  this.market.show(this.day,early);
 }
 private bindUi(){
  const tap=(button:Node,callback:()=>void)=>button.on(Node.EventType.TOUCH_END,callback);
  tap(this.saveButton,()=>this.openSaves());
  tap(this.ledgerPanel.getChildByName('Save')!,()=>this.openSaves());
  tap(this.layoutButton,()=>this.openLayout());
  tap(this.ledgerPanel.getChildByName('Layout')!,()=>this.openLayout());
  tap(this.journalButton,()=>{
   if(!this.playing)return;
   this.media.sound('tap');this.hud.active=false;
   this.panel(this.journalPanel);this.journal.show(this.day,this.time);
  });
  tap(this.cabinetHeat.node.parent!,()=>this.fetchFromCabinet());
  tap(this.marketButton,()=>{
   if(!this.playing)return;
   if(this.day.closed){this.showStock();return}
   if(this.day.phase!=='morning')return;
   this.visitMarket();
  });
  tap(this.morningTip.node.parent!,()=>{
   if(!this.playing||this.day.phase!=='morning')return;
   if(this.day.front?.stage==='waiting')this.review(this.day.front);
   else this.visitMarket();
  });
  tap(this.deferButton,()=>{
   const o=this.draft;
   if(this.menu!==this.orderPanel||!o||!this.day.defer(o))return;
   this.draft=null;this.panel(null);
   this.message(o.recipe.name+'已记下，客人明日再来');
   this.refresh();
  });
  tap(this.muteButton,()=>{
   this.media.toggle();this.media.icon(this.mute,this.media.muted?'mute':'sound',0,36);this.media.sound('tap');
  });
  tap(this.clockButton,()=>{
   if(this.menu||this.day.phase!=='business')return;
   this.fastBrew=false;
   this.paused=!this.paused;this.keys.clear();this.stop();
   this.savePending=true;
   this.media.icon(this.clock,this.paused?'play':'pause',0,27);
   this.media.sound('tap');this.refresh();
  });
  tap(this.hireButton,()=>this.showOffers());
  tap(this.juniorBuyButton,()=>this.buyOffer(1));
  tap(this.seniorBuyButton,()=>this.buyOffer(2));
  this.stockPages.forEach((button,i)=>tap(button,()=>{
   this.stockPage=(this.stockPage+(i?1:4))%5;
   this.renderStock();
  }));
  tap(this.stockButton,()=>this.showStock());
  tap(this.action.node.parent!,()=>this.advance());
  // 头顶气泡和箭头会先收到触摸事件。在这些区域也能拖动，松手不会误接单。
  const worldTap=(button:Node,callback:()=>void)=>{
   let dragged=false;
   button.on(Node.EventType.TOUCH_START,(e:EventTouch)=>{dragged=false;this.begin(e)});
   button.on(Node.EventType.TOUCH_MOVE,(e:EventTouch)=>{
    const p=e.getUILocation();
    if(dist(p.x-this.origin[0],p.y-this.origin[1])>8)dragged=true;
    if(dragged)this.move(e);
   });
   button.on(Node.EventType.TOUCH_CANCEL,()=>{dragged=false;this.stop()});
   button.on(Node.EventType.TOUCH_END,()=>{this.stop();if(!dragged)callback();dragged=false});
  };
  worldTap(this.arrow.node,()=>{
   if(!this.destination())return;
   if(this.day.phase==='morning')this.review(this.day.front);
   else this.advance();
  });
  worldTap(this.stove.node.parent!,()=>{
   if(!this.playing)return;
   const pot=this.day.processing('stove');
   if(pot)this.message(pot.serial+' 号还需 '+Math.ceil(pot.remaining)+' 秒，煎好会提醒');
  });
  // 触摸开始就记下目标。若伙计在松手前已取走，不能误点自动补位的下一碗。
  const soupTap=(button:Node,choose:()=>Order|undefined)=>{
   let pressed:Order|undefined;
   button.on(Node.EventType.TOUCH_START,()=>{pressed=choose()});
   button.on(Node.EventType.TOUCH_CANCEL,()=>{pressed=undefined});
   worldTap(button,()=>{
    const order=pressed??choose();
    pressed=undefined;
    if(order&&this.needsBowl(order))this.review(order);
   });
  };
  soupTap(this.bowlTarget,()=>{
   const active=this.day.active;
   return active&&this.needsBowl(active)?active:this.waitingBowls()[0];
  });
  this.readyTags.forEach((label,i)=>soupTap(label.node.parent!,()=>this.waitingBowls()[i]));
  tap(this.acceptButton,()=>this.accept());
  tap(this.declineButton,()=>this.decline());
  for(const [panel,card,backdrop,back] of [
   [this.offersPanel,this.offersCard,this.offersBackdrop,this.offersBackButton],
   [this.stockPanel,this.stockCard,this.stockBackdrop,this.stockBackButton],
   [this.orderPanel,this.orderCard,this.orderBackdrop,this.orderBackButton],
  ]){
   const close=()=>{if(this.menu===panel){this.draft=null;this.panel(null)}};
   tap(back,close);tap(backdrop,close);tap(card,()=>{});
  }
  // 简化缩放：一颗按钮在“放大 / 还原”之间切换
  tap(this.zoomOut,()=>{if(this.playing)this.zoom=this.zoom>1.01?1:1.18});
  this.slips.forEach((l,i)=>tap(l.node.parent!,()=>this.review(this.visibleOrders()[i])));
  this.guestTags.forEach((l,i)=>worldTap(l.node.parent!,()=>this.review(this.guests[i].order)));
 }
 async start(){
  profiler.hideStats();
  if(!PREVIEW&&typeof fetch==='function')this.settingsWarning=await loadSettings();
  if(!this.isValid)return;
  this.freshRules={...settings};
  // 机位固定在场景节点 SpringCamera 上；运行时朝向原点。
  this.cam.node.setPosition(10,19,22);this.cam.node.lookAt(Vec3.ZERO);
  this.paint.initialize({effectName:'builtin-unlit',defines:{USE_VERTEX_COLOR:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE}}});
  this.shadowPaint.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_VERTEX_COLOR:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE}}});
  resources.load('hall/spring',JsonAsset,(err,room)=>{
   if(err){this.fail(err.message);return}
   resources.load('hall/spring-paint/texture',Texture2D,(e,tex)=>{
    if(e){this.fail(e.message);return}
    resources.load('hall/courtyard',EffectAsset,(error,effect)=>{
     if(error){this.fail(error.message);return}
     this.buildHall(room.json,tex,effect);
     resources.load('hall/fixtures-paint/texture',Texture2D,(missing,atlas)=>{
      if(missing){this.fail(missing.message);return}
      if(!room.json.fixtures){this.fail('请重新烘焙铺面与家具');return}
      this.furniture=new Furniture(this.hallRoot,room.json.fixtures,effect,atlas,this.mesh.bind(this),this.shadowPaint);
      this.editor=new LayoutEditor(this.layoutPanel,this.furniture,this.plans,this.right,this.upAxis,this.eyePos,
        ()=>this.media.sound('tap'),(applied,saved)=>this.returnFromLayout(applied,saved));
      resources.load('hall/company',JsonAsset,(err,data)=>{
       if(err){this.fail(err.message);return}
       resources.load('hall/physician',JsonAsset,(ex,model)=>{
        if(ex){this.fail(ex.message);return}
        resources.load('hall/physician-skin',EffectAsset,(error,shader)=>{
         if(error){this.fail(error.message);return}
         this.cabinetView.load(effect,()=>this.media.load(()=>this.spawn(data.json,model.json,shader)),msg=>this.fail(msg));
        });
       });
      });
     });
    });
   });
  });
 }
 private buildHall(data:any,tex:Texture2D,effect:EffectAsset){
  this.scenery.initialize({effectAsset:effect});
  this.scenery.setProperty('mainTexture',tex);
  const {span,high,eye,batches}=data;
  this.eyePos.set(eye[0],eye[1],eye[2]);
  const dir=this.eyePos.clone().normalize();
  Vec3.cross(this.right,Vec3.UP,dir).normalize();
  Vec3.cross(this.upAxis,dir,this.right).normalize();
  const R=this.right,U=this.upAxis;
  const place=(positions:number[],indices:number[],name:string,parent:Node)=>{
   const uvs:number[]=[];
   for(let i=0;i<positions.length;i+=3){
    const x=positions[i],y=positions[i+1],z=positions[i+2];
    uvs.push(.5+(x*R.x+y*R.y+z*R.z)/span,.5-(x*U.x+y*U.y+z*U.z)/high);
   }
   this.mesh(parent,{positions,indices,uvs},name,this.scenery);
  };
  // Orthographic projection stays valid when panning and zooming. Nearby props retain their depth.
  // 布置时要完整展示店内四角。超宽屏将远处庭院边缘向外延伸，铺面比例不变。
  const far:number[]=[],uvs:number[]=[],indices:number[]=[];
  const edges=[-3,-1,1,3];
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
   const p=R.clone().multiplyScalar(edges[i]*span/2).add(U.clone().multiplyScalar(edges[j]*high/2)).subtract(dir.clone().multiplyScalar(14));
   far.push(p.x,p.y,p.z);
   const u=[.14,0,1,.86][i],v=[.14,0,1,.86][j];
   uvs.push(u,1-v);
   if(i&&j){const k=4*j+i;indices.push(k-5,k-4,k,k-5,k,k-1)}
  }
  this.mesh(this.courtyardRoot,{positions:far,indices,uvs},'院景',this.scenery);
  for(const batch of batches)place(batch.p.map((v:number)=>v/10000),batch.i,'回春堂',this.hallRoot);
  this.layout();
 }
 private mesh(parent:Node,data:any,name:string,material=this.paint){
  const n=new Node(name);parent.addChild(n);n.layer=Layers.Enum.DEFAULT;
  const mr=n.addComponent(MeshRenderer);mr.mesh=utils.createMesh(data,undefined,{calculateBounds:true});mr.setMaterial(material,0);
  if(data.pivot)n.setPosition(data.pivot[0],data.pivot[1],data.pivot[2]);return n;
 }
 /** root 为空时新建节点；场景中已挂好的掌柜 / 伙计 / 客人挂点会直接复用。 */
 private person(data:any,name:string,x:number,z:number,root?:Node,traits:any={}):Actor{
  if(!root){root=new Node(name);this.world.addChild(root)}
  root.name=name;root.setPosition(x,0,z);
  const parts:Record<string,Node>={};
  if(data){
   for(const key in data)parts[key]=this.mesh(root,data[key],key);
   for(const side of ['left','right'])parts[side+'Shin'].setParent(parts[side+'Leg']);
  }
  // Keep seams and grain visible through the contact shadow, even on the stone path.
  const disc={positions:[0,.012,0],colors:[.19,.085,.10,.68],indices:[] as number[]};
  const segments=20;
  for(const [radius,opacity] of [[.32,.56],[.6,.29],[.83,.085],[1,0]]){
   const start=disc.positions.length/3;
   for(let i=0;i<segments;i++){
    const a=i*2*Math.PI/segments,u=start+i,v=start+(i+1)%segments;
    disc.positions.push(.58*radius*Math.cos(a),.012,.37*radius*Math.sin(a));
    disc.colors.push(.19,.085,.10,opacity);
    if(start===1)disc.indices.push(0,v,u);
    else disc.indices.push(u-segments,v-segments,u,u,v-segments,v);
   }
  }
  const foot=this.mesh(root,disc,'shadow',this.shadowPaint);
  foot.setPosition(0,.009,0);foot.setScale(.79,1,.77);
  const cast={positions:[] as number[],colors:[] as number[],indices:[] as number[]};
  // Silhouette on the floor, cast towards the left of the sun.
  const band=[[-1.42,.018],[-1.36,.149],[-1.26,.207],[-1.04,.218],[-.939,.128],[-.882,.205],[-.74,.241],[-.52,.224],[-.31,.182],[-.167,.109],[.051,.121],[.136,.033]];
  for(const [i,[dx,r]] of band.entries()){
   for(const m of [-1,-.81,0,.81,1]){
    cast.positions.push(dx,.023,dx*.18+r*m);cast.colors.push(.18,.094,.14,Math.abs(m)===1?0:.255);
    const n=cast.positions.length/3-1;
    if(i&&m!==-1)cast.indices.push(n-6,n-5,n,n,n-1,n-6);
   }
  }
  const shadow=this.mesh(this.world,cast,'日影',this.shadowPaint);
  const a={root,parts,step:0,scale:data?parts.rightArm.position.y/1.042:1,shadow,
   gait:traits.gait??1,hunch:traits.hunch??0};
  if(data)this.pose(a,false,false);
  else {shadow.setPosition(x,0,z);shadow.setScale(1,1,.87);foot.setScale(.68,1,.68)}
  return a;
 }
 private layout(){
  const v=view.getVisibleSize(), k=Math.min(v.width/1280,v.height/720), aspect=v.width/v.height;
  this.ui.setScale(k,k,1);
  if(this.menu===this.layoutPanel){
   this.cam.orthoHeight=v.height/(2*k*editScale);
   const e=this.eyePos,u=this.upAxis;
   this.cam.node.setPosition(e.x+editCenter*u.x,e.y+editCenter*u.y,e.z+editCenter*u.z);
   return;
  }
  const size=Math.min(12.92/aspect,8.94,Math.max(5.32,8.48/aspect)/this.zoom)/(1+1.45*this.focus);
  this.cam.orthoHeight=size;
  if(this.eyePos.z){
   const a=this.keeper?.root.position;
   const follow=this.started?Math.max(0,Math.min(.68,.11+(this.zoom-1)*1.9)):0;
   const dx=a?Vec3.dot(this.right,a)*follow:0;
   const dy=(a?Vec3.dot(this.upAxis,a)*follow:0)+.77;
   this.panX+=(dx-this.panX)*.105;this.panY+=this.started?(dy-this.panY)*.105:dy-this.panY;
   const f=this.focus;
   const offX=Math.max(0,13-size*aspect),offY=Math.max(0,9-size);
   const cx=Math.max(-offX,Math.min(offX,this.panX*(1-f)-1.4*f)),cy=Math.max(-offY,Math.min(offY,this.panY*(1-f)+3.7*f));
   this.cam.node.setPosition(this.eyePos.x+cx*this.right.x+cy*this.upAxis.x,this.eyePos.y+cy*this.upAxis.y,this.eyePos.z+cx*this.right.z+cy*this.upAxis.z);
  }
 }
 private spawn(data:any,model:any,shader:EffectAsset){
  const profiles=data.profiles??{};
  this.keeper=this.person(null,'掌柜',reception[0],reception[1],this.keeperRoot);
  this.physician=new Physician(this.keeper.root,model,shader);
  this.helper=this.person(data.helper,'伙计',-4.9,-2.12,this.helperRoot,profiles.helper);this.helper.root.active=false;
  this.props=new Props(this.propsRoot,this.mesh.bind(this));
  this.cabinetView.build(this.mesh.bind(this),this.shadowPaint);
  this.props.addScoop(this.keeper.root,this.mesh.bind(this));
  this.guestRoots.forEach((root,i)=>{
   const key='guest'+i;
   const actor=this.person(data[key],'来客'+(i+1),0,6,root,profiles[key]);actor.root.active=false;
   this.guests.push({actor,tag:this.guestTags[i],order:null});
  });
  this.media.icon(this.status,'coin',-46,34);
  this.media.icon(this.score,'patients',-61,34);
  this.media.icon(this.hire,'staff',-44,33);
  this.media.icon(this.stockLabel,'cabinet',-44,32);
  this.media.icon(this.clock,'pause',0,27);
  this.media.icon(this.mute,this.media.muted?'mute':'sound',0,36);
  this.hearthView=new HearthView(this.cam,this.ui,this.media,this.stove,this.readyTags,this.bowlTarget,this.cabinetHeat);
  this.openingMenu.getChildByName('匾额')!.active=false;
  if(this.settingsWarning)console.warn(this.settingsWarning);
  this.media.icon(this.marketLabel,'cabinet',-77,36);
  HudSkin.apply(this.hud,this.media,this.phaseLabel.node.parent!);
  input.on(Input.EventType.KEY_DOWN,this.down,this);input.on(Input.EventType.KEY_UP,this.up,this);
  input.on(Input.EventType.TOUCH_START,this.begin,this);input.on(Input.EventType.TOUCH_MOVE,this.move,this);
  input.on(Input.EventType.TOUCH_END,this.stop,this);input.on(Input.EventType.TOUCH_CANCEL,this.stop,this);
  this.ready=true;
  const slots=this.saves.list();
  if(slots.some(s=>s.raw!==null||s.game)){
   // 等玩家决定读哪份档，启动页不推进时间，也不写进度。
   if(slots[0].game)this.plans.restore(slots[0].game.plans);
   this.furniture.show(this.plans.layout);
   for(const a of [this.keeper,this.helper,...this.guests.map(g=>g.actor)])a.shadow.active=a.root.active;
   this.panel(this.savePanel);
   this.saveView.show(slots,true,false,this.settingsWarning?'配置异常，新局将使用默认参数。':'');
  }else{
   this.saves.begin(slots[0]);
   this.startSession();
  }
  document.addEventListener('visibilitychange',this.visibility);
  window.addEventListener('pagehide',this.hidePage);
  window.addEventListener('pageshow',this.visibility);
  this.loadingHint.active=false;
  (window as any).__hcLoading?.done?.();
 }

 private capture():Progress{
  const position=(a:Actor):Point=>[a.root.position.x,a.root.position.z];
  const guests:ServiceState['guests']=[];
  // 已处理完、正在走出店门的客人不再占用挂点。恢复时不用重演交接和离店。
  for(const {actor,order:o} of this.guests){
   if(o&&(o.seat>=0||o.stage==='enter'||o.stage==='waiting'))guests.push({serial:o.serial,at:position(actor)});
  }
  const collected=this.day.jobs.filter(o=>this.collected.has(o)).map(o=>o.serial);
  return {day:this.day,journal:this.journal.snapshot(),cabinet:this.cabinetView.snapshot(this.day),
   plans:this.plans.snapshot(),service:{
    keeper:position(this.keeper),helper:position(this.helper),guests,collected,
    receiving:this.receiving?.serial??null,exchange:Math.max(0,this.exchangeUntil-this.time),
    walking:this.walking,steppedBack:this.steppedBack||this.menu===this.cabinetView.node,
    paused:this.paused,zoom:this.zoom,
   }};
 }
 private saveNow(force=false){
  if(!this.started||!this.ready)return '';
  const error=this.saves.auto(this.capture(),force);
  this.savedRevision=this.day.revision;
  this.savePending=false;this.saveElapsed=0;
  if(error!==this.saveError){
   this.saveError=error;
   for(const button of [this.saveButton,this.ledgerPanel.getChildByName('Save')!]){
    button.getComponent(Badge)!.fill=new Color().fromHEX(error?'#a53823':'#16483d');
    button.getChildByName('Label')!.getComponent(Label)!.string=error?'未保存':'存档';
   }
   if(error)this.message(error);
  }
  return error;
 }
 // 同一帧的出库、手记和角色变化合为一次写入。制作和下一位进店的倒计时每两秒补存。
 lateUpdate(delta:number){
  if(!this.started||this.background||this.menu===this.savePanel)return;
  this.saveElapsed+=delta;
  const tick=this.saveElapsed>=2&&!this.paused&&(!this.menu||this.menu===this.cabinetView.node||this.menu===this.orderPanel)
    &&(this.day.arrivalRemaining>0||this.day.processing('stove')||this.day.processing('desk'));
  if(this.savePending||this.day.revision!==this.savedRevision||tick)this.saveNow();
 }
 private hidePage=()=>{
  if(!this.background&&this.menu!==this.savePanel)this.saveNow();
  this.background=true;this.fastBrew=false;this.stop();this.keys.clear();
 };
 private visibility=()=>{
  if(document.hidden){this.hidePage();return}
  if(this.background)this.skipElapsed=true;
  this.background=false;
 };
 private openSaves(){
  if(!this.ready||!this.started||this.menu&&this.menu!==this.ledgerPanel)return;
  this.media.sound('tap');
  this.saveFromLedger=this.menu===this.ledgerPanel;
  const error=this.saveNow();
  this.hud.active=this.phaseLabel.node.parent!.active=false;
  this.panel(this.savePanel);
  this.saveView.show(this.saves.list(),false,this.saveFromLedger,error);
 }
 private closeSaves(){
  if(!this.started||this.menu!==this.savePanel)return;
  this.phaseLabel.node.parent!.active=true;
  if(this.saveFromLedger)this.ledger();
  else{this.panel(null);this.hud.active=true;this.refresh()}
 }

 private startSession(saved?:Resume){
  if(this.menu===this.savePanel)this.media.start();
  this.panel(null);
  Object.assign(settings,saved?.rules??this.freshRules);
  const d=this.day=saved?.day??new Day();
  const state=saved?.service;
  this.started=true;
  this.lastPhase='';this.until=0;this.focus=0;
  this.settled=d.closed;this.draft=null;this.confirming=false;
  this.helperJob='待命';this.receiving=state?.receiving?d.orders[state.receiving-1]:null;
  this.walking=state?.walking??false;
  this.steppedBack=state?.steppedBack??false;
  this.exchangeUntil=state?.exchange?this.time+state.exchange:0;
  this.collected=new WeakSet<Order>();
  for(const serial of state?.collected??[])this.collected.add(d.orders[serial-1]);
  this.paused=!!state?.paused&&d.phase==='business';
  this.zoom=state?.zoom??1;
  this.media.icon(this.clock,this.paused?'play':'pause',0,27);
  for(const g of this.guests){
   this.props.hold(g.actor.root,'none');
   g.order=null;g.actor.root.active=false;
  }
  this.cabinetView.restore(d,saved?.cabinet??null);
  this.journal.restore(d,saved?.journal??null);
  if(saved)this.plans.restore(saved.plans);
  this.installLayout();
  this.helper.root.active=!!d.staff;
  const place=(a:Actor,[x,z]:Point)=>{
   a.root.setPosition(x,0,z);a.shadow.setPosition(x,0,z);
  };
  if(state){
   if(walkable(...state.keeper))place(this.keeper,state.keeper);
   if(walkable(...state.helper))place(this.helper,state.helper);
   for(const {serial,at} of state.guests){
    const o=d.orders[serial-1],g=this.guests[o.portrait];
    g.order=o;g.actor.root.active=true;place(g.actor,at);
    const seated=o.seat>=0&&near(g.actor,chairs[o.seat],.04);
    g.actor.root.setRotationFromEuler(0,seated?this.seatYaw:169,0);
    this.pose(g.actor,false,seated);
   }
  }
  this.pose(this.helper,false,false);
  this.hud.active=this.phaseLabel.node.parent!.active=true;
  paintTool(this.layoutButton);
  if(saved)this.message('已读取第 '+d.number+' 日的进度');
  else if(this.settingsWarning){this.message('配置异常，已用默认值 · '+this.settingsWarning);this.until=this.time+10}
  else if(this.plans.warning)this.message(this.plans.warning);
  this.layout();this.refresh();
  if(d.closed)this.ledger();
  this.saveNow();
 }
 private message(text:string){this.notice.string=text;this.until=this.time+2.4}
 private installLayout(){
  const plan=this.plans.layout;
  const original=originalLayout();
  const get=(id:string)=>plan.find(p=>p.id===id)!;
  const moved=(id:string)=>!samePlacement(get(id),original.find(p=>p.id===id)!);
  applyLayout(plan);
  this.furniture.show(plan);
  this.props.placeHearth(get('stove'));
  this.physician.placeStations(get('desk'),get('stove'));
  this.seatYaw=-90*get('seating').r;
  this.changedStove=moved('stove');
  this.journal.recordLayout(this.day,original.some(p=>moved(p.id)),plan.some(p=>p.kind==='plant'),this.changedStove);
  // 编辑只发生在备货或闭店，原来的脚下可能已经放了家具。
  this.keeper.root.setPosition(reception[0],0,reception[1]);
  this.helper.root.setPosition(helperHome[0],0,helperHome[1]);
  for(const {order:o,actor:a} of this.guests){
   if(!o)continue;
   if(o.stage==='enter')a.root.setPosition(-.48,0,6);
   else if(o.stage==='waiting')a.root.setPosition(line[0][0],0,line[0][1]);
   else if(o.stage==='declined'||o.stage==='deferred')a.root.setPosition(.6,0,5.8);
  }
  for(const a of [this.keeper,this.helper,...this.guests.map(g=>g.actor)]){
   const p=a.root.position;a.shadow.setPosition(p.x,0,p.z);
  }
 }
 private lighting(editing=false,instant=false){
  this.lightFrom.set(this.sunlight);
  this.lightTo.set(!editing&&this.day.phase==='morning'?1:0,!editing&&this.day.closed?1:0,0,0);
  // 新局和读档直接使用当前时段。连续切换阶段时，从屏幕上已有的光色接着过渡。
  this.lightProgress=0;
  if(instant)this.fadeLight(lightSeconds);
 }
 private fadeLight(seconds:number){
  if(this.lightProgress>=1)return;
  const t=this.lightProgress=Math.min(1,this.lightProgress+seconds/lightSeconds);
  Vec4.lerp(this.sunlight,this.lightFrom,this.lightTo,t*t*(3-2*t));
  this.scenery.setProperty('daylight',this.sunlight);
  this.furniture.light(this.sunlight);
 }
 private openLayout(){
  if(!this.ready||this.day.phase==='business'||this.day.jobs.length)return;
  const ledger=this.menu===this.ledgerPanel&&this.settled;
  if(!ledger&&!this.playing)return;
  this.fromLedger=ledger;
  this.media.sound('tap');
  this.walking=false;this.receiving=null;this.focus=0;
  this.hud.active=this.phaseLabel.node.parent!.active=false;
  this.panel(this.layoutPanel);
  for(const a of [this.keeper,this.helper,...this.guests.map(g=>g.actor)]){
   a.root.active=false;a.shadow.active=false;
  }
  this.propsRoot.active=false;
  this.layout();this.lighting(true,true);this.editor.open();
 }
 private returnFromLayout(applied:boolean,persisted:boolean){
  if(applied){this.installLayout();this.savePending=true}
  this.keeper.root.active=true;
  this.helper.root.active=!!this.day.staff;
  for(const guest of this.guests)guest.actor.root.active=!!guest.order;
  this.propsRoot.active=true;
  this.phaseLabel.node.parent!.active=true;
  this.panel(null);
  this.lighting();this.layout();
  this.hud.active=true;
  if(applied){
   this.media.sound('ready');
   this.message(persisted?(this.plans.active?'乙图':'甲图')+'已保存 · 布置生效':'布置已启用，本机无法保存');
  }
  this.refresh();
  if(!applied&&this.fromLedger)this.ledger();
 }
 private ledger(){
  this.settled=true;
  this.hud.active=false;
  this.panel(this.ledgerPanel);
  this.closing.show(this.day);
 }
 private sleep(){
  if(this.menu!==this.ledgerPanel||!this.settled)return;
  this.day=new Day(this.day.number+1,this.day);
  this.savePending=true;
  this.until=0;this.walking=this.settled=this.steppedBack=false;
  this.receiving=null;this.exchangeUntil=0;
  this.keeper.root.setPosition(reception[0],0,reception[1]);
  this.panel(null);this.hud.active=true;this.refresh();
 }
 private phase(){
  const d=this.day;
  if(this.lastPhase===d.phase)return;
  const initial=!this.lastPhase;
  this.lastPhase=d.phase;
  const morning=d.phase==='morning',night=d.closed;
  this.phaseLabel.string='第 '+d.number+' 日 · '+(morning?'备货':night?'闭店':'营业');
  const sky=morning?'#805024':night?'#403950':'#15483e';
  this.phaseLabel.node.parent!.getComponent(Badge)!.setFill(sky);
  const g=this.phaseArt;
  g.clear();g.lineWidth=2;
  g.strokeColor=g.fillColor=new Color().fromHEX('#ffdb84');
  g.circle(0,0,night?12:8);g.fill();
  if(night){
   g.fillColor=new Color().fromHEX(sky);g.circle(5,4,10);g.fill();
  }else{
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=Math.cos(a),y=Math.sin(a);
    g.moveTo(11*x,11*y);g.lineTo(15*x,15*y);g.stroke();
   }
   if(morning){
    g.fillColor=new Color().fromHEX(sky);g.rect(-16,-16,32,15);g.fill();
    g.moveTo(-16,0);g.lineTo(16,0);g.moveTo(-10,-5);g.lineTo(10,-5);g.stroke();
   }
  }
  this.lighting(false,initial);
  this.layoutButton.active=morning||night;
  this.openingMenu.active=morning;
  if(morning)this.rumorLabel.string=d.rumor.line;
  this.marketButton.active=this.morningTip.node.parent!.active=morning||night;
  this.marketLabel.string=night?'盘点库存':'药材采购';
  if(night)this.morningTip.string='已收铺 · 自由走动';
  this.clockButton.active=!morning&&!night;
  this.hireButton.active=!night;
  this.stockButton.active=!night;
  this.action.node.parent!.getComponent(Badge)!.setFill(morning?'#1a5547':'#ac4124');
 }
 private showStock(){
  if(!this.playing)return;
  this.panel(this.stockPanel);
  this.stockPage=0;
  this.renderStock();
 }
 private renderStock(){
  this.stockHeader.string=`药材簿   ·   ${this.stockPage+1} / 5      现银 ${this.day.cash} 文`;
  const start=this.stockPage*6;
  herbs.slice(start,start+6).forEach((h,i)=>{
   const left=this.day.stock[start+i];
   const reserved=this.day.reserved[start+i];
   [h.name,h.drawer,reserved?left+' 留'+reserved:left?left+' 份':'缺货',h.cost+' 文',(left*h.cost)+' 文'].forEach((text,j)=>{
    const cell=this.stockCells[5*i+j];
    cell.string=text;
    cell.color=new Color().fromHEX(!left&&j===2?'#a73921':'#28453b');
   });
  });
 }
 private showOffers(){
  if(!this.playing)return;
  if(this.day.number<settings.hireDay){this.message(`第 ${settings.hireDay} 日起可招募伙计`);return}
  if(this.day.jobs.length){this.message('先交付已接的药单再招募');return}
  this.panel(this.offersPanel);
  this.offersHeader.string=`伙计招募     ·     现银 ${this.day.cash} 文`;
  [1,2].forEach(level=>{
   const fee=this.day.hireCost(level),current=this.day.staff>=level;
   this.hireTitles[level-1].string=(level===1?'抓药伙计':'熟练伙计')+'    '+settings.hireFees[level]+' 文';
   const ok=this.day.canHire(level);
   const label=level===1?this.juniorBuy:this.seniorBuy;
   label.string=current?(this.day.staff===level?'已聘用':'已掌握'):
    !ok?(fee>this.day.cash?`还差 ${fee-this.day.cash} 文`:'需留 '+settings.reserve+' 文现金或存货'):this.day.staff?`补 ${fee} 文进修`:`花 ${fee} 文雇佣`;
   (level===1?this.juniorBuyBadge:this.seniorBuyBadge).setFill(ok?'#a74325':'#685f50');
  });
 }
 private buyOffer(level:number){
  if(this.menu!==this.offersPanel||!this.day.hire(level))return;
  this.helper.root.active=true;
  this.panel(null);this.message(level===1?'伙计已到店，接单后自动抓药':'熟练伙计已到店，可抓药、柜台交药');
  this.refresh();
 }
 private visibleOrders(){
  const d=this.day;
  // 选中另一张时卡片不重新排序，避免连续点按点错客号。
  return d.orders.filter(o=>o.seat>=0||o.stage==='waiting');
 }
 private atCounter(o:Order,target:Point){
  const g=this.guests.find(g=>g.order===o);
  return !!g&&near(g.actor,target);
 }
 private review(o?:Order|null){
  if(!this.playing||!o)return;
  const busy=this.day.processing('desk');
  if(this.exchangeUntil||busy){this.message(busy?'配药台操作结束后可切单':'正在交药');return}
  if(o.seat>=0){
   if(o.stage==='processing'){this.message(o.serial+' 号煎制中，点其他药单可继续');return}
   if(this.day.blocked(o)){this.message('药炉正忙，已抓好的药材保留在案上');return}
   if(this.day.select(o)){
    this.receiving=null;
    this.advance();
    this.refresh();
   }
   return;
  }
  if(o.stage!=='waiting')return;
  if(o!==this.day.front){
   this.message(`先接待柜前 ${this.day.front!.serial} 号，已接单可随时切换`);
   return;
  }
  if(!near(this.keeper,reception)||!this.atCounter(o,line[0])){
   this.receiving=o;
   this.walking=true;
   return;
  }
  this.receiving=null;
  this.walking=false;
  this.confirming=false;
  this.draft=o;this.panel(this.orderPanel);
  const d=this.day,missing=d.missing(o),product=products[o.kind];
  const morning=d.phase==='morning',short=missing.length>0;
  this.orderHeader.string=`${o.serial} 号${o.returning?"回头客":"客人"}    ·    ${o.recipe.name}    ·    ${product.name}      ${o.fee} 文`;
  this.effectText.string=`方笺功用（游戏设定）  ·  ${o.recipe.effect}`;
  this.acceptButton.active=morning||!short;
  this.deferButton.active=short;
  const four=morning&&short;
  this.declineButton.setPosition(four?-158:-54,-166,0);
  this.deferButton.setPosition(four?14:206,-166,0);
  this.deferButton.getComponent(Badge)!.setFill(four?'#865629':'#12604b');
  o.items.forEach((id,i)=>{
   const l=this.orderItems[i],h=herbs[id],n=d.available(id);
   l.string=`${h.name}     ${h.drawer}     需 ${o.need[id]} 份     可用 ${n} 份`;
   l.color=new Color().fromHEX(n>=o.need[id]?'#294637':'#a73921');
  });
  this.declineLabel.string='婉拒';
  this.acceptLabel.string=morning?(short?'去药市备货':'开门并接单'):'接单';
  if(short){
   const gap=missing.map(i=>herbs[i].name+'×'+(o.need[i]-d.available(i))).join('、');
   const cost=missing.reduce((s,i)=>s+(o.need[i]-d.available(i))*herbs[i].cost,0);
   this.orderNote.string='缺 '+gap+'  ·  '+(morning?'早市补齐需 '+cost+' 文':'今日无法配齐，可约明日再来');
  }else{
   this.orderNote.string=morning?'药材已备齐，开门后即可抓药':
    `${d.staff?'伙计抓药':'百子柜抓药'}  ·  ${product.station==='stove'?'药炉':'配药台'}${product.work}  ·  柜台交药`;
  }
  this.media.sound('tap');
 }
 private accept(){
  const o=this.draft;
  if(this.menu!==this.orderPanel||!o)return;
  if(this.day.phase==='morning'){
   if(this.day.missing(o).length){
    this.draft=null;
    this.visitMarket(o);
    return;
   }
   this.day.open();
   this.media.start();
  }
  if(!this.day.accept(o))return;
  this.draft=null;this.panel(null);this.media.sound('tap');
  this.steppedBack=!this.day.staff;this.walking=!!this.day.staff;this.refresh();
 }
 private decline(){
  const o=this.draft;
  if(this.menu!==this.orderPanel||!o)return;
  if(!this.confirming){
   this.confirming=true;
   this.declineLabel.string='确认婉拒';
   this.orderNote.string='这位客人将离店，计入今日客数，不扣药材。';
   return;
  }
  if(!this.day.decline(o))return;
  this.draft=null;this.panel(null);this.message(`已婉拒 ${o.serial} 号药单`);this.refresh();
 }
 // 只有当天客人全部到齐，且没有其他能接、能做或能交的单子时，才可加速等汤。
 private canHurry(){
  const d=this.day;
  return d.phase==='business'&&d.arrived===d.target&&!d.front&&!this.exchangeUntil&&
    !!d.processing('stove')&&!d.processing('desk')&&!d.nextJob();
 }
 private advance(){
  if(!this.playing||this.exchangeUntil)return;
  if(this.day.phase==='morning'){
   if(this.day.open()){this.media.start();this.media.sound('tap');this.refresh()}
   return;
  }
  if(this.day.closed){this.ledger();return}
  if(this.receiving||this.day.processing('desk'))return;
  if(this.canHurry()){
   this.fastBrew=!this.fastBrew;
   this.media.sound('tap');this.instructions();
   return;
  }
  const current=this.day.active;
  if(current&&this.day.blocked(current)){
   this.day.active=this.day.nextJob();
   this.savePending=true;
  }
  if(!this.day.active){
   this.review(this.day.front);
   return;
  }
  this.steppedBack=false;
  if(this.destination())this.walking=true;
 }
 private down(e:EventKeyboard){
  if(this.menu===this.savePanel){this.saveView.key(e.keyCode);return}
  if(e.keyCode===KeyCode.KEY_M){this.openSaves();return}
  if(this.menu===this.layoutPanel){this.editor.key(e.keyCode);return}
  if(e.keyCode===KeyCode.KEY_B){this.openLayout();return}
  if(!this.playing)return;
  if(e.keyCode===KeyCode.SPACE){
   if(!this.keys.has(e.keyCode)){this.keys.add(e.keyCode);this.advance()}
   return;
  }
  this.keys.add(e.keyCode);
 }
 private up(e:EventKeyboard){this.keys.delete(e.keyCode)}
 private begin(e:EventTouch){const p=e.getUILocation();this.origin=[p.x,p.y];this.stop()}
 private move(e:EventTouch){
  if(!this.playing)return;
  const p=e.getUILocation();this.stick=[(p.x-this.origin[0])/48,(this.origin[1]-p.y)/48];
 }
 private stop(){this.stick=[0,0]}
 onDestroy(){
  document.removeEventListener('visibilitychange',this.visibility);
  window.removeEventListener('pagehide',this.hidePage);
  window.removeEventListener('pageshow',this.visibility);
  input.off(Input.EventType.KEY_DOWN,this.down,this);
  input.off(Input.EventType.KEY_UP,this.up,this);
  input.off(Input.EventType.TOUCH_START,this.begin,this);
  input.off(Input.EventType.TOUCH_MOVE,this.move,this);
  input.off(Input.EventType.TOUCH_END,this.stop,this);
  input.off(Input.EventType.TOUCH_CANCEL,this.stop,this);
  this.furniture?.destroy();this.physician?.destroy();this.paint.destroy();this.shadowPaint.destroy();this.scenery.destroy();
 }
 private walk(a:Actor,x:number,z:number,dt:number,speed:number){
  const p=a.root.position,dx=x-p.x,dz=z-p.z,d=dist(dx,dz),k=Math.min(1,speed*dt/(d||1));
  if(d>.01){a.root.setRotationFromEuler(0,Math.atan2(dx,dz)*180/Math.PI,0);a.step+=dt*11*a.gait}
  a.root.setPosition(p.x+dx*k,0,p.z+dz*k);
  if(a!==this.keeper)this.pose(a,d>.01,false);
  return d<.08;
 }
 private pose(a:Actor,moving:boolean,sitting:boolean){
  const parts=a.parts,t=this.time,phase=moving?Math.sin(a.step):0;
  const pulse=Math.sin(t*2.65+a.scale*54),rise=moving?.042*phase*phase:.008*pulse;
  const lift=sitting?-.006:rise;
  const held=this.guests.some(g=>g.actor===a&&g.order?.stage==='sold')||a===this.helper&&!this.exchangeUntil&&(this.day.active?.stage==='picked'||this.day.active?.stage==='ready'&&this.day.staff===2);
  for(const [i,side] of ['left','right'].entries()){
   const swing=(i?-1:1)*phase;
   parts[side+'Leg'].setRotationFromEuler(sitting?-80:swing*30,0,0);
   parts[side+'Shin'].setRotationFromEuler(sitting?84:Math.max(0,-swing)*24,0,0);
   const arm=parts[side+'Arm'];
   arm.setPosition(arm.position.x,(1.042+lift)*a.scale,0);
   arm.setRotationFromEuler(sitting?-39:i&&held?-48:-swing*24-4,0,sitting?(i?-6:6):0);
  }
  parts.body.setPosition(0,(.658+lift)*a.scale,0);
  parts.body.setRotationFromEuler(a.hunch*100+(sitting?0:phase*6),sitting?0:phase*2,phase*2);
  parts.head.setPosition(0,(1.21+lift)*a.scale,0);
  parts.head.setRotationFromEuler((sitting?5:1)+pulse*1.8,(sitting?14:0)+Math.sin(t*1.6+a.scale*19)*4,-phase*2);
  const p=a.root.position;
  a.shadow.setPosition(p.x,0,p.z);a.shadow.setScale((sitting?.83:1)*a.scale,1,a.scale);
 }
 private project(l:Label,x:number,y:number,z:number){
  const p=this.cam.convertToUINode(new Vec3(x,y,z),this.node),k=this.ui.scale.x;
  const v=view.getVisibleSize(),mx=v.width/k/2-(l===this.helperTag?64:42),my=v.height/k/2-92;
  l.node.parent!.setPosition(Math.max(-mx,Math.min(mx,p.x/k)),Math.max(-my,Math.min(my,p.y/k)),0);
 }
 private player(dt:number){
  if(this.exchangeUntil&&this.day.staff<2)return;
  const held=(key:number)=>Number(this.keys.has(key));
  const dx=held(KeyCode.KEY_D)-held(KeyCode.KEY_A)+this.right.x*this.stick[0]-this.right.z*this.stick[1];
  const dz=held(KeyCode.KEY_S)-held(KeyCode.KEY_W)+this.right.z*this.stick[0]+this.right.x*this.stick[1];
  if(dist(dx,dz)>.08){this.walking=false;this.receiving=null}
  // 煎药由药炉独立完成。配药台的短操作需要掌柜在场。
  if(this.day.processing('desk')){
   this.walk(this.keeper,desk[0],desk[1],dt,settings.keeperSpeed);
   return;
  }
  const goal=this.destination();
  if(this.walking&&goal){
   this.route(this.keeper,goal[0],goal[1],dt,settings.keeperSpeed);
   return;
  }
  const p=this.keeper.root.position,step=settings.keeperSpeed*dt/Math.max(1,dist(dx,dz));
  const x=walkable(p.x+dx*step,p.z)?p.x+dx*step:p.x;
  const z=walkable(x,p.z+dz*step)?p.z+dz*step:p.z;
  this.keeper.root.setPosition(x,0,z);
 }
 private route(a:Actor,x:number,z:number,dt:number,speed:number){
  const pos=a.root.position;
  const others=[this.keeper,this.helper,...this.guests.map(g=>g.actor)].filter(b=>b!==a&&b.root.active).map(b=>[b.root.position.x,b.root.position.z]);
  const [tx,tz]=waypoint(pos.x,pos.z,x,z,others);
  this.walk(a,tx,tz,dt,speed);return dist(a.root.position.x-x,a.root.position.z-z)<.1;
 }
 // 已接单的客人腾出交单位。离店后才放行新客，避免出入口拥堵。
 private visitors(dt:number){
  const d=this.day;
  if(d.arrivalRemaining<=0 && d.canAdmit && this.guests.filter(g=>g.order).length<capacity &&
      !this.guests.some(g=>g.order?.stage==='enter')){
   const preferred=d.returns[d.arrived]?.portrait;
   const start=d.arrived%this.guests.length;
   // 回访沿用客人原模型。若前一位还没离店，等模型空闲后再进店。
   const guest=preferred>=0?this.guests[preferred]:
    this.guests.slice(start).concat(this.guests.slice(0,start)).find(g=>!g.order);
   if(guest && !guest.order && (guest.order=d.admit())){
    guest.order.portrait=this.guests.indexOf(guest);
    guest.actor.root.active=true;
    guest.actor.root.setPosition(-.48,0,6);
    this.media.sound('bell');
   }
  }
  const queue=d.queue;
  for(const g of this.guests){
   const {actor:a,order:o}=g;
   if(!o)continue;
   if(o.stage==='sold'||o.stage==='declined'||o.stage==='deferred'){
    if(this.route(a,.6,6,dt,settings.exitSpeed)){
     this.props.hold(a.root,'none');
     a.root.active=false;
     g.order=null;
    }else if(o.stage==='sold')this.props.hold(a.root,products[o.kind].icon);
    continue;
   }
   const index=queue.indexOf(o);
   const sitting=index<0&&(o!==d.active||products[o.kind].station==='stove'&&o.stage!=='ready');
   const goal=index>=0?line[index]:sitting?chairs[o.seat]:pickup;
   if(!near(a,goal,.03)&&!this.route(a,goal[0],goal[1],dt,settings.guestSpeed))continue;
   if(o.stage==='enter')d.joinLine(o);
   a.root.setPosition(goal[0],0,goal[1]);
   a.root.setRotationFromEuler(0,sitting?this.seatYaw:index>0?137:169,0);
   this.pose(a,false,sitting);
  }
 }

 private needsBowl(o:Order){
  return o.stage==='ready'&&products[o.kind].station==='stove'&&!this.collected.has(o);
 }
 private waitingBowls(){return this.day.orders.filter(o=>this.needsBowl(o))}
 private updateCabinetHeat(){
  const d=this.day;
  this.hearthView.inCabinet(d.processing('stove'),this.waitingBowls(),!!d.active&&this.cabinetView.hasDraft(d.active));
 }
 private fetchFromCabinet(){
  if(this.menu!==this.cabinetView.node||this.paused)return;
  const bowl=this.waitingBowls()[0],current=this.day.active;
  if(!bowl||!current||current.stage!=='accepted')return;
  const partial=this.cabinetView.hasDraft(current);
  const serial=this.cabinetView.leaveForSoup();
  if(!serial)return;
  this.media.sound('tap');
  this.message(partial?serial+' 号已暂存，点原单可接着抓药':'先去取 '+bowl.serial+' 号汤药');
  this.review(bowl);
 }
 private destination():Point|null{
  const o=this.day.active;
  if(this.exchangeUntil)return null;
  if(this.receiving)return reception;
  if(!o)return this.day.front?.stage==='waiting'&&!near(this.keeper,reception)?reception:null;
  if(this.day.blocked(o))return null;
  if(o.stage==='accepted'&&!this.day.staff)return cabinet;
  if(o.stage==='picked'||o.stage==='accepted')return products[o.kind].station==='stove'?stove:desk;
  if(o.stage==='ready'&&this.day.staff<2)return this.needsBowl(o)?stove:handoff;
  return null;
 }
 private staffWork(dt:number,o:Order|null){
  const to=(target:Point)=>this.route(this.helper,target[0],target[1],dt,settings.helperSpeed);
  if(o?.stage==='accepted'){
   this.helperJob='抓药中';
   if(to(cabinet))this.day.pick(o,o.need);
  }else if(o?.stage==='picked'){
   this.helperJob='送药材';
   to(products[o.kind].station==='stove'?byStove:byDesk);
  }else if(o?.stage==='ready'&&this.day.staff===2){
   if(this.needsBowl(o)){
    this.helperJob='去取汤药';
    if(to(stove)){this.collected.add(o);this.savePending=true}
    return;
   }
   this.helperJob=`送到 ${o.serial} 号`;
   if(to(handoff)){this.helper.root.setRotationFromEuler(0,0,0);this.placeOnTray(o)}
  }else if(o?.stage==='processing'){
   this.helperJob='等待配药';to(byDesk);
  }else{
   this.helperJob=to(helperHome)?'待命':'回药柜';
  }
 }
 private placeOnTray(o:Order){
  if(this.receiving||!this.atCounter(o,pickup))return;
  this.walking=false;
  this.exchangeUntil=this.time+.48;
  this.savePending=true;
 }
 private station(dt:number,moved:boolean){
  const d=this.day,o=d.active;
  if(this.exchangeUntil){
   if(this.time>=this.exchangeUntil){
    this.exchangeUntil=0;
    if(o&&d.deliver(o)){
     if(this.changedStove&&products[o.kind].station==='stove')this.journal.recordBrewSale(d);
     this.media.sound('cash');
     const guest=this.guests.find(g=>g.order===o);
     if(guest){
      guest.income??=new IncomePopup(this.hud,this.media);
      guest.income.play(o.fee,this.time);
     }
     this.message(`${o.serial} 号取走${products[o.kind].name}    +${o.fee} 文`);
    }
   }
   return;
  }
  if(d.staff)this.staffWork(dt,o);
  if(this.receiving){
   if(this.walking&&near(this.keeper,reception))this.review(this.receiving);
   return;
  }
  if(!o||o!==d.active||o.stage==='processing')return;
  const goal=this.destination();
  if(!goal)return;
  const p=this.keeper.root.position;
  
  if(dist(p.x-goal[0],p.z-goal[1])>(this.walking?.12:goal===handoff?.19:.57))return;
  if(o.stage==='accepted'){
   if(!d.staff&&!this.steppedBack){
    this.walking=false;this.media.sound('tap');
    this.hud.active=this.phaseLabel.node.parent!.active=false;this.panel(this.cabinetView.node);
    this.updateCabinetHeat();
    this.cabinetView.open(d,o);
   }
  }else if(o.stage==='picked'){
   const q=this.helper.root.position,drop=products[o.kind].station==='stove'?byStove:byDesk;
   if(d.staff&&dist(q.x-drop[0],q.z-drop[1])>.13)return;
   if(!d.prepare(o))return;
   this.walking=false;
   if(products[o.kind].station==='stove'){
    const next=d.front;
    this.message(next?.stage==='waiting'?o.serial+' 号已上炉，可接 '+next.serial+' 号单':
     d.arrived===d.target?o.serial+' 号已上炉，煎好会提醒':o.serial+' 号已上炉，可继续接单');
    this.steppedBack=true;
   }
   this.media.sound(products[o.kind].station==='stove'?'fire':'tap');
  }else if(o.stage==='ready'){
   if(this.needsBowl(o)){
    // 守在炉边等水开时，不自动接管掌柜。点单或走近药炉才取汤。
    if(!this.walking&&!moved)return;
    this.collected.add(o);
    this.savePending=true;
    this.media.sound('tap');
    this.walking=true;
   }else this.placeOnTray(o);
  }
 }

 private guide(){
  const arrow=this.arrow;arrow.clear();
  const goal=this.destination();
  arrow.node.active=!!goal;
  if(!goal)return;
  const point=goal===cabinet?new Vec3(stations.cabinetTag[0],1.15,stations.cabinetTag[1]):goal===handoff||goal===reception?new Vec3(goal[0],1.19,goal[1]+1.04):new Vec3(goal[0],.1,goal[1]);
  const v=this.cam.convertToUINode(point,this.node),k=this.ui.scale.x;
  const screen=view.getVisibleSize();
  const limitX=screen.width/k/2-37,limitY=screen.height/k/2-112;
  arrow.node.setPosition(Math.max(-limitX,Math.min(limitX,v.x/k)),Math.max(-limitY,Math.min(limitY,v.y/k)));
  const dy=5*Math.sin(this.time*5);
  arrow.lineWidth=2;arrow.strokeColor=new Color(255,242,129);arrow.ellipse(0,0,19,8);arrow.stroke();
  arrow.lineWidth=2;arrow.strokeColor=new Color(106,56,26);arrow.fillColor=new Color(255,204,55);
  arrow.moveTo(-13,33+dy);arrow.lineTo(0,20+dy);arrow.lineTo(13,33+dy);arrow.lineTo(13,43+dy);arrow.lineTo(0,30+dy);arrow.lineTo(-13,43+dy);arrow.close();arrow.fill();arrow.stroke();
 }
 private displayOrders(){
  for(const g of this.guests){
   const o=g.order;
   const p=g.actor.root.position,height=2.3*g.actor.scale+.08;
   g.income?.update(this.time,this.cam,this.ui,p,height,o?.stage==='sold');
   const visible=!!o&&(o.seat>=0||o.stage==='waiting');
   g.tag.node.parent!.active=visible;
   if(!visible||!o)continue;
   this.media.icon(g.tag,products[o.kind].icon,-14,28);
   g.tag.string=String(o.serial);
   g.tag.color=o===this.day.active?selectedColor:cream;
   this.project(g.tag,p.x,height,p.z);
  }
  const orders=this.visibleOrders();
  this.slips.forEach((l,s)=>{
   const o=orders[s];
   const current=!!o&&o===this.day.active;
   l.node.parent!.active=this.day.phase==='business'&&!!o;
   if(!o)return;
   const product=products[o.kind];
   const short=o.stage==='waiting'&&this.day.missing(o).length>0;
   const state=o.stage==='processing'?product.work+Math.ceil(o.remaining)+'s':
    o.stage==='accepted'?(this.cabinetView.hasDraft(o)?'续抓':'抓药'):o.stage==='ready'?(this.needsBowl(o)?'取汤药':'可交付'):
    o.stage==='picked'?(this.day.blocked(o)?'等炉':product.work):
    short?'缺货':product.name;
   l.string=`${o.serial}  ${state}`;
   l.color=current?selectedColor:short?red:o.stage==='ready'?green:ink;
   const badge=l.node.parent!.getComponent(Badge)!;
   const color=current?green:o.stage==='ready'?gold:paper;
   if(!badge.fill.equals(color))badge.setFill(color);
   this.media.icon(l,product.icon,-49,32);
  });
 }
 private instructions(){
  const d=this.day,o=d.active;
  let hint='',action='',waiting=false;
  if(d.phase==='morning'){
   const early=d.front?.stage==='waiting'?d.front:null;
   this.morningTip.string=early?'看早客药单':d.returns.length?'回头客 '+d.returns.length+' 位':'按方备货';
   hint=early?early.recipe.name+(d.missing(early).length?' · 药材尚缺':' · 药材齐备'):'';
   action='开门迎客';
  }else if(d.closed){
   hint=this.settled?'今日利润 '+d.profit+' 文':'客人离店后结账';
   action=this.settled?'查看账本':'准备收铺';
  }else if(this.canHurry()){
   const pot=d.processing('stove')!;
   hint=pot.serial+' 号 · 还需 '+Math.ceil(pot.remaining)+' 秒'+(this.fastBrew?' · 3 倍速':'');
   action=this.fastBrew?'恢复常速':'加速等汤 ×3';
  }else if(this.receiving||!o||d.blocked(o)){
   const next=d.front,boiling=d.processing('stove');
   const other=o&&d.blocked(o)?d.nextJob():null;
   if(other&&!this.receiving){
    hint=o!.serial+' 号等炉 · 先做其他药单';
    action='继续 '+other.serial+' 号单';
   }else if(next?.stage==='waiting'){
    hint=boiling?`${boiling.serial} 号煎制中 · 可继续接单`:d.jobs.length?'点左下药单切单':`柜前 ${d.queue.length} 位  ·  按到店顺序接单`;
    action=this.receiving?'前往柜台接单':`查看 ${next.serial} 号药单`;
   }else if(next?.stage==='enter'){
    waiting=true;
    action=next.serial+' 号'+(next.returning?'回头客':'客人')+'进店中';
    hint=boiling?boiling.serial+' 号煎制中':'';
   }else if(d.canAdmit&&d.arrivalRemaining>0){
    waiting=true;
    const who=d.returns[d.arrived]?'回头客':d.arrived?'下一位':'首位客人';
    action=who+' · '+Math.ceil(d.arrivalRemaining)+' 秒后进店';
    hint=boiling?boiling.serial+' 号煎制中':'';
   }else{
    waiting=true;
    hint=boiling?'煎好会提醒，可自由走动':'';
    action=boiling?'煎制中 · '+Math.ceil(boiling.remaining)+' 秒':'等客人进店';
   }
  }else{
   const product=products[o.kind];
   hint=`${o.serial} 号${product.name}  ·  ${o.items.map(i=>herbs[i].name+"×"+o.need[i]).join('、')}`;
   const partial=this.cabinetView.hasDraft(o);
   if(o.stage==='accepted'&&!d.staff){
    action=partial?'去百子柜续抓':'去百子柜抓药';
    if(!this.walking)hint='跟箭头去百子柜';
   }
   else if(o.stage==='accepted'||o.stage==='picked')action=(product.station==='stove'?'去药炉':'去配药台')+product.work;
   else if(o.stage==='processing')action=product.work+'中 · '+Math.ceil(o.remaining)+' 秒';
   else if(this.exchangeUntil)action='柜台交药中';
   else if(this.needsBowl(o))action=d.staff===2?'伙计取汤药':'去药炉取汤药';
   else action=d.staff===2?'伙计柜台交药':`柜台交药 · ${o.serial} 号`;
   if(!this.walking&&o.stage!=='processing'&&!this.exchangeUntil){
    if(partial)hint=o.serial+' 号 · 已保留纸上药材';
    else if(d.jobs.length>1)hint=o.serial+' 号 · '+o.recipe.name+' · 点左下切单';
    else if(d.front?.stage==='waiting')hint=o.serial+' 号 · '+o.recipe.name+' · 可接下一单';
   }
   if(this.walking&&this.destination())action='前往'+(action.startsWith('去')?action.slice(1):'柜台交药');
  }
  if(this.paused){hint='点上方的继续键';action='已暂停'}
  if(d.phase==='business'){
   const button=this.action.node.parent!.getComponent(Badge)!;
   const color=waiting||this.paused||this.exchangeUntil||o?.stage==='processing'?waitingAction:readyAction;
   if(!button.fill.equals(color))button.setFill(color);
  }
  this.hint.string=hint;this.action.string=action;
  this.hint.node.parent!.active=hint.length>0;
 }
 private refresh(){
  const d=this.day,o=d.active,p=this.keeper.root.position;
  for(const a of [this.keeper,this.helper,...this.guests.map(g=>g.actor)])a.shadow.active=a.root.active;
  this.phase();
  this.status.string=d.cash+' 文';
  this.score.string=`${d.resolved}/${d.target}`;
  this.journal.refresh(d,this.time);
  this.clock.string=this.paused?'继续营业':'暂停营业';
  this.hire.string=d.staff===2?'熟手':d.staff?'进修':'伙计';
  const hireDot=this.hud.getChildByName('HireBadge')?.getChildByName('HireDot');
  if(hireDot)hireDot.active=d.staff>0;
  const zoomLbl=this.zoomOut.getChildByName('Label')?.getComponent(Label);
  if(zoomLbl)zoomLbl.string=this.zoom>1.01?'还原':'放大';
  this.notice.node.parent!.active=this.until>this.time;
  this.props.onCounter(this.exchangeUntil&&o?products[o.kind].icon:'none');
  const held=this.exchangeUntil?'none':o?.stage==='picked'?'pack':o?.stage==='ready'&&!this.needsBowl(o)?products[o.kind].icon:'none';
  const delegated=o?.stage==='picked'?d.staff>0:d.staff===2;
  this.props.hold(this.keeper.root,delegated?'none':held);
  this.props.hold(this.helper.root,delegated?held:'none');
  this.helperTag.node.parent!.active=!!d.staff;
  if(d.staff){
   const q=this.helper.root.position;
   this.helperTag.string=this.helperJob;this.project(this.helperTag,q.x,2.22,q.z);
  }
  this.post.node.parent!.active=held!=='none'&&!delegated;
  if(o&&this.post.node.parent!.active){
   this.post.string=String(o.serial);this.media.icon(this.post,held,-14,30);this.project(this.post,p.x,2.47,p.z);
  }
  const pot=d.processing('stove'),bowls=this.waitingBowls();
  this.props.update(this.time,!!pot,!!bowls.length);
  this.hearthView.shop(pot,bowls,this.props.servingPosition);
  this.displayOrders();this.guide();this.instructions();
  HudSkin.relayout(this.hud);
 }
 update(delta:number){
  if(!this.ready||this.background)return;
  if(this.skipElapsed){delta=0;this.skipElapsed=false}
  const atCabinet=this.menu===this.cabinetView.node;
  this.focus=Math.max(0,Math.min(1,this.focus+(atCabinet?1:-1)*delta*4));
  this.layout();
  this.fadeLight(delta);
  if(this.paused||!this.started)return;
  // 看单、手动抓药时，两种计时都推进，但回到铺面才让下一位进门。
  if(this.menu&&!atCabinet&&this.menu!==this.orderPanel)return;
  const d=this.day,pot=d.processing('stove'),table=d.processing('desk');
  d.elapseArrival(delta);
  if(this.fastBrew&&!this.canHurry())this.fastBrew=false;
  d.elapse(delta*(this.fastBrew?3:1));
  if(pot?.stage==='ready'||table?.stage==='ready'){
   this.fastBrew=false;
   this.media.sound('ready');
   if(pot?.stage==='ready'&&!atCabinet)this.message(pot.serial+' 号煎好了，点汤碗取药');
  }
  if(this.menu){
   if(atCabinet)this.updateCabinetHeat();
   return;
  }
  const dt=Math.min(.08,delta);
  this.time+=dt;
  const {x,z}=this.keeper.root.position;
  this.player(dt);this.visitors(dt);
  this.station(dt,this.keeper.root.position.x!==x||this.keeper.root.position.z!==z);
  const p=this.keeper.root.position,o=this.day.active;
  this.keeper.shadow.setPosition(p.x,0,p.z);
  const holding=this.exchangeUntil?false:o?.stage==='picked'?!this.day.staff:o?.stage==='ready'&&!this.needsBowl(o)&&this.day.staff<2;
  const station=o?.stage==='processing'?products[o.kind].station:null;
  this.physician.update(this.time,dt,p.x-x,p.z-z,holding,station==='desk',near(this.keeper,stove,.26),near(this.keeper,reception,.35)||near(this.keeper,handoff,.4));
  this.refresh();
  if(this.day.closed&&!this.settled&&this.guests.every(g=>!g.order))this.ledger();
 }
}
