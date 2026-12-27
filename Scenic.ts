import * as T from "three"
import type {MapDef} from "./maps"
import type {MapBuilder,MatSpec} from "./mapBuilder"

// Separate generator so the art pass can never change a level's random layout.
function seed(key:string){
 let value=1234567
 for(const a of key)value=(Math.imul(value,31)+a.charCodeAt(0))>>>0
 return ()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296)
}
type Brush=CanvasRenderingContext2D
const canvas=(w:number,h=w)=>{
 const tile=document.createElement("canvas")
 tile.width=w;tile.height=h;return tile.getContext("2d")!
}
function baked(c:Brush){
 const t=new T.CanvasTexture(c.canvas)
 t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.colorSpace=T.SRGBColorSpace;t.wrapT=t.wrapS=T.RepeatWrapping;t.anisotropy=4
 return t
}
export function relief(key:string,map:string,mat:MatSpec){
 const k=key.toLowerCase(),s=mat.tex
 if(!mat.additive&&/^(water|jwater|sea)$/.test(k))return "ocean"
 if(mat.additive||mat.opacity!=null||mat.emissive||s==="grid"||s==="stripes"&&map!=="citadel")return ""
 if(/(glass)/.test(k))return "glazing"
 if(s==="windows")return "windows"
 if(k==="trim"&&map==="citadel")return "masonry"
 if(/grass|moss|lawn|field/.test(k))return "turf"
 if(/leaf|pine|palm|vine/.test(k))return "foliage"
 if(/snow|ice/.test(k)||map==="ice"&&["floor","dark","deep"].includes(k)||map==="arctic"&&k==="slab")return k==="snow"?"snow":"ice"
 if(/trunk|bark|plank|wood|dock|crate/.test(k)&&!["bunker3","vault","subway","neocity"].includes(map))return "timber"
 if(/asphalt|road|yard/.test(k))return "pavement"
 if(/stone|cliff|rock|stucco/.test(k)||map==="citadel"&&s==="tile")return "masonry"
 if(/sand/.test(k)||s==="sand")return "dune"
 if(s==="metal")return "steel"
 if(s==="tile"||k==="slab"||k==="wall")return ["industrial","vault","neocity","subway","cyber","bunker3"].includes(map)?"hatch":"tile"
 if(s==="plain")return "plaster"
 return ""
}

export function paintSurface(kind:string){
 const c=canvas(256),r=seed(kind)
 const fill=(x:number,y:number,w:number,h:number,tone:string)=>{c.fillStyle=tone;c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))}
 const gray=(v:number)=>"rgb("+v+","+v+","+v+")"
 const grain=(count:number,w:number,h:number,contrast:number)=>{
  for(let i=0;i<count;i++){
   const x=r()*256,y=r()*256,m=1+r()*w,n=1+r()*h
   c.globalAlpha=r()*contrast
   fill(x,y,m,n,r()>.52?"#fff":"#12223e")
  }
  c.globalAlpha=1
 }
 const screw=(x:number,y:number)=>{
  fill(x-2,y-2,5,5,"#4d5663");fill(x-1,y-1,3,3,"#a0a9ac");fill(x-1,y-1,3,1,"#e4f1f3")
 }
 fill(0,0,256,256,"#eeeeee")
 let emissive:T.CanvasTexture|undefined
 if(kind==="windows"){
  const lit=canvas(256)
  lit.fillStyle="#000";lit.fillRect(0,0,256,256)
  for(let y=0;y<256;y+=64)for(let x=0;x<256;x+=64){
   const on=r()>.72
   fill(x,y,64,64,gray(208+Math.floor(r()*42)))
   fill(x,y+58,64,5,"#9097a1");fill(x,y+57,64,1,"#fff")
   fill(x+6,y+7,53,47,"#242b39");fill(x+8,y+9,48,41,on?"#eaaf68":"#344d71")
   if(on){
    lit.fillStyle=r()>.35?"#ffab56":"#ffd28c";lit.fillRect(x+8,y+9,48,41)
    lit.fillStyle="#241b16";lit.fillRect(x+30,y+9,3,41);lit.fillRect(x+9,y+20,46,2)
    if(r()>.55)lit.fillRect(x+10,y+35,16,15)
   }else{
    fill(x+9,y+10,45,17,"#6689a8")
    fill(x+9,y+10,45,6,"#82a3bd")
   }
   fill(x+30,y+9,3,41,"#222c41");fill(x+9,y+20,47,2,"#222b35");fill(x+3,y+53,58,3,"#fff")
  }
  emissive=baked(lit)
 }else if(kind==="glazing"){
  const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,"#ecfbff");g.addColorStop(.58,"#a7c8e5");g.addColorStop(1,"#57789b")
  c.fillStyle=g;c.fillRect(0,0,256,256)
  for(let i=0;i<64;i++){fill(218-i*4,i*4,25,4,"#ffffff2e");fill(253-i*4,i*4,7,4,"#ffffff1d")}
  fill(0,0,256,5,"#495664");fill(0,0,4,256,"#4a5864");fill(0,6,256,3,"#dbf1ff")
 }else if(kind==="tile"||kind==="masonry"||kind==="hatch"){
  const brick=kind==="masonry",metal=kind==="hatch",w=brick?128:metal?128:64,h=brick?56+8:w
  fill(0,0,256,256,brick?"#827d74":"#6c737b")
  for(let j=0;j<256/h;j++)for(let i=-1;i<256/w;i++){
   const x=i*w+(brick&&j%2?64:0),y=j*h
   fill(x+1,y+1,w-2,h-2,gray(219+Math.floor(r()*32)))
   fill(x+1,y+1,w-3,2,"#ffffff");fill(x+1,y+1,2,h-5,"#f7f7f7")
   fill(x+w-4,y+2,3,h-4,"#1d334233");fill(x+2,y+h-5,w-4,4,"#16304530")
   if(brick)for(let j=0;j<14;j++)fill(x+r()*(w-22),y+r()*h,3+r()*15,1+r()*5,r()<.42?"#ffffff65":"#3f33301e")
   if(metal){
    for(const dx of [9,w-9])for(const dy of [9,h-9])screw(x+dx,y+dy)
    fill(x+18,y+12,w-36,2,"#9dabad");fill(x+26,y+16,w-51,1,"#fff")
    for(let i=0;i<6;i++)fill(x+15+i*8,y+104,4,10,i%2?"#787a79":"#54606d")
    fill(x+76,y+81,32,28,"#a2aaae")
    for(let i=0;i<4;i++){fill(x+78,y+83+i*6,27,3,"#465462");fill(x+78,y+86+i*6,27,1,"#f2ffff")}
   }
  }
  grain(2600,4,1,.103)
 }else if(kind==="steel"){
  for(let i=0;i<8;i++){
   const x=i*32
   fill(x,0,32,256,gray(227+r()*25));fill(x,0,6,256,"#86919f");fill(x+6,0,4,256,"#cad4dc");fill(x+10,0,4,256,"#fff")
   for(let j=0;j<8;j++)fill(x+14+r()*16,256-r()*44,2,47,"#63533522")
  }
  for(const y of [0,128]){
   fill(0,y,256,12,"#bbc5c8");fill(0,y+11,256,2,"#526678");fill(0,y+1,256,2,"#fff")
   for(let j=0;j<4;j++)screw(24+j*64,y+6)
  }
  grain(1400,1,7,.081)
 }else if(kind==="timber"){
  for(let j=0;j<4;j++){
   const y=j*64
   fill(0,y,256,64,gray(212+r()*42));fill(0,y,256,3,"#594e4b");fill(0,y+3,256,3,"#fffff8")
   for(let k=0;k<57;k++)fill(r()*242,y+6+r()*52,r()*83,r()*2,r()>.5?"#fff5de3a":"#61391c25")
   for(const x of [12,242])screw(x,y+18)
  }
 }else if(kind==="ice"||kind==="snow"){
  fill(0,0,256,256,"#e5f7ff");grain(1300,13,9,.087)
  for(let i=0;i<(kind==="ice"?6:2);i++){
   const ox=r()*255,oy=r()*228,dir=r()>.5?1:-1
   for(let j=0;j<22;j++){
    const x=(ox+j*4+256)%256,y=(oy+dir*(j*3+7*Math.sin(.28*j))+256)%256
    fill(x,y,6,6,"#95b3d753");fill(x,y,6,3,"#ffffffc0")
   }
  }
  for(let i=0;i<30;i++){const x=r()*250,y=r()*250;fill(x,y,7,1,"#fff");fill(x+3,y-3,1,7,"#fff")}
 }else if(kind==="ocean"){
  fill(0,0,256,256,"#cdf5ff")
  grain(1100,24,2,.22)
  for(let i=0;i<21;i++){
   const x=r()*256,y=r()*256
   for(let j=0;j<4;j++)fill((x+j*7)%256,(y+2*Math.sin(j))%256,7,2,"#fff")
  }
 }else if(kind==="turf"||kind==="foliage"){
  const field=kind==="turf"
  fill(0,0,256,256,"#e6f4ce")
  grain(1200,field?13:19,field?6:15,field?.18:.34)
  for(let i=0;i<830;i++){
   const x=r()*253,y=r()*253
   fill(x,y,3,6,"#162f392b");fill(x,y-1,3,3,"#f5ffd281")
   if(i%4===0)fill(x+4,y-2,3,4,"#fbffca94")
  }
 }else if(kind==="dune"){
  grain(4300,3,2,.119)
  for(let j=0;j<11;j++)for(let x=0;x<256;x+=4){
   const y=j*24+5*Math.sin(x*.049+j*1.3)+2*Math.cos(x*.074+j)
   fill(x,y,4,3,"#8154431a");fill(x,y-2,4,2,"#ffffff7b")
  }
 }else{
  grain(2600,6,3,.12);grain(5400,2,1,.15)
  if(kind==="pavement")for(let i=0;i<4;i++)fill(48+i*4,0,2,256,"#30354420")
 }
 return {map:baked(c),emissive}
}


// Architectural details lie on existing surfaces. They never enter collision,
// bot navigation, loot placement, or overhead markers.
export function inlays(b:MapBuilder,id:string){
 const r=seed("motif/"+id), cold=["arctic","ice"].includes(id)
 const old=["citadel","desert","jungle"].includes(id),night=["neocity","milad","cyber","subway"].includes(id)
 const industrial=["harbor","industrial","gulf","bunker3","shipment","vault"].includes(id)
 b.mat("_rim",{color:cold?"#e9ffff":old?"#eac58c":"#d9d9c9",tex:"none"})
 b.mat("_enamel",{color:old?"#804a34":cold?"#488aba":"#213347",tex:"none",rough:.43,metal:.14})
 b.mat("_brass",{color:old?"#efb345":night?"#89c4ff":industrial?"#fc9836":"#839fb1",tex:"none",metal:.25,rough:.4})
 const lamp=night?(id==="milad"?"#ffc380":id==="subway"?"#7af7ac":"#31efef"):cold?"#aef4ff":old?"#ffa139":"#ffe195"
 b.mat("_diode",{color:lamp,tex:"none",emissive:lamp,emissiveIntensity:night?1.05:.36})
 const size=b.boxes.length,limit=b.hx>165?1180:810,D=b.deco.bind(b)
 for(let i=0;i<size&&b.boxes.length<size+limit;i++){
  const o=b.boxes[i],m=b.mats[o.mat]
  if(!o.solid||!m||m.additive||m.opacity!==undefined||o.y<-.01||o.h<1.38||o.y>10) continue
  const wide=o.w>=o.d,length=Math.max(o.w,o.d),depth=Math.min(o.w,o.d)
  if(length<1.42||length>28||depth<.27||/leaf|trunk|pine|water|snow|rock|cliff|glass|hedge|tree/i.test(o.mat))continue
  if(b.hx>165&&r()>.28)continue
  const storage=/crate|cargo|cont|barrel/i.test(o.mat)||o.h<=2.25&&depth>1.3&&length<3.8&&!old
  for(const side of [-1,1]){
   const face=(u:number,v:number,w:number,h:number,t:number,mat:string)=>{
    const z=side*(depth/2+t*.5-.004)
    D(o.x+(wide?u:z),o.y+v,o.z+(wide?z:u),wide?w:t,h,wide?t:w,mat)
   }
   if(storage){
    face(length*.19,o.h*.54,length*.26,.29,.04,"_rim")
    for(let n=0;n<5;n++)face(length*.14+n*.04,o.h*.61,.018+n%2*.01,.102,.056,"_enamel")
    face(-length*.33,o.h*.17,.14,.13,.048,"_brass")
    continue
   }
   if(old&&length<2.65&&o.h>2.8){
    face(0,o.h-.36,length,.17,.066,"_brass")
    face(0,o.h-.51,length,.132,.066,"_enamel")
    face(0, .38,length,.178,.044,"_enamel")
    for(let j=0;j<3;j++){
     face(0,o.h-.92-j*.231,.41-j*.095,.132,.055,"_brass")
     face(0,o.h-.90-j*.231,.224-j*.07,.088,.071,"_enamel")
    }
    continue
   }
   if(o.h<2.1||length<2.65)continue
   const x0=length*.5-.26
   if(cold){
    for(let j=0;j<5;j++){
     const n=.10+r()*.4
     face(-x0+r()*(length-.54),o.h-n-.05,.14+r()*.26,n,.068,"_rim")
    }
    face(0,o.h-.11,length,.084,.093,"_rim")
   }else if(old){
    face(0,o.h-.40,length,.13,.055,"_enamel")
    face(0,o.h-.49,length,.043,.061,"_brass")
    const step=Math.max(2,Math.floor(length/2.5))
    for(let j=0;j<step;j++){
     const off=length*((j+.5)/step-.5)
     face(off,o.h-.69,.27,.54,.07,"_enamel")
     face(off,o.h-.60,.12,.35,.081,"_brass")
     face(off,o.h-.50,.20,.13,.092,"_rim")
    }
   }else if(industrial){
    const u=x0*.69,v=Math.min(o.h-.88,2.2)
    face(u,v,.92,.6,.05,"_enamel")
    for(let j=0;j<4;j++)face(u,v+.08+j*.10,.72,.044,.076,"_brass")
    face(u-.22,v+.51,.25,.056,.09,"_diode")
    for(const k of [-1,1])face(k*x0,0,.135,o.h,.068,"_enamel")
   }else if(night||m.tex==="windows"){
    face(-x0,0,.17,o.h,.075,"_enamel")
    face(-x0,.24,.055,o.h-.48,.098,"_diode")
    face(0,o.h-.36,length,.15,.062,"_enamel")
    for(let j=0;j<3;j++)face(x0-.28*j,o.h-.34,.17,.10,.079,"_diode")
   }else{
    face(x0,.08,.14,o.h-.08,.078,"_brass")
    face(x0-.42,1.79,.52,.25,.048,"_enamel")
    face(x0-.42,1.83,.42,.12,.083,"_diode")
    face(x0-.42,2.01,.6,.065,.11,"_brass")
   }
  }
 }
}

// One cylindrical, alpha-masked layer around the sky. Each skyline wraps
// periodically with one full revolution, and travels with the camera.
export function farScenery(def:MapDef){
 const id=def.id,W=2048,H=384,c=canvas(W,H),r=seed("distance/"+id)
 const arctic=id==="ice"||id==="arctic",night=["cyber","neocity","milad"].includes(id)
 const coast=["gulf","harbor","shipment","island"].includes(id),dry=["desert","bunker3"].includes(id)
 const forest=id==="jungle"||id==="villa",city=night||["city","circuit","shipment","harbor","gulf"].includes(id)
 const tint=(a:string,b:string,f:number)=>"#"+new T.Color(a).lerp(new T.Color(b),f).getHexString()
 const stamp=(x:number,y:number,w:number,h:number,col:string)=>{
  c.fillStyle=col;c.fillRect(x,y,w,h)
  if(x+w>W)c.fillRect(x-W,y,w,h)
  if(x<0)c.fillRect(x+W,y,w,h)
 }
 if(arctic||id==="cyber"){
  for(let i=0;i<W;i+=3){
   const f=i/W*2*Math.PI,y=44+23*Math.sin(f*4)+13*Math.cos(f*9+1)
   const g=c.createLinearGradient(0,y,0,y+90)
   g.addColorStop(0,"#9864ff00");g.addColorStop(.59,"#74e6ec26");g.addColorStop(.86,"#63ffde66");g.addColorStop(1,"#86fdfe00")
   c.fillStyle=g;c.fillRect(i,y,3,88+r()*9)
  }
 }
 const base=arctic?"#477cb0":dry?"#aa5036":forest?"#18564c":night?"#171535":coast?"#44567b":"#575580"
 for(let layer=0;layer<3;layer++){
  const dark=tint(base,def.fog,night?.26-layer*.09:.63-layer*.18)
  const hue=tint(dark,def.sky[1],.32),lit=tint(dark,def.sun.color,.29)
  for(let i=0;i<W;i+=4){
   const a=i/W*Math.PI*2
   const noise=Math.sin(a*7+layer)*.34+Math.sin(a*16+layer*7)*.14+Math.cos(a*31)*.08
   const h=Math.max(4,Math.floor((.69+noise+r()*.036)*(arctic?159:coast?53:forest?109:dry?94:83)-layer*13))
   const y=250-Math.floor(h/(dry?16:4))*(dry?16:4)
   stamp(i,y,4,H-y,dark)
   if(Math.cos(a*7+layer)>.21)stamp(i,y,4,Math.floor(h*.72),hue)
   if(arctic&&h>72)stamp(i,y,4,Math.floor((h-62)*.49+r()*7),tint("#f4fcff",dark,.16+layer*.12))
   if(dry){stamp(i,y,4,4,lit);stamp(i,y+10,4,4,hue)}
   if(forest&&i%16===0){stamp(i,y-9,15,12,dark);stamp(i+4,y-15,9,10,dark)}
  }
 }
 if(city){
  for(let n=0;n<2;n++)for(let x=0;x<W;){
   const w=Math.floor(r()*22+13),h=Math.floor(24+r()*(coast?39:night?112:87)),y=259-h
   const col=tint(base,def.fog,.08+r()*.14+n*.04),shadow=tint(col,"#101a37",.40)
   stamp(x,y,w,h,col);stamp(x,y,w*.31,h,shadow)
   if(r()<.59){stamp(x+4,y-6,w-9,8,col);stamp(x+6,y-16,2,12,col);stamp(x+6,y-18,2,2,"#ff9b74")}
   for(let j=y+5;j<246;j+=7)for(let k=x+3;k<x+w-4;k+=6)if(r()>.44)
    stamp(k,j,4,3,night?(r()>.6?"#ffd087a6":"#76d8ff8a"):"#e6f4ff4e")
   if(night&&r()>.64)stamp(x+w-4,y+1,2,h*.67,r()>.46?"#6defff":"#ef78c1")
   x+=w+Math.floor(r()*(coast?77:14))
  }
 }
 const mist=c.createLinearGradient(0,164,0,290)
 mist.addColorStop(0,def.fog+"00");mist.addColorStop(1,def.fog+"dc")
 c.globalCompositeOperation="source-atop";c.fillStyle=mist;c.fillRect(0,0,W,H)
 const tex=baked(c);tex.wrapT=T.ClampToEdgeWrapping
 const geo=new T.CylinderGeometry(474,474,456,128,1,true)
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:night?.92:.76,side:T.BackSide,depthWrite:false,fog:false})
 const ring=new T.Mesh(geo,mat)
 ring.position.y=69;ring.renderOrder=-7;ring.frustumCulled=false
 return {ring,resources:[geo,mat,tex]}
}

