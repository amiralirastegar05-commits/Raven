import {water} from "./Caspian"
import {isRoyale} from "./modes";
import * as T from "three";

/** story-based modes that open with a helicopter insert */
const HELI_INTRO = ["story", "deliver", "rescue", "extraction", "tournament"];
import type {Engine,Fighter} from "./engine";
import {getSave} from "./storage";
import {sfx} from "./audio";
import {getWeapon,LADDER} from "./weapons";
import {kit,vehicleModel,disposeModel,type VehicleKind} from "./StormModels";

const limit=T.MathUtils.clamp;
type Ride={g:T.Group;kind:VehicleKind;driver:Fighter|null;speed:number};
type Sample={player:T.Vector3;positions:T.Vector3[]};
const shades=["#49e9ff","#d5fd43","#d987ff"];
export class StormField {
 aboard=new Set<Fighter>();
 root=new T.Group();cfg=getSave().storm;fa=getSave().lang==="fa";
 size=this.cfg.size||1;
 pin=this.cfg.drop;
 squad:Fighter[]=[];order=0;rally=new T.Vector3();
 bag:string[]=[];kits=1;
 rides:Ride[]=[];ride:Ride|null=null;near:Ride|null=null;
 crate:T.Group|null=null;nextDrop=29;rain:T.Points|null=null;storm=false;
 swim=false;cut=false;nv=false;torch=false;
 lamp=new T.SpotLight("#fff4d3",0,51,.39,.56,1.27);hemi:T.HemisphereLight;
 emissive=new Map<T.MeshStandardMaterial,number>();lastLight="";
 inspect=0;draw=.44;slash=0;lean=0;leanUntil=0;tilt=0;grenade=0;
 clouds:{mesh:T.Group;life:number}[]=[];
 scores=0;shots=0;targets:T.Mesh[]=[];prop=0;props:T.Mesh[]=[];exposed=0;
 extraction?:T.Group;intro?:T.Group;time=0;
 history:Sample[]=[];sampleAt=0;replay=0;killer=-1;
 private originalSun:number;
 constructor(public e:Engine){
 e.scene.add(this.root);this.hemi=e.scene.children.find(x=>x instanceof T.HemisphereLight) as T.HemisphereLight;
 this.originalSun=e.sun.intensity;
 if(e.mode==="blackout"){
 e.sky.group.visible=false;e.scene.background=new T.Color("#050c1d");
 e.scene.fog=new T.Fog("#081527",10,67);
 this.root.add(this.lamp,this.lamp.target);
 e.built.group.traverse(o=>{const m=(o as T.Mesh).material as T.MeshStandardMaterial;
 if(m?.emissive&&m.emissive.getHex()!==0)this.emissive.set(m,m.emissiveIntensity);});
 this.rain=makeRain(e.cfg.settings.quality==="low"?125:450);this.root.add(this.rain);this.lighting();
 }
 if(isRoyale(e.mode)){
 this.bag=[...new Set([e.weapon.id,getSave().secondary])];
 for(const f of e.fighters)if(f.squad===0&&!f.isPlayer)this.squad.push(f);
 for(const [i,f] of this.squad.entries()){
 const marker=new T.Mesh(new T.OctahedronGeometry(.28),new T.MeshBasicMaterial({color:shades[i]}));
 this.root.add(marker);f.marker=marker;}
 if(!e.xl){
 this.vehicle("boat",-128,39);this.vehicle("boat",-100,53);
 for(const x of [-249,-205,-70,15,111,225,323])this.vehicle("boat",x,222);
 for(const x of [-238,0,238])for(const z of [-320,-250,185,304,371])this.vehicle(z===304||z===-250?"tank":z===371?"heli":"armored",x,z);
 for(let i=0;i<12;i++)this.vehicle((["car","bike","heli"] as VehicleKind[])[i%3],[-82,0,82][Math.floor(i/4)],[-98,-29,33,93][i%4]);
 }
 this.rain=makeRain(e.cfg.settings.quality==="low"?225:620);this.root.add(this.rain);this.rain.visible=false;
 }else if(!e.cfg.map.indoor&&HELI_INTRO.includes(e.mode)){
 /* only the modes that are built around a chopper get the fly-in: campaign,
    team delivery, search & rescue, extraction and the cup */
 this.intro=vehicleModel("heli");this.root.add(this.intro);
 }
 if(e.mode==="range")this.range();
 if(e.mode==="prop"){
 for(let i=0;i<8;i++){
 const b=kit(),p=b.part;
 if(!i){p(0,.73,0,1.5,1.46,1.5,"#97683f");for(const x of [-.54,.54])p(x,.73,0,.11,1.51,1.55,"#303d4f");p(0,1.08,0,1.52,.1,1.57,"#efaa34");}
 if(i===1){p(0,.72,0,.94,1.44,.94,"#943b31",0,0,true);for(const y of [.12,.78,1.32])p(0,y,0,.97,.085,.97,"#182536",0,0,true);}
 if(i===2){p(0,.85,0,1.23,1.7,.9,"#566579");p(0,1.42,0,1.28,.22,.94,"#e6b138");}
 if(i===3||i===4){
 const table=i===4,l=table?1.04:.75,w=table?2.45:.84;
 p(0,l,0,w,.128,1,"#a5784a");for(const a of [-1,1])for(const d of [-1,1])p(a*(w/2-.078),l/2,d*.408,.097,l,.104,"#423d3e");
 if(!table)p(0,1.15,.42,.84,.79,.148,"#935b34")}
 if(i===5)for(let k=0;k<3;k++){p(0,.176+k*.35,0,1.13,.342,1.13,"#172131",0,0,true);p(0,.34+k*.35,0,.98,.038,.98,"#383f49",0,0,true)}
 if(i===6){p(0,.625,0,1.2,1.24,1.11,"#32685a");p(0,1.32,0,1.29,.18,1.26,"#293a39");for(const a of [-1,1])p(.55*a,.109,0,.19,.218,.44,"#122227")}
 if(i===7){p(0,.65,0,.79,1.3,.79,"#c54226",0,0,true);p(0,1.32,0,.51,.22,.51,"#c54226",0,0,true);p(0,1.51,0,.21,.23,.21,"#efcc69");p(0,.93,0,.81,.11,.81,"#fbd092",0,0,true)}
 const obj=b.mesh();this.root.add(obj);this.props.push(obj);}
 this.prop=1;e.thirdPerson=true;
 }

 }
 extract(x:number,z:number){
  this.extraction=vehicleModel("heli");this.extraction.position.set(x,52,z);
  this.extraction.visible=false;this.root.add(this.extraction);
 }
 arrive(t:number,dt:number){
  if(!this.extraction||t<18)return;
  this.extraction.visible=true;
  this.extraction.position.y=5.7+(40-t)*1.94;
  this.extraction.rotation.y=.3*Math.sin(t*.24);
  this.extraction.getObjectByName("rotor")!.rotation.y+=dt*27;
 }
 note(fa:string,en:string){this.e.cb.onPopup(this.fa?fa:en,"info");}
 lighting(){
 const e=this.e,key=[this.cut,this.nv,this.torch].join("/");
 if(key!==this.lastLight){
 this.lastLight=key;
 this.hemi.intensity=this.nv?2.32:this.cut?.095:.6;
 e.sun.intensity=this.nv?.91:this.cut?.034:.32;e.scene.environmentIntensity=this.nv?.82:this.cut?.019:.15;
 for(const [m,v] of this.emissive)m.emissiveIntensity=v*(this.cut?.025:1);
 for(const l of e.scene.children)if(l instanceof T.PointLight)l.visible=!this.cut;
 if(e.scene.fog instanceof T.Fog){e.scene.fog.far=this.nv?91:this.cut?39:66;e.scene.fog.color.set(this.nv?"#194540":this.cut?"#020610":"#0b1528");}
 }
 const cv=e.renderer.domElement;
 cv.style.filter=this.nv?"grayscale(1) sepia(1) saturate(3.4) hue-rotate(78deg) contrast(1.25) brightness(1.33)":"contrast(1.05)";
 this.lamp.intensity=this.torch?139:0;
 this.lamp.position.copy(e.camera.position);this.lamp.target.position.copy(e.camera.getWorldDirection(new T.Vector3())).multiplyScalar(16).add(this.lamp.position);
 }
 action(id:string){
 const e=this.e,p=e.player;if(e.paused||!p.alive||e.phase!=="playing"||p.down>0)return;
 if(e.after.locked)return;
 if(id==="xlPower")e.xl?.power();
 if(id==="xlLoot")e.xl?.open();
 if(id==="thermal"){e.after.thermal=!e.after.thermal;this.nv=false}
 if(id==="reload"){this.scores=0;this.shots=0;}
 if(id==="torch")this.torch=!this.torch;
 if(id==="nv"){this.nv=!this.nv;e.after.thermal=false}
 if(id==="inspect"){this.inspect=1.92;e.aimUp();}
 // a lean is a peek, not a mode: it holds for a moment and then the body
 // comes back behind cover on its own (tapping the same side cancels early)
 if(id==="left"||id==="right"){const sign=id==="left"?-1:1;this.lean=sign===this.lean?0:sign;this.leanUntil=this.time+(this.lean?3.4:0);}
 if(id==="nade"){this.grenade=(this.grenade+1)%3;this.note(["نارنجک انفجاری","نارنجک دودزا","نارنجک نورزا"][this.grenade],["Frag","Smoke","Flash"][this.grenade]);}
 if(id==="prop"){this.prop=(this.prop+1)%(this.props.length+1);e.thirdPerson=this.prop!==0;this.exposed=this.time+.5;}
 if(id==="ride")this.mount();
 if(id==="order"){this.order=(this.order+1)%3;this.rally.copy(p.pos);}
 if(id==="heal"&&this.kits&&p.health<100){this.kits--;p.health=Math.min(100,p.health+55);sfx.armor();}
 if(id.startsWith("bag-")&&this.bag.includes(id.slice(4)))e.setWeapon(id.slice(4));
 }
 range(){
 const e=this.e,p=e.player,b=e.world.bounds;
 const open=e.snap(0,Math.min(b.z1-4,7));p.pos.set(open.x,open.y+.02,open.z);p.yaw=0;
 for(let j=0;j<5;j++){
 const k=kit(),x=j-2;
 for(let i=0;i<5;i++)k.part(0,0,.015*i,1.5-.3*i,.04,1.5-.3*i,i%2?"#fffbcf":"#ed4836",Math.PI/2,0,true);
 k.part(0,-1,-.15,.1,2,.1,"#354252");const t=k.mesh();
 const dst=e.snap(open.x+x*2.2,open.z-9-(2-Math.abs(x))*5);
 t.position.set(dst.x,dst.y+1.67,dst.z);t.userData.base=dst.x;
 this.root.add(t);this.targets.push(t);
 }}
 target(ox:number,oy:number,oz:number,dx:number,dy:number,dz:number,max:number){
 if(dz>=0)return;
 for(const t of this.targets){
 const u=(t.position.z-oz)/dz;
 if(u<0||u>=max)continue;
 if(Math.hypot(ox+dx*u-t.position.x,oy+dy*u-t.position.y)<.81){
 this.scores++;sfx.hitMarker(false);this.e.cb.onHitMarker(false,false);t.scale.setScalar(.33);
 this.e.fx.burst(t.position.x,t.position.y,t.position.z,["#ffee3d","#ff853b"],12,3,.06,.31,0,1,0,1);break;
 }}}
 grenadeFx(pos:T.Vector3,kind:number){
 const e=this.e;
 if(kind===2){
 e.boomFx(pos.x,pos.y,pos.z);
 for(const f of e.fighters){
 const d=f.pos.distanceTo(pos);
 if(d<16&&e.world.hasLOS(pos.x,pos.y+.18,pos.z,f.pos.x,f.pos.y+1.4,f.pos.z))f.blind=(1-d/16)*3.4;
 }
 }else{
 const mesh=new T.Group();this.root.add(mesh);mesh.position.copy(pos);
 for(let i=0;i<9;i++){
 const m=new T.Mesh(new T.IcosahedronGeometry(1.9,1),new T.MeshBasicMaterial({color:i%2?"#8f989c":"#a7b3bc",transparent:true,opacity:.71,depthWrite:false,side:T.DoubleSide}));
 m.position.set(1.9*Math.sin(4*i),.7+i*.32,1.53*Math.cos(4*i));mesh.add(m);}
 this.clouds.push({mesh,life:10});sfx.clank();}
 }
 obscured(f:Fighter,o:Fighter){
 if(this.aboard.has(o)||o.down>0||f.blind>0||this.ally(f,o))return true;
 const e=this.e;
 if(e.mode==="prop"&&(!o.isPlayer||this.hidden()))return true;
 if(e.after?.duel&&o!==e.player&&o!==e.after.duel)return true;
 if(e.mode==="blackout"&&this.cut&&f.pos.distanceToSquared(o.pos)>(o.isPlayer&&this.torch?1024:Number(f.id.slice(3))%3===0?768:199))return true;
 for(const s of this.clouds){
 const dir=o.pos.clone().sub(f.pos);
 const t=limit(s.mesh.position.clone().sub(f.pos).dot(dir)/(dir.lengthSq()||1),0,1);
 if(dir.multiplyScalar(t).add(f.pos).distanceTo(s.mesh.position)<3.85)return true;}
 return false;
 }
 hidden(){const p=this.e.player;return this.prop>0&&Math.hypot(p.vel.x,p.vel.z)<.44&&this.time>this.exposed;}
 ally(f:Fighter,o:Fighter){return f!==o&&((f.squad>=0&&o.squad===f.squad)||(f.team>=0&&f.team===o.team));}
 record(killer:Fighter){if(killer!==this.e.player&&this.history.length>2){this.killer=this.e.fighters.indexOf(killer);this.replay=1.85;}}
 movie(dt:number){
 const e=this.e,p=e.player;
 if(this.replay>0&&!p.alive){
 this.replay=Math.max(0,this.replay-dt);
 const n=(1-this.replay/1.85)*(this.history.length-1),i=Math.floor(n),a=this.history[i],b=this.history[Math.min(i+1,this.history.length-1)];
 e.camera.position.lerpVectors(a.positions[this.killer],b.positions[this.killer],n-i);e.camera.position.y+=1.62;
 const end=a.player.clone().lerp(b.player,n-i);end.y+=1.22;
 e.camera.lookAt(end);e.vm.group.visible=false;
 const k=e.fighters[this.killer];if(k.char)k.char.root.visible=false;
 if(p.char){p.char.root.visible=true;p.char.root.position.copy(end);p.char.root.position.y-=1.22;p.char.root.rotation.x=0;}
 }else if(p.alive&&e.time>=this.sampleAt&&e.phase==="playing"){
 this.sampleAt=e.time+.085;this.history.push({player:p.pos.clone(),positions:e.fighters.map(f=>f.pos.clone())});
 if(this.history.length>22)this.history.shift();}
 }
 begin(dt:number){
 const e=this.e,p=e.player;
 if(e.phase!=="playing")return;
 this.time+=dt;
 if(e.mode==="range"){
 for(const [i,t] of this.targets.entries()){t.position.x=t.userData.base+Math.sin(i*2+this.time*.89)*1.58;t.scale.setScalar(Math.min(1,t.scale.x+dt*2));}e.giveAmmo(6);
 }
 for(const f of e.fighters){if(f.blind>0)f.blind=Math.max(0,f.blind-dt);if(f.down>0)this.recover(f,dt);}
 if(this.lean!==0&&this.time>=this.leanUntil)this.lean=0;
 if(isRoyale(e.mode))this.separate(dt);
 for(const cloud of [...this.clouds]){
 cloud.life-=dt;cloud.mesh.rotation.y+=dt*.29;cloud.mesh.scale.setScalar(Math.min(1,(10-cloud.life)*2,Math.max(0,cloud.life)*.8));
 if(cloud.life<=0){disposeModel(cloud.mesh);this.clouds.splice(this.clouds.indexOf(cloud),1);}}
 if(isRoyale(e.mode)){
 this.climate(dt);
 this.swim=this.wet(p.pos)&&!this.ride&&p.pos.y<.95;
 if(!e.dropBusy){
 this.near=this.rides.find(v=>!v.driver&&v.g.position.distanceTo(p.pos)<5.25)||null;
 if(this.time>this.nextDrop&&!this.crate)this.airdrop();
 if(this.crate)this.fall(dt);
 for(const f of this.squad){const a=f.marker!;a.visible=f.alive&&!f.landing;a.position.copy(f.pos);a.position.y+=2.5;a.rotation.y+=dt*2;}
 }
 }}
 view(dt:number,reload:number){
 const e=this.e,p=e.player,cam=e.camera,v=e.vm.group;
 this.inspect=Math.max(0,this.inspect-dt);this.draw=Math.max(0,this.draw-dt);this.slash=Math.max(0,this.slash-dt);
 if(e.scopeT>.1||reload>0)this.inspect=0;
 const look=Math.sin(Math.PI*this.inspect/1.92),swing=Math.sin(Math.PI*this.slash/.36),r=Math.sin(Math.PI*reload);
 v.rotation.set(-.46*r-.26*look+this.draw*1.8,.66*look+.29*r-1.25*swing,-.52*r+.34*look+this.draw*.97-.87*swing);
 v.position.x-=.22*look+.18*swing;v.position.y+=.11*look-.09*r-this.draw*.77;v.position.z+=look*.064-.23*swing;
 this.tilt+=(this.lean-this.tilt)*Math.min(1,dt*12);
 if(!e.dropBusy&&p.alive&&!this.ride&&Math.abs(this.tilt)>.01){
 const x=cam.position.x+Math.cos(p.yaw)*this.tilt*.46,z=cam.position.z-Math.sin(p.yaw)*this.tilt*.46;
 if(e.world.isFree(x,cam.position.y-.2,z,.19,.41)){
 cam.position.x=x;cam.position.z=z;cam.rotateZ(-this.tilt*.145);}}
 const hand=v.getObjectByName("reload-hand");
 if(hand){hand.position.set(.02+.07*r,-.29-.15*r,-.4+.19*r);hand.rotation.x=.08-r*.61;}
 if(this.swim){
 if(!e.thirdPerson)cam.position.y=1.48+Math.sin(this.time*5)*.1;
 v.position.y-=.12;v.rotation.z+=.11*Math.sin(this.time*5);
 if(p.char){p.char.body.rotation.x=-1.03;p.char.body.position.y=.54;p.char.armL.rotation.x=Math.sin(this.time*6)*1.8;p.char.armR.rotation.x=-p.char.armL.rotation.x;}
 }
 if(p.down){v.visible=false;cam.position.copy(p.pos);cam.position.y+=.61;cam.rotateZ(.24);}
 if(this.ride&&p.char){
 const bike=this.ride.kind==="bike";
 p.char.root.visible=bike;
 if(bike){p.char.gunPivot.visible=false;p.char.root.position.y+=.99;p.char.body.rotation.x=-.27;p.char.legR.rotation.x=p.char.legL.rotation.x=1.19;p.char.armL.rotation.x=p.char.armR.rotation.x=1.32;}
 }
 for(const [i,obj] of this.props.entries()){obj.visible=p.alive&&this.prop===i+1;obj.position.copy(p.pos);if(obj.visible&&p.char)p.char.root.visible=false;}
 if(this.intro){
 const g=this.intro;if(e.countdown>.55){
 g.position.set(7-e.countdown*4,10+e.countdown*1.8,1);g.rotation.y=-Math.PI/2;
 g.getObjectByName("rotor")!.rotation.y+=dt*24;
 cam.position.set(g.position.x+8,g.position.y+3,11);cam.lookAt(g.position);v.visible=false;
 }else{disposeModel(g);this.intro=undefined;}}
 if(this.intro&&e.mode==="blackout"){e.sun.intensity=1.6;this.hemi.intensity=1.8;this.lastLight="intro";}
 else if(e.mode==="blackout")this.lighting();
 this.movie(dt);
 }
 dispose(){disposeModel(this.root);}

 wet(p:T.Vector3){if(this.e.xl)return water(p,this.e.xl.high);return Math.abs(p.x+129)<33&&Math.abs(p.z-40)<25||Math.abs(p.x)<345&&Math.abs(p.z-229)<21&&![-238,-82,0,82,238].some(x=>Math.abs(p.x-x)<5);}
 vehicle(kind:VehicleKind,x:number,z:number){
 const g=vehicleModel(kind);g.position.set(x,.06,z);this.root.add(g);
 this.rides.push({kind,g,driver:null,speed:0});}
 landed(){
 const e=this.e,p=e.player.pos;
 for(const [i,k] of ((e.xl?["car","bike"]:["car","bike","heli","tank","armored"]) as VehicleKind[]).entries()){
 const a=e.player.yaw+(i-2)*.82+Math.PI;
 const q=e.snap(p.x-17*Math.sin(a),p.z-17*Math.cos(a));
 if(this.rides.every(v=>v.g.position.distanceTo(q as T.Vector3)>3)&&!this.wet(q as T.Vector3))this.vehicle(k,q.x,q.z);
 }
 }
 mount(){
 const e=this.e,f=e.player;
 if(this.ride){
 const ride=this.ride;
 if(e.xl){for(const [i,m] of Array.from(this.aboard).entries()){
   const q=e.snap(f.pos.x-(i+1)*2,f.pos.z+4)
   if(m.alive){m.pos.set(q.x,q.y+.12,q.z);m.vel.set(0,0,0)}
 }this.aboard.clear()}
 sfx.engineStop();
 const q=e.snap(f.pos.x+2*Math.cos(f.yaw),f.pos.z-2*Math.sin(f.yaw));
 ride.driver=null;ride.speed=0;this.ride=null;if(ride.kind!=="boat")ride.g.position.set(ride.g.position.x,.04,ride.g.position.z);
 f.pos.set(q.x,q.y+.04,q.z);f.vel.set(0,0,0);f.protectUntil=e.time+.5;
 }else if(this.near&&!this.near.driver&&!e.dropBusy){
 this.ride=this.near;this.ride.driver=f;
 if(e.xl&&this.order===0)for(const m of this.squad)if(m.alive&&!m.down&&!m.landing&&m.pos.distanceTo(f.pos)<23&&this.aboard.size<(this.ride.kind==="bike"?1:3))this.aboard.add(m);
 f.pos.copy(this.ride.g.position);e.aimUp();e.fireUp();e.danceT=-1;
 this.note("با جوی‌استیک حرکت کن و با کشیدن صفحه بپیچ","Steer with the stick or drag to turn");}
 }
 /** keep bodies out of each other: bots used to walk into the same square */
 separate(dt:number){
 const e=this.e,list=e.fighters,minR=.82,k=Math.min(1,dt*9);
 for(let i=0;i<list.length;i++){
  const a=list[i];
  if(!a.alive||a.landing||a.down>0)continue;
  if(a.isPlayer&&this.ride)continue;
  for(let j=i+1;j<list.length;j++){
   const b=list[j];
   if(!b.alive||b.landing||b.down>0)continue;
   if(b.isPlayer&&this.ride)continue;
   let dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z;
   let d=Math.hypot(dx,dz);
   if(d>minR)continue;
   if(d<.001){const an=(i*7+j*13)*.7;dx=Math.cos(an)*.01;dz=Math.sin(an)*.01;d=.01;}
   const push=(minR-d),nx=dx/d,nz=dz/d;
   /* the player leans back against the shove instead of being teleported */
   const wa=a.isPlayer?.18:1,wb=b.isPlayer?.18:1,w=wa+wb;
   const ax=a.pos.x-nx*push*(wa/w)*k,az=a.pos.z-nz*push*(wa/w)*k;
   const bx=b.pos.x+nx*push*(wb/w)*k,bz=b.pos.z+nz*push*(wb/w)*k;
   if(!a.isPlayer||e.world.isFree(ax,a.pos.y+.3,az,.34,.5)){a.pos.x=ax;a.pos.z=az;}
   if(!b.isPlayer||e.world.isFree(bx,b.pos.y+.3,bz,.34,.5)){b.pos.x=bx;b.pos.z=bz;}
  }
 }
 }

 drive(dt:number){
 const v=this.ride;if(!v)return;
 const e=this.e,p=e.player,cam=e.camera,pad=e.drivePad;
 const steer=limit(e.joy.x+e.keys.r-e.keys.l+(pad.right?1:0)-(pad.left?1:0),-1,1);
 const acc=limit(e.joy.y+e.keys.f-e.keys.b+(pad.gas?1:0)-(pad.brake?1:0),-1,1);
 sfx.engine(v.kind);
 const flying=v.kind==="heli",bike=v.kind==="bike";
 p.yaw-=dt*steer*(bike?2.52:1.86);
 const x=Math.sin(p.yaw),z=Math.cos(p.yaw);
 v.speed+=(acc*(flying?34:bike?29:v.kind==="boat"?27:v.kind==="tank"?14:21)*(e.xl?1.44:1)-v.speed)*Math.min(1,dt*4);
 const edge=e.xl?1196:396
 const nx=limit(p.pos.x-x*v.speed*dt,-edge,edge),nz=limit(p.pos.z-z*v.speed*dt,-edge,edge);
 if(flying){
 const h=e.world.standY(nx,nz,.8,65);p.pos.y+=limit(((e.xl?54:15)+(isFinite(h)?h:0))-p.pos.y,-dt*8,dt*15);
 v.g.getObjectByName("rotor")!.rotation.y+=dt*30;
 }else p.pos.y=.05;
 const valid=(cx:number,cz:number)=>e.world.isFree(cx,p.pos.y+.35,cz,bike?.45:1.05,1.6)&&(flying||(v.kind==="boat")===this.wet(new T.Vector3(cx,0,cz)))
 if(valid(nx,nz)&&(!e.xl||valid((nx+p.pos.x)*.5,(nz+p.pos.z)*.5))){
 p.pos.x=nx;p.pos.z=nz;
 }else v.speed=0;
 p.vel.set(0,0,0);
 v.g.position.copy(p.pos);v.g.rotation.set(flying?-.08*acc:0,p.yaw,steer*(bike?-.19:-.06),"YXZ");
 sfx.engineLevel(v.kind,Math.min(1,Math.abs(v.speed)/(flying?34:v.kind==="bike"?29:22)),acc);
 const rise=limit(4-p.pitch*4,2,9),back=flying?13:bike?5:7;
 cam.position.set(p.pos.x+x*back,p.pos.y+rise,p.pos.z+z*back);
 cam.lookAt(p.pos.x-x*4,p.pos.y+.65,p.pos.z-z*4);
 e.vm.group.visible=false;
 }
 botPath(f:Fighter,wx:number,wz:number,speed:number,dt:number){
 const e=this.e,ai=f.ai!;
 const victim=ai.target;
 if(f.health<50&&victim&&e.time-f.lastHurt<3){
 if(!f.cover||f.cover.t<e.time){
 const a=Math.atan2(f.pos.z-victim.pos.z,f.pos.x-victim.pos.x);
 for(let i=0;i<8;i++){
 const r=a+(i%2?1:-1)*i*.32,x=f.pos.x+6*Math.cos(r),z=f.pos.z+6*Math.sin(r);
 if(e.world.isFree(x,.05,z,.4,1.85)&&!e.world.hasLOS(victim.pos.x,victim.pos.y+1.5,victim.pos.z,x,1,z)){
 f.cover={x,z,t:e.time+2.2};break;}} if(!f.cover||f.cover.t<e.time)f.cover={x:f.pos.x+4*Math.cos(a),z:f.pos.z+4*Math.sin(a),t:e.time+1.5};}
 const dx=f.cover.x-f.pos.x,dz=f.cover.z-f.pos.z,d=Math.hypot(dx,dz)||1;
 wx=dx/d;wz=dz/d;speed=6.5;
 }
 if(isRoyale(e.mode)){
 if(this.size>1){
 const members=e.fighters.slice(f.squad*this.size,(f.squad+1)*this.size);
 const fallen=members.find(x=>x.alive&&x.down>0);
 const tag=f.squad===0?e.after.sites.find(v=>v.owner===e.player):undefined;
 const lead=members.find(x=>x.alive&&!x.down&&!x.landing&&(!x.isPlayer||!e.dropBusy));
 const ft=f.squad===0;
 const dest=tag?.mesh.position||fallen?.pos||(ft&&this.order===1?this.rally:ft&&this.order===2?null:lead!==f?lead?.pos:null);
 if(dest){
 const dx=dest.x-f.pos.x,dz=dest.z-f.pos.z,d=Math.hypot(dx,dz)||.01;
 if(tag||fallen||d>15||!victim&&d>6){
 wx=dx/d;wz=dz/d;speed=d<(fallen||tag?1.7:4)?0:7.85;
 }else if(!victim)speed=0;
 }}
 let v=f.car;
 if(v&&(!f.alive||victim||Math.hypot(f.pos.x,f.pos.z)<18||this.wet(f.pos))){v.driver=null;f.car=null;v=null;}
 if(!v&&!victim&&!f.down&&speed>0&&f.squad!==0){
 const close=this.rides.find(o=>o.kind!=="heli"&&o.kind!=="boat"&&!o.driver&&o.g.position.distanceToSquared(f.pos)<9);
 if(!close&&f.health>54&&Math.hypot(f.pos.x,f.pos.z)>54){
  const available=this.rides.find(o=>o.kind!=="heli"&&o.kind!=="boat"&&!o.driver&&o.g.position.distanceToSquared(f.pos)<484);
  if(available){const d=f.pos.distanceTo(available.g.position)||1;wx=(available.g.position.x-f.pos.x)/d;wz=(available.g.position.z-f.pos.z)/d;}
 }
 if(close){v=close;f.car=v;v.driver=f;}}
 if(v){speed*=2.4;v.g.position.copy(f.pos);v.g.rotation.y=Math.atan2(-wx,-wz);v.speed=speed;}
 if(this.wet(f.pos))speed*=e.xl?.76:.57;
 }
 if((e.mode==="melee"||f.spent||e.mode==="gungame"&&f.kills>=LADDER.length-1)&&victim){
 const d=Math.max(.1,victim.pos.distanceTo(f.pos));wx=(victim.pos.x-f.pos.x)/d;wz=(victim.pos.z-f.pos.z)/d;speed=8;
 if(d<2.45&&ai.cd<=dt&&e.world.hasLOS(f.pos.x,f.pos.y+1,f.pos.z,victim.pos.x,victim.pos.y+1,victim.pos.z)){e.damage(victim,f,108,false);ai.cd=.65;}}
 return [wx,wz,speed];
 }
 knock(f:Fighter,killer:Fighter){
 const e=this.e;
 if(!isRoyale(e.mode)||this.size===1||killer===f||f.down||!e.fighters.some(x=>this.ally(x,f)&&x.alive&&!x.down&&!x.landing))return false;
 f.down=16;f.health=1;f.downBy=killer;f.vel.set(0,0,0);f.revive=0;
 if(f.car){f.car.driver=null;f.car=null;}
 if(f.isPlayer){if(this.ride)this.mount();this.note("زمین خوردی • منتظر هم‌تیمی بمان","DOWN • WAIT FOR YOUR SQUAD");}
 return true;
 }
 recover(f:Fighter,dt:number){
 const e=this.e;f.down-=dt;
 const friends=e.fighters.filter(x=>x.alive&&this.ally(f,x)&&!x.down&&!x.landing);
 const helping=f.squad===0&&!f.isPlayer?e.after.revive===f:friends.some(x=>x.pos.distanceTo(f.pos)<3.3&&e.world.hasLOS(f.pos.x,f.pos.y+.7,f.pos.z,x.pos.x,x.pos.y+1,x.pos.z));
 f.revive=helping?f.revive+dt:0;
 if(f.revive>=2.25){
 if(e.after.revive===f)e.after.release();
 f.health=62;f.down=0;f.protectUntil=e.time+2.2;f.revive=0;
 if(f.squad===0)this.note("احیا شد • "+f.name,"REVIVED • "+f.name);
 }else if(!friends.length||f.down<=0){if(e.after.revive===f)e.after.release();e.kill(f,f.downBy||f,false);f.down=0;}
 }
 airdrop(){
 const e=this.e,p=e.player;
 const q=e.xl?e.snap(e.xl.center.x+(p.pos.x-e.xl.center.x)*.69+Math.min(96,e.zoneR*.2),e.xl.center.z+(p.pos.z-e.xl.center.z)*.65):e.snap(limit(p.pos.x*.6+15,-e.zoneR*.57,e.zoneR*.57),limit(p.pos.z*.7-18,-e.zoneR*.57,e.zoneR*.57));
 const g=new T.Group(),b=kit();
 b.part(0,.8,0,2,1.6,2,"#b82a28");b.part(0,1.65,0,2.06,.27,2.06,"#2691dd");
 for(const x of [-.7,.7])b.part(x,.9,0,.17,1.9,2.11,"#242734");
 g.add(b.mesh());
 for(let i=0;i<10;i++)g.add(new T.Mesh(new T.IcosahedronGeometry(1.4,1),new T.MeshBasicMaterial({color:"#ff283a",transparent:true,opacity:.65,depthWrite:false})));
 g.position.set(q.x,52,q.z);this.root.add(g);this.crate=g;this.note("تدارکات • دود قرمز را دنبال کن","AIRDROP • FOLLOW THE RED SMOKE");
 }
 fall(dt:number){
 const g=this.crate!,p=this.e.player;
 g.position.y=Math.max(0,g.position.y-6*dt);
 for(let i=1;i<=10;i++){
 const m=g.children[i] as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>,t=(this.time*.22+i*.1)%1;
 m.position.set(.4*Math.sin(i+this.time)+2*t,1.8+t*16,.6*Math.cos(i+this.time));m.scale.setScalar(.51+1.48*t);m.material.opacity=.77*(1-t);}
 if(!p.down&&g.position.distanceTo(p.pos)<3.45){
 this.loot(Math.random()<.5?"drake":"tundra");this.kits+=2;p.armor=100;sfx.armor();disposeModel(g);this.crate=null;this.nextDrop=this.time+54;
 }}
 loot(id:string){
 if(!this.bag.includes(id)){if(this.bag.length>=7)this.bag.splice(2,1);this.bag.push(id);}
 this.e.setWeapon(id);this.e.giveAmmo(getWeapon(id).reserve);}
 climate(dt:number){
 const e=this.e,r=this.rain!;const t=this.time;
 const on=e.mode==="lastsignal"?t>32:e.xl?t>83&&t<109||t>249&&t<286:t>43&&t<109||t>165&&t<214;
 if(this.storm!==on){
 this.storm=on;r.visible=on;e.sun.intensity=this.originalSun*(on?.32:1);e.sky.group.visible=!on;
 e.scene.background=new T.Color(on?"#718897":e.cfg.map.sky[1]);
 e.scene.fog=on?new T.Fog("#718897",16,138):new T.Fog(e.cfg.map.fog,e.cfg.map.fogNear,e.cfg.map.fogFar);
 this.note(on?"توفان • دید محدود شد":"هوا صاف شد",on?"STORM • LIMITED VISIBILITY":"CLEAR SKIES");}
 if(!on)return;
 r.position.copy(e.player.pos);const a=r.geometry.attributes.position;
 for(let i=0;i<a.count;i++){const y=a.getY(i)-dt*23;a.setY(i,y< -2?19:y);}
 a.needsUpdate=true;
 }
}
function makeRain(count:number){
 const pts=new Float32Array(count*3);
 for(let i=0;i<pts.length;i++)pts[i]=i%3===1?Math.random()*19:Math.random()*38-19;
 const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pts,3));
 return new T.Points(g,new T.PointsMaterial({color:"#c3e5ff",size:.088,opacity:.65,transparent:true,depthWrite:false}));
}
