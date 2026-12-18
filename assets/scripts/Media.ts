import {Node,AudioClip,AudioSource,resources,Sprite,SpriteFrame,Texture2D,UITransform,Label,sys} from 'cc';
const iconNames='coin patients staff sound mute pack bowl patch stove cabinet pause play shop desk check'.split(' ');
type Sound='bell'|'tap'|'cash'|'fire'|'ready';
export class Media {
 sign(parent:Node){
  let n=parent.getChildByName('匾额');
  if(!n){n=new Node('匾额');parent.addChild(n);}
  n.layer=parent.layer;
  let transform=n.getComponent(UITransform);if(!transform)transform=n.addComponent(UITransform);
  let s=n.getComponent(Sprite);if(!s)s=n.addComponent(Sprite);
  s.sizeMode=Sprite.SizeMode.CUSTOM;s.trim=false;
  const frame=this.frames.get('shop');if(frame)s.spriteFrame=frame;
  transform.setContentSize(414,205);n.setPosition(0,259);
 }
 private frames=new Map<string,SpriteFrame>();
 private sounds=new Map<string,AudioClip>();
 private music:AudioSource;
 private fx:AudioSource;
 muted=false;
 constructor(root:Node){
  this.music=root.addComponent(AudioSource);this.music.loop=true;this.music.volume=.36;
  const child=new Node('音效');root.addChild(child);this.fx=child.addComponent(AudioSource);
  try{this.muted=sys.localStorage.getItem('hct-muted')==='1'}catch{}
 }
 load(ready:()=>void){
  const audio=['bgm','cash','bell','tap','ready','fire'];
  let remaining=iconNames.length+audio.length;
  const done=()=>{if(--remaining===0)ready()};
  for(const key of iconNames)resources.load('icons/'+key+'/texture',Texture2D,(err,t)=>{if(err)console.error(err);else {const f=new SpriteFrame();f.texture=t;this.frames.set(key,f)}done()});
  for(const key of audio)resources.load('music/'+key,AudioClip,(err,c)=>{
   if(err)console.error(err);else if(key==='bgm')this.music.clip=c;else this.sounds.set(key,c);done();
  });
 }
 start(){if(!this.muted&&this.music.clip&&!this.music.playing)this.music.play()}
 toggle(){this.muted=!this.muted;if(this.muted)this.music.pause();else this.start();try{sys.localStorage.setItem('hct-muted',this.muted?'1':'0')}catch{}}
 sound(key:Sound){const clip=this.sounds.get(key);if(clip&&!this.muted)this.fx.playOneShot(clip,.65)}
 icon(l:Label,key:string,x=0,size=38,y=0){
  const parent=l.node.parent!;let n=parent.getChildByName('icon');
  if(!n){n=new Node('icon');parent.addChild(n);n.layer=parent.layer;n.addComponent(UITransform).setContentSize(size,size);const sprite=n.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false}
  const ui=n.getComponent(UITransform);if(ui)ui.setContentSize(size,size);
  n.setPosition(x,y);const sprite=n.getComponent(Sprite)!;const f=this.frames.get(key);if(f&&sprite.spriteFrame!==f)sprite.spriteFrame=f;
 }
}
