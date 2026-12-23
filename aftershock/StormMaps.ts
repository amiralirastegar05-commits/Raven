import type {MapDef} from "./maps";
import type {MapBuilder} from "./mapBuilder";
const data=[
 ["neocity","Tehran 2050","Skyline","Glass bridges above a neon market","#30f8f3","#171532","#705288","#ff6b94"],
 ["bunker3","Restricted Zone","Sector 13","Missile silos and perimeter guard towers","#ff9342","#3d5b6d","#e7c795","#f3b86b"],
 ["subway","Metro","Last train","Slip through the doors of the abandoned trains","#40f2aa","#070d14","#334657","#59d3ce"],
 ["arctic","Ice Island","Whiteout","Climb ice shelves in a blizzard","#7de7ff","#436793","#ccedff","#eeeeff"],
 ["gulf","Persian Gulf","Dry docks","Control the freighter decks at sunset","#ffbb6c","#405589","#f3a874","#ffcc8a"]
];
export const stormMaps:MapDef[]=data.map(([id,name,tagline,desc,accent,sky,fog,light],i)=>{
 const night=i===0||i===2;
 return {id,name,tagline,desc,accent,seed:1289+61*i,icon:["city","flag","clock","snow","package"][i],difficulty:night?"Hard":"Medium",
 sky:[sky,fog,sky],fog,fogNear:i===2?10:21,fogFar:i===3?65:i===2?56:123,
 sun:{color:light,intensity:night?1.25:2.25,dir:[.63,.95,-.42]},hemi:{sky:night?"#91a6ff":"#e8f4ff",ground:night?"#755474":"#afa3a2",intensity:night?1.1:1.68},
 envIntensity:night?.48:.82,exposure:1.08,weather:{kind:i===3?"snow":i===1?"dust":i===0?"sparks":"motes",color:i===3?"#ffffff":accent,count:i===3?820:140,size:i===3?.16:.06,speed:i===3?6:1,wind:i===3?7:.6},
 ambient:i===0?"cyber":i===3?"wind":"industrial",indoor:i===2,clouds:!night,stars:i===0,build:b=>build(b,i,accent)};
});
function build(b:MapBuilder,n:number,c:string){
 const r=b.rng,B=b.box.bind(b),D=b.deco.bind(b),L=b.neon.bind(b);
 b.size(36,32);
 for(const [k,color] of Object.entries({slab:n===3?"#c1d8ee":n===1?"#977d69":"#4b586b",paint:"#eeeae0",metal:"#2c394c",glass:"#25638b",teal:"#328399",tape:"#e9a83d",red:"#a33541",crate:"#996642",ice:"#71afd6",blue:"#184877",roof:"#152035",wall:"#718092",tower:"#273149",sea:"#19749a"})){
 b.mat(k,{color,tex:k==="tower"?"windows":k==="tape"?"stripes":k==="slab"?"tile":k==="ice"?"plain":"metal",tile:k==="tower"?10:4,rough:k==="ice"||k==="glass"?.18:.7,metal:k==="metal"?.5:.1});
 }
 b.floor("slab",0);
 const crate=(x:number,z:number,s=1.55,y=0,k="crate")=>{
 B(x,y,z,s,s,s,k);
 for(const a of [-.36,.36])D(x+a*s,y,z,.11,s+.02,s+.03,"metal");
 D(x,y+s*.72,z,s+.02,.1,s+.06,"tape")};
 const bridge=(x:number,z:number,w:number,h:number)=>{
 B(x,h-.32,z,w,.32,4,"wall");
 for(const a of [-1,1]){
 B(x,h,z+a*1.92,w,.76,.13,"metal");L(x,h+.76,z+a*1.92,w,.09,.16,c);
 b.stairs(x+a*(w/2+8),z,a===1?"nx":"px",4,16,h/16,.5,"metal");
 B(x+a*(w/2-1),0,z,.64,h,3.2,"metal");}};
 if(n===0){
 b.perimeter(7,13,53,["tower","tower","roof"],9);
 for(let i=0;i<24;i++){
 const a=i*Math.PI/12,x=Math.cos(a)*58,z=Math.sin(a)*54,h=27+39*r();
 D(x,0,z,8,h,11,"tower");D(x,h,z,6,3,7,"roof");L(x,h+3,z,6,.24,7,i%2?"#ff42a1":c);}
 // Milad silhouette
 for(const [y,w,h] of [[0,4,42],[42,8,3],[45,11,6],[51,8,3],[54,1,14]])D(-20,y,-43,w,h,w,"metal");
 for(const y of [44,47,50,52])L(-20,y,-43,11.15,.24,11.15,"#ff437b");
 for(const a of [-1,1]){
 bridge(0,12*a,24,4.8);
 for(const d of [-1,1]){
 const x=25*d,z=a*17;B(x,0,z,8,16,13,"tower");
 for(let j=0;j<5;j++)L(x,2+3*j,z,8.12,.12,13.12,a===d?c:"#ff348d");
 for(let i=0;i<3;i++){
 const j=d*(6+i*9); B(j,0,a*25,5,1.15,2,"metal");D(j,3,a*25,6,.27,4,"blue");
 for(const t of [-2.2,2.2])B(j+t,0,a*25,.16,3,.15,"wall");
 L(j,2.76,a*25,5,.18,4.1,i%2?c:"#f73c90");}
 B(d*7,0,a*4,2,2,4,"metal");L(d*7,2,a*4,2.04,.2,4.02,c);
 }}
 for(let j=-30;j<=30;j+=5)for(const a of [-1,1])D(a*3,.01,j,.14,.01,3.1,"paint");
 }else if(n===1){
 b.perimeter(2,3.2,4.1,["wall","metal"]);
 for(const a of [-1,1]){
 bridge(0,a*22,20,4);
 for(const d of [-1,1]){
 const x=d*24,z=a*16;
 B(x,0,z+5*a,12,4.3,.7,"wall");B(x+5.8*d,0,z,.5,4.3,10,"wall");
 B(x,4,z,13,.7,11,"metal");D(x,3.65,z-a*5.6,13,.32,.4,"tape");
 for(let j=-1;j<=1;j++){B(x+j*3,0,z,2,3,2,"blue");D(x+j*3,3,z,1.32,.8,1.32,"red");}
 B(7*d,0,7*a,7,1.15,1,"wall");crate(12*d,5*a);crate(6*d,14*a,1.9);
 }}
 for(const x of [-25,25]){B(x,0,0,6,7,4,"metal");D(x,6,0,8,2,6,"glass");D(x,8,0,9,.34,7,"paint");L(x,8.4,0,.4,.55,.4,"#ff3510");}
 }else if(n===2){
 b.perimeter(1,8,8,["wall"]);B(0,8,0,74,.4,66,"roof");
 for(let j=-30;j<=30;j+=6){
 D(0,7.3,j,72,.72,.65,"metal");
 for(const x of [-25,0,25])L(x,7.15,j,12,.16,.75,j%12?c:"#eec986");
 for(const x of [-20,20]){B(x,0,j,1.5,7.5,1.5,"wall");D(x,1.5,j,1.56,.36,1.56,"tape");}}
 for(const a of [-1,1]){
 const x=10*a;
 for(const dx of [-2,2]){D(x+dx,.01,0,.23,.07,64,"metal");D(x+dx*1.9,.01,0,.42,.02,64,"tape");}
 for(const z of [-20,0,20]){
 B(x,0,z,5,.29,16,"metal");B(x,3.66,z,5.1,.42,16.1,"teal");
 for(const t of [-1,1]){
 B(x,0,z+t*7.83,5,3.8,.28,"blue");
 for(const u of [-5.4,0,5.4]){
 const k=u===0?2.8:4;
 B(x+t*2.4,0,z+u,.25,3.7,k,"paint");D(x+t*2.4,1.64,z+u,.32,1.16,k-.34,"glass");D(x+t*2.4,.94,z+u,.34,.34,k,"teal");}
 L(x+t*1.8,1.14,z+t*8.02,.46,.36,.1,"#fc5c38");}
 L(x,3.55,z,.35,.11,12,"#bfffea");}
 for(let j=-2;j<=2;j++)crate(26*a,j*11,1.9);
 }
 }else if(n===3){
 for(let j=0;j<68;j++){
    const a=2*Math.PI*j/68,x=Math.cos(a)*57,z=Math.sin(a)*53,h=3+r()*21;
    for(let i=0;i<3;i++)D(x,h*i*.31-1,z,13-i*3,h*.37,14-i*3,i===2?"paint":"ice");
 }
 for(const v of [-1,1]){
    for(let j=-2;j<=2;j++){D(31*v,.019,j*10,.17,.039,4,"tape");D(31*v,0,j*10,.25,1.27,.25,"metal");L(31*v,1.28,j*10,.27,.15,.28,c)}
    D(28*v,6,0,.37,4,.37,"metal");D(28*v,10,0,2.1,1,2.1,"paint");L(28*v,11.06,0,.27,.26,.27,"#ff6e2d");
 }

 D(0,-1,0,350,.85,350,"sea");
 for(let i=0;i<45;i++){
 const t=i*2*Math.PI/45,x=56*Math.cos(t),z=51*Math.sin(t),h=5+24*r();
 for(let j=0;j<4;j++)D(x,-1+h*j/4,z,14-3*j,h*.27,12-j*2,j>1?"paint":"ice");}
 for(const a of [-1,1])for(const d of [-1,1]){
 const x=21*a,z=17*d;
 for(let j=0;j<6;j++){B(x,j*.7,z,15-2*j,.7,11-j*1.3,j===5?"paint":"ice");}
 B(7*a,0,11*d,5,3.35,5,"blue");D(7*a,3.36,11*d,5.3,.4,5.3,"paint");
 L(7*a,2,11*d,5.1,.43,5.1,"#ff7f33");crate(12*a,3*d,2,0,"teal");
 }
 for(const a of [-1,1]){B(28*a,0,0,5,6,4,"ice");D(28*a,5.92,0,5.1,.42,4.3,"paint");}
 }else{
 D(0,-1,0,500,.75,500,"sea");
 for(const v of [-1,1]){
  for(let j=0;j<30;j++){
    const x=-86+j*6.2,h=4+r()*24;
    D(x,-2,72*v,5.3,h,6,"tower");
    if(j%4===0)D(x,h-2,72*v,.26,4,.26,"tape");
    D(36*v,.015,-31+j*2.08,.56,.14,1.98,j%2?"tape":"metal");
  }
  for(const z of [-20,0,20]){
    D(24*v,2.89,z,11,.05,.22,"paint");
    for(let i=0;i<6;i++)D(30.11*v,.95,z+i*.79-1.6,.09,.54,.42,"metal");
  }
  for(const x of [3,9,15,21,27]){
    D(x*v,14.48,26*v,.26,1.4,.31,"metal");D(x*v,13.41,26*v,3.54,.21,1.94,"metal");
  }
  for(let j=0;j<32;j++)D((r()*28+38)*v,-.23,-42+r()*83,.15,.033,2+r()*5,"teal");
 }

 for(const a of [-1,1]){
 const x=24*a;
 B(x,0,0,12,2.8,49,"red");D(x,2.35,0,12.2,.49,49.2,"blue");
 for(const z of [-16,16])b.stairs(x-a*13,z,a===1?"px":"nx",4,10,.28,.7,"metal");
 B(x,2.8,a*17,9,5,8,"paint");D(x,6.1,a*17,9.15,1.17,8.15,"glass");
 B(x,7.8,a*17,.34,7,.34,"metal");L(x,14.8,a*17,.4,.4,.4,"#fa3c22");
 for(let j=-2;j<2;j++){B(x+(j%2)*3,2.8,a*(j*7),5,2.5,3,j%2?"teal":"tape");}
 for(const z of [-26,26]){B(a*9,0,z,1.4,14,2,"tape");D(a*16,13,z,27,1.5,1.8,"tape");D(a*28,8,z,.2,5,.2,"metal");}
 for(const j of [-1,0,1])B(7*a,0,j*10,4,2.7,6,j?"blue":"red");
 }}
 for(const a of [-1,1])for(const d of [-1,1]){crate(2.6*a,19*d,1.35);crate(14*a,7*d,1.52,0,"metal");}
}
