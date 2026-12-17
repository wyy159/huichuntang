import { _decorator, Component, Node, UITransform, Camera, Vec3, Color, Material, MeshRenderer, utils, gfx, JsonAsset, resources, input, Input, KeyCode, EventTouch, EventKeyboard, Label, Graphics, view, Layers, profiler } from 'cc';
const {ccclass}=_decorator;
import {seats, Day, kinds, closeAt} from './Day';
import {Props} from './Props';
import {waypoint} from './Routes';
import {Media} from './Media';
const dist=Math.hypot;
type Actor={root:Node,parts:Record<string,Node>,step:number};
type Guest={actor:Actor,state:string,wait:number,tag:Label,seat:number,kind:number,limit:number,serial:number};
@ccclass('Hall')
export class Hall extends Component {
 private media!:Media;private score!:Label;private missed!:Label;private mute!:Label;
 private slips:Label[]=[];private arrow!:Graphics;
 private world!:Node; private cam!:Camera; private paint=new Material(); private doctor!:Actor;private helper!:Actor;
 private guests:Guest[]=[];private time=0;private keys=new Set<number>();private stick=[0,0];private origin=[0,0];private zoom=1;
 private cash=0;private hired=false;private served=0;private carrying=-1;private pot=-1;private remaining=0;private apprentice=-1;
 private tray=-1;
 private helperTag!:Label;
 private helperJob='等开方';
 private advanced=false;
 private courier=-1;
 private menu:Node|null=null;
 private day=new Day(1);private clock!:Label;private props!:Props;private selected=-1;private paused=false;
 private notice!:Label;private until=0;private lastRx=0;private started=false;
 private rush!:Label;private rushState=0;
 private status!:Label;private hint!:Label;private post!:Label;private markers:Label[]=[];private hire!:Label;private ui!:Node;private ready=false;
 start(){
  profiler.hideStats();this.world=new Node('Courtyard');this.node.scene.addChild(this.world);
  const eye=new Node('Ort​​ho');this.world.addChild(eye);eye.setPosition(4,17,24);eye.lookAt(Vec3.ZERO);
  this.cam=eye.addComponent(Camera);this.cam.projection=Camera.ProjectionType.ORTHO;this.cam.near=.1;this.cam.far=100;
  this.cam.visibility=Layers.Enum.DEFAULT;this.cam.clearColor=new Color(72,113,92);this.cam.priority=0;
  this.paint.initialize({effectName:'builtin-unlit',defines:{USE_VERTEX_COLOR:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE}}});
  this.ui=new Node('Overlay');this.node.addChild(this.ui);this.ui.layer=this.node.layer;
  this.media=new Media(this.node);
  this.hint=this.tag(342,48,'#173f38ed',24);this.hint.string='回春堂   ·   开门中';this.layout();
  resources.load('hall/room',JsonAsset,(err,room)=>{
   if(err){this.hint.string=err.message;return}this.mesh(this.world,room.json,'木作');
   for(const part of room.json.parts||[])this.mesh(this.world,part,part.name);
   resources.load('hall/desk',JsonAsset,(e,desk)=>{
    if(e){this.hint.string=e.message;return}this.mesh(this.world,desk.json,'诊桌');
    resources.load('hall/doctor',JsonAsset,(e,doctor)=>{
     if(e){this.hint.string=e.message;return}
     resources.load('hall/cast',JsonAsset,(e,data)=>{if(e){this.hint.string=e.message;return}this.media.load(()=>this.spawn({...data.json,doctor:doctor.json}))});
    });
   });
  });
 }
 private mesh(parent:Node,data:any,name:string){
  const n=new Node(name);parent.addChild(n);n.layer=Layers.Enum.DEFAULT;
  const mr=n.addComponent(MeshRenderer);mr.mesh=utils.createMesh(data,undefined,{calculateBounds:true});mr.setMaterial(this.paint,0);
  if(data.pivot)n.setPosition(data.pivot[0],data.pivot[1],data.pivot[2]);return n;
 }
 private person(data:any,name:string,x:number,z:number):Actor{
  const root=new Node(name);this.world.addChild(root);root.setPosition(x,0,z);
  const parts:Record<string,Node>={};for(const key in data)parts[key]=this.mesh(root,data[key],key);
  const disc={positions:[0,.017,0],colors:[.31,.17,.12,1],indices:[] as number[]};
  for(let i=0;i<20;i++){disc.positions.push(.48*Math.cos(i*Math.PI/10),.017,.31*Math.sin(i*Math.PI/10));disc.colors.push(.31,.17,.12,1);disc.indices.push(0,i+1,(i+1)%20+1)}
  this.mesh(root,disc,'shadow');return {root,parts,step:0};
 }
 private tag(width:number,height:number,fill='#173f38',size=22){
  const n=new Node('牌');n.layer=this.node.layer;this.ui.addChild(n);n.addComponent(UITransform).setContentSize(width,height);
  const g=n.addComponent(Graphics);const r=Math.min(19,height*.42);
  if(width<1300&&fill!=='#fff0ce'){g.fillColor=new Color(43,24,19,95);g.roundRect(-width/2,-height/2-3,width,height,r);g.fill()}
  g.fillColor=new Color().fromHEX(fill);g.roundRect(-width/2,-height/2,width,height,r);g.fill();
  if(width<1300&&fill!=='#fff0ce'){g.lineWidth=1.6;g.strokeColor=new Color(255,217,147,170);g.roundRect(-width/2,-height/2,width,height,r);g.stroke()}
  const child=new Node('字');child.layer=n.layer;n.addChild(child);child.addComponent(UITransform).setContentSize(width-10,height);
  const l=child.addComponent(Label);l.fontSize=size;l.lineHeight=size+5;l.overflow=Label.Overflow.SHRINK;l.enableWrapText=false;l.color=new Color(255,243,205);return l;
 }
 private layout(){const v=view.getVisibleSize();const k=Math.min(v.width/1280,v.height/720);this.ui.setScale(k,k,1);this.cam.orthoHeight=Math.max(5.95,10.1*v.height/v.width)/this.zoom;this.hint.node.parent!.setPosition(230,-310)}
 private badge(x:number,w:number,key:string,bg='#193d39',size=25){
  const l=this.tag(w,55,bg,size);l.node.parent!.setPosition(x,315);l.node.setPosition(19,0);l.node.getComponent(UITransform)!.setContentSize(w-50,54);this.media.icon(l,key,26-w/2,41);return l;
 }
 private spawn(data:any){
  this.doctor=this.person(data.doctor,'郎中',-.65,.15);this.helper=this.person(data.helper,'学徒',-4.9,-2.12);this.helper.root.active=false;
  this.props=new Props(this.world,this.mesh.bind(this));
  const guide=new Node('目的地');guide.layer=this.ui.layer;this.ui.addChild(guide);guide.addComponent(UITransform);this.arrow=guide.addComponent(Graphics);
  for(let j=0;j<3;j++){
   const l=this.tag(194,62,'#fff2d7',22);l.node.parent!.setPosition(-514+j*207,-310);l.node.setPosition(21,3);l.color=new Color().fromHEX('#4e2e22');
   l.node.getComponent(UITransform)!.setContentSize(142,52);
   l.node.parent!.on(Node.EventType.TOUCH_END,()=>{const i=this.guests.findIndex(g=>g.seat===j&&g.state==='wait');if(i>=0&&!this.menu&&!this.paused){this.selected=i;this.media.sound('tap')}});
   this.slips.push(l);
  }
  for(let i=0;i<5;i++){
   const actor=this.person(data['guest'+i],'来客',0,6);actor.root.active=false;
   const tag=this.tag(78,42,'#233b35',23);tag.node.setPosition(17,4);tag.node.parent!.active=false;
   tag.node.parent!.on(Node.EventType.TOUCH_END,()=>{if(!this.menu&&!this.paused&&this.guests[i].state==='wait'){this.selected=i;this.media.sound('tap')}});
   this.guests.push({actor,state:'off',wait:0,tag,seat:-1,kind:0,limit:0,serial:0});
  }
  this.status=this.badge(-546,142,'coin');this.score=this.badge(-395,139,'patients');this.missed=this.badge(-267,96,'lost');
  this.hire=this.badge(505,222,'staff','#a34629',23);
  this.mute=this.tag(56,55);this.mute.string='';this.mute.node.parent!.setPosition(342,315);
  const soundIcon=()=>this.media.icon(this.mute,this.media.muted?'mute':'sound',0,39);soundIcon();
  this.mute.node.parent!.on(Node.EventType.TOUCH_END,()=>{this.media.toggle();soundIcon();this.media.sound('tap')});
  this.helperTag=this.tag(90,36,'#28536d',18);
  this.helperTag.node.parent!.active=false;
  this.hire.node.parent!.on(Node.EventType.TOUCH_END,()=>this.showOffers());
  this.clock=this.badge(25,300,'pause','#493028',23);
  this.clock.node.parent!.on(Node.EventType.TOUCH_END,()=>{
   if(this.menu)return;this.paused=!this.paused;this.keys.clear();this.stop();
   this.media.icon(this.clock,this.paused?'play':'pause',-124,41);this.media.sound('tap');if(this.paused)this.clock.string='继续营业';
  });
  this.notice=this.tag(385,40,'#773c21',19);this.notice.node.parent!.setPosition(0,-263);
  this.notice.node.parent!.active=false;
  this.rush=this.tag(230,58,'#973822',22);this.rush.node.setPosition(22,0);this.media.icon(this.rush,'express',-86,44);this.rush.node.parent!.setPosition(-490,-220);this.rush.node.parent!.active=false;
  this.rush.node.parent!.on(Node.EventType.TOUCH_END,()=>{
   if(this.menu||this.paused||this.rushState!==0)return;
   this.rushState=1;this.message('镖局急件 · 空手到百子柜领取');
  });
  for(const s of ['desk','cabinet','stove']){const tag=this.tag(104,39,'#143b35eb',21);tag.string=s==='desk'?'诊桌':'药柜';tag.node.setPosition(17,0);this.media.icon(tag,s,-30,34);this.markers.push(tag)}
  this.post=this.tag(72,38,'#ae4427',22);this.post.node.setPosition(15,0);
  for(const [i,t] of ['－','＋'].entries()){
   const l=this.tag(50,50);l.string=t;l.node.parent!.setPosition(525+i*65,-310);l.node.parent!.on(Node.EventType.TOUCH_END,()=>{this.zoom=Math.min(1.26,Math.max(.85,this.zoom+(i?.1:-.1)))})
  }
  input.on(Input.EventType.KEY_DOWN,this.down,this);input.on(Input.EventType.KEY_UP,this.up,this);
  input.on(Input.EventType.TOUCH_START,this.begin,this);input.on(Input.EventType.TOUCH_MOVE,this.move,this);input.on(Input.EventType.TOUCH_END,this.stop,this);input.on(Input.EventType.TOUCH_CANCEL,this.stop,this);
  this.ready=true;
  this.refresh();this.ledger();
 }
 private message(text:string){this.notice.string=text;this.until=this.time+2.4}
 private ledger(){
  const d=this.day,done=d.closed;
  this.keys.clear();this.stop();const menu=this.menu=new Node('账房');this.ui.addChild(menu);menu.layer=this.ui.layer;
  const tile=(y:number,w:number,h:number,bg:string,t:string,size=23,fg='#fff2d2')=>{
   const l=this.tag(w,h,bg,size);l.string=t;l.color=new Color().fromHEX(fg);
   const n=l.node.parent!;n.setParent(menu);n.setPosition(0,y);return n;
  };
  tile(0,3600,2300,'#0d241fb0','').on(Node.EventType.TOUCH_END,()=>{});
  tile(0,816,510,'#fff0ce','');
  tile(187,742,75,'#173f38',done?`第 ${d.number} 日账簿    ·    ${d.served>=d.target?'今日达标':'明日再接再厉'}`:'回春堂    ·    开张第一日',33);
  const lines=done?[
   `到店 ${d.arrived} 人    接待 ${d.served} 人    流失 ${d.lost} 人    目标 ${d.target} 人`,
   `普通汤 ${d.counts[0]} 剂    膏贴 ${d.counts[1]} 份    慢煎 ${d.counts[2]} 剂`,
   `诊金 ${d.gross} 文    奖金 ${d.bonus} 文    招工进修 −${d.costs} 文`,
   `今日净收入 ${d.gross+d.bonus-d.costs} 文    现银 ${this.cash} 文`,
   '明日目标 10 人 · 现银和学徒带入次日'
  ]:[
   '90 秒接待 7 人，奖励 80 文',
   'WASD 或拖动，跟着金色箭头走',
   '汤药要煎，膏贴直接送',
   '左下角对座号，点待诊单可优先接诊',
   '绿条是耐心，见底客人就走了'
  ];
  lines.forEach((s,i)=>{const n=tile(104-i*53,772,48,'#fff0ce',s,25,i===0?'#9b3f26':'#28453b');if(!done)this.media.icon(n.getComponentInChildren(Label)!,['coin','desk','bowl','patients','star'][i],-280,44)});
  tile(-185,450,72,'#a74325',done?'带着家当 · 明日开张':'开门迎客',28).once(Node.EventType.TOUCH_END,()=>{
   this.media.start();this.media.sound('tap');if(done){this.day=new Day(d.number+1);this.rushState=0;this.lastRx=0}
   this.menu=null;menu.active=false;menu.destroy();this.stop();this.started=true;this.until=0;
  });
 }
 private showOffers(){
  if(this.menu||this.paused)return;
  this.keys.clear();this.stop();
  const menu=this.menu=new Node('招募');this.ui.addChild(menu);menu.layer=this.ui.layer;
  const tile=(x:number,y:number,w:number,h:number,bg:string,txt:string,size=24,fg='#fff2d2')=>{
   const l=this.tag(w,h,bg,size);l.string=txt;l.color=new Color().fromHEX(fg);
   const n=l.node.parent!;n.setParent(menu);n.setPosition(x,y);return n;
  };
  const close=()=>{this.menu=null;menu.active=false;menu.destroy();this.stop()};
  tile(0,0,3600,2200,'#102a28ba','').on(Node.EventType.TOUCH_END,close);
  tile(0,0,924,490,'#fff0ce','').on(Node.EventType.TOUCH_END,()=>{});
  tile(0,184,850,70,'#183e38',`学徒招募     ·     现银 ${this.cash} 文     ·     营业暂停`,28);
  for(const senior of [false,true]){
   const x=senior?215:-215,price=senior?240:100,fee=price-(this.hired?100:0);
   const current=senior?this.advanced:this.hired;
   const ok=!current&&this.cash>=fee;
   tile(x,89,412,66,'#efdbad',`${senior?'熟练学徒':'初级学徒'}    ${price} 文`,28,'#66351f');
   tile(x,17,410,54,'#fff0ce',senior?'学徒负责  ·  配贴、抓药、煎药和送药':'学徒负责  ·  抓药、煎药',22,'#14594c');
   tile(x,-36,410,46,'#fff0ce',senior?'你负责  ·  接诊开方':'你负责  ·  开方、取送膏贴与汤药',22,'#933d26');
   const action=current?(this.advanced&&!senior?'已包含此技能':'已聘用'):this.hired?`补 ${fee} 文进修`:`花 ${fee} 文雇佣`;
   const buy=tile(x,-110,388,64,ok?'#a74325':'#685f50',action+(!current&&!ok?`（差 ${fee-this.cash} 文）`:''));
   if(ok)buy.on(Node.EventType.TOUCH_END,()=>{
    if(this.menu!==menu||this.cash<fee)return;
    this.cash-=fee;this.day.costs+=fee;this.hired=true;this.advanced=senior;this.helper.root.active=true;this.helperTag.node.parent!.active=true;
    if(this.carrying>=0){
     const g=this.guests[this.carrying];
     if(g.state==='pack'){g.state='rx';this.carrying=-1}
     else if(senior){this.courier=this.carrying;this.carrying=-1}
    }
    close();
   });
  }
  tile(-103,-193,615,54,'#fff0ce','限聘一人 · 初级可补差价进修 · 一次付清',21,'#654429');
  tile(316,-193,204,56,'#21594b','回医馆').on(Node.EventType.TOUCH_END,close);
 }
 private down(e:EventKeyboard){if(!this.menu)this.keys.add(e.keyCode)}private up(e:EventKeyboard){this.keys.delete(e.keyCode)}
 private begin(e:EventTouch){const p=e.getUILocation();this.origin=[p.x,p.y];this.stop()}
 private move(e:EventTouch){const p=e.getUILocation();this.stick=[(p.x-this.origin[0])/48,(this.origin[1]-p.y)/48]}
 private stop(){this.stick=[0,0]}
 onDestroy(){input.targetOff(this);this.paint.destroy()}
 private walk(a:Actor,x:number,z:number,dt:number,speed:number){
  const p=a.root.position,dx=x-p.x,dz=z-p.z,d=dist(dx,dz),k=Math.min(1,speed*dt/(d||1));
  if(d>.01){a.root.setRotationFromEuler(0,Math.atan2(dx,dz)*180/Math.PI,0);a.step+=dt*11}
  const phase=d>.01?Math.sin(a.step):0;
  a.root.setPosition(p.x+dx*k,0,p.z+dz*k);
  for(const [i,key] of ['leftLeg','rightLeg','rightArm','leftArm'].entries())a.parts[key].setRotationFromEuler((i%2?1:-1)*phase*32,0,0);
  a.parts.body.setRotationFromEuler(0,0,phase*3+Math.sin(this.time*3)*.9);return d<.08;
 }
 private project(l:Label,x:number,y:number,z:number){
  const p=this.cam.convertToUINode(new Vec3(x,y,z),this.node);const k=this.ui.scale.x;l.node.parent!.setPosition(p.x/k,p.y/k,0);
 }
 private player(dt:number){
  const held=(key:number)=>Number(this.keys.has(key));
  const dx=held(KeyCode.KEY_D)-held(KeyCode.KEY_A)+this.stick[0],dz=held(KeyCode.KEY_S)-held(KeyCode.KEY_W)+this.stick[1];
  const p=this.doctor.root.position,step=5*dt/Math.max(1,dist(dx,dz));
  const free=(x:number,z:number)=>Math.abs(x)<6.45&&z>-2.58&&z<3.88&&!(Math.abs(x+3)<1.56&&Math.abs(z)<.86)&&!seats.some(q=>Math.abs(x-q)<.72&&Math.abs(z-1.5)<.79);
  const x=free(p.x+dx*step,p.z)?p.x+dx*step:p.x;this.walk(this.doctor,x,free(x,p.z+dz*step)?p.z+dz*step:p.z,dt,5);
 }
 private route(a:Actor,x:number,z:number,dt:number,speed:number){
  const pos=a.root.position;
  const others=[this.doctor,this.helper,...this.guests.map(g=>g.actor)].filter(b=>b!==a&&b.root.active).map(b=>[b.root.position.x,b.root.position.z]);
  const [tx,tz]=waypoint(pos.x,pos.z,x,z,others);
  this.walk(a,tx,tz,dt,speed);return dist(a.root.position.x-x,a.root.position.z-z)<.1;
 }
 private oldest(state:string,filter:(g:Guest)=>boolean=()=>true){
  let index=-1;
  this.guests.forEach((g,i)=>{if(g.state===state&&filter(g)&&(index<0||g.limit-g.wait<this.guests[index].limit-this.guests[index].wait))index=i});
  return index;
 }
 private leave(i:number){
  const g=this.guests[i];
  if(this.selected===i)this.selected=-1;
  if(this.courier===i)this.courier=-1;if(this.carrying===i)this.carrying=-1;
  if(this.apprentice===i)this.apprentice=-1;if(this.tray===i)this.tray=-1;
  if(this.pot===i){this.pot=-1;this.remaining=0}
  g.state='exit';g.tag.node.parent!.active=false;
 }
 private serve(id:number){
  const g=this.guests[id],fee=kinds[g.kind].fee;this.media.sound('cash');
  this.cash+=fee;this.day.gross+=fee;this.day.counts[g.kind]++;this.day.served++;this.served++;
  this.message(`${g.seat+1} 号满意离开    +${fee} 文`);this.leave(id);
 }
 private work(dt:number){
  const h=this.helper;
  if(this.courier>=0){
   const g=this.guests[this.courier];this.helperJob=`送 ${g.seat+1} 号${g.kind===1?'贴':'汤'}`;
   if(this.route(h,seats[g.seat],.62,dt,4))this.serve(this.courier);
  }else if(this.advanced&&this.tray>=0){
   this.helperJob=`取 ${this.guests[this.tray].seat+1} 号汤`;
   if(this.route(h,3.05,-1.94,dt,4)){
    this.courier=this.tray;this.tray=-1;this.guests[this.courier].state='deliver';
   }
  }else if(this.apprentice<0){
   const task=this.oldest('rx',g=>g.kind===1?this.advanced:this.pot<0);
   const arrived=this.route(h,-4.9,-1.74,dt,4);
   this.helperJob=task>=0?`去配 ${this.guests[task].seat+1} 号`:!arrived?'回药柜':this.oldest('wait')>=0?'等你开方':this.pot>=0?'等炉空':'待命';
   if(arrived&&task>=0){
    if(this.guests[task].kind===1){this.courier=task;this.guests[task].state='deliver'}
    else {this.apprentice=task;this.guests[task].state='pack'}
   }
  }else{
   const task=this.apprentice;
   const arrived=this.route(h,2.55,-1.9,dt,4);
   this.helperJob=`送 ${this.guests[task].seat+1} 号上炉`;
   if(arrived&&this.pot<0){
    this.pot=task;this.apprentice=-1;this.guests[task].state='cook';this.remaining=kinds[this.guests[task].kind].seconds;
   }else if(arrived)this.helperJob=this.remaining>0?'等炉空':'等你取汤';
  }
  const pos=h.root.position;
  this.helperTag.string=this.helperJob;
  this.project(this.helperTag,pos.x,1.84,pos.z);
 }
 private visitors(dt:number){
  const d=this.day;
  if(d.orders.length&&d.elapsed>=d.orders[0].at){
   const {kind}=d.orders.shift()!;d.arrived++;
   const guest=this.guests.find(g=>g.state==='off');
   if(!guest){d.lost++;this.media.sound('loss');this.message('满座 · 流失 1 人')}
   else{
    this.media.sound('bell');
    Object.assign(guest,{state:'line',seat:-1,limit:kinds[kind].limit,kind,wait:0,serial:d.arrived});
    guest.actor.root.active=true;guest.actor.root.setPosition(0,0,6);
   }
  }
  const line=this.guests.filter(g=>g.state==='line').sort((a,b)=>a.serial-b.serial);
  for(let s=0;s<3&&line.length;s++){
   if(this.guests.some(g=>g.seat===s))continue;
   const g=line.shift()!;g.seat=s;g.state='enter';
  }
  this.guests.forEach((g,i)=>{
   if(g.state==='off')return;
   const a=g.actor,q=a.root.position;
   if(g.state==='exit'){
    if(q.z>2.6)g.seat=-1;
    if(this.route(a,.6,6,dt,2.9)){a.root.active=false;g.state='off';g.seat=-1}
    return;
   }
   g.wait+=dt;
   if(g.wait>=g.limit){this.media.sound('loss');this.message(`${g.seat<0?'门口':g.seat+1+' 号'}等太久，气走了！`);d.lost++;this.leave(i);return}
   if(g.state==='line')this.route(a,-1.4-line.indexOf(g)*1.2,3.3,dt,2.6);
   if(g.state==='enter'&&this.route(a,seats[g.seat],1.55,dt,2.6)){
    g.state='wait';a.root.setPosition(seats[g.seat],0,1.55);a.root.setRotationFromEuler(0,0,0);
    a.parts.leftLeg.setRotationFromEuler(-80,0,0);a.parts.rightLeg.setRotationFromEuler(-80,0,0);
   }
   const left=Math.ceil(g.limit-g.wait);
   const state=g.seat<0?'wait':g.kind===1?'patch':'bowl';
   g.tag.node.parent!.active=true;
   this.media.icon(g.tag,state,-16,34,4);this.media.gauge(g.tag,(g.limit-g.wait)/g.limit);
   g.tag.string=g.seat<0?'…':`${i===this.selected?'★':''}${g.seat+1}`;
   g.tag.color=new Color().fromHEX(left<=8?'#ffac82':i===this.selected?'#79ffcb':'#fff2ce');
   this.project(g.tag,q.x,2.05,q.z);
  });
 }
 private station(dt:number){
  const p=this.doctor.root.position,near=(x:number,z:number)=>dist(x-p.x,z-p.z)<1.28;
  const waiting=this.selected>=0?this.selected:this.oldest('wait');
  if(dist(p.x+3,p.z+1.05)<1.08&&waiting>=0&&this.time>=this.lastRx){
   const g=this.guests[waiting];g.state='rx';this.selected=-1;this.lastRx=this.time+1.6;
    this.message(`${g.seat+1} 号开方 · ${kinds[g.kind].name}  ${kinds[g.kind].fee} 文`);
  }
  const rx=this.oldest('rx',g=>g.kind===1||(!this.hired&&this.pot<0));
  const counter=dist(p.x+4,p.z+2.42)<.98;
  if(this.rushState===1&&this.carrying<0&&counter)this.rushState=2;
  if(this.rushState===2&&near(0,3.6)){
   this.rushState=3;this.cash+=75;this.day.bonus+=75;this.message('镖局急件已交到门口  +75 文');
  }
  if(rx>=0&&this.carrying<0&&this.rushState!==2&&!this.advanced&&counter){
   this.carrying=rx;const g=this.guests[rx];g.state=g.kind===1?'deliver':'pack';
  }
  if(this.pot>=0)this.remaining=Math.max(0,this.remaining-dt);
  if(this.pot>=0&&this.remaining===0&&this.tray<0){
   this.tray=this.pot;this.guests[this.tray].state='tray';this.pot=-1;this.media.sound('ready');
  }
  if(!this.advanced&&this.rushState!==2&&near(3.8,-2.13)){
   if(this.tray>=0&&this.carrying<0){this.carrying=this.tray;this.tray=-1;this.guests[this.carrying].state='deliver'}
   else if(this.pot<0&&this.carrying>=0&&this.guests[this.carrying].state==='pack'){
    this.pot=this.carrying;this.carrying=-1;this.guests[this.pot].state='cook';this.remaining=kinds[this.guests[this.pot].kind].seconds;
   }
  }
  if(this.carrying>=0){const g=this.guests[this.carrying];if(g.state==='deliver'&&near(seats[g.seat],1.5))this.serve(this.carrying)}
  if(this.hired)this.work(dt);
 }
 private guidance(){
  const arrow=this.arrow;arrow.clear();
  const held=this.guests[this.carrying],cup=this.guests[this.tray];
  const priority=this.selected>=0?this.selected:this.oldest('wait');
  const grab=this.oldest('rx',v=>v.kind===1||(!this.hired&&this.pot<0));
  let goal:number[]=[];
  if(this.rushState===2)goal=[0,3.6];
  else if(held)goal=held.state==='deliver'?[seats[held.seat],.54]:[3.8,-2.15];
  else if(this.rushState===1)goal=[-4,-2.42];
  else if(cup&&!this.advanced)goal=[3.8,-2.15];
  else if(grab>=0&&!this.advanced)goal=[-4,-2.42];
  else if(priority>=0)goal=[-3,-1.1];
  if(goal.length){
   const v=this.cam.convertToUINode(new Vec3(goal[0],.1,goal[1]),this.node),k=this.ui.scale.x;
   arrow.node.setPosition(v.x/k,v.y/k);
   const dy=7*Math.sin(this.time*5);
   arrow.lineWidth=4;arrow.strokeColor=new Color(255,242,129);arrow.ellipse(0,0,31,13);arrow.stroke();
   arrow.lineWidth=3;arrow.strokeColor=new Color(106,56,26);arrow.fillColor=new Color(255,204,55);
   arrow.moveTo(-16,37+dy);arrow.lineTo(0,21+dy);arrow.lineTo(16,37+dy);arrow.lineTo(16,48+dy);arrow.lineTo(0,34+dy);arrow.lineTo(-16,48+dy);arrow.close();arrow.fill();arrow.stroke();
  }
  this.slips.forEach((l,s)=>{
   const guest=this.guests.find(g=>g.seat===s&&!['exit','enter','off'].includes(g.state));
   l.node.parent!.active=!!guest;if(!guest)return;
   const n=this.guests.indexOf(guest),patch=guest.kind===1;
   const stage=({wait:'开方',rx:'取药',pack:'上炉',cook:`${Math.ceil(this.remaining)}秒`,tray:'取汤',deliver:'送达'} as Record<string,string>)[guest.state];
   const name=['汤','贴','慢煎'][guest.kind];
   const helper=this.hired&&guest.state!=='wait'&&n!==this.carrying&&(this.advanced||(!patch&&['rx','pack'].includes(guest.state)));
   l.string=`${s+1}·${name} ${helper?'徒':''}${stage}`;
   l.color=new Color().fromHEX(n===this.selected?'#078160':guest.limit-guest.wait<8?'#b02715':'#523b29');
   this.media.icon(l,patch?'patch':'bowl',-70,42);
  });
 }
 private refresh(){
  const d=this.day,p=this.doctor.root.position,g=this.guests[this.carrying],cup=this.guests[this.tray];
  const item=(id:number)=>id<0?'none':this.guests[id].kind===1?'patch':this.guests[id].state==='pack'?'pack':'bowl';
  this.props.hold(this.doctor.root,this.rushState===2?'pack':item(this.carrying));this.props.hold(this.helper.root,item(this.courier>=0?this.courier:this.apprentice));
  this.rush.node.parent!.active=d.elapsed>=30&&d.elapsed<52&&this.rushState<3;
  this.rush.string=`${['急件 +75','药柜取件','送至正门'][this.rushState]||''}  ${Math.ceil(52-d.elapsed)}s`;
  this.props.update(this.time,this.remaining>0,this.tray>=0);
  this.notice.node.parent!.active=this.until>this.time;
  this.status.string=String(this.cash);this.score.string=`${d.served}/${d.target}`;this.missed.string=String(d.lost);
  this.clock.string=`第${d.number}日   ${d.period}   ${Math.ceil(Math.max(0,closeAt-d.elapsed))}s`;
  this.hire.string=this.advanced?'熟练学徒':this.hired?'进修  140文':'雇人  100文起';
  this.markers[2].string=cup?`${cup.seat+1}号取`:this.pot<0?'药炉':`${Math.ceil(this.remaining)}s`;
  this.project(this.markers[0],-5.37,.84,0);this.project(this.markers[1],-4,2.4,-3.3);this.project(this.markers[2],3.8,1.9,-3.3);
  const held=this.rushState===2?'镖局急件':g?`${g.seat+1}号${g.kind===1?'膏贴':g.state==='pack'?'药包':'汤药'}`:'郎中';
  this.post.node.parent!.active=!!g||this.rushState===2;
  this.post.string=g?String(g.seat+1):'急';this.media.icon(this.post,g?item(this.carrying):'express',-13,33);this.project(this.post,p.x,2.13,p.z);
  this.guidance();this.hint.node.parent!.setPosition(230,-310);
  const waiting=this.oldest('wait'),patch=this.oldest('rx',v=>v.kind===1);
  if(this.rushState===2)this.hint.string='把镖局急件送到下方正门中央';
  else if(g)this.hint.string=g.state==='deliver'?`把${held}送到 ${g.seat+1} 号座位`:'带药包去右上方药炉';
  else if(this.rushState===1)this.hint.string='去左上百子柜拿镖局急件';
  else if(this.advanced)this.hint.string=waiting>=0?'诊桌开方':'学徒 · '+this.helperJob;
  else if(cup)this.hint.string=`药炉取 ${cup.seat+1} 号汤药`;
  else if(this.oldest('rx',v=>v.kind===1||(!this.hired&&this.pot<0))>=0)this.hint.string=patch>=0?'药柜取贴 · 直接送':'去药柜抓药';
  else if(waiting>=0)this.hint.string=this.selected>=0?`诊桌开方 · 优先 ${this.guests[this.selected].seat+1} 号`:'到诊桌后开方';
  else if(this.pot>=0)this.hint.string='药炉在煎药，稍后取汤';
  else this.hint.string=this.oldest('pack')>=0?'学徒正在送药上炉':'等候客人入座';
 }
 update(delta:number){
  if(!this.ready)return;this.layout();if(this.menu||this.paused||!this.started)return;
  const dt=Math.min(.08,delta),d=this.day;this.time+=dt;d.elapsed+=dt;
  if(d.elapsed>=52&&(this.rushState===1||this.rushState===2)){this.rushState=3;this.message('镖队已出城 · 急件已退回')}
  const previous=this.pot;this.player(dt);this.visitors(dt);this.station(dt);if(this.pot>=0&&previous!==this.pot)this.media.sound('fire');this.refresh();
  if(d.elapsed>=closeAt&&this.guests.every(g=>g.state==='off'||g.state==='exit')){
   this.guests.forEach(g=>{g.actor.root.active=false;g.state='off';g.seat=-1});
   d.closed=true;if(d.served>=d.target){d.bonus+=80;this.cash+=80}
   this.status.string=String(this.cash);
   this.notice.node.parent!.active=false;this.ledger();
  }
 }
}
