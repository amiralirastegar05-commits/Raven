import {Reflector} from "three/examples/jsm/objects/Reflector.js";
import * as T from "three";
import {getSave,updateSave} from "./storage";
import type {Engine,Fighter} from "./engine";
import {kit,vehicleModel,disposeModel} from "./StormModels";
import {getSkin} from "./skins";
import {MARKSMEN,isMelee} from "./weapons";
import {sfx} from "./audio";
import {World} from "./world";
type Site={mesh:T.Object3D;kind:string;light?:T.PointLight;live?:boolean;owner?:Fighter;expiry?:number};
const cyan="#52ffd9",amber="#ffb02d";
type Vec=T.Vector3;
type Fragile={mesh:T.Mesh;hp:number;box:{minX:number;maxX:number;minY:number;maxY:number;minZ:number;maxZ:number}};
export type Replay={name:string;distance:number;head:boolean;poses:[number,number,number,number][]};
export class AfterField{
 sites:Site[]=[];target:Site|null=null;working:Site|null=null;elapsed=0;
 revive:Fighter|null=null;help:Fighter|null=null;rescue=false;rescuing=false;
 duel:Fighter|null=null;limit=0;returned=false;returnAt=new T.Vector3();
 darkGear:T.Group[]=[];
 thermal=false;circuits=3;night=false;
 bracket:Fighter[]=[];round=0;cases=0;infected=0;ending=false;
 decoys:Vec[]=[];suspects=new Map<Fighter,{at:number;aim?:Vec;seen:Map<Vec,number>}>();
 train?:T.Group;riding=false;boarding=false;
 nextNade=10;nextWave=36;best?:Replay;
 water?:Reflector;
 private sun:number;private hemi:number;
 hands=new T.Group();breakables:Fragile[]=[];
 constructor(public e:Engine){
  const f=e.field,m=e.mode,p=e.player,bots=e.fighters.slice(1);
  this.sun=e.sun.intensity;this.hemi=f.hemi.intensity;
  if(m==="melee"){for(const [i,x] of bots.entries())x.char?.equip(["axe","katana","trident","sabre","karambit","hammer"][i%6]);}
  if(m==="infection"){
    for(const x of e.fighters)x.team=0;
    this.turn(bots[0]);bots[0].health=168;
  }
  if(m==="tournament"){
    this.bracket=bots;
    for(const x of bots.slice(1)){x.alive=false;x.respawnAt=Infinity;if(x.char)x.char.root.visible=false}
    this.round=1;
  }
  if(m==="juggernaut"){p.health=650;p.armor=300;p.char?.root.scale.setScalar(1.16);for(const x of bots)x.team=1;}
  if(m==="cityz"){e.sky.group.visible=false;e.scene.background=new T.Color("#281139");e.scene.fog=new T.Fog("#491845",9,55);e.sun.color.set("#ee8cff");}
  if(m==="blackout"){
   for(const bot of bots){
     const c=bot.char;if(!c)continue;
     const goggles=Number(bot.id.slice(3))%3===0,gear=new T.Group();
     gear.visible=false;this.darkGear.push(gear);
     if(goggles){
       const lens=new T.Mesh(new T.BoxGeometry(.091,.059,.055),new T.MeshBasicMaterial({color:0x78ff9a}));
       lens.position.set(-.102,.255,-.308);const other=lens.clone();other.position.x=.102;
       gear.add(lens,other);c.head.add(gear);
     }else{
       const beam=new T.Mesh(new T.ConeGeometry(.67,3.8,12,1,true),new T.MeshBasicMaterial({color:0xfff1b1,transparent:true,opacity:.08,depthWrite:false,blending:T.AdditiveBlending}));
       beam.rotation.x=Math.PI/2;beam.position.set(.13,.6,-2.86);
       const bulb=new T.Mesh(new T.BoxGeometry(.068,.068,.07),new T.MeshBasicMaterial({color:0xfff4b7}));
       bulb.position.set(.13,.6,-.975);gear.add(bulb,beam);c.upper.add(gear);
     }
   }
  }
  if(m==="blackout"||m==="extraction"){
    const b=e.world.bounds;
    for(const [x,z] of [[-.65,.32],[.55,.61],[.22,-.63]])this.marker(m==="blackout"?"generator":"case",b.x1*x,b.z1*z);
    if(m==="extraction")this.marker("exit",-.46*b.x1,-.48*b.z1);
  }
  if(m==="prop"){
   for(let j=0;j<40;j++){
    const obj=f.props[j%f.props.length].clone(),a=e.freePoints[Math.floor(Math.random()*e.freePoints.length)];
    if(!a||this.decoys.some(x=>Math.hypot(x.x-a.x,x.z-a.z)<2.1))continue;
    obj.position.set(a.x,a.y,a.z);this.decoys.push(obj.position);f.root.add(obj);
   }
   for(const x of bots)this.suspects.set(x,{at:3+Math.random()*5,seen:new Map()});
  }
  if(m==="rescue"||e.crowd){
   const b=kit(),q=b.part;
   for(const d of [-1,1]){
    q(.18*d,-.269,-.376,.134,.155,.38,e.cfg.skin.shirt,-.4);
    q(.16*d,-.215,-.57,.156,.118,.176,"#292e39",-.21);
    q(.153*d,-.167,-.57,.127,.03,.066,e.cfg.skin.accent);
   }
   q(0,-.2,-.62,.222,.213,.228,"#276657");q(0,-.086,-.625,.058,.02,.168,"#e7fffb");
   q(0,-.084,-.625,.16,.022,.054,"#e7fffb");
   this.hands.add(b.mesh());this.hands.visible=false;e.camera.add(this.hands);
  }
  if(e.crowd){
    if(!e.xl&&e.cfg.settings.quality==="ultra"){
      this.water=new Reflector(new T.PlaneGeometry(688,41),{color:0x286887,clipBias:.003,textureWidth:448,textureHeight:256,multisample:0});
      this.water.rotation.x=-Math.PI/2;this.water.position.set(0,.168,229);
      this.water.visible=false;e.scene.add(this.water);
    }
    if(m==="lastsignal"){this.marker("lab",0,-36);this.marker("exit",0,0)}
    this.train=new T.Group();const b=kit(),q=b.part;
    for(let i=0;i<4;i++){
     const x=-i*12;
     q(x,1.76,0,11.86,2.4,3.8,i?"#284757":"#c95025");q(x,2.1,0,11.93,.81,3.89,"#82c4d2");q(x,3.04,0,11.9,.26,3.98,"#222f3e");
     for(let j=-5;j<6;j+=2)q(x+j,2.1,0,.29,1,3.94,"#172638");
     for(const d of [-1,1]){q(x+d*4,.44,0,2.3,.81,3.38,"#1b2435");q(x+d*5.7,1.12,0,.57,.23,3.89,amber)}
    }
    this.train.add(b.mesh());f.root.add(this.train);
    for(const [x,z] of e.xl?[[191,-198],[934,-161],[-813,828],[-781,-945]]:[[-278,-289],[286,298],[-277,276],[271,-278],[-265,2],[5,276],[260,4],[283,275]]){
      this.pane(x-3,z+7,4.7,1.86,true);this.pane(x+3,z+7,4.7,1.86,true);this.pane(x+9,z+11,5,2.2,false);
    }
    this.rebuild();
  }
 }
 get locked(){return !!(this.revive||this.rescuing||this.working||this.riding)}
 get canAid(){return !!(this.help||this.rescue)}
 get progress(){return this.revive?this.revive.revive/2.25:this.rescuing?this.e.rescueT/1.8:this.working?this.elapsed/this.duration:0}
 get duration(){return this.working?.kind==="tag"?1.5:2.5}
 get fa(){return this.e.field.fa}
 text(a:string,b:string){return this.fa?a:b}
 pane(x:number,z:number,w:number,h:number,glass:boolean){
   const y=glass?.95:0,mesh=new T.Mesh(new T.BoxGeometry(w,h,.19),new T.MeshStandardMaterial({color:glass?"#81dcff":"#b78052",metalness:.21,roughness:.27,opacity:glass?.52:1,transparent:glass}));
   mesh.position.set(x,y+h/2,z);this.e.field.root.add(mesh);
   this.breakables.push({mesh,hp:glass?1:3,box:{minX:x-w/2,maxX:x+w/2,minY:y,maxY:y+h,minZ:z-.095,maxZ:z+.095}});
 }
 rebuild(){const e=this.e;e.world=new World([...e.built.solids,...this.breakables.map(a=>a.box)],e.built.bounds)}
 impact(x:number,y:number,z:number){
  const i=this.breakables.findIndex(({box:b})=>x>=b.minX-.012&&x<=b.maxX+.012&&z>=b.minZ-.012&&z<=b.maxZ+.012&&y>=b.minY-.01&&y<=b.maxY+.01);
  if(i<0)return;const a=this.breakables[i];a.hp--;
  this.e.fx.burst(x,y,z,[a.box.minY?"#c3eeff":"#db9c57","#d6e5f1"],a.hp?6:23,6,.13,.69,0,1,0,1);
  if(!a.hp){disposeModel(a.mesh);this.breakables.splice(i,1);this.rebuild()}else a.mesh.scale.y=.99;
 }
 marker(kind:string,x:number,z:number,owner?:Fighter){
  const e=this.e,b=kit(),q=b.part,a=owner?.pos||e.snap(x,z),g=new T.Group();
  const c=kind==="tag"?cyan:kind==="lab"?"#f4555b":amber;
  if(kind==="exit"){
   const heli=vehicleModel("heli");heli.position.y=.2;g.add(heli);q(0,.01,0,9,.052,9,"#324854",0,0,true);
   q(0,.05,0,4,.065,.63,"#cbe5e1");for(const r of [-2,2])q(r,.05,0,.58,.066,5,"#cbe5e1");
  }else if(kind==="tag"){
    for(const d of [-1,1]){q(.109*d,.21,0,.198,.32,.052,"#b8ced7",0,d*.27);q(.115*d,.22,-.03,.129,.072,.022,"#244454")}
    q(0,.043,0,.825,.035,.825,c,0,0,true);
  }else if(kind==="case"){
    q(0,.35,0,1.29,.71,.86,"#173244");for(const d of [-1,1])q(.415*d,.35,0,.138,.72,.89,c);q(0,.78,0,.43,.126,.115,"#343c49");
  }else{
    q(0,.81,0,1.75,1.62,1.11,"#33495a");q(0,1.3,0,1.79,.21,1.16,c);
    for(let j=0;j<6;j++)q(0,.25+.14*j,0,1.56,.058,1.15,"#08141d");
    q(.52,1.85,0,.056,1.53,.056,"#454c56");q(.52,2.7,0,.14,.27,.14,c);
  }
  g.add(b.mesh());
  const beam=new T.Mesh(new T.CylinderGeometry(.055,.108,8,7),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.61,depthWrite:false}));beam.position.y=4;g.add(beam);
  g.position.set(a.x,a.y+.02,a.z);e.field.root.add(g);
  const s:Site={mesh:g,kind,owner,expiry:owner?e.time+38:undefined};
  if(kind==="generator"){s.light=new T.PointLight("#ffc881",130,23,1.55);s.light.position.set(0,4,0);g.add(s.light);s.live=true}
  if(kind==="exit")g.visible=false;
  this.sites.push(s);return s;
 }
 vanish(s:Site){this.sites=this.sites.filter(v=>v!==s);disposeModel(s.mesh);if(this.target===s)this.target=null}
 release(){
  if(this.revive)this.revive.revive=0;
  this.revive=null;this.rescuing=false;this.working=null;this.elapsed=0;this.e.rescueT=0;
 }
 action(){
  const e=this.e,p=e.player;if(e.phase!=="playing"||e.paused||!p.alive||p.down||e.dropBusy||e.field.ride)return;
  if(this.riding){this.riding=false;p.pos.z+=5;p.pos.y=.12;p.vel.set(0,0,0);return}
  if(this.locked){this.release();return}
  if(this.help)this.revive=this.help;
  else if(this.rescue)this.rescuing=true;
  else if(this.target)this.working=this.target;
  else if(this.boarding)this.riding=true;
  else return;
  p.vel.set(0,0,0);e.slideT=0;e.danceT=-1;e.releaseTrigger();e.field.lean=0;e.field.inspect=0;sfx.beep();
 }
 recover(s:Site,agent:Fighter){
   const x=s.owner!,e=this.e;
   e.spawn(x);const a=e.snap(agent.pos.x+1.6,agent.pos.z+1.6);
   x.pos.set(a.x,a.y+.08,a.z);x.place=0;x.health=78;x.armor=20;x.protectUntil=e.time+3;
   e.fx.burst(a.x,a.y+.3,a.z,[cyan,"#fefaff"],26,5,.11,.73,0,1,0,1);sfx.armor();
   e.field.note("بازگشت "+x.name,x.name+" IS BACK");this.vanish(s);
   if(x.isPlayer){e.field.replay=0;e.field.history=[]}
 }
 tick(dt:number){
  const e=this.e,p=e.player,f=e.field,m=e.mode,t=f.time;
  if(e.phase!=="playing")return;
  if(this.duel&&e.time>this.limit){e.kill(p,this.duel,false);return}
  if(this.train){
    const train=this.train,dx=e.xl?(t*31)%2310-1155:(t*18)%820-392,z=e.xl?-98:-203;train.position.set(dx,0,z);
    this.boarding=!e.dropBusy&&Math.abs(p.pos.z-z)<5.35&&p.pos.x>dx-42&&p.pos.x<dx+6&&p.pos.y<5;
    if(this.riding){
      if(dx>(e.xl?1145:390)||!p.alive||p.down){this.riding=false;p.pos.z+=5}
      else{p.pos.set(dx,3.22,z);p.vel.set(0,0,0)}
    }
    if(m==="br"&&!f.storm){
      const blend=Math.max(0,Math.min(1,(t-107)/16,(171-t)/10));
      e.sun.intensity=this.sun*(1-blend*.92);f.hemi.intensity=this.hemi*(1-blend*.77);e.scene.environmentIntensity=.48-blend*.4;
      if(this.night!==(blend>.45)){this.night=blend>.45;e.sky.group.visible=!this.night;e.scene.background=new T.Color(this.night?"#132843":e.cfg.map.sky[1]);e.scene.fog=new T.Fog(this.night?"#172842":e.cfg.map.fog,18,this.night?119:e.cfg.map.fogFar)}
    }
  }
  if(m==="prop")this.hunt();
  if(m==="blackout"){
   const phase=t%32;
   for(const [i,s] of this.sites.entries()){
     const on=phase<5+i*4||phase>=26||(s.expiry||0)>e.time;
     if(on!==s.live){s.live=on;s.light!.visible=on;s.mesh.children[1].visible=!on}
   }
   this.circuits=this.sites.filter(x=>x.live).length;
   if(f.cut!==(this.circuits<2)){f.cut=this.circuits<2;for(const gear of this.darkGear)gear.visible=f.cut;f.note(f.cut?"شبکه خاموش شد":"برق منطقه وصل شد",f.cut?"GRID OFFLINE":"POWER RESTORED");sfx.beep(!f.cut)}
  }
  if(m==="lastsignal"&&t>32){
    if(!this.night){
      this.night=true;e.sky.group.visible=false;e.sun.intensity=.36;f.hemi.intensity=.59;e.sun.color.set("#ff7664");e.scene.background=new T.Color("#320c21");e.scene.fog=new T.Fog("#551127",12,107);
      f.note("هشدار توفان سرخ • فرستنده را فعال کن","RED STORM • ACTIVATE THE TRANSMITTER");
      for(let j=0;j<3;j++)sfx.tone(470,810,.73,"sawtooth",.13,j*.9);
    }
    if(t>=this.nextWave&&!e.dropBusy){
     this.nextWave=t+15;
     const units=e.fighters.filter(a=>a.ai&&a.squad>0&&!a.ai.zombie&&!a.down&&!a.landing&&a.alive).sort((a,b)=>a.pos.distanceToSquared(p.pos)-b.pos.distanceToSquared(p.pos));
     for(const [j,x] of units.slice(0,4).entries()){
       if(x.car){x.car.driver=null;x.car=null}
       x.ai!.zombie=true;x.squad=-1;x.skin=getSkin("zombie");x.health=67;
       const q=e.snap(p.pos.x+Math.sin(j*1.57+t)*33,p.pos.z+Math.cos(j*1.57+t)*33);x.pos.set(q.x,q.y+.01,q.z);
     }
    }
  }
  const inReach=(x:Vec,r:number)=>p.pos.distanceTo(x)<r&&e.world.hasLOS(p.pos.x,p.pos.y+1,p.pos.z,x.x,x.y+.68,x.z);
  const ok=p.alive&&!p.down&&!f.ride&&!e.dropBusy&&!this.duel&&!this.riding;
  this.help=ok?f.squad.find(x=>x.alive&&x.down>0&&inReach(x.pos,3.3))||null:null;
  this.rescue=!!ok&&m==="rescue"&&Math.hypot(p.pos.x-e.rescueSpot.x,p.pos.z-e.rescueSpot.z)<2.6;
  if(this.revive&&(!this.revive.down||!inReach(this.revive.pos,3.3)||!ok)||this.rescuing&&!this.rescue)this.release();
  this.target=null;
  for(const s of [...this.sites]){
   const at=s.mesh.position;
   if(s.kind==="tag"){
     s.mesh.rotation.y=t*1.6;
     if(e.time>s.expiry!){this.vanish(s);if(s.owner===p)e.finish();continue}
     if(s.owner===p){
       const friends=f.squad.filter(x=>x.alive&&!x.down&&!x.landing);
       if(!friends.length){e.finish();return}
       const ally=friends.find(x=>x.pos.distanceTo(at)<3.8&&e.world.hasLOS(x.pos.x,x.pos.y+1,x.pos.z,at.x,at.y+.53,at.z));
       if(ally&&s.expiry!-e.time<34)this.recover(s,ally);
       continue;
     }
   }
   if(s.kind==="exit"){
    const active=m==="extraction"?this.cases===3:this.cases>0&&t>65;
    s.mesh.visible=active;
    if(active){s.mesh.getObjectByName("rotor")!.rotation.y+=dt*28;
     if(ok&&inReach(at,5.1)){e.objDone=true;e.finish();return}}
    continue;
   }
   if(s.kind==="generator"&&s.live||!ok||!inReach(at,3.36))continue;
   if(s.kind==="case"){
    this.cases++;this.vanish(s);sfx.coin();f.note("کیف "+this.cases+" / ۳","CASES "+this.cases+"/3");continue;
   }
   if(!this.target||at.distanceTo(p.pos)<this.target.mesh.position.distanceTo(p.pos))this.target=s;
  }
  if(this.working){
   if(this.target!==this.working)this.release();
   else if((this.elapsed+=dt)>=this.duration){
     const s=this.working;
     if(s.kind==="tag")this.recover(s,p);
     if(s.kind==="generator"){s.expiry=e.time+24;f.note("ژنراتور راه افتاد","GENERATOR REPAIRED")}
     if(s.kind==="lab"){this.cases=1;this.vanish(s);f.note("سیگنال ارسال شد • به مرکز برو","SIGNAL SENT • REACH THE CENTRE")}
     this.release();sfx.beep(true);
   }
  }
  if(this.locked){p.vel.x=p.vel.z=0;e.slideT=0}
  if(m==="infection"&&e.fighters.every(x=>x.team===1))e.finish();
 }
 turn(x:Fighter){
   if(x.team===1)return;
   x.team=1;this.infected++;x.skin=getSkin("zombie");
   if(x.ai){x.ai.zombie=true;x.ai.target=null;}
   if(x.isPlayer){this.e.setWeapon(getSave().secondary);this.e.field.note("آلوده شدی • بازمانده‌ها را شکار کن","INFECTED • HUNT SURVIVORS")}
   const c=x.char;if(c){
    c.gunPivot.visible=x.isPlayer;c.root.scale.setScalar(1.08);
    const b=kit();b.part(0,.247,-.27,.541,.494,.096,"#4a7336");b.part(0,.32,-.33,.461,.068,.035,"#d1ff38");b.part(0,.12,-.33,.25,.061,.04,"#1a2631");c.head.add(b.mesh());
   }
 }
 secondChance(x:Fighter,k:Fighter){
  const e=this.e,p=e.player,f=e.field;
  if(x!==p||e.mode!=="br"||f.size>1||this.returned||e.timeLeft<36||e.zoneR<33||e.dropBusy)return false;
  const foe=k!==p&&k.alive&&!k.landing?k:e.fighters.find(a=>!a.isPlayer&&a.alive&&!a.landing&&!a.down);
  if(!foe)return false;
  if(f.ride)f.mount();this.returned=true;this.duel=foe;this.limit=e.time+23;this.returnAt.copy(p.pos);
  if(foe.car){foe.car.driver=null;foe.car=null}
  for(const [i,a] of [p,foe].entries()){
   a.pos.set(i?14:-14,.05,e.xl?21:0);a.yaw=i?Math.PI/2:-Math.PI/2;a.pitch=0;a.vel.set(0,0,0);a.health=100;a.armor=0;a.protectUntil=e.time+1.65;
  }
  e.giveAmmo(6);foe.ai!.target=p;foe.ai!.cd=2;f.note("فرصت دوم • دوئل را ببر","SECOND CHANCE • WIN YOUR DUEL");return true;
 }
 death(x:Fighter,k:Fighter,head:boolean){
  const e=this.e,m=e.mode,p=e.player,f=e.field;
  if(x===p||x===this.revive)this.release();
  if(x===this.duel&&p.alive){
   this.duel=null;const a=e.xl?e.snap(e.xl.center.x+(this.returnAt.x-e.xl.center.x)*.45,e.xl.center.z+(this.returnAt.z-e.xl.center.z)*.45):e.snap(this.returnAt.x*.58,this.returnAt.z*.58);
   p.pos.set(a.x,a.y+.1,a.z);p.health=100;p.armor=40;p.protectUntil=e.time+2.5;
   f.note("پیروز شدی • بازگشت به نبرد","DUEL WON • BACK IN ACTION");
  }
  if(e.crowd&&f.size>1&&x.squad===0&&[p,...f.squad].some(a=>a.alive&&!a.down&&a!==x)){
    this.marker("tag",x.pos.x,x.pos.z,x);f.note("پلاک "+x.name+" روی زمین افتاد","DOG TAG • "+x.name);
  }
  if(k===p&&p!==x){
   const dist=x.pos.distanceTo(p.pos),id=e.weapon.id,a=getSave().storm;
   updateSave({storm:{...a,mastery:{...a.mastery,[id]:(a.mastery?.[id]||0)+1}}});
   const i=e.fighters.indexOf(x);
   if(f.history.length>3&&(!this.best||dist+Number(head)*35>this.best.distance+Number(this.best.head)*35))
   this.best={name:x.name,distance:dist,head,poses:f.history.map(v=>[v.player.x,v.player.z,v.positions[i].x,v.positions[i].z])};
  }
  if(m==="tournament"&&x!==p){
    if(this.round===4){e.objDone=true;e.finish();return}
    const next:Fighter[]=[];
    for(let i=1;i<this.bracket.length;i+=2){
      const left=this.bracket[i],right=this.bracket[i+1];
      const win=Math.random()<.5?left:right,loss=win===left?right:left;
      win.kills++;loss.deaths++;next.push(win);
    }
    this.bracket=next;this.round++;e.spawn(next[0]);e.spawn(p);e.giveAmmo(10);f.note("مرحلهٔ "+this.round+" • "+next[0].name,"ROUND "+this.round+" • "+next[0].name);
  }
  if(m==="infection"&&x.team===0&&k.team===1)this.turn(x);
  if(m==="melee"&&k.kills>=15||m==="juggernaut"&&p.kills>=20)e.finish();
 }
 hunt(){
  const e=this.e,f=e.field,p=e.player;
  for(const [x,a] of this.suspects){
   if(!x.alive||x.blind||x.ai?.target||f.time<a.at)continue;
   const o=x.pos;
   const visible=(u:Vec)=>u.distanceToSquared(o)<34*34&&e.world.hasLOS(o.x,o.y+1.55,o.z,u.x,u.y+.67,u.z);
   if(!a.aim){
    const points=f.hidden()?[...this.decoys,p.pos]:[...this.decoys];
    const valid=points.filter(v=>visible(v)&&(a.seen.get(v)||0)<f.time);
    valid.sort((v,w)=>v.distanceToSquared(o)-w.distanceToSquared(o));
    a.aim=valid[Math.floor(Math.random()*Math.min(5,valid.length))];a.at=f.time+(a.aim?.72:1.35);
    if(a.aim)x.yaw=Math.atan2(o.x-a.aim.x,o.z-a.aim.z);
    continue;
   }
   const v=a.aim;a.aim=undefined;a.at=f.time+1.8+Math.random()*1.8;a.seen.set(v,f.time+14);
   if(!visible(v))continue;
   x.yaw=Math.atan2(o.x-v.x,o.z-v.z);x.char?.fire();
   e.fx.tracer(o.x,o.y+1.49,o.z,v.x,v.y+.69,v.z,amber,.042,.18);sfx.shot(o.distanceTo(p.pos),0,false);
   e.fx.burst(v.x,v.y+.64,v.z,[amber,"#c4ddde"],6,4,.07,.45,0,1,0,1);
   if(v===p.pos&&f.hidden()){f.exposed=f.time+2.2;e.damage(p,x,27,false);f.note("شکارچی استتارت را تشخیص داد","DISGUISE SPOTTED")}
  }
 }

 view(dt:number,reload:number){
   const e=this.e,f=e.field,p=e.player,c=p.char,vm=e.vm.group,cam=e.camera,t=e.time;
   if(e.phase==="playing"&&e.mode==="blackout"){
     const storm=t%16;
     if(storm<.099||storm>.19&&storm<.245){e.sun.intensity=3;f.hemi.intensity=2.1;f.lastLight=""}
     const r=f.rain;if(r){r.position.copy(p.pos);const a=r.geometry.attributes.position;
      for(let j=0;j<a.count;j++)a.setY(j,a.getY(j)<-1?18:a.getY(j)-dt*23);a.needsUpdate=true}
     if(this.thermal)e.renderer.domElement.style.filter="grayscale(1) contrast(1.38) sepia(.35) brightness(1.28)";
   }
   if(e.mode==="lastsignal"&&this.night&&f.storm){e.scene.background=new T.Color("#350d1b");e.scene.fog=new T.Fog("#541122",10,89)}
   if(e.mode==="tournament")for(const a of e.fighters)if(!a.alive&&a.char)a.char.root.visible=false;
   if(this.water)this.water.visible=!e.dropBusy&&Math.abs(p.pos.z-229)<89;
   this.hands.visible=false;
   if(!p.alive||e.dropBusy||p.down||f.ride||!c)return;
   if(this.riding){
    cam.position.set(p.pos.x-10,7,p.pos.z+7);cam.lookAt(p.pos.x+8,1,p.pos.z);vm.visible=false;c.root.visible=false;return;
   }
   if(this.locked){
    const u=Math.sin(this.progress*Math.PI),pulse=Math.sin(t*11);
    vm.visible=false;
    if(!e.thirdPerson){
     this.hands.visible=true;this.hands.position.y=.019*pulse-.055*(1-u);this.hands.rotation.set(.16*u,.045*pulse,.057*pulse);
     cam.position.y-=.53*u;cam.rotateX(-.36*u);
    }
    c.gunPivot.visible=false;c.upper.rotation.x=-.89;c.body.position.y=-.355;c.legR.rotation.x=1.09;c.legL.rotation.x=-.87;
    c.armR.rotation.x=.8+.24*pulse;c.armL.rotation.x=.75-.23*pulse;
    return;
   }
   const v=e.slideT,D=e.cfg.skin.ability==="slide"?.95:.7;
   if(v>0){
     const u=Math.min(1,(D-v)*9,v*7.7),ease=u*u*(3-2*u);
     cam.rotateZ(.123*ease);cam.rotateX(.061*ease);vm.rotation.z+=.88*ease;vm.rotation.y-=.48*ease;vm.position.x-=.19*ease;vm.position.y-=.072*ease;
     c.body.position.y=-.46*ease;c.upper.rotation.x=.55*ease;c.legL.rotation.x=1.37*ease;c.legR.rotation.x=.985*ease;
     c.armL.rotation.x=-.2*ease;c.armR.rotation.x=1.2*ease;
     if(Math.floor(t*22)!==Math.floor((t-dt)*22))e.fx.burst(p.pos.x,p.pos.y+.075,p.pos.z,["#aba189","#c4beac"],3,1.66,.08,.28,Math.sin(p.yaw),.4,Math.cos(p.yaw),.34);
   }
   const idx=MARKSMEN.indexOf(e.weapon.id);
   if(idx>=0&&reload>0){
    const u=Math.sin(reload*Math.PI),v=Math.sin(reload*(2+idx%3)*Math.PI);
    vm.rotation.z-=u*(idx%4)*.13;vm.position.x+=v*.043;vm.rotation.y+=.029*idx*u;vm.rotation.x+=.144*v;
    const hand=vm.getObjectByName("reload-hand");if(hand){hand.position.x+=u*.064;hand.position.z+=v*.087;hand.rotation.y=v*.8;}
   }
   if(isMelee(e.weapon.id)){
    const k=Math.sin(Math.PI*f.slash/.36),heavy=["axe","hammer","trident"].includes(e.weapon.id),a=Math.sin(f.inspect*Math.PI/1.92);
    vm.rotation.x+=k*(heavy?-.87:.24);vm.rotation.z-=heavy?.55*k:0;vm.rotation.y+=heavy?.7*k:-.11*k;
    vm.rotation.z+=a*(e.weapon.id==="balisong"||e.weapon.id==="karambit"?Math.PI*2:.7);
    c.armR.rotation.x-=.94*k;c.gunPivot.rotation.x-=.94*k;
   }
 }
 prompt(){
  const t=this.text.bind(this);
  if(this.riding)return t("پیاده شو","Leave train");
  if(this.locked)return t("لغو","Cancel")+" · "+Math.floor(this.progress*100)+"%";
  if(this.canAid)return t("احیا","Revive")+"  "+(this.help?.name||"");
  if(this.target)return this.target.kind==="tag"?t("اسکن پلاک","Scan tag")+" "+this.target.owner!.name:this.target.kind==="lab"?t("ارسال سیگنال","Send signal"):t("تعمیر برق","Restore power");
  if(this.boarding)return t("سوار قطار شو","Ride train");return "";
 }
 guide(){
  const e=this.e,p=e.player,t=this.text.bind(this);
  if(this.duel)return t("دوئل بازگشت","REENTRY DUEL")+"  ·  "+Math.ceil(this.limit-e.time);
  if(e.mode==="tournament")return t("جام حذفی","KNOCKOUT")+"   "+this.round+"/4   •   "+this.bracket[0].name;
  if(e.mode==="infection")return (p.team===1?t("آلوده","Infected"):t("سالم","Survivor"))+"  •  "+this.infected+" / "+e.fighters.length;
  if(e.mode==="juggernaut"||e.mode==="melee")return p.kills+(e.mode==="melee"?" / 15":" / 20");
  if(e.mode==="oneshot")return t("هر حذف یک گلوله","One round per kill");
  if(e.mode==="cityz")return t("موج","Wave")+"  "+e.wave+" / 7";
  if(e.mode==="lastsignal"&&this.cases&&e.field.time<=65)return t("پرواز تا","EVAC IN")+"  "+Math.ceil(65-e.field.time);
  const marker=this.waypoint();
  if(!marker||e.dropBusy)return "";
  const dist=Math.round(marker.mesh.position.distanceTo(p.pos));
  return (marker.kind==="tag"?t("پلاک ","TAG ")+marker.owner?.name:marker.kind==="lab"?t("فرستنده","Transmitter"):marker.kind==="generator"?t("برق","Grid")+" "+this.circuits+"/3":marker.kind==="case"?t("کیف","Case")+" "+this.cases+"/3":t("پرواز","EVAC"))+" • "+dist+"m";
 }
 dispose(){
   if(this.water){this.water.removeFromParent();this.water.geometry.dispose();this.water.dispose()}
   for(const gear of this.darkGear)disposeModel(gear);
   disposeModel(this.hands);
 }
 waypoint(){
  const p=this.e.player;
  return this.sites.filter(x=>x.mesh.visible&&!x.live).sort((a,b)=>a.mesh.position.distanceToSquared(p.pos)-b.mesh.position.distanceToSquared(p.pos))[0];
 }
}

