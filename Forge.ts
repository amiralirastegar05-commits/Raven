import * as T from "three";
import {kit} from "./StormModels";
import {getWeapon,MARKSMEN} from "./weapons";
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
 const gripMesh=b.mesh();gripMesh.userData.paint=true;g.add(gripMesh,bladeMesh);
 const muzzle=new T.Object3D();muzzle.position.z=-.49;g.add(muzzle);
 return {group:g,muzzle}
}
export function furniture(g:T.Group,id:string){
 const idx=MARKSMEN.indexOf(id);if(idx<0)return;
 const b=kit(),p=b.part,c=getWeapon(id).accent,steel="#b6c8cd",dark="#202938",hue=["#987652","#29786c","#d4b888","#347e89","#863923","#7e76ac","#e7effe","#596576","#aa4971","#5a744a","#803f38","#346cb0","#563384","#b78c42","#227482"][idx];
 const length=.28+(idx%4)*.085;
 p(0,.012,-.24,.099,.085,length,hue);
 for(const sign of [-1,1]){
 for(let j=0;j<3+idx%5;j++)p(.052*sign,.02,-.24-length*.38+j*length*.77/(2+idx%5),.016,.031,.023,dark,-idx*.057);
 p(sign*.052,-.014,-.24,.015,.013,length,c);
 if(idx%3===0)p(.063*sign,-.115,-.32,.015,.24,.018,steel,-.22,.31*sign);
 if(idx>11)for(let k=0;k<4;k++)p(.068*sign,.025,-.28-k*.109,.029,.082-.013*k,.069,c,-.75);
 }
 p(0,.051,.32,.076,.044,.176,hue);p(0,.023,.32,.083,.012,.19,c);
 p(0,.005,-.852,.065,.067,.088+idx*.008,dark);
 for(let i=0;i<3;i++)p(0,.005,-.88+i*.038,.069,.072,.01,i===1?c:steel);
 p(0,-.104,.042,.08,.134,.112,hue,-.06*(idx%4));p(0,-.169,.049,.083,.013,.126,c);
 // the stock, handguard and cheek pad are the parts a finish is allowed to
 // recolour; the receiver, barrel and optic keep the factory look
 const f=b.mesh();f.userData.paint=true;g.add(f);
}
export function uniform(char:Character,accessory=0,onlyAccessory=false){
 const s=char.skin,id=s.id,c=s.accent,h=s.gearColor,ink="#172331",white="#e1eff5",b=kit(),p=b.part;
 const woman=s.build==="female",bib=kit(),q=bib.part;
 if(!onlyAccessory)for(const d of [-1,1]){
 q(d*.205,.41,-.169,.061,.46,.058,ink,0,-d*.13);
 q(d*.19,.43,-.205,.067,.092,.03,h);
 q(d*.155,.209,-.214,.132,.153,.082,s.shirt);
 q(d*.155,.266,-.262,.136,.04,.021,h);
 q(d*.155,.221,-.267,.034,.031,.019,c);
 }
 if(!onlyAccessory){q(0,.498,-.18,.19,.07,.027,ink);for(let i=-1;i<=1;i++)q(.046*i,.498,-.198,.024,.04,.013,c);}
 if(accessory===1)for(const d of [-1,1])for(let i=0;i<5;i++){
 q(d*(.38+i*.122),.4+i*.076,.29,.145,.63-i*.06,.097,i%2?h:ink,.13,-d*.37);
 q(d*(.38+i*.122),.12+i*.105,.299,.15,.062,.105,c,.13,-d*.37)}
 if(accessory===2){q(0,.36,.29,.54,.69,.34,ink);q(0,.36,.465,.39,.45,.039,h);for(const y of [.23,.47])q(0,y,.493,.43,.037,.036,c);}
 if(accessory===3){p(0,.14,-.33,.46,.19,.068,ink);for(let j=-2;j<=2;j++)p(.064*j,.14,-.37,.024,.123,.023,c);}
 if(onlyAccessory){if(accessory===3)char.head.add(b.mesh());else if(accessory)char.upper.add(bib.mesh());return}
 if(["arvand","plume","agate","serac"].includes(id)){
 p(0,.317,-.28,.49,.089,.073,ink);p(0,.313,-.322,.38,.034,.021,c);
 for(const d of [-1,1]){
 p(.236*d,.177,-.249,.097,.31,.113,h,0,.15*d);
 if(id!=="plume")for(let j=0;j<4;j++){
 const k=id==="arvand";
 p((.29+j*(k?.059:.033))*d,.463+j*(k?.037:.067),.01,.082,.135,.26-j*.037,j===3?c:h,-.35,-d*.52);}
 }
 if(onlyAccessory){if(accessory===3)char.head.add(b.mesh());else if(accessory)char.upper.add(bib.mesh());return}
 if(["arvand","plume"].includes(id))for(let j=0;j<8;j++)p(0,.592+Math.sin(j*.42)*.12,-.24+j*.077,.129,.19,.074,j%2?h:s.shirt,-.55+j*.156);
 }else if(id==="thicket"){
 for(let j=0;j<36;j++){const v=j*2.4,t=.15+.18*(j%3);p(Math.sin(v)*.318,t,Math.cos(v)*.31,.119,.225,.083,[h,s.shirt,"#59612b","#adb155"][j%4],Math.cos(v)*.3,Math.sin(v)*.46);}
 p(0,.29,-.313,.417,.05,.067,ink);
 }else if(id==="nautilus"||id==="toxin"){
 const bell=id==="nautilus",r=bell?.398:.198;
 p(0,.229,-.317,r,.133,r,h,Math.PI/2,0,true);p(0,.229,-.393,r*.85,.027,r*.85,ink,Math.PI/2,0,true);
 for(let j=-1;j<2;j++){p(.21*r*j,.229,-.414,.021,r*.77,.019,h);p(0,.229+r*.2*j,-.415,r*.81,.017,.02,h);}
 }else if(id==="mono"){
 p(0,.24,-.274,.548,.423,.086,ink);p(0,.294,-.33,.487,.061,.04,c,.12,-.09);p(.27,.53,.127,.027,.41,.026,h);
 }else if(id==="alpine"||id==="dune"||id==="maral"){
 p(0,.32,-.28,.565,.156,.085,ink);p(0,.34,-.324,.46,.063,.023,id==="alpine"?c:"#6d736e");
 if(id==="alpine")for(let j=0;j<16;j++)p(.335*Math.cos(j*.393),.287+.334*Math.sin(j*.393),-.159,.135,.121,.263,white,0,j*.393);
 if(id==="dune")for(let i=0;i<3;i++)p(0,.075+i*.06,-.255,.593,.073,.114,i===1?s.shirt:h,0,-.087*i);
 }else if(id==="lilac"){
 p(.169,.294,-.29,.156,.148,.075,h);p(.169,.294,-.339,.105,.041,.045,c);
 }else if(id==="salve"){
 p(0,.498,-.262,.541,.134,.082,white);p(0,.505,-.31,.112,.036,.02,c);p(0,.505,-.31,.036,.112,.02,c);
 }else if(!woman&&!s.photo){
 for(const d of [-1,1])p(.279*d,.244,.041,.051,.163,.134,h);
 }
 if(s.id==="darya"||s.id==="yew")p(0,.435,-.29,.096,.096,.031,c,0,.785);
 if(woman)for(const d of [-1,1])p(.262*d,.16,.089,.071,.38,.307,s.hair);
 if(id==="glacier"||id==="flamewing"){
   const snow=id==="glacier";
   p(0,.31,-.347,.498,.109,.04,snow?"#145787":"#cc5e25");p(0,.329,-.373,.456,.039,.023,snow?"#4af6ff":"#ffdc62");
   p(-.105,.339,-.388,.12,.021,.011,"#edf7ff");
   for(const d of [-1,1]){
     for(let i=0;i<5;i++){
       p(d*(.07+i*.054),.57-i*.014,-.226,.044,.116,.216,snow?i%2?"#438eb5":ink:i%2?"#ff9825":"#951e2b",0,-d*.12);
       if(!snow)p(d*(.24+i*.055),.45+i*.033,.197+i*.059,.093,.142,.34,i%2?"#f09730":"#ae3420",-.27,-d*.6);
     }
     p(.208*d,.11,-.301,.102,.164,.099,snow?"#33526b":"#521c25",0,d*.27);
     for(let j=0;j<3;j++)p(.079*d,.078+j*.042,-.365,.116,.017,.024,snow?"#7399b2":"#ab4625",0,.13*d);
   }
 }
 if(!s.photo)char.head.add(b.mesh());char.upper.add(bib.mesh());
 for(const d of [-1,1]){
  const arm=d<0?char.armL:char.armR,leg=d<0?char.legL:char.legR,plate=kit(),knee=kit();
  plate.part(d*.017,-.071,0,.281,.17,.266,s.shirt);
  plate.part(d*.021,-.16,0,.261,.042,.28,id==="glacier"?"#56abc9":h);
  plate.part(d*.155,-.076,0,.023,.105,.156,ink);
  for(let j=0;j<3;j++)plate.part(d*.173,-.079,-.04+.041*j,.015,.062,.015,c,.37);
  knee.part(0,-.344,-.145,.187,.134,.072,s.pants);knee.part(0,-.34,-.185,.14,.088,.022,h);
  knee.part(0,-.38,-.195,.089,.015,.018,c);knee.part(0,-.588,.013,.253,.057,.27,ink);
  arm.add(plate.mesh());leg.add(knee.mesh());
 }
}


export function evolve(char:Character,lv:number){
 const s=char.skin;if(s.rarity!=="Mythic"||lv<2)return;
 const crest=kit(),scarab=kit();
 for(const d of [-1,1]){
   for(let j=0;j<4;j++){
    scarab.part(d*(.33+j*.048),.634-j*.044,.102+j*.033,.161,.072,.479,j%2?s.gearColor:"#f8ba50",-.28,-d*.25);
    if(lv>=3)crest.part(d*(.225+j*.06),.523+j*.054,.18,.082,.231,.094,j===3?"#ffdb79":s.accent,-.78,-.47*d);
   }
 }
 scarab.part(0,.485,-.246,.143,.143,.031,"#df9341",0,.785);scarab.part(0,.486,-.274,.082,.082,.029,s.accent,0,.785);
 char.upper.add(scarab.mesh());if(lv>=3)char.head.add(crest.mesh());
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

