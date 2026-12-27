import * as T from "three";
import { MapBuilder, type BoxSpec, type BuiltMap } from "./mapBuilder";
import { HALF,byRoad,water,landPaths,deck,bridge,sites,roads,bridges,railZ,lineDistance } from "./Caspian";

// All geometry comes from the same world coordinates as the radar and water queries.
// Shared unit blocks keep the landscape affordable on mobile.
export function buildXL(low:boolean):BuiltMap{
 const b=new MapBuilder(4617),rnd=b.rng
 b.size(HALF,HALF)
 const group=new T.Group(),box=b.box.bind(b),d=b.deco.bind(b)
 const ink="#243344",stone="#838795",silver="#e0e9f1",roof="#ba573b",cyan="#55cfc9",navy="#21577d",sand="#dcc995",amber="#ffb02d",glass="#256083",steel="#485a68",cream="#ede8cd",lime="#719349",red="#e04b31"
 const cv=document.createElement("canvas")
 cv.width=cv.height=low?2048:3072
 const c=cv.getContext("2d",{willReadFrequently:true})!
 c.scale(cv.width/(2*HALF),cv.height/(2*HALF));c.translate(HALF,HALF)
 const rect=(x:number,z:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x-w/2,z-h/2,w,h)}
 const stroke=(pts:number[],w:number,col:string)=>{c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 rect(0,0,2400,2400,"#167794")
 for(let j=0;j<32000;j++)rect(rnd()*2400-1200,rnd()*2400-1200,3+rnd()*17,rnd()*1.5,"#79f8ff29")
 c.shadowColor="#8bffe0";c.shadowBlur=27;c.fillStyle=c.strokeStyle="#f1db92";landPaths(c);c.shadowBlur=0
 const biome=(x:number,z:number)=>z<-670&&x<-220?"#dcebf4":x>350&&z<-352||z<0&&x>831?"#cf8955":z>140&&x<-510?"#457454":"#789651"
 for(let x=-1200;x<1200;x+=16)for(let z=-1200;z<1200;z+=16){
  if(water({x:x+8,z:z+8},true))continue
  const col=biome(x+rnd()*42,z+Math.sin(x*.021)*31+rnd()*26)
  rect(x+8,z+8,16,16,col)
  for(let i=0;i<6;i++)rect(x+2+rnd()*12,z+2+rnd()*12,3+rnd()*7,4,rnd()>.4?"#19242913":"#ffffff12")
 }
 for(let x=-1200;x<1200;x+=8)for(let z=-1200;z<1200;z+=8){
  if(!water({x,z},true))continue
  for(const a of [-8,8])if(!water({x:x+a,z},true)||!water({x,z:z+a},true)){rect(x,z,9,9,"#45b9bc");rect(x,z,5,1.5,"#baf4e8");break}
 }
 c.lineJoin="round"
 for(const l of roads)stroke(l,18,"#bdbca3")
 for(const l of roads)stroke(l,14,"#485464")
 c.setLineDash([6,8]);for(const l of roads)stroke(l,1.2,"#f8eab9");c.setLineDash([])
 for(const z of bridges){
  rect(0,z,z===railZ?400:350,18,steel);rect(0,z,346,12,"#505f70")
  for(const sign of [-1,1])for(let i=-144;i<=144;i+=48){
   d(i,.016,z+sign*7,46,.04,.45,amber)
   if(z===railZ&&sign===1)continue
   box(i,0,z+sign*9,13,1.15,.85,stone)
   if(i%96===0){box(i,0,z+sign*9,2,27,2,steel);d(i,26,z,2,1.5,20,amber)}
  }
 }
 for(const i of [-1,1]) d(0,.012,railZ+i*1.35,2310,.09,.19,ink)
 rect(0,railZ,2310,5,"#6b6660")
 for(let i=-1150;i<1151;i+=4)d(i,.01,railZ,.44,.066,4,ink)
 // The tidal causeway is also handled by the boat and swimming logic.
 const cause=new T.Mesh(new T.BoxGeometry(22,.24,Math.hypot(56,279)),new T.MeshLambertMaterial({color:"#bd9258"}))
 cause.name="xl-crossing";cause.rotation.y=Math.atan2(56,279);cause.position.set(793,-.046,585.5);group.add(cause)
 for(const side of [-1,1])for(let i=0;i<=10;i++)d(765+side*11+5.6*i,0,446+i*27.9,1,1.7,1,i%2?amber:cream)
 const clear=(x:number,z:number,r=5)=>!water({x,z})&&Math.abs(z-railZ)>r+6&&!byRoad(x,z,r+8)
 const colors=[cream,silver,stone,"#989476","#ada797","#8897a3"]
 function home(x:number,z:number,n:number,tint:string,top=roof){
  const w=17,h=n*4.2
  rect(x,z,23,23,"#858c87")
  // The ground floor opens in both directions. Staircases run along the outside.
  for(const i of [-1,1]){
   box(x+8.2*i,0,z,.6,h,16,tint)
   for(const a of [-1,1]){
    box(x+i*5,0,z+7.82*a,6.6,h,.43,tint)
    d(x+i*5,.91,z+8.12*a,4,1.85,.14,glass)
   }
   for(let j=1;j<n;j++){
    box(x,4.2*j,z+i*7.85,4,4.2,.46,tint)
    d(x,j*4.2+1,z+i*8.15,15,2.1,.18,glass)
    d(x+i*8.56,j*4.2+1,z,.16,2.1,14,glass)
    d(x,j*4.2-.17,z,w+.6,.32,16.9,steel)
    for(const k of [-5,0,5])d(x+k,j*4.2+1,z+i*8.31,.26,2.25,.25,cream)
   }
  }
  box(x,4.0,z,16,.22,16,stone)
  box(x,h,z,w+.6,.35,16.8,top)
  d(x-3,h+.35,z+2,3.8,1.2,3.2,steel)
  if(n<=3){const steps=n*8+1;b.stairs(x+10.1,z+8,"nz",3.1,steps,(h+.35)/steps,15/steps,stone)}
  else{d(x+4,h+.35,z-3,.6,6,.6,ink);d(x+4,h+6.3,z-3,.85,.85,.85,red)}
 }
 function crate(x:number,z:number,col=amber,y=0){
  box(x,y,z,2.6,2.48,5.9,col)
  for(const k of [-1,1]){
   d(x,y+2.42,z+k*2.7,2.75,.16,.34,steel)
   d(x,y+1,z+k*2.98,1.72,.38,.07,cream)
  }
 }
 function jet(x:number,z:number,y=0){
  box(x,y+.9,z,2.1,1.9,16,silver)
  box(x,y+1.23,z+.2,15,.53,4.5,stone)
  d(x,y+2.49,z-4.1,1.5,1.2,3,navy)
  d(x,y+2.4,z+6,.6,3,2.9,red); d(x,y+1.5,z+6,7,.38,2,ink)
  for(const k of [-1,1])box(x+k*3,y,z+1,1.5,1.52,3.8,steel)
 }
 function mast(x:number,z:number,y:number,h:number,col=red){
  for(const i of [-1,1])for(const j of [-1,1])box(x+i*2,y,z+j*2,.68,h,.68,steel)
  for(let t=0;t<h;t+=5)d(x,y+t,z,5,1,5,Math.round(t/5)%2?cream:col)
  d(x,y+h,z,.8,6,.8,col);d(x,y+h+5.9,z,1.3,1.3,1.3,amber)
 }
 // Downtown. Four distinct crossing points. The streets stay traversable.
 for(const side of [-1,1])for(let i=0;i<8;i++)for(let j=0;j<10;j++){
  const x=side*(136+i*41),z=-387+j*37
  if(!clear(x,z,10))continue
  if(side>0&&Math.abs(x-223)<68&&Math.abs(z+201)<63)continue
  if(rnd()<.16){crate(x,z);continue}
  home(x,z,i<5&&side===-1?2+Math.floor(rnd()*9):1+Math.floor(rnd()*3),colors[(i+j)%6],i<4?ink:roof)
 }
 for(let i=-4;i<=4;i++)for(const j of [-2,-1,1,2]){
  const x=223+i*12,z=-201+j*14
  box(x,0,z,7,1.25,3,stone);d(x,3.4,z,8.5,.3,5,(i+j)%2?amber:cyan)
  for(const a of [-3,3])d(x+a,1.24,z,.24,2.2,.24,ink)
 }
 // Snow radar and terraced ridges.
 for(const x of [-793,-685]){
  box(x,0,-948,21,12,22,navy);box(x,12,-948,25,2,25,amber)
  for(let i=-4;i<=4;i++){
   const w=8+Math.sqrt(16-i*i)*4.5
   d(x,22+i*2.5,-948,w,2.51,w,silver)
  }
 }
 mast(-740,-954,0,46);home(-709,-891,2,cream,navy);home(-765,-903,1,steel)
 for(let i=0;i<73;i++){
  const x=-1070+rnd()*803,z=-1102+rnd()*379
  if(!clear(x,z,20)||Math.hypot(x+740,z+932)<106)continue
  const h=12+rnd()*62,w=21+rnd()*32
  for(let j=0;j<5;j++)box(x,j*h/5,z,w*(1-.18*j),h/5,w*(1-.17*j),j>2?"#f5fcff":j>1?"#c7dded":"#7686a2")
 }
 // Concrete spillway, with an open central lane.
 rect(-43,-720,334,30,stone)
 for(let x=-190;x<=104;x+=21){
  box(x,0,-739,6,14,8,stone);box(x,0,-700,4,9,7,stone)
  d(x+7,11,-739,16,1.7,4,steel);d(x+8,0,-697,15,.65,6,cyan)
 }
 home(-135,-721,2,cream,navy);mast(64,-734,0,21)
 // Copper terraces with walkable gaps and a central bucket-wheel crane.
 for(let l=0;l<4;l++){
  const radius=50+33*l
  for(let i=0;i<52;i++){
   const a=i/52*Math.PI*2,x=749+Math.sin(a)*radius,z=-848+Math.cos(a)*radius
   if(i%13<3||!clear(x,z,5))continue
   box(x,0,z,22,3+l*4.5,22,l%2?"#b06039":"#db7d40")
   d(x,3+l*4.5,z,22,.55,22,"#fec579")
  }
 }
 box(735,0,-841,6,23,7,amber);d(748,22,-841,54,3,6,amber);d(766,9,-841,.45,14,.45,ink);crate(766,-841,navy,6)
 // Hangars, runway lights and apron.
 rect(-946,-198,53,573,"#384253")
 for(const x of [-970,-922])rect(x,-198,1.9,570,cream)
 for(let z=-475;z<=82;z+=22){rect(-946,z,2.6,11,cream);for(const x of [-973,-919])d(x,0,z,.8,.42,.8,amber)}
 for(const z of [-423,-348,-193,-46,45]){
  rect(-843,z,90,44,stone);jet(-877,z)
  for(const j of [-1,1]){
    box(-829,0,z+j*16,36,13,1,navy)
    d(-829,.12,z+j*16.52,36,1.52,.23,steel)
    d(-829,9.3,z+j*16.56,36,.48,.22,amber)
    for(let i=0;i<6;i++){
      const u=-844+6*i
      d(u,6.6,z+j*16.57,5.35,2.1,.24,glass)
      d(u,8.48,z+j*16.73,5.35,.17,.12,"#8cb9c9")
      d(u-2.85,0,z+j*16.68,.37,13.2,.53,stone)
      d(u,14,z+9*j,3,.25,7,glass)
    }
    for(let i=0;i<5;i++)d(-848.36,i*2.35,z+j*15.65,.91,2.3,1.8,i%2?ink:amber)
    box(-836,0,z+j*11,7,2.55,3.8,steel)
    d(-836,2.5,z+j*11,7.23,.21,4,amber)
    for(const n of [-1,1])d(-836+n*2.6,.02,z+j*11,.28,2.72,4.1,ink)
    rect(-862,z+j*9,28,.9,amber)
    d(-855,0,z+j*14,1.3,1.2,1.3,red)
  }
  for(const j of [-1,1]){
   d(-877,.015,z+j*10,20,.04,.22,cream)
   d(-889,.012,z+j*8,1.7,.04,5,amber)
  }
  for(let i=-1;i<=1;i++)d(-848.44,12.25,z+i*10,.66,.28,5,silver)
  box(-810,0,z,1,13,33,stone);box(-829,13,z,39,1,34,cream);d(-848,11,z,.58,2,33,amber)
 }
 mast(-869,-294,0,32);box(-869,26,-294,13,6,13,glass);d(-869,32,-294,15,2,15,silver)
 // Power station
 for(const x of [870,960]){
  for(let j=0;j<10;j++){
   const w=31+Math.abs(j-6)*4.7
   box(x,6*j,-265,w,6,w,j===8?red:cream)
  }
  d(x,60,-265,34,.3,34,ink)
 }
 for(const x of [869,962])home(x,-146,3,stone,red)
 // Farms & jungle ruins
 for(let x=550;x<830;x+=59)for(let z=111;z<324;z+=56)if(clear(x,z,14)){
  rect(x,z,53,51,"#c5a54b");for(let j=-22;j<=22;j+=6)d(x+j,0,z,2.5,.8,46,"#f7c74d")
  for(const a of [-17,16])box(x+a,0,z+11,4,3.4,6,sand)
 }
 home(652,207,2,red);home(697,242,1,cream)
 for(const k of [-1,1])for(let j=-4;j<=4;j++){
  const h=j%3===0?8:15
  box(-825+11*j,0,378+k*43,4,h,4,sand);d(-825+11*j,h,378+k*43,5.7,1.3,5.7,cream)
  if(j%3!==0)box(-825+k*46,0,378+j*9,4,3,8,stone)
 }
 for(let i=0;i<6;i++)box(-825,0,378,42-i*4,.58*(i+1),42-i*4,stone)
 // Port and marina
 for(let i=-6;i<=6;i++)for(let j=-4;j<=4;j++){
  const x=-807+i*15,z=786+j*21
  if(i===0||j===0||water({x,z}))continue
  const h=1+Math.floor(rnd()*3)
  for(let k=0;k<h;k++)crate(x,z,[red,navy,amber,cyan,steel][Math.floor(rnd()*5)],k*2.5)
 }
 for(const x of [-888,-812,-728]){
  mast(x,886,0,36,amber);d(x,34,904,6,4,64,amber);d(x,11,927,.45,23,.45,ink)
 }
 rect(-194,214,220,18,"#966743")
 for(let x=-277;x<-100;x+=16)for(const z of [204,224])box(x,0,z,1.1,1.18,1.1,cream)
 for(const x of [-229,-187])home(x,170,2,silver,navy)
 // Beacon and carrier
 for(let i=0;i<7;i++)box(453,i*5,565,14-i,5,14-i,i%2?red:cream)
 d(453,35,565,15,2,15,ink);d(453,37,565,11,6,11,amber);d(453,43,565,14,1.3,14,red)
 stroke(deck,98,steel);stroke(deck,5,silver)
 for(const k of [-1,1])for(let i=-7;i<=7;i++){
  const x=-19+i*24,z=817-6.3*i+k*31
  if(i%3===0)jet(x,z);else if(i%2!==0)crate(x,z,navy)
  d(x,.02,z+k*14,8,.08,1.8,amber)
 }
 home(61,767,3,steel,ink);mast(61,768,13,14)
 // The fort has four entries plus playable interiors.
 for(const a of [-1,1])for(const j of [-1,1]){
  const x=821+a*77,z=834+j*77
  box(x,0,z,21,20,21,stone);box(x,20,z,23,1,23,sand)
  for(let i=-2;i<=2;i++){d(x+i*5,21,z+j*10,3,2.8,3,cream);d(x+a*10,21,z+i*5,3,2.8,3,cream)}
  box(821+a*43,0,z,63,10,5,sand);box(x,0,834+j*43,5,10,63,sand)
  home(821+a*38,834+j*37,2,cream,red)
 }
 // Roadside settlements and cover placed between named locations.
 for(let i=0;i<230;i++){
  const x=rnd()*1950-975,z=rnd()*1360-677
  if(!clear(x,z,15)||sites.some(p=>Math.hypot(x-p.x,z-p.z)<128)||Math.abs(x)<484&&z>-466&&z<32||Math.abs(x+945)<42||!byRoad(x,z,59))continue
  if(b.boxes.some(o=>o.solid&&Math.abs(o.x-x)<o.w/2+14&&Math.abs(o.z-z)<o.d/2+14))continue
  home(x,z,1+Math.floor(rnd()*2),colors[i%6])
 }
 const blocks=new Set<number>()
 for(const o of b.boxes)if(o.solid)for(let a=Math.floor((o.x-o.w*.5)/10);a<=Math.floor((o.x+o.w*.5)/10);a++)for(let j=Math.floor((o.z-o.d*.5)/10);j<=Math.floor((o.z+o.d*.5)/10);j++)blocks.add(a*500+j)
 for(let i=0;i<13500;i++){
  const x=-1170+rnd()*2340,z=-1160+rnd()*2220,k=Math.floor(x/10)*500+Math.floor(z/10)
  if(blocks.has(k)||!clear(x,z)||Math.abs(x+945)<41&&z<94&&z>-510||sites.some(p=>Math.hypot(x-p.x,z-p.z)<27)||lineDistance(x,z,deck)<59||lineDistance(x,z,bridge)<21)continue
  blocks.add(k);const h=4+rnd()*8,snow=z<-696&&x<-193,arid=x>341&&z<-351
  if(i%6===0||arid){
   box(x,0,z,3+rnd()*6,1.7,4,arid?"#b47051":stone);d(x,1.66,z,3,2.1,2.5,arid?"#d69d63":"#717b80")
  }else{
   box(x,0,z,1.28,h*.7,1.28,"#583b29")
   const tint=snow?"#94babc":z>140&&x<-510?"#23724a":i%3?"#497441":lime
   d(x,h*.37,z,h*.62,h*.51,h*.62,tint);d(x,h*.85,z,h*.39,h*.33,h*.39,snow?silver:tint)
   if(!low||snow)d(x,h*1.16,z,h*.19,h*.22,h*.19,snow?silver:"#80a552")
  }
 }
 // Decoration pass only after the level generator, independent of all game RNG.
 const end=b.boxes.length
 const flares=["#38e6c6","#fdaa4e","#ff6650","#c1e0f9",cyan]
 for(let i=0;i<end;i++){
  const o=b.boxes[i],{x,y,z,w,h}=o
  if(o.solid&&y===0){
   const storey=Math.min(9,h*.31)
   for(let j=1;j<=4;j++)rect(x+j*storey/4,z-j*storey/6,w+.6,o.d+.4,"#15162314")
   if(o.mat==="#583b29"){
    const tw=h*.97
    rect(x+storey,z-storey*.6,tw,tw*.8,"#0f223558")
    rect(x+storey,z-storey*.6,tw*.77,tw,"#0e262837")
    if(!low&&i%3!==0){
     const dir=i%2?1:-1
     d(x+dir*h*.38,h*.61,z+h*.22,h*.43,h*.39,h*.41,b.boxes[i+1].mat)
    }
   }
  }
  if(w===17.6&&o.d===16.8&&h===.35){
   // Vent fans, roof flashing, matching stack IDs, striped door lintels.
   const col=flares[Math.abs(Math.round(x+z))%5]
   for(const a of [-1,1]){
    d(x,y+.32,z+a*8.27,17.6,.15,.25,ink)
    d(x,y+.32,z+a*8.24,17.5,.07,.29,col)
    d(x,3.54,z+a*8.08,4.24,.42,.18,ink)
    d(x,3.62,z+a*8.18,3.77,.16,.08,col)
    if(!low){
     d(x+8.54*a,y*.5,z-5,.25,y*.5,1.05,ink)
     d(x+8.7*a,y*.5+.34,z-5,.13,y*.5-.4,.44,col)
     for(const side of [-1,1]){
      d(x+side*2.08,.04,z+a*8.06,.39,3.54,.19,steel)
      d(x+side*2.08,2.52,z+a*8.19,.24,.68,.09,col)
      d(x+side*5,2.83,z+a*8.13,4.33,.14,.53,ink)
     }
    }
   }
   d(x-3,y+1.53,z+2,3.52,.07,2.85,ink)
   if(!low)for(let f=-2;f<=2;f++)d(x-3,y+1.60,z+2+f*.46,3.22,.085,.16,stone)
  }
  if(w===2.6&&h===2.48){
   for(const a of [-1,1]){
    d(x,y+.23,z+a*2.96,.065,2.07,.08,ink)
    d(x+1.32*a,y+2.30,z,.09,.13,5.87,steel)
    if(!low){
     d(x+.83*a,y+.15,z,.068,2.2,6,silver)
     d(x+1.34*a,y+1.34,z+1.9,.05,.57,.84,cream)
     d(x+1.37*a,y+1.71,z+1.89,.04,.10,.7,ink)
    }
   }
  }
  if(w===2.1&&h===1.9&&o.d===16){
   // Jet paint, stabilizers, compressor faces and canopy frame.
   d(x,y+1.39,z+8.08,1.9,1.21,.38,steel)
   for(const a of [-1,1]){
    d(x+.47*a,y+1.55,z+8.3,.77,.77,.23,ink)
    d(x+.47*a,y+1.72,z+8.42,.48,.41,.09,"#b5402d")
    d(x+.47*a,y+1.82,z+8.49,.31,.22,.07,"#ffb448")
    d(x+3.1*a,y+1.42,z+2.36,3.98,.2,.29,steel)
    d(x+1.14*a,y+1.66,z,.22,.4,14.82,navy)
    d(x+.33*a,y+4.18,z+6,.084,.31,2.88,cream)
    d(x+.33*a,y+4.49,z+6,.083,.32,2.88,navy)
   }
   d(x,y+1.41,z-8.28,1.25,1.03,1.05,navy)
   d(x,y+2.74,z-3.85,1.57,.96,.16,silver)
   d(x,y+3.33,z-4.1,.24,.39,2.97,steel)
   for(const side of [-1,1]){
    d(x+side*5.8,y+1.74,z+.2,.44,.073,4.39,red)
    d(x+side*7.26,y+1.72,z+.22,.47,.44,4.68,navy)
    d(x+side*3,y+.18,z-.94,1.22,1.23,.20,ink)
    d(x+side*3,y+.41,z-1.08,.76,.76,.21,steel)
    d(x+side*3,y+.14,z+3.02,1.23,1.27,.44,ink)
    d(x+side*3,y+.46,z+3.27,.7,.65,.14,amber)
    d(x+side*.33,y+1.97,z+6,.085,.52,2.74,cream)
   }
  }
  if(o.mat===sand&&w===4&&o.d===4&&h>=8){
   for(const level of [.1,h-.96,h-.49])d(x,level,z,4.19,.36,4.19,level===h-.96?roof:cream)
   for(const s of [-1,1])d(x+s*1.35,.2,z,.24,h-.7,4.15,"#a67e48")
  }
  if(o.solid&&w===7&&o.d===3&&h===1.25){
   for(const a of [-1,1]){
    d(x,1.13,z+a*1.52,7.06,.1,.13,cream)
    d(x,.17,z+a*1.52,7.06,.12,.1,ink)
    d(x+a*2.88,.28,z,.19,.76,3.07,steel)
    if(!low)for(let k=-2;k<=2;k++)
     d(x+k*1.12,.42,z+a*1.52,1.04,.47,.12,k%2?roof:sand)
   }
  }
  if(w===8.5&&o.d===5&&h===.3){
   // Cloth market awnings.
   for(let j=-3;j<=3;j+=2)d(x+j,y-.23,z,1.05,.56,5.14,cream)
  }
 }

 const chunks=new Map<string,BoxSpec[]>()
 for(const o of b.boxes){
  const key=Math.floor(o.x/200)+":"+Math.floor(o.z/200)
  if(!chunks.has(key))chunks.set(key,[])
  chunks.get(key)!.push(o)
  if(o.solid&&o.y===0)rect(o.x+1.2,o.z+1.1,o.w+2.2,o.d+2.4,"#14223646")
 }
 const groundTex=new T.CanvasTexture(cv);groundTex.colorSpace=T.SRGBColorSpace;groundTex.anisotropy=4
 // The local radar shares the painted roads and exact solid footprints with the level.
 const topo=document.createElement("canvas")
 topo.width=topo.height=1440
 const tc=topo.getContext("2d")!
 tc.drawImage(cv,0,0,1440,1440)
 tc.fillStyle="#0219325c";tc.fillRect(0,0,1440,1440)
 tc.scale(.6,.6);tc.translate(HALF,HALF)
 for(const o of b.boxes)if(o.solid&&o.h>=1.15){
   tc.fillStyle=o.w*o.d<3?"#143726":"#d6d3bc"
   tc.fillRect(o.x-o.w*.5,o.z-o.d*.5,Math.max(o.w,2.4),Math.max(o.d,2.4))
 }
 for(const o of b.boxes)if(o.solid&&o.y>=3.9&&o.w>10&&o.d>9){
   tc.fillStyle="#eee1c1";tc.fillRect(o.x-o.w*.5,o.z-o.d*.5,o.w,o.d)
   tc.fillStyle="#9f9b8d";tc.fillRect(o.x-o.w*.5+2,o.z-o.d*.5+2,o.w-4,o.d-4)
 }
 group.userData.radar=topo
 // One repeating microtexture restores detail at eye level without a large atlas.
 const noise=document.createElement("canvas");noise.width=noise.height=128
 const nx=noise.getContext("2d")!
 for(let x=0;x<128;x+=4)for(let y=0;y<128;y+=4){
   const v=Math.floor(216+rnd()*32)
   nx.fillStyle="rgb("+v+","+v+","+v+")";nx.fillRect(x,y,4,4)
   nx.fillStyle=rnd()>.38?"#ffffff":"#b3b3b3";nx.fillRect(x+Math.floor(rnd()*3),y+Math.floor(rnd()*3),2,1)
 }
 const detail=new T.CanvasTexture(noise)
 detail.wrapS=detail.wrapT=T.RepeatWrapping
 detail.magFilter=T.NearestFilter
 const groundMat=new T.MeshLambertMaterial({map:groundTex})
 const elapsed={value:0}
 groundMat.onBeforeCompile=(shader)=>{
   shader.uniforms.xlGrain={value:detail}
   shader.uniforms.vTime=elapsed
   shader.fragmentShader="uniform sampler2D xlGrain;uniform float vTime;\n"+shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
    vec3 same=diffuseColor.rgb;
    float sea=smoothstep(.054,.135,same.g-same.r)*smoothstep(.066,.196,same.b-same.r);
    vec2 p=vMapUv*2400.;
    float grain=texture2D(xlGrain,p*.0625).r-.911;
    float fine=texture2D(xlGrain,p*.48).r-.911;
    diffuseColor.rgb *= 1.0+1.24*grain+fine*.57;
    if(sea>.01){
     vec2 q=floor(p*vec2(2.,6.))*.11;
     float spark=texture2D(xlGrain,q*vec2(.028,.075)+vec2(.0,vTime*.033)).r;
     float tide=texture2D(xlGrain,q*vec2(.061,.026)-vec2(.0,vTime*.017)).r;
     diffuseColor.rgb+=sea*(vec3(.04,.31,.26)*(spark+tide-1.819)+vec3(.133,.22,.21)*smoothstep(1.93,1.98,spark+tide));
    }`)
 }
 const ground=new T.Mesh(new T.PlaneGeometry(2400,2400),groundMat)
 ground.onBeforeRender=()=>{elapsed.value=(performance.now()*.001)%1000}
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;group.add(ground)
 const horizon=new T.Mesh(new T.PlaneGeometry(6800,6800),new T.MeshLambertMaterial({color:"#167794"}))
 horizon.rotation.x=-Math.PI/2;horizon.position.y=-.3;group.add(horizon)
 const geo=new T.BoxGeometry(1,1,1),mat=new T.MeshLambertMaterial({vertexColors:true})
 // Input dimensions are metres, not stretched unit-box UVs. Reuse a single
 // vertex program and sampler for all instanced blocks, even on large maps.
 function pattern(o:BoxSpec){
  if(o.mat===glass)return 1
  if(o.mat==="#583b29")return 2
  if(["#497441","#23724a","#94babc","#80a552",lime].includes(o.mat))return 3
  if(o.w===2.6&&o.h===2.48)return 4
  if(o.w>18&&o.d>16&&o.h>2||o.h===1.7&&o.d===4)return 5
  if(o.mat==="#f7c74d")return 6
  if(o.h>2.25&&Math.max(o.d,o.w)>3.96||o.h<.58&&o.w>=15&&o.d>=12)return 7
  return 0
 }
 mat.onBeforeCompile=shader=>{
  shader.uniforms.xlGrain={value:detail}
  const out="varying vec4 vStone;\n"
  shader.vertexShader=out+"attribute float ornament;\n"+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
   vec3 lengths=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   vec2 dims=abs(normal.x)>.5?lengths.zy:abs(normal.z)>.5?lengths.xy:lengths.xz;
   vStone=vec4(uv*dims,ornament,uv.y);`)
  shader.fragmentShader=out+"uniform sampler2D xlGrain;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
   vec2 p=vStone.xy;
   float t=vStone.z;
   float n=texture2D(xlGrain,p*.25).r-.911;
   float closeFade=1.0-smoothstep(35.,160.,vViewPosition.z);
   vec3 original=diffuseColor.rgb;
   if(t>.5&&closeFade>.01){
    if(t<1.5){
     vec2 grid=fract(p*vec2(.5,.8));
     vec2 joint=min(grid,1.0-grid);
     vec2 pix=max(fwidth(p)*vec2(.5,.8),vec2(.002));
     float g=smoothstep(.013,.013+pix.x,joint.x)*smoothstep(.012,.012+pix.y,joint.y);
     float shade=mix(.76,1.23,texture2D(xlGrain,(floor(p*vec2(.5,.8))+0.5)/128.).r);
     float bulb=step(.966,texture2D(xlGrain,(floor(p*vec2(.5,.8))*vec2(4.,2.)+0.5)/128.).r);
     float streak=step(.73,fract(.18*p.x-.21*p.y));
     vec3 sky=diffuseColor.rgb*(.78+vStone.w)+vec3(.18,.29,.45)*vStone.w*vStone.w+streak*.059;
     diffuseColor.rgb=mix(vec3(.016,.039,.08),mix(sky*shade,vec3(1.,.51,.19)*(.65+.45*vStone.w),bulb*.82),g);
    }else if(t<2.5){
     float bark=texture2D(xlGrain,p*vec2(.37,.042)).r;
     diffuseColor.rgb*=1.+(bark-.911)*2.86+n*.81;
    }else if(t<3.5){
     float leaf=texture2D(xlGrain,floor(p*5.)*.023).r;
     diffuseColor.rgb*=.85+vStone.w*.27+(leaf-.911)*2.6;
    }else if(t<4.5){
     float seam=fract(p.x*3.);
     diffuseColor.rgb*=.68+step(.21,seam)*.32+.24*(1.-step(.3,seam))*step(.22,seam)+n*.75;
    }else if(t<5.5){
     float line=texture2D(xlGrain,floor(p*vec2(1.38,4.))*.01).r;
     diffuseColor.rgb*=1.+n*1.07+(line-.911)*1.59;
    }else if(t<6.5){
     diffuseColor.rgb*=1.+(texture2D(xlGrain,p*vec2(.46,.19)).r-.911)*2.;
    }else{
     vec2 g=fract(p*vec2(.44,.67));
     float a=min(g.x,g.y);
     diffuseColor.rgb*=.72+.43*step(.013,a)-.16*step(.03,a)+n*.72;
    }
    diffuseColor.rgb=mix(original,diffuseColor.rgb,closeFade);
   }`)
 }

 const pos=geo.attributes.position,arr=[]
 for(let i=0;i<pos.count;i++){
   const light=pos.getY(i)<0?.68:1;arr.push(light,light,light)
 }
 geo.setAttribute("color",new T.Float32BufferAttribute(arr,3))
 const units:T.InstancedMesh[]=[],m=new T.Matrix4(),col=new T.Color()
 for(const list of chunks.values()){
  const chunk=geo.clone()
  chunk.setAttribute("ornament",new T.InstancedBufferAttribute(Float32Array.from(list.map(pattern)),1))
  const mesh=new T.InstancedMesh(chunk,mat,list.length)
  list.forEach((o,i)=>{m.makeScale(o.w,o.h,o.d);m.setPosition(o.x,o.y+o.h/2,o.z);mesh.setMatrixAt(i,m);mesh.setColorAt(i,col.set(o.mat))})
  mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.castShadow=!low;group.add(mesh);units.push(mesh)
 }
 b.floor("base",0)
 return {group,solids:b.solidsAABB(),bounds:{x0:-1199.6,z0:-1199.6,x1:1199.6,z1:1199.6},lights:[],dispose(){
  units.forEach(m=>{m.geometry.dispose();m.dispose()});geo.dispose();mat.dispose();groundTex.dispose()
  for(const obj of [ground,horizon,cause]){obj.geometry.dispose();obj.material.dispose()}
  detail.dispose();topo.width=topo.height=noise.width=noise.height=cv.width=cv.height=1
 }}
}

