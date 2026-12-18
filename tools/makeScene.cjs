// Run with node tools/makeScene.cjs
// 生成 assets/scenes/Hall.scene：把原来全部在 Hall.start()/spawn() 里 new 出来的
// 世界容器、角色挂点、HUD 和经营面板写成可编辑场景节点，并在 Canvas 的 Hall 组件上
// 绑定 @property 引用。生成后可以直接在 Cocos Creator 里改布局；再次运行会覆盖场景。
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const readMeta=name=>JSON.parse(fs.readFileSync(path.join(root,'assets/scripts',name+'.ts.meta'),'utf8'));
const BASE64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const compressUuid=uuid=>{
 let hex=uuid.replace(/-/g,''),out=hex.slice(0,5);
 for(let i=5;i<hex.length;i+=3){const v=parseInt(hex.slice(i,i+3),16);out+=BASE64[v>>6]+BASE64[v&63]}
 return out;
};
const HALL_TYPE=compressUuid(readMeta('Hall').uuid);
const BADGE_TYPE=compressUuid(readMeta('Badge').uuid);
const SCENE_UUID='70d59ae6-80ca-46e6-8fd3-cebee891a49c';
const UI_LAYER=33554432, DEFAULT_LAYER=1073741824;
const ref=id=>({__id__:id});
const objects=[];
let idCounter=0;
const uid=()=>crypto.createHash('sha1').update('huichuntang-scene-'+idCounter++).digest('base64').replace(/=+$/,'').slice(0,22);
const add=o=>{objects.push(o);return objects.length-1};
const parseColor=(hex,a)=>{
 const s=hex.replace('#','');
 const r=parseInt(s.slice(0,2),16),g=parseInt(s.slice(2,4),16),b=parseInt(s.slice(4,6),16);
 const alpha=(a??(s.length>=8?parseInt(s.slice(6,8),16):255))&255;
 return {__type__:'cc.Color',r,g,b,a:alpha};
};
const WHITE=parseColor('#ffffff'), BLACK=parseColor('#000000');

// ── 场景与节点 ──
add({__type__:'cc.SceneAsset',_name:'Hall',_objFlags:0,_native:'',scene:{__id__:1}});
const scene=add({__type__:'cc.Scene',_name:'Hall',_objFlags:0,_parent:null,_children:[],_active:true,_components:[],_prefab:null,autoReleaseAssets:false,_globals:null,_id:SCENE_UUID});
// ── 场景全局设置（沿用原 Hall.scene） ──
const ambient=add({__type__:'cc.AmbientInfo',
 _skyColorHDR:{__type__:'cc.Vec4',x:0,y:0,z:0,w:0.520833125},_skyColor:{__type__:'cc.Vec4',x:0,y:0,z:0,w:0.520833125},
 _skyIllumHDR:20000,_skyIllum:20000,_groundAlbedoHDR:{__type__:'cc.Vec4',x:0,y:0,z:0,w:0},
 _groundAlbedo:{__type__:'cc.Vec4',x:0,y:0,z:0,w:0},_skyColorLDR:{__type__:'cc.Vec4',x:0.2,y:0.5,z:0.8,w:1},
 _skyIllumLDR:20000,_groundAlbedoLDR:{__type__:'cc.Vec4',x:0.2,y:0.2,z:0.2,w:1}});
const shadows=add({__type__:'cc.ShadowsInfo',_enabled:false,_type:0,_normal:{__type__:'cc.Vec3',x:0,y:1,z:0},_distance:0,
 _shadowColor:{__type__:'cc.Color',r:76,g:76,b:76,a:255},_maxReceived:4,_size:{__type__:'cc.Vec2',x:512,y:512}});
const skybox=add({__type__:'cc.SkyboxInfo',_envLightingType:0,_envmapHDR:null,_envmap:null,_envmapLDR:null,_diffuseMapHDR:null,_diffuseMapLDR:null,_enabled:false,_useHDR:true});
const fog=add({__type__:'cc.FogInfo',_type:0,_fogColor:{__type__:'cc.Color',r:225,g:225,b:225,a:255},_enabled:false,_fogDensity:0.3,_fogStart:0.5,_fogEnd:300,_fogAtten:5,_fogTop:1.5,_fogRange:1.2,_accurate:false});
const octree=add({__type__:'cc.OctreeInfo',_enabled:false,_minPos:{__type__:'cc.Vec3',x:-1024,y:-1024,z:-1024},_maxPos:{__type__:'cc.Vec3',x:1024,y:1024,z:1024},_depth:8});
const skin=add({__type__:'cc.SkinInfo',_enabled:false,_scale:5});
const globals=add({__type__:'cc.SceneGlobals',ambient:ref(ambient),shadows:ref(shadows),_skybox:ref(skybox),fog:ref(fog),octree:ref(octree),skin:ref(skin)});
objects[scene]._globals=ref(globals);


function node(name,parent,{x=0,y=0,z=0,active=true,layer=UI_LAYER,rot=[0,0,0,1],scale=[1,1,1]}={}){
 const id=add({
  __type__:'cc.Node',_name:name,_objFlags:0,
  _parent:parent===null?null:{__id__:parent},_children:[],_active:active,_components:[],_prefab:null,
  _lpos:{__type__:'cc.Vec3',x,y,z},
  _lrot:{__type__:'cc.Quat',x:rot[0],y:rot[1],z:rot[2],w:rot[3]},
  _lscale:{__type__:'cc.Vec3',x:scale[0],y:scale[1],z:scale[2]},
  _layer:layer,_euler:{__type__:'cc.Vec3',x:0,y:0,z:0},_id:uid(),
 });
 objects[parent]._children.push({__id__:id});
 return id;
}
function comp(nodeId,type,fields={}){
 const id=add({__type__:type,_name:'',_objFlags:0,node:{__id__:nodeId},_enabled:true,__prefab:null,...fields,_id:uid()});
 objects[nodeId]._components.push({__id__:id});
 return id;
}
function ui(nodeId,w,h,anchor=[.5,.5]){
 return comp(nodeId,'cc.UITransform',{
  _contentSize:{__type__:'cc.Size',width:w,height:h},
  _anchorPoint:{__type__:'cc.Vec2',x:anchor[0],y:anchor[1]},
 });
}
function graphics(nodeId){
 return comp(nodeId,'cc.Graphics',{
  _visFlags:0,_customMaterial:null,_srcBlendFactor:2,_dstBlendFactor:4,_color:WHITE,
  _lineWidth:1,_strokeColor:BLACK,_fillColor:WHITE,_miterLimit:10,
 });
}
function sprite(nodeId){
 return comp(nodeId,'cc.Sprite',{
  _visFlags:0,_customMaterial:null,_srcBlendFactor:2,_dstBlendFactor:4,_color:WHITE,
  _spriteFrame:null,_type:0,_fillType:0,_sizeMode:0,
  _fillCenter:{__type__:'cc.Vec2',x:0,y:0},_fillStart:0,_fillRange:0,
  _isTrimmedMode:false,_useGrayscale:false,_atlas:null,
 });
}
function label(nodeId,{text,size,color='#fff3cd',bold=false,lineHeight}){
 return comp(nodeId,'cc.Label',{
  _visFlags:0,_customMaterial:null,_srcBlendFactor:2,_dstBlendFactor:4,_color:parseColor(color),
  _string:text,_horizontalAlign:1,_verticalAlign:1,_actualFontSize:size,_fontSize:size,_fontFamily:'Arial',
  _lineHeight:lineHeight??size+5,_overflow:2,_enableWrapText:false,_font:null,_isSystemFontUsed:true,
  _isItalic:false,_isBold:bold,_isUnderline:false,_underlineHeight:2,_cacheMode:0,
 });
}
function camera(nodeId,{projection=0,priority=0,orthoHeight=360,fov=45,near=0.1,far=100,color=[0,0,0,255],clearFlags=7,depth=1,visibility=UI_LAYER}){
 return comp(nodeId,'cc.Camera',{
  _projection:projection,_priority:priority,_fov:fov,_fovAxis:0,_orthoHeight:orthoHeight,_near:near,_far:far,
  _color:{__type__:'cc.Color',r:color[0],g:color[1],b:color[2],a:color[3]},
  _depth:depth,_stencil:0,_clearFlags:clearFlags,
  _rect:{__type__:'cc.Rect',x:0,y:0,width:1,height:1},
  _aperture:19,_shutter:7,_iso:0,_screenScale:1,_visibility:visibility,_targetTexture:null,
 });
}
// 计算 Node.lookAt(target) 对应的旋转（相机 -Z 朝向目标）。
function lookAt(eye,target=[0,0,0],up=[0,1,0]){
 const len=v=>Math.hypot(v[0],v[1],v[2]);
 const norm=v=>{const l=len(v);return [v[0]/l,v[1]/l,v[2]/l]};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const view=norm([eye[0]-target[0],eye[1]-target[1],eye[2]-target[2]]);
 const xAxis=norm(cross(up,view)), yAxis=cross(view,xAxis), zAxis=view;
 // 列向量：xAxis, yAxis, zAxis；对应引擎 Mat3 的 m00..m08。
 const m00=xAxis[0],m01=xAxis[1],m02=xAxis[2],m03=yAxis[0],m04=yAxis[1],m05=yAxis[2],m06=zAxis[0],m07=zAxis[1],m08=zAxis[2];
 const m10=m03,m11=m04,m12=m05,m20=m06,m21=m07,m22=m08;
 const qx=m00-m11-m22,qy=m11-m00-m22,qz=m22-m00-m11,qw=m00+m11+m22;
 let i=0,b=qw;
 if(qx>b){b=qx;i=1}if(qy>b){b=qy;i=2}if(qz>b){b=qz;i=3}
 const big=Math.sqrt(b+1)*.5,mul=.25/big;
 let x,y,z,w;
 if(i===0){w=big;x=(m12-m21)*mul;y=(m20-m02)*mul;z=(m01-m10)*mul}
 else if(i===1){w=(m12-m21)*mul;x=big;y=(m01+m10)*mul;z=(m20+m02)*mul}
 else if(i===2){w=(m20-m02)*mul;x=(m01+m10)*mul;y=big;z=(m12+m21)*mul}
 else{w=(m01-m10)*mul;x=(m20+m02)*mul;y=(m12+m21)*mul;z=big}
 const l=Math.hypot(x,y,z,w)||1;
 return [x/l,y/l,z/l,w/l];
}

// ── UI 构件 ──
const isIvory=fill=>fill.toLowerCase()==='#fff0ce';
/** 原 tag() 的圆角牌：根节点挂 UITransform + Graphics + Badge，子节点 Label 负责文字。 */
function tag(parent,name,{x=0,y=0,w,h,fill,size,text,labelColor='#fff3cd',bold=false,shadow,bordered,active=true,labelX=0,labelY=0,labelW=w-10,labelH=h,rootName,labelName='Label'}={}){
 const rootId=node(rootName??name,parent,{x,y,active});
 ui(rootId,w,h);
 graphics(rootId);
 const useChrome=shadow??bordered??(w<1300&&!isIvory(fill));
 const shadowOn=shadow??useChrome, borderOn=bordered??useChrome;
 const badgeId=comp(rootId,BADGE_TYPE,{fill:parseColor(fill),radius:0,shadow:shadowOn,bordered:borderOn});
 let labelId=null;
 if(text!==undefined){
  const labelNode=node(labelName,rootId,{x:labelX,y:labelY,active:true});
  ui(labelNode,labelW,labelH);
  labelId=label(labelNode,{text,size,color:labelColor,bold});
 }
 return {rootId,badgeId,labelId};
}
/** 没有文字的纯底板（遮罩、卡片底）。 */
function plate(parent,name,{x=0,y=0,w,h,fill,shadow=false,bordered=false,active=true}){
 const rootId=node(name,parent,{x,y,active});
 ui(rootId,w,h);
 graphics(rootId);
 const badgeId=comp(rootId,BADGE_TYPE,{fill:parseColor(fill),radius:0,shadow,bordered});
 return {rootId,badgeId};
}

// ── 场景根：Canvas / 相机 / 世界 ──
const canvas=node('Canvas',scene,{x:640,y:360});
ui(canvas,1280,720);
const uiCameraNode=node('Camera',canvas,{x:0,y:0,z:1000,layer:DEFAULT_LAYER});
const uiCameraComp=camera(uiCameraNode,{priority:10,orthoHeight:360,near:0,far:2000,clearFlags:6,visibility:UI_LAYER});
const canvasComp=comp(canvas,'cc.Canvas',{_cameraComponent:{__id__:uiCameraComp},_alignCanvasWithScreen:true});
comp(canvas,'cc.Widget',{
 _alignFlags:45,_target:null,_left:0,_right:0,_top:0,_bottom:0,_horizontalCenter:0,_verticalCenter:0,
 _isAbsLeft:true,_isAbsRight:true,_isAbsTop:true,_isAbsBottom:true,_isAbsHorizontalCenter:true,_isAbsVerticalCenter:true,
 _originalWidth:0,_originalHeight:0,_alignMode:2,_lockFlags:0,
});

// 3D 世界挂在场景根下，与 Canvas 平级，避免继承 Canvas 的定位/缩放。
const world=node('World',scene,{layer:DEFAULT_LAYER});
const springCameraNode=node('SpringCamera',world,{x:10,y:19,z:22,layer:DEFAULT_LAYER,rot:lookAt([10,19,22])});
const springCameraComp=camera(springCameraNode,{
 priority:0,orthoHeight:5.32,near:0.1,far:100,color:[72,113,92,255],clearFlags:7,depth:1,visibility:DEFAULT_LAYER,
});
const courtyardRoot=node('Courtyard',world,{layer:DEFAULT_LAYER});
const hallRoot=node('HallMesh',world,{layer:DEFAULT_LAYER});
const characters=node('Characters',world,{layer:DEFAULT_LAYER});
const keeperRoot=node('Shopkeeper',characters,{x:-0.78,y:0,z:-1.14,layer:DEFAULT_LAYER});
const helperRoot=node('Helper',characters,{x:-4.9,y:0,z:-2.12,active:false,layer:DEFAULT_LAYER});
const guestsRoot=node('Guests',world,{layer:DEFAULT_LAYER});
const guestRoots=Array.from({length:5},(_,i)=>node('Guest'+(i+1),guestsRoot,{x:0,y:0,z:6,active:false,layer:DEFAULT_LAYER}));
const propsRoot=node('Props',world,{layer:DEFAULT_LAYER});

// ── Overlay：编辑器里能看到/排版的全部 UI ──
const overlay=node('Overlay',canvas);
ui(overlay,1280,720);
const hud=node('HUD',overlay);
ui(hud,1280,720);

const hint=tag(hud,'HintToast',{x:41,y:-315,w:328,h:50,fill:'#173f38ef',size:20,text:'点药单查看所需药材'});
const arrowNode=node('GuideArrow',hud);
ui(arrowNode,104,108);
const arrowGraphics=graphics(arrowNode);

// 点击区域跟随小案上的实际汤碗。药单、客人和工具栏在它上面，保持各自的点按优先级。
const bowlTarget=node('BowlTarget',hud,{active:false});ui(bowlTarget,72,66);
const slipsWrap=node('Slips',hud);
ui(slipsWrap,1280,720);
const slips=['1  药包','2  香贴','3  代煎'].map((text,j)=>tag(slipsWrap,'Slip'+(j+1),{
 x:-543+j*162,y:-315,w:151,h:50,fill:'#fff2d7',size:20,text,labelColor:'#4e2e22',labelX:19,labelW:108,
}).labelId);
const guestTagsWrap=node('GuestTags',hud);
ui(guestTagsWrap,1280,720);
const guestTags=Array.from({length:5},(_,i)=>tag(guestTagsWrap,'GuestTag'+(i+1),{
 x:-80+i*60,y:96,w:69,h:36,fill:'#213e36f5',size:20,text:String(i+1),active:false,labelX:14,labelW:36,
}).labelId);
const statusTag=tag(hud,'CashBadge',{x:-302,y:321,w:154,h:46,fill:'#193d39',size:23,text:'100 文',labelX:18,labelW:96});
const scoreTag=tag(hud,'ServedBadge',{x:-128,y:321,w:173,h:46,fill:'#193d39',size:21,text:'已处理 0/7',labelX:17,labelW:122});
const clockTag=tag(hud,'DayBadge',{x:61,y:321,w:177,h:46,fill:'#193d39',size:22,text:'暂停',labelX:17,labelW:134});
const muteTag=tag(hud,'MuteButton',{x:294,y:321,w:46,h:46,fill:'#173f38',size:22,text:''});
const stockTag=tag(hud,'StockButton',{x:400,y:321,w:137,h:46,fill:'#193d39',size:21,text:'药材簿',labelX:18,labelW:88});
const hireTag=tag(hud,'HireBadge',{x:551,y:321,w:137,h:46,fill:'#193d39',size:21,text:'伙计',labelX:18,labelW:90});
const helperTag=tag(hud,'HelperTag',{x:0,y:120,w:115,h:36,fill:'#28536d',size:18,text:'待命',active:false});
const noticeTag=tag(hud,'NoticeToast',{x:0,y:-252,w:396,h:40,fill:'#773c21',size:19,text:'1 号取走药包    +19 文',active:false});
const actionTag=tag(hud,'ActionButton',{x:345,y:-315,w:251,h:50,fill:'#ac4124',size:23,text:'查看药单',bold:true});
// 正在煎的药和煎好待取的药分行显示。每个待取签都绑定一张药单。
const stoveTag=tag(hud,'StoveTag',{x:230,y:40,w:180,h:48,fill:'#163f37f7',size:20,text:'3 号 · 还需 20 秒',
 labelX:18,labelY:3,labelW:132,labelH:32,active:false,bold:true});
const stoveLine=node('Progress',stoveTag.rootId,{x:17,y:-14});
ui(stoveLine,124,5);graphics(stoveLine);
const {capacity}=require('./load-day.cjs');
const readyTags=Array.from({length:capacity},(_,i)=>{
 const t=tag(hud,'ReadySoup'+(i+1),{x:230,y:94+54*i,w:180,h:48,fill:'#f5d99e',size:21,text:'3 号 · 取汤 ›',
  labelX:18,labelW:132,labelColor:'#77311a',active:false,bold:true});
 objects[t.badgeId].variant='paper';
 return ref(t.labelId);
});
const postTag=tag(hud,'HeldTag',{x:20,y:60,w:72,h:38,fill:'#ae4427',size:22,text:'1',labelX:15,labelW:46,active:false});

const zoomWrap=node('ZoomControls',hud);
ui(zoomWrap,1280,720);
const zoomOutTag=tag(zoomWrap,'ZoomOut',{x:525,y:-315,w:50,h:50,fill:'#173f38',size:22,text:'－'});
const zoomInTag=tag(zoomWrap,'ZoomIn',{x:590,y:-315,w:50,h:50,fill:'#173f38',size:22,text:'＋'});

// 加载提示牌：运行前 1~2 秒显示，避免加载期间黑屏；编辑器中默认隐藏。
const loadingHint=tag(overlay,'LoadingHint',{x:230,y:-310,w:342,h:48,fill:'#173f38ed',size:24,text:'回春堂   ·   备铺中',active:false});

// ── 每日阶段，非营业时保留铺面和行动入口 ──
const openingMenu=node('MorningSign',hud,{active:false});
ui(openingMenu,1280,720);
const signNode=node('匾额',openingMenu,{x:0,y:218,scale:[.75,.75,1]});
ui(signNode,414,205);sprite(signNode);
const marketButton=tag(hud,'MarketButton',{x:-502,y:-315,w:224,h:52,fill:'#a74225',size:23,bold:true,text:'药材采购',labelX:17});
const morningTip=tag(hud,'MorningTip',{x:-254,y:-315,w:245,h:50,fill:'#fff0ce',size:20,text:'可对照方笺选购',labelColor:'#724025'});
const {market,closing,rumor}=require('./books.cjs')({overlay,openingMenu,node,ui,plate,tag,label,objects});
const {journalPanel,journalButton}=require('./journal.cjs')({overlay,hud,node,ui,plate,tag,label,objects});

// ── 招募面板 ──
const offersPanel=node('OffersPanel',overlay,{active:false});
ui(offersPanel,1280,720);
const offersBackdrop=plate(offersPanel,'Backdrop',{w:3600,h:2200,fill:'#102a28ba'});
const offersCard=plate(offersPanel,'Card',{w:924,h:490,fill:'#fff0ce'});
const offersHeaderTag=tag(offersPanel,'Header',{x:0,y:184,w:850,h:70,fill:'#183e38',size:28,text:'伙计招募     ·     现银 0 文     ·     营业暂停',labelColor:'#fff2d2'});
function offerColumn(name,x,{title,desc1,desc2,buyText}){
 const column=node(name,offersPanel,{x,y:0});
 ui(column,500,490);
 const nameTag=tag(column,'NameTag',{x:0,y:89,w:412,h:66,fill:'#efdbad',size:28,text:title,labelColor:'#66351f'});
 const d1=tag(column,'DescTag1',{x:0,y:17,w:410,h:54,fill:'#fff0ce',size:22,text:desc1,labelColor:'#14594c'});
 const d2=tag(column,'DescTag2',{x:0,y:-36,w:410,h:46,fill:'#fff0ce',size:22,text:desc2,labelColor:'#933d26'});
 const buy=tag(column,'BuyButton',{x:0,y:-110,w:388,h:64,fill:'#685f50',size:24,text:buyText,labelColor:'#fff2d2'});
 return {nameTag,desc1:d1,desc2:d2,buy};
}
const junior=offerColumn('Junior',-215,{
 title:'抓药伙计    100 文',desc1:'伙计负责  ·  到百子柜抓药',desc2:'掌柜负责  ·  接单、加工和交药',buyText:'花 100 文雇佣（差 100 文）',
});
const senior=offerColumn('Senior',215,{
 title:'熟练伙计    240 文',desc1:'伙计负责  ·  抓药和柜台交药',desc2:'掌柜负责  ·  接单和加工',buyText:'花 240 文雇佣（差 240 文）',
});
const offersFooter=tag(offersPanel,'Footer',{x:-103,y:-193,w:615,h:54,fill:'#fff0ce',size:21,text:'限聘一人 · 可补差价进修 · 一次付清',labelColor:'#654429'});
const offersBack=tag(offersPanel,'BackButton',{x:316,y:-193,w:204,h:56,fill:'#21594b',size:24,text:'回药铺',labelColor:'#fff2d2'});

// ── 查看药单和药材簿 ──
const orderPanel=node('OrderPanel',overlay,{active:false});
ui(orderPanel,1280,720);
const orderBackdrop=plate(orderPanel,'Backdrop',{w:3600,h:2300,fill:'#0d241fa6'});
const orderCard=plate(orderPanel,'Card',{w:804,h:480,fill:'#fff0ce'});
const orderHeader=tag(orderPanel,'Header',{x:0,y:178,w:741,h:62,fill:'#173f38',size:28,text:'1 号药单    ·    药包    19 文'});
const effectText=tag(orderPanel,'Effect',{x:0,y:118,w:732,h:45,fill:'#fff0ce',size:21,text:'功用',labelColor:'#844329'});
const orderItems=[0,1].map(i=>tag(orderPanel,'Item'+(i+1),{
 x:0,y:65-i*61,w:723,h:53,fill:'#f5e1b9',shadow:false,bordered:false,size:23,text:'白芍      需 1 份      库存 4 份',labelColor:'#294637'
}).labelId);
const orderNote=tag(orderPanel,'Note',{x:0,y:-71,w:759,h:56,fill:'#fff0ce',size:22,text:'百子柜抓药  ·  配药台包药  ·  柜台交药',labelColor:'#7d4624'});
const orderBack=tag(orderPanel,'BackButton',{x:-307,y:-166,w:129,h:56,fill:'#685f50',size:22,text:'稍后再看'});
const decline=tag(orderPanel,'DeclineButton',{x:-158,y:-166,w:140,h:56,fill:'#844329',size:22,text:'婉拒'});
const deferButton=tag(orderPanel,'Defer',{x:14,y:-166,w:178,h:56,fill:'#865629',size:21,text:'请明日再来'});
const accept=tag(orderPanel,'AcceptButton',{x:245,y:-166,w:257,h:56,fill:'#12604b',size:22,text:'接单',bold:true});

const stockPanel=node('StockPanel',overlay,{active:false});
ui(stockPanel,1280,720);
const stockBackdrop=plate(stockPanel,'Backdrop',{w:3600,h:2300,fill:'#0d241fa6'});
const stockCard=plate(stockPanel,'Card',{w:738,h:564,fill:'#fff0ce'});
const stockHeader=tag(stockPanel,'Header',{x:0,y:224,w:676,h:60,fill:'#173f38',size:27,text:'药材簿   ·   百子柜'});
const stockColumns=[[-274,100,'药材'],[-120,182,'屉位'],[38,126,'库存'],[158,105,'进价'],[274,108,'货值']];
const stockCells=[];
stockColumns.forEach(([x,w,text],j)=>{
 tag(stockPanel,'Caption'+j,{x,y:158,w,h:38,fill:'#fff0ce',size:20,bold:true,text,labelColor:'#95512b'});
});
for(let i=0;i<6;i++){
 const y=107-46*i;
 if(!(i%2))plate(stockPanel,'Stripe'+i,{x:0,y,w:676,h:43,fill:'#f5e1b9'});
 stockColumns.forEach(([x,w],j)=>{
  const cell=node('Cell'+i+'_'+j,stockPanel,{x,y});
  ui(cell,w,42);
  stockCells.push(label(cell,{text:'—',size:21,color:'#28453b'}));
 });
}
tag(stockPanel,'Note',{x:0,y:-168,w:676,h:44,fill:'#fff0ce',size:18,text:'库存为柜中总数，预留部分仅供已接订单使用',labelColor:'#7d4624'});
const stockPages=['上一页','下一页'].map((text,i)=>ref(tag(stockPanel,'Page'+i,{x:i?222:-222,y:-229,w:150,h:54,fill:'#795239',size:21,text}).rootId));
const stockBack=tag(stockPanel,'BackButton',{x:0,y:-229,w:228,h:54,fill:'#21594b',size:23,text:'回药铺'});

// ── 挂到 Canvas 的 Hall 组件上 ──
// 原位拉屉，纸上药堆和屉内药材分开命中。
const cabinetPanel=node('CabinetPanel',overlay,{active:false});
ui(cabinetPanel,1280,720);
const modelRoot=node('DrawerCloseUp',world,{layer:DEFAULT_LAYER,x:10000,active:false});
const detailCamera=node('DrawerCamera',modelRoot,{layer:DEFAULT_LAYER,z:1500});
camera(detailCamera,{priority:5,orthoHeight:360,near:1,far:3000,clearFlags:6,visibility:DEFAULT_LAYER});
const {cabinetLayout,drawerCenter,paperCapacity,arrowHitWidth,countY,prescriptionY,prescriptionScale,toolbarY,ribbonY}=
 require('../assets/scripts/CabinetLayout.ts');
const shelf=cabinetLayout();
const frame=node('HerbCabinet',cabinetPanel,{x:shelf.cabinetX,y:shelf.cabinetY,scale:[shelf.scale,shelf.scale,1]});
ui(frame,826,616);

const caption=(parent,name,x,y,w,h,size,text,color='#542f20',bold=false)=>{
 const n=node(name,parent,{x,y});ui(n,w,h);
 return label(n,{text,size,color,bold});
};
const drawers=[],names=[];
const {herbs}=require('./load-day.cjs');
herbs.forEach(({name,slot},i)=>{
 const {x,front:y}=drawerCenter(slot);
 const face=node('Drawer'+(i+1),frame,{x,y});ui(face,121,88);
 drawers.push(ref(face));
 names.push(ref(caption(frame,'Name'+i,x,y+12,71,34,name.length>2?22:24,name,'#402012',true)));
});
// 取药与收屉热区继承药柜的缩放，层级放在所有药屉上方。
const herbHit=node('HerbHit',frame,{active:false});ui(herbHit,116,68);
const trayFace=node('TrayFace',frame,{active:false});ui(trayFace,116,66);
const side=node('Dispensing',cabinetPanel,{x:shelf.sideX});ui(side,shelf.column,680);
const paper=node('Prescription',side,{y:prescriptionY,scale:[prescriptionScale,prescriptionScale,1]});
ui(paper,250,294);
function ink(name,x,y,w,size,text,color,bold=true){
 const id=caption(paper,name,x,y,w,size+10,size,text,color,bold);
 objects[id]._fontFamily='KaiTi';
 return id;
}
const heading=ink('Guest',0,67,208,22,'1号 · 春和散 · 药包','#234738');
const rowY=[21,-17];
const lines=rowY.map((y,i)=>ref(ink('Herb'+i,-60,y,80,25,'白芍','#48271a')));
const quantities=rowY.map((y,i)=>ref(ink('Quantity'+i,60,y,80,24,'0/2 份','#48271a')));
const basket=ink('Basket',-2,-66,146,21,'已取 0/3 份','#254737');
const note=ink('Note',-2,-99,146,20,'','#3b5039');
const stacks=[],pileCounts=[];
const wrapping=node('Wrapping',side,{y:-145});ui(wrapping,shelf.column,146);
for(let j=0;j<paperCapacity;j++){
 const stack=node('PaperStack'+j,wrapping,{active:false});ui(stack,shelf.cellWidth,102);
 const count=caption(stack,'Count',0,countY,shelf.cellWidth-4,32,22,'','#492719',true);
 objects[count]._fontFamily='KaiTi';
 stacks.push(ref(stack));pileCounts.push(ref(count));
}
const paperHint=caption(wrapping,'PaperHint',0,0,240,48,26,'包 药 纸','#815336',true);
objects[paperHint]._fontFamily='KaiTi';
function cabinetTag(parent,name,variant,options){
 const t=tag(parent,name,{bold:true,...options});
 objects[t.badgeId].variant=variant;
 return t;
}
const heatTag=cabinetTag(side,'CabinetHeat','classic',{y:ribbonY,w:shelf.column-32,h:50,fill:'#184337',size:21,text:'炉上煎药中',
 labelX:17,labelW:shelf.column-78,active:false});
const [prevPage,nextPage]=[-1,1].map(dir=>{
 const arrow=node(dir<0?'PrevPaper':'NextPaper',wrapping,{x:dir*shelf.arrowX,active:false});
 ui(arrow,arrowHitWidth,92);
 graphics(arrow);
 return ref(arrow);
});
const resetTray=cabinetTag(side,'Reset','paper',{x:-106,y:toolbarY,w:130,h:68,fill:'#f6e4c0',labelColor:'#55341e',size:24,text:'全放回'});
const submitTray=cabinetTag(side,'Confirm','plaque',{x:72,y:toolbarY,w:200,h:74,fill:'#a83d22',size:28,text:'确认抓药'});
const backToShop=cabinetTag(cabinetPanel,'Back','plaque',{x:shelf.backX,y:shelf.backY,w:112,h:60,fill:'#184337',size:22,text:'‹ 回药铺'});
const cabinetView=comp(cabinetPanel,compressUuid(readMeta('Cabinet').uuid),{
 modelRoot:ref(modelRoot),frame:ref(frame),side:ref(side),wrapping:ref(wrapping),heat:ref(heatTag.rootId),
 drawers,herbHit:ref(herbHit),stacks,counts:pileCounts,
 prevPage,nextPage,paperHint:ref(paperHint),trayFace:ref(trayFace),
 names,lines,quantities,heading:ref(heading),basket:ref(basket),note:ref(note),
 backButton:ref(backToShop.rootId),clearButton:ref(resetTray.rootId),confirmButton:ref(submitTray.rootId)
});

const phaseTag=tag(overlay,'Phase',{x:-505,y:321,w:229,h:48,fill:'#174536',size:22,text:'第 1 日 · 清晨备货',bold:true,labelX:14,labelW:193});
const skyIcon=node('SunMoon',phaseTag.rootId,{x:-91});ui(skyIcon,36,36);
const phaseArt=graphics(skyIcon);
const layoutUi=require('./layout.cjs')({overlay,hud,node,ui,tag,plate,label,graphics,objects});
const saves=require('./saves.cjs')({overlay,hud,node,ui,tag,plate,label,graphics,objects});
const hallProps={
 readyTags,bowlTarget:ref(bowlTarget),
 savePanel:ref(saves.panel),saveButton:ref(saves.button),
 layoutPanel:ref(layoutUi.panel),layoutButton:ref(layoutUi.open),
 journalPanel:ref(journalPanel),journalButton:ref(journalButton),rumorLabel:ref(rumor),
 hireTitles:[ref(junior.nameTag.labelId),ref(senior.nameTag.labelId)],
 marketPanel:ref(market),marketButton:ref(marketButton.rootId),marketLabel:ref(marketButton.labelId),
 morningTip:ref(morningTip.labelId),ledgerPanel:ref(closing),phaseLabel:ref(phaseTag.labelId),phaseArt:ref(phaseArt),
 deferButton:ref(deferButton.rootId),effectText:ref(effectText.labelId),
 cabinetView:ref(cabinetView),cabinetHeat:ref(heatTag.labelId),
 world:ref(world),cam:ref(springCameraComp),courtyardRoot:ref(courtyardRoot),hallRoot:ref(hallRoot),propsRoot:ref(propsRoot),
 keeperRoot:ref(keeperRoot),helperRoot:ref(helperRoot),guestRoots:guestRoots.map(ref),
 ui:ref(overlay),hud:ref(hud),loadingHint:ref(loadingHint.rootId),loadingText:ref(loadingHint.labelId),
 openingMenu:ref(openingMenu),offersPanel:ref(offersPanel),
 hint:ref(hint.labelId),arrow:ref(arrowGraphics),slips:slips.map(ref),guestTags:guestTags.map(ref),
 status:ref(statusTag.labelId),score:ref(scoreTag.labelId),hire:ref(hireTag.labelId),
 mute:ref(muteTag.labelId),helperTag:ref(helperTag.labelId),clock:ref(clockTag.labelId),notice:ref(noticeTag.labelId),
 action:ref(actionTag.labelId),stove:ref(stoveTag.labelId),post:ref(postTag.labelId),
 hireButton:ref(hireTag.rootId),muteButton:ref(muteTag.rootId),clockButton:ref(clockTag.rootId),stockButton:ref(stockTag.rootId),stockLabel:ref(stockTag.labelId),
 zoomOut:ref(zoomOutTag.rootId),zoomIn:ref(zoomInTag.rootId),
 orderPanel:ref(orderPanel),orderBackdrop:ref(orderBackdrop.rootId),orderCard:ref(orderCard.rootId),
 orderHeader:ref(orderHeader.labelId),orderItems:orderItems.map(ref),orderNote:ref(orderNote.labelId),
 acceptButton:ref(accept.rootId),acceptLabel:ref(accept.labelId),
 declineButton:ref(decline.rootId),declineLabel:ref(decline.labelId),orderBackButton:ref(orderBack.rootId),
 stockPanel:ref(stockPanel),stockBackdrop:ref(stockBackdrop.rootId),stockCard:ref(stockCard.rootId),
 stockHeader:ref(stockHeader.labelId),stockPages,stockCells:stockCells.map(ref),stockBackButton:ref(stockBack.rootId),
 offersBackdrop:ref(offersBackdrop.rootId),offersCard:ref(offersCard.rootId),offersHeader:ref(offersHeaderTag.labelId),
 juniorBuy:ref(junior.buy.labelId),seniorBuy:ref(senior.buy.labelId),
 juniorBuyBadge:ref(junior.buy.badgeId),seniorBuyBadge:ref(senior.buy.badgeId),
 juniorBuyButton:ref(junior.buy.rootId),seniorBuyButton:ref(senior.buy.rootId),offersBackButton:ref(offersBack.rootId),
};
comp(canvas,HALL_TYPE,hallProps);

const prefabInfo=add({__type__:'cc.PrefabInfo',fileId:'826782d6-846e-4a29-9c17-9660121224b1'});
objects[scene]._prefab=ref(prefabInfo);

const file=path.join(root,'assets/scenes/Hall.scene');
fs.writeFileSync(file,JSON.stringify(objects,null,1));
const counts={};
for(const o of objects)counts[o.__type__]=(counts[o.__type__]||0)+1;
console.log(`Hall.scene: ${objects.length} objects, ${counts['cc.Node']} nodes, Hall=${HALL_TYPE}, Badge=${BADGE_TYPE}`);
