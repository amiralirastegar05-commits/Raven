import {Character} from "./character";
import * as THREE from "three";
import type { SkinDef } from "./skins";

export interface Landing {
  x:number; y:number; z:number;
  delay:number; flight:number; start:THREE.Vector3|null;
}
type Unit={down:number;car:unknown;skin:SkinDef; pos:THREE.Vector3; vel:THREE.Vector3; alive:boolean; yaw:number; isPlayer:boolean; landing:Landing|null; char:unknown};

/** All distant operators share a single draw call. Visible canopies share a second one.
 * Positions come from the same fighters used for damage, navigation and the results. */
export class Crowd {
  private parts=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),6800);
  private chutes=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,5,0,Math.PI*2,0,1.46),new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),100);
  private at=new THREE.Object3D();
  private color=new THREE.Color();
  // Display copies are independent of Fighter, aiming and physics. Only the
  // nearest operators get articulated meshes. The remainder stay instanced.
  private close=new Map<Unit,Character>()
  private last=0
  private scene:THREE.Scene
  constructor(scene:THREE.Scene){
    this.scene=scene;
    for(const mesh of [this.parts,this.chutes]){
      mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0,this.color);scene.add(mesh);
    }
  }
  draw(units:Unit[],eye:THREE.Vector3,t:number,low:boolean){
    const dt=Math.max(.001,Math.min(.08,t-this.last))
    this.last=t
    const radius=low?20:37,cap=low?3:6
    const near=units.filter(a=>a.alive&&!a.down&&!a.car&&!a.isPlayer&&!a.char&&!a.landing&&a.pos.distanceToSquared(eye)<radius*radius)
    if(near.length>cap)near.sort((a,b)=>a.pos.distanceToSquared(eye)-b.pos.distanceToSquared(eye))
    const pool=near.slice(0,cap)
    for(const [actor,body] of this.close)if(!pool.includes(actor)||body.skin!==actor.skin){
      body.dispose();this.close.delete(actor)
    }
    const add=pool.find(a=>!this.close.has(a))
    if(add){
      const body=new Character(add.skin,"",false,add.skin.gun||["atlas","awm","lynx","falcon","tundra","nova","surge","harrier","ghost","titan"][add.skin.id.charCodeAt(1)%10])
      body.tag.visible=false
      this.scene.add(body.root);this.close.set(add,body)
    }
    for(const [actor,body] of this.close){
      body.root.position.copy(actor.pos);body.root.rotation.y=actor.yaw
      const speed=Math.hypot(actor.vel.x,actor.vel.z)
      body.update(dt,{speed,onGround:true,pitch:0,dir:1,dead:false,time:t})
    }
    const ob=this.at,parts=this.parts,caps=this.chutes;
    let n=0,k=0;
    for(const f of units){
      if(this.close.has(f)||!f.alive||f.isPlayer||f.char||f.landing&&!f.landing.start)continue;
      const d=f.pos.distanceToSquared(eye);
      if(!f.landing && d>(low?260*260:315*315))continue;
      const s=f.skin,u=f.pos,c=Math.cos(f.yaw),a=Math.sin(f.yaw);
      const limb=(x:number,y:number,z:number,w:number,h:number,l:number,color:string,rx=0)=>{
        ob.position.set(u.x+x*c+z*a,u.y+y,u.z-x*a+z*c);
        ob.scale.set(w,h,l);ob.rotation.set(rx,f.yaw,0,"YXZ");ob.updateMatrix();
        parts.setMatrixAt(n,ob.matrix);parts.setColorAt(n++,this.color.set(color));
      };
      if(f.down){
        limb(0,.29,0,.58,.42,1.14,s.shirt);
        limb(0,.34,-.69,.5,.48,.53,s.skin);
        limb(0,.52,-.69,.58,.19,.59,s.gearColor);
        for(const a of [-1,1])limb(.13*a,.19,.74,.21,.26,.58,s.pants);
        continue;
      }
      if(f.car)continue;
      /* three levels of detail. Dropping out of the plane puts every pilot in
         one tight cluster right next to the camera, and building ~30 boxes for
         each of them was the hitch that made the fall look like a slideshow. */
      const near=d<(low?44*44:92*92), fine=d<(low?20*20:44*44);
      if(d>(low?78*78:230*230)){
        limb(0,1.05,0,.5,1.72,.42,s.shirt);
        limb(0,1.76,0,.44,.46,.42,s.skin);
        if(f.landing&&f.pos.y-f.landing.y<57){
          ob.position.set(u.x,u.y+4.2,u.z);ob.scale.set(2.85,1.21,1.85);
          ob.rotation.set(0,f.yaw,.06*Math.sin(u.x+t));ob.updateMatrix();
          caps.setMatrixAt(k,ob.matrix);caps.setColorAt(k++,this.color.set(s.accent));
        }
        continue;
      }
      const stride=Math.min(1,Math.hypot(f.vel.x,f.vel.z)/4)*Math.sin(t*10+u.x*.1)*.46;
      limb(0,1.04,0,s.build==="female"?.448:.56,.73,.34,s.shirt);limb(0,1.64,0,.54,.55,.53,s.skin);
      limb(0,1.88,.02,.59,.22,.59,s.gear.length?s.gearColor:s.hair);
      for(const sign of [-1,1]){
        limb(.146*sign,.38,sign*stride*.32,.25,.71,.27,s.pants,sign*stride);
        limb(.34*sign,1.27,-.19,.225,.242,.63,s.shirt);
      }
      limb(0,1.29,-.78,.105,.13,1.05,"#14212b");
      if(near&&!low){
        const gear=s.gear;
        if(gear.includes("cape"))limb(0,1.01,.31,.674,1.17,.075,s.gearColor,-.27);
        if(gear.includes("backpack"))limb(0,1.13,.345,.48,.635,.21,s.gearColor);
        if(gear.includes("antenna"))limb(-.24,2.1,0,.045,.41,.054,s.accent);
        if(gear.includes("astro"))limb(0,1.716,-.203,.655,.52,.33,s.faceColor);
        if(gear.includes("tricorn")||gear.includes("cap"))limb(0,1.88,-.196,.722,.067,.65,s.gearColor);
        if(gear.includes("crown")||s.id==="plume")for(let j=-1;j<2;j++)limb(j*.223,2.011,0,.079,.236,.3,s.gearColor);
        for(const a of [-1,1]){
         if(s.hairStyle==="long"||s.hairStyle==="hood")limb(a*.262,1.49,.14,.12,.65,.424,s.hair);
         if(gear.includes("kabuto")||["arvand","agate","serac"].includes(s.id))limb(a*.34,1.985,0,.12,.412,.18,s.accent,.39);
         if(s.id==="arvand"||s.id==="thicket")limb(a*.424,1.43,.186,.34,.261,.46,s.gearColor,.36);
         if(s.face==="mask"||s.face==="robot")limb(a*.111,1.528,-.26,.224,.181,.14,s.gearColor);
        }
        if(s.id==="thicket")for(let i=-2;i<3;i++)limb(.144*i,1.95,.067,.164,.25-.041*Math.abs(i),.582,s.gearColor,i*.123);

        limb(0,1.67,-.28,.41,.083,.045,"#132238");
        limb(0,.84,0,.61,.115,.381,"#25313b");
        limb(0,1.15,.19,.41,.48,.22,"#243343");
        limb(0,1.37,-.61,.086,.041,.32,s.accent);
        limb(0,1.29,-1.363,.062,.062,.36,"#25323c")
        limb(0,1.17,-.625,.084,.162,.09,s.gearColor)
        if(s.id==="forge")limb(0,1.65,-.298,.335,.106,.035,"#ff8629")
        if(s.id==="nautilus")limb(0,1.629,-.315,.443,.45,.152,"#ad7331")
        if(s.id==="lilac")limb(-.132,1.652,-.326,.17,.174,.059,s.accent)
        if(s.id==="plume"||s.id==="arvand")limb(0,2.095,0,.132,.295,.67,s.id==="arvand"?"#177871":"#ca2a39",.044)
        if(s.id==="darya")for(const sign of [-1,1])limb(sign*.289,1.567,.209,.176,.52,.33,s.hair)
        if(s.id==="serac"||s.id==="agate"||s.id==="flamewing")for(const sign of [-1,1])limb(sign*.329,1.945,.181,.115,.319,.195,s.accent,-.46)
      }
      if(fine){
        for(const sign of [-1,1]){
          limb(sign*.349,1.32,-.067,.235,.21,.28,s.gearColor);
          limb(sign*.341,1.31,-.417,.23,.08,.053,s.accent);
          limb(sign*.14,.16,-.031,.268,.22,.37,s.shoes);
        }
        limb(0,1.66,-.315,.32,.036,.035,s.accent);
        limb(0,1.27,-1.3,.138,.144,.29,"#374551");
      }
      if(f.landing && f.pos.y-f.landing.y<57) {
        ob.position.set(u.x,u.y+4.2,u.z);ob.scale.set(2.85,1.21,1.85);
        ob.rotation.set(0,f.yaw,.06*Math.sin(u.x+t));ob.updateMatrix();
        caps.setMatrixAt(k,ob.matrix);caps.setColorAt(k++,this.color.set(s.accent));
        for(const sign of [-1,1])limb(0,3,sign*.84,.056,3,.06,"#dce8ef",sign*.6);
      }
    }
    parts.count=n;caps.count=k;
    for(const m of [parts,caps]){m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true;}
  }
  dispose(){for(const body of this.close.values())body.dispose();this.close.clear();for(const m of [this.parts,this.chutes]){m.removeFromParent();m.dispose();m.geometry.dispose();m.material.dispose();}}
}

export function canopy(){
  const g=new THREE.Group(), points:THREE.Vector3[]=[];
  const materials=["#1e3445","#ffa927","#ffd875"].map(color=>new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide}));
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const cell=new THREE.Mesh(new THREE.SphereGeometry(1,4,6,a,Math.PI/6+.004,0,1.49),materials[[0,1,1,1,1,0,0,1,2,1,1,0][i]]);
    cell.scale.set(3.32,1.27,2.3);g.add(cell);
    points.push(new THREE.Vector3(-Math.cos(a)*3.28,.105,Math.sin(a)*2.29),new THREE.Vector3(Math.cos(a)>0?-.33:.33,-3,0));
  }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xc7e0ec})));
  return g;
}

export function cargoDetails(plane:THREE.Group) {
  const alloy=new THREE.MeshStandardMaterial({color:"#242f39",roughness:.68,metalness:.4});
  const amber=new THREE.MeshStandardMaterial({color:"#ffaa28",emissive:"#753405"});
  const deck=new THREE.MeshStandardMaterial({color:"#69778b",roughness:.58});
  function panel(x:number,y:number,z:number,w:number,h:number,l:number,mat:THREE.Material) {
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),mat);m.position.set(x,y,z);plane.add(m);return m;
  }
  for(const side of [-1,1]){
    panel(side*6,.2,.62,8.2,.26,2.54,deck).rotation.y=-side*.16;
    panel(side*9.5,.26,1.2,.63,.3,2.62,amber).rotation.y=-side*.16;
    panel(side*1.56,0,-.45,.13,.35,7.9,amber);
    for(let j=0;j<7;j++) panel(side*1.51,.49,-4+j*1.1,.13,.36,.49,alloy);
    for(const x of [3.6,6.9]){
      panel(side*x,-.37,.3,1,1.02,2.42,alloy);
      panel(side*x,-.44,-1.05,.99,.99,.29,amber);
      const rotor=panel(side*x,-.46,-1.28,3.5,.12,.08,alloy);
      rotor.name="rotor";
      const blade=new THREE.Mesh(new THREE.BoxGeometry(.12,3.5,.08),alloy);rotor.add(blade);
    }
    panel(side*.76,1.04,-5.55,.82,.34,1.4,alloy);
    for(let i=0;i<2;i++)panel(side*(2.65+i*.66),.18,.56,.3,.06,3.15,amber);
  }
  panel(0,1.49,5.8,.33,.4,1.67,amber);
  panel(0,1.56,-1,.6,.1,6,alloy);
  panel(0,1.62,-.1,.24,.12,3,amber);
}

