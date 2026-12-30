import * as T from "three";
import {kit} from "./StormModels";
import {getWeapon} from "./weapons";
import type {Character} from "./character";
// Points are in the plane of the blade, in centimetres from the guard.
export const profiles:Record<string,number[][]>={
 knife:[[0,-3],[31,-3],[43,2],[36,4],[0,4]],
 karambit:[[0,-3],[10,-5],[20,-5],[30,-1],[36,6],[38,16],[31,8],[23,4],[12,3],[0,4]],
 balisong:[[0,-3],[25,-3],[38,0],[22,3],[0,3]],
 sabre:[[0,-3],[33,-4],[60,-8],[82,-16],[77,-8],[60,0],[34,4],[0,4]],
 katana:[[0,-2],[50,-3],[85,-6],[80,-1],[52,2],[0,2]],
 axe:[[0,-2],[55,-2],[58,-9],[64,-14],[68,-12],[67,3],[78,17],[66,21],[48,21],[38,18],[52,9],[52,2],[0,2]],
 machete:[[0,-3],[47,-6],[54,-3],[49,6],[40,8],[0,4]],
 hammer:[[0,-2],[54,-2],[54,-15],[51,-15],[51,-23],[74,-23],[74,-15],[71,-15],[71,14],[74,14],[74,24],[51,24],[51,14],[54,14],[54,2],[0,2]],
 knuckle:[[0,-4],[6,-10],[17,-10],[20,-7],[20,12],[17,14],[10,14],[0,6]],
 rift:[[0,-4],[13,-4],[8,-10],[39,-6],[33,-11],[74,-4],[60,1],[72,4],[33,11],[38,5],[0,5]],
 trident:[[0,-2],[54,-2],[58,-7],[50,-13],[76,-11],[67,-7],[64,-6],[60,-3],[79,-4],[91,0],[79,4],[60,3],[64,6],[67,7],[76,11],[50,13],[58,7],[54,2],[0,2]]
};
export function forge(id:string,g:T.Group){
 const b=kit(),p=b.part,c=getWeapon(id).accent,ink="#202434",edge="#bacbd5",big=id==="hammer",club=big||id==="axe",loop=id==="karambit",grip=club||id==="trident"?.38:.23;
 p(0,0,.5*grip-.09,.048,.057,grip,ink);
 for(let i=0;i<8;i++)p(0,0,-.076+i*grip/8,.051,.061,grip*.062,i%3?"#475467":c,.08);
 if(id==="balisong")for(const a of [-1,1])p(0,a*.025,.055,.05,.024,.31,c,a*.03);
 if(!loop&&!club&&id!=="knuckle")p(0,0,-.086,.072,id==="sabre"?.24:.126,.024,c);
 if(loop){
 const ring=new T.Mesh(new T.TorusGeometry(.051,.013,6,20),new T.MeshStandardMaterial({color:c,metalness:.76,roughness:.31}));
 ring.rotation.y=Math.PI/2;ring.position.z=.19;g.add(ring);
 }
 if(id==="knuckle")for(let j=0;j<4;j++)p(0,-.067+j*.055,-.23,.081,.036,.095,ink);
 if(big)for(const y of [-.135,.135])p(0,y,-.715,.243,.022,.211,c);
 if(club||id==="trident")p(0,0,-.32,.058,.052,.44,"#4e5565");
 const depth=big?.19:club?.044:.017;
 const blade=new T.Shape(profiles[id].map(([z,y])=>new T.Vector2(z/100,y/100)));
 const geo=new T.ExtrudeGeometry(blade,{depth,bevelEnabled:true,bevelSize:.005,bevelThickness:.004,bevelSegments:1});
 geo.translate(0,0,-depth/2).rotateY(Math.PI/2).translate(0,0,-.09);
 const bladeMesh=new T.Mesh(geo,[new T.MeshStandardMaterial({color:id==="knuckle"?c:club?"#464e5e":id==="rift"?"#652a9d":edge,metalness:.63,roughness:.23}),new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.59})]);
 g.add(b.mesh(),bladeMesh);
 const muzzle=new T.Object3D();muzzle.position.z=-.49;g.add(muzzle);
 return {group:g,muzzle}
}
export function uniform(char:Character,accessory=0,onlyAccessory=false){
 const s=char.skin,c=s.accent,h=s.gearColor,ink="#172331",b=kit(),p=b.part,bib=kit(),q=bib.part;
 if(accessory===1)for(const d of [-1,1])for(let i=0;i<5;i++){
 q(d*(.38+i*.122),.4+i*.076,.29,.145,.63-i*.06,.097,i%2?h:ink,.13,-d*.37);
 q(d*(.38+i*.122),.12+i*.105,.299,.15,.062,.105,c,.13,-d*.37)}
 if(accessory===2){q(0,.36,.29,.54,.69,.34,ink);q(0,.36,.465,.39,.45,.039,h);for(const y of [.23,.47])q(0,y,.493,.43,.037,.036,c);}
 if(accessory===3){p(0,.14,-.33,.46,.19,.068,ink);for(let j=-2;j<=2;j++)p(.064*j,.14,-.37,.024,.123,.023,c);}
 if(onlyAccessory&&accessory===3)char.head.add(b.mesh());else if(accessory&&accessory!==3)char.upper.add(bib.mesh())
}
export function evolve(char:Character,lv:number){
 const s=char.skin;if(s.rarity!=="Mythic"||lv<2)return;
 const L=Math.min(10,Math.max(2,Math.round(lv)));
 const crest=kit(),scarab=kit(),arm=kit(),back=kit(),crown=kit();
 for(const d of [-1,1]){
   for(let j=0;j<4;j++){
    scarab.part(d*(.33+j*.048),.634-j*.044,.102+j*.033,.161,.072,.479,j%2?s.gearColor:"#f8ba50",-.28,-d*.25);
    if(L>=3)crest.part(d*(.225+j*.06),.523+j*.054,.18,.082,.231,.094,j===3?"#ffdb79":s.accent,-.78,-.47*d);
   }
   // shoulder pauldrons
   if(L>=4)for(let j=0;j<3;j++)
    arm.part(d*(.315+j*.05),.702-j*.018,.02,.132-j*.02,.05,.185,j%2?s.accent:s.gearColor,-.34,-d*(.42+j*.1));
   // chest studs that heat up with the tier
   if(L>=5)for(let j=0;j<3;j++)
    scarab.part(d*(.196+j*.028),.562-j*.076,.176,.036,.036,.036,L>=8?"#fff3c6":s.accent,0,0);
   // swept back fins
   if(L>=6)for(let j=0;j<3;j++)
    back.part(d*(.13+j*.07),.6-j*.1,-.185,.05,.155+j*.03,.05,j===2?"#ffd45e":s.accent,.3,-d*.5);
   // collar spikes
   if(L>=8)for(let j=0;j<3;j++)
    crown.part(d*(.10+j*.055),.735-j*.008,.10,.028,.10+j*.024,.028,j===1?"#fff0b8":s.accent,-.5,-d*.6);
 }
 scarab.part(0,.485,-.246,.143,.143,.031,"#df9341",0,.785);
 scarab.part(0,.486,-.274,.082,.082,.029,s.accent,0,.785);
 const hot=(m:T.Mesh,i:number)=>{const mm=m.material as T.MeshStandardMaterial;if(mm&&mm.emissive){mm.emissive.set(s.accent);mm.emissiveIntensity=i;}return m;};
 char.upper.add(hot(scarab.mesh(),.05*L));
 if(L>=3)char.head.add(hot(crest.mesh(),.06*L));
 if(L>=4)char.upper.add(hot(arm.mesh(),.08*L));
 if(L>=6)char.upper.add(hot(back.mesh(),.09*L));
 if(L>=8)char.head.add(hot(crown.mesh(),.1*L));
 // halo over the head
 if(L>=7){
  const halo=new T.Mesh(new T.TorusGeometry(.118,.009,6,30),new T.MeshStandardMaterial({color:"#ffeebb",emissive:"#ffcf4d",emissiveIntensity:.9,metalness:.72,roughness:.24}));
  halo.rotation.x=Math.PI/2;halo.position.set(0,.868,0);char.head.add(halo);
 }
 // a second, wider ring floating round the shoulders
 if(L>=9){
  const ring=new T.Mesh(new T.TorusGeometry(.19,.006,6,34),new T.MeshStandardMaterial({color:"#ffffff",emissive:s.accent,emissiveIntensity:1.1,metalness:.6,roughness:.2}));
  ring.rotation.x=Math.PI/2;ring.position.set(0,.70,0);char.head.add(ring);
 }
 // full aura + energy wings
 if(L>=10){
  const aura=new T.Mesh(new T.SphereGeometry(.5,16,12),new T.MeshBasicMaterial({color:s.accent,transparent:true,opacity:.10,depthWrite:false}));
  aura.position.set(0,.32,0);aura.scale.set(1,1.34,.78);char.upper.add(aura);
  const wing=kit();
  for(const d of [-1,1])for(let j=0;j<4;j++)
   wing.part(d*(.33+j*.105),.63+j*.07,-.235,.29-j*.045,.05,.135,j%2?"#ffe9a8":s.accent,.24,-d*(.55+j*.16));
  char.upper.add(hot(wing.mesh(),.16));
 }
}

export function evolveRifle(root:T.Object3D,id:string,lv:number){
 const w=getWeapon(id);if(w.rarity!=="Mythic"||lv<2)return;
 const b=kit();
 for(const d of [-1,1])for(let i=1;i<Math.min(6,lv+1);i++){
   const x=d*(.049+i*.009),z=.14-i*.066;
   b.part(x,.017,z,.031,.087,.039,i===lv?"#ffe276":w.accent,-.49,-d*.18*i);
   if(lv>3)b.part(x,.021,-.445-i*.074,.027,.049,.045,"#ffc551",.38,-d*.22);
 }
 const mesh=b.mesh();mesh.material.emissive.set(w.accent);mesh.material.emissiveIntensity=.12*lv;root.add(mesh);
}

