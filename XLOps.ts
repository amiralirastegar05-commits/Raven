import * as T from "three"
import type {Engine,Fighter} from "./engine"
import {dist, type Point, sites, routes, plan, projection, shuffle, FLIGHT, clamp, water, nearest} from "./Caspian"
import {kit,disposeModel} from "./StormModels"
import {sfx} from "./audio"
import {getSave} from "./storage"
type Ring=Point&{r:number,at:number,end:number}
type Cache={model:T.Mesh,p:Point,gold:boolean,loot:boolean}
export class XLOps {
 route=routes[plan()]
 role=Math.trunc(clamp(Number(getSave().storm.xlRole)||0,0,3))
 routeClock=0
 center={x:0,z:0};rings:Ring[]=[];phase=0;remaining=0;moving=false
 high=false;nextTide=105;nextSkill=0;haste=0;scan=0
 waypoint:Point|null=null;spots:Cache[]=[];near:Cache|null=null
 picked=0;railReward=false;lastTide=0
 touchdown:Point|null=null;boostUntil=0
 constructor(public e:Engine){shuffle()}
 get next(){return this.rings[this.phase]||this.rings[this.rings.length-1]}
 get time(){return this.e.cfg.duration-this.e.timeLeft}
 init(){
  const e=this.e
  const ends=sites.filter(x=>Math.hypot(x.x,x.z)<1030)
  const p=ends[Math.floor(Math.random()*ends.length)]
  const finish=e.snap(p.x+Math.random()*65-32,p.z+Math.random()*65-32)
  let prev={x:0,z:0,r:1699,at:0,end:0}
  this.rings=[[1050,76,166],[650,192,261],[340,285,340],[154,356,395],[55,406,433],[13,444,458],[0,466,473]].map(([r,at,end])=>{
   const t=1-r/1699
   const aim={x:finish.x*t,z:finish.z*t}
   const x=r>54?aim.x+(Math.random()-.5)*r*.13:finish.x,z=r>54?aim.z+(Math.random()-.5)*r*.13:finish.z
   const cap=Math.min(1,(prev.r-r)/Math.max(.1,dist({x,z},prev)))
   const q={x:prev.x+(x-prev.x)*cap,z:prev.z+(z-prev.z)*cap,r,at,end}
   prev=q;return q
  })
  e.zoneR=1699
  this.remaining=this.rings[0].at
  const f=e.field
  f.pin=null
  const mark=getSave().storm.xlDrop
  if(mark&&Number.isFinite(mark.x)&&Number.isFinite(mark.z)){
   const q=e.snap(clamp(mark.x,-1170,1170),clamp(mark.z,-1170,1170));f.pin={x:q.x,z:q.z}
  }
  f.nextDrop=56
  for(const [index,s] of sites.entries()){
    for(let i=0;i<2;i++){
      const v=e.snap(s.x+(i===0?-16:32),s.z+(i===0?13:-25))
      if(index!==12)f.vehicle(i===0?(index%2?"car":"bike"):index%3===0?"heli":index%3===1?"armored":"tank",v.x,v.z)
    }
    for(let i=0;i<(s.loot>=4?3:2);i++){
      const v=e.snap(s.x+(i===0?7:i===1?42:-34),s.z+(i===0?-5:i===1?26:39))
      this.cache(v,s.loot===5||i===0,false)
    }
  }
  for(const [x,z] of [[-60,269],[-59,402],[-297,290],[239,401],[443,573],[530,555],[658,810],[933,702],[133,840],[-35,900],[-54,716],[-194,929],[-130,526],[-104,15],[3,-176],[35,-641],[708,584],[832,638],[-524,739],[-611,888]]){
    const q={x,z};if(water(q,true))f.vehicle("boat",x,z)
  }
 }
 cache(p:Point,gold:boolean,loot:boolean){
  const k=kit(),c=loot?"#5effdb":gold?"#ffbb34":"#6bb9ed",y=("y" in p&&typeof p.y==="number")?Math.max(.02,p.y):.02
  k.part(0,.47,0,1.9,.87,1.26,"#273c51")
  k.part(0,.96,0,2,.22,1.35,c)
  for(const side of [-.65,.65]){k.part(side,.57,0,.2,1.14,1.41,"#202632");k.part(side,1.17,0,.14,.08,1.28,c)}
  k.part(0,.59,0,.37,.45,1.31,c)
  k.part(0,2.4,0,.62,.62,.62,c,0,Math.PI/4)
  const model=k.mesh();model.position.set(p.x,y,p.z);this.e.field.root.add(model)
  this.spots.push({model,p:{x:p.x,z:p.z},gold,loot})
 }
 dead(f:Fighter){
   if(this.e.after.duel||f.landing)return
   this.cache(f.pos,false,true)
 }
 open(){
   const q=this.near,e=this.e,p=e.player
   if(!q||!e.canAct||p.pos.distanceTo(q.model.position)>4.8)return
   e.giveAmmo(q.gold?18:10);p.armor=Math.min(100,p.armor+(q.gold?70:35))
   e.field.kits=Math.min(8,e.field.kits+1)
   if(q.gold){
    const id=Math.random()<.5?"tundra":"drake";e.field.loot(id)
   }
   e.field.note(q.gold?"صندوق طلایی • اسنایپر، زره و درمان":"مهمات، زره و درمان","SUPPLIES + ARMOR + KIT")
   sfx.armor();this.picked++;disposeModel(q.model);this.spots.splice(this.spots.indexOf(q),1);this.near=null
 }
 power(){
  const e=this.e,f=e.field,p=e.player,t=this.time
  if(!e.canAct||this.nextSkill>t||e.after.duel)return
  const allies=[p,...f.squad].filter(a=>a.alive&&!a.down&&p.pos.distanceTo(a.pos)<=26)
  if(this.role===0){for(const x of allies)x.health=Math.min(x.health+65,100);f.note("درمان گروهی","FIELD MEDIC")}
  if(this.role===1){this.scan=t+12;f.note("رادار • دشمنان تا ۱۸۰ متر","SCAN • 180 m")}
  if(this.role===2){this.haste=t+10;f.note("دویدن سریع • ۱۰ ثانیه","SPRINT • 10 s")}
  if(this.role===3){for(const x of allies)x.armor=Math.min(x.armor+48,100);f.note("زره گروهی","ARMOR BOOST")}
  sfx.armor();this.nextSkill=t+48
 }
 pickBotDrop(idx:number,squad:number,size:number){
   const site=sites[(squad*5+routes.indexOf(this.route)+3)%sites.length]
   const angle=squad*2.39+idx*.06,rad=(18+(squad%4)*19)
   const q=this.e.snap(site.x+Math.cos(angle)*rad+(idx%size)*5.5,site.z+Math.sin(angle)*rad+(idx%size)*3)
   return {...q,delay:projection(q,this.route).u*FLIGHT,flight:0,start:null}
 }
 tick(){
  const e=this.e,t=this.time,p=e.player,f=e.field
  if(this.phase<this.rings.length-1&&t>=this.next.end){this.phase++;this.moving=false}
  const a=this.rings[this.phase-1]||{x:0,z:0,r:1699},q=this.next
  this.remaining=Math.max(0,(t<q.at?q.at:q.end)-t)
  const k=clamp((t-q.at)/(q.end-q.at),0,1)
  this.center.x=a.x+(q.x-a.x)*k;this.center.z=a.z+(q.z-a.z)*k
  e.zoneR=a.r+(q.r-a.r)*k
  if(!this.moving&&t>=q.at){this.moving=true;sfx.tick();f.note("حلقهٔ "+(this.phase+1)+" در حال جمع شدن","ZONE "+(this.phase+1)+" CLOSING")}
  if(t>this.nextTide-15&&this.nextTide!==this.lastTide){this.lastTide=this.nextTide;f.note(this.high?"پل دژ تا ۱۵ ثانیهٔ دیگر باز می‌شود":"مد تا ۱۵ ثانیهٔ دیگر • پل دژ بسته می‌شود",this.high?"CAUSEWAY OPENS IN 15s":"HIGH TIDE IN 15s")}
  if(t>=this.nextTide){
   this.high=!this.high;this.nextTide=t+(this.high?63:86)
   const bridge=e.built.group.getObjectByName("xl-crossing");if(bridge)bridge.visible=!this.high
   f.note(this.high?"پل زیر آب رفت • از قایق استفاده کن":"پل دژ باز شد",this.high?"CAUSEWAY FLOODED":"CAUSEWAY OPEN")
   if(f.ride&&f.ride.kind!=="heli"&&(f.ride.kind==="boat")!==water(p.pos,this.high))f.mount()
  }
  if(e.dropBusy)return
  if(e.after.riding&&!this.railReward){this.railReward=true;f.kits++;p.armor=100;e.giveAmmo(14);f.note("پاداش محمولهٔ قطار","TRAIN SUPPLIES")}
  this.near=null
  for(const obj of this.spots){
   const d=p.pos.distanceToSquared(obj.model.position)
   if(d<18&&e.canAct)this.near=obj
  }
  if(this.waypoint&&dist(p.pos,this.waypoint)<8){this.waypoint=null;f.note("به نشان رسیدی","WAYPOINT REACHED")}
  if(f.crate&&dist(f.crate.position,this.center)>e.zoneR+55){disposeModel(f.crate);f.crate=null;f.nextDrop=t+10}
 }
 cull(){
  const {scene,camera,field,built}=this.e
  const p=camera.position,max=scene.fog instanceof T.Fog?scene.fog.far:1300
  for(const m of built.group.children)if(m instanceof T.InstancedMesh&&m.boundingSphere){
   const s=m.boundingSphere
   m.visible=s.center.distanceToSquared(p)<(max+s.radius+12)**2
  }
  const cap= Math.min(max+24,560)**2
  for(const v of field.rides)v.g.visible=v.g.position.distanceToSquared(p)<cap
  for(const obj of this.spots)obj.model.visible=obj.model.position.distanceToSquared(p)<cap
 }
 get location(){const p=this.e.player.pos,a=nearest(p);return dist(p,a)<164?(this.e.field.fa?a.fa:a.en):""}
 get destination(){
   const p=this.e.player.pos
   if(this.waypoint)return this.waypoint
   const q=this.next,d=dist(p,q)
   return d>Math.max(q.r-15,0)?q:null
 }
}

