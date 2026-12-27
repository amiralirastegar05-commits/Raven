import * as T from "three"
import {Blocks, METAL as M, LIGHT as L, RUBBER as R, WOOD as W, GLASS as G} from "./Blockwork"
import {getWeapon} from "./weapons"

type Stock="walnut"|"frame"|"bull"|"servo"|"cheek"|"wing"|"blade"|"brace"
type Tube="thin"|"coil"|"suppress"|"fork"|"brake"|"vent"|"shard"|"stack"
type Feed="flush"|"box"|"slant"|"twin"|"rear"|"drum"|"cell"
type Model=[Stock,Tube,Feed,number,number,string,string]
/** Distinct silhouettes. All dimensions below are visual and local to the model. */
export const frames:Record<string,Model>={
 awm:["walnut","thin","flush",1.08,.46,"#985432","#d89855"],
 atlas:["cheek","brake","box",1.14,.42,"#ae8347","#ebc793"],
 falcon:["frame","vent","slant",.93,.48,"#43635a","#b1d979"],
 tundra:["brace","suppress","box",1.23,.57,"#e1ebfa","#317292"],
 drake:["wing","fork","twin",1.17,.54,"#761e30","#ff9c34"],
 seer:["bull","coil","rear",.89,.38,"#288682","#b8f1ba"],
 sirocco:["walnut","brake","slant",1.21,.56,"#d4ad72","#884125"],
 reef:["bull","suppress","rear",.83,.41,"#24617b","#fa785c"],
 cinder:["servo","stack","drum",1.07,.42,"#693332","#cb6e37"],
 prism:["blade","shard","cell",1.13,.37,"#755fb0","#fcd5ff"],
 snowfall:["frame","suppress","twin",1.03,.52,"#f1f8ff","#5a88b2"],
 rukh:["cheek","vent","flush",1.2,.53,"#3d4344","#e19525"],
 lotusx:["wing","shard","rear",.99,.43,"#812d55","#ffb5ce"],
 harrier:["frame","thin","box",.89,.32,"#6f8343","#dbcf80"],
 comet:["blade","vent","slant",1.28,.6,"#b35934","#ffe69f"],
 dynamo:["servo","coil","cell",1.04,.41,"#254f91","#debd7c"],
 umbra:["blade","suppress","flush",1.2,.61,"#402866","#9b64c0"],
 zenith:["wing","thin","drum",1.25,.48,"#ecc36a","#f8f3d9"],
 surge:["brace","fork","cell",1.16,.41,"#156278","#c7ffff"],
 lynx:["bull","brake","rear",.92,.47,"#cadae1","#3098ae"],
 solstice:["walnut","coil","box",1.18,.59,"#85451f","#ffbd50"],
 rail:["servo","fork","twin",1.24,.44,"#475570","#89fdff"],
 heavy:["brace","brake","drum",1.31,.67,"#353c45","#c49a58"],
 viper:["frame","stack","slant",1.01,.44,"#305d40","#a4df32"],
 nova:["bull","shard","rear",1.07,.5,"#5b497b","#be8cf5"],
 titan:["cheek","stack","twin",1.22,.56,"#ad7331","#eeda9b"],
 ghost:["blade","suppress","slant",1.09,.45,"#414e3e","#879568"]
}
const gunmetal="#354150",rubber="#151c27",black="#0a111c",edge="#899aa9",silver="#e0e6ea"
export function details(id:string,fp=false){
 const [stock,tube,feed,end,fore,paint,trim]=frames[id]||frames.awm
 const light=getWeapon(id).accent,b=new Blocks()
 // Body in side-elevation coordinates. x points to the muzzle, y is height.
 const p=(x:number,y:number,len:number,h:number,w:number,c:string,m=M,tilt=0,off=0,roll=0)=>b.add(off,y,-x,w,h,len,c,m,tilt,roll)
 const both=(x:number,y:number,len:number,h:number,w:number,c:string,m=M,tilt=0,offset=.051,roll=0)=>{
  for(const a of [-1,1])p(x,y,len,h,w,c,m,tilt,a*offset,a*roll)
 }
 const main=stock==="walnut"?W:M
 const long=stock==="bull"||feed==="rear"
 const deep=feed==="drum"||stock==="brace"
 p(-.018,0,.485,deep?.138:.115,.092,gunmetal)
 p(.045,.054,.394,.021,.081,rubber,R)
 p(-.068,.011,.233,.066,.097,paint,main)
 p(-.197,.008,.072,.118,.089,black)
 p(-.15,-.117,.079,.173,.065,rubber,R,.26)
 for(let i=0;i<5;i++)p(-.135-i*.0068,-.091-i*.023,.081,.009,.071,gunmetal,M,.26)
 p(-.043,-.104,.126,.015,.022,gunmetal);p(.018,-.073,.016,.076,.018,edge,M,.12)
 p(-.063,-.075,.012,.05,.024,trim,M,-.32)
 // Low sights and a receiver rail leave the view clear when firing from the hip.
 p(-.02,.067,.265,.012,.067,gunmetal)
 for(let i=0;i<9;i++)p(-.136+i*.029,.077,.017,.011,.076,id==="zenith"?trim:edge)
 p(-.18,.059,.046,.017,.084,paint);both(-.18,.076,.029,.03,.013,black,M,0,.031)
 both(-.18,.081,.031,.009,.014,light,L,0,.031)
 p(-.172,.028,.034,.014,.091,trim)
 p(-.185,-.011,.023,.013,.099,light,L)
 both(-.029,.01,.147,.037,.008,rubber,R,0,.051)
 both(-.04,.016,.118,.011,.009,edge,M,0,.056)
 both(-.115,.005,.033,.031,.012,trim,M,0,.057)
 if(!long&&stock!=="wing"){p(-.119,-.017,.02,.025,.089,edge,M,0,-.078);p(-.121,-.018,.044,.036,.035,black,R,0,-.123)}
 both(.112,.007,.123,.09,.015,paint,main,0,.048)
 for(let i=0;i<3;i++)both(.082+.029*i,.015,.016,.047,.005,i===0?light:trim,i===0?L:M,-.35,.057)
 // The stock sits behind the near plane of the first person camera.
 if(!fp){
  if(long){p(-.4,.002,.392,.148,.111,paint);p(-.478,.083,.253,.04,.109,gunmetal);p(-.384,.009,.293,.051,.114,black);p(-.398,.017,.234,.015,.118,light,L)}
  else if(stock==="walnut"){
   p(-.405,-.013,.405,.113,.09,paint,W,.11);p(-.495,-.068,.236,.078,.091,paint,W,.18)
   p(-.455,.038,.206,.03,.085,trim,W);both(-.478,-.057,.195,.015,.008,trim,W,.11,.045)
  }else if(stock==="frame"||stock==="blade"){
   p(-.421,.029,.403,.043,.079,paint);p(-.41,-.047,.375,.026,.057,edge,M,.33)
   p(-.552,-.037,.074,.178,.057,gunmetal,M,-.12)
   if(stock==="blade"){p(-.472,.064,.23,.033,.079,trim,M,.078);p(-.408,-.092,.289,.019,.062,paint,M,.37)}
   else both(-.335,.027,.131,.012,.015,light,L,0,.041)
  }else if(stock==="servo"){
   for(const a of [-1,1])p(-.414,a*.037,.374,.019,.044,edge)
   p(-.562,.003,.128,.139,.085,paint)
   for(let j=0;j<4;j++)p(-.5+j*.056,0,.018,.112,.064,j%2?trim:gunmetal)
  }else if(stock==="cheek"){
   p(-.427,.006,.42,.071,.074,gunmetal);p(-.483,.064,.232,.059,.083,paint)
   p(-.547,-.06,.146,.114,.079,paint,M,-.22);p(-.397,-.082,.141,.029,.062,edge)
   for(const t of [-.54,-.411])p(t,.063,.021,.052,.086,trim)
  }else if(stock==="wing"){
   for(let j=0;j<5;j++)p(-.302-j*.065,.028-.017*j,.144,.146-j*.014,.082+j*.002,j%2?trim:paint,M,-.27)
   for(let j=0;j<3;j++)p(-.399-j*.066,.097,.236,.032,.049,j===1?light:trim,j===1?L:M,-.36)
  }else{
   p(-.41,.016,.406,.077,.084,edge);p(-.454,-.052,.343,.066,.061,gunmetal,M,.23)
   p(-.522,-.011,.182,.199,.114,paint);for(let i=0;i<3;i++)both(-.58+i*.052,.003,.022,.129,.012,black,R,-.31,.058)
  }
  p(-.612,-.021,.044,deep?.235:.203,.108,rubber,R);p(-.635,-.024,.012,.164,.101,trim)
 }
 // Magazine and feed silhouettes.
 if(feed==="drum"){
  for(const d of [-1,1])for(let i=0;i<4;i++)p(.054,-.153,.201,.081,.102,i===3?paint:gunmetal,M,i*.7854,d*.057)
  both(.054,-.153,.135,.135,.025,rubber,R,.7854,.109);both(.054,-.153,.067,.067,.025,trim,M,.7854,.13)
 }else if(feed==="cell"){
  p(.06,-.116,.164,.13,.115,rubber);p(.06,-.192,.174,.029,.119,paint)
  for(let i=0;i<5;i++)p(.006+i*.027,-.121,.016,.09,.121,i===0?trim:light,L,.08)
 }else if(feed==="flush"){
  p(.061,-.074,.146,.046,.081,rubber);p(.063,-.092,.121,.023,.091,paint)
 }else {
  const x=feed==="rear"?-.416:.069,a=feed==="slant"?.38:feed==="rear"?-.18:.08
  p(x,-.134,.101,.202,.064,gunmetal,M,a)
  for(let i=-1;i<=1;i++)p(x+i*.026,-.143,.012,.139,.068,i?black:paint,R,a)
  p(x+.105*a,-.234,.117,.028,.081,paint,M,a)
  p(x+.096*a,-.215,.105,.012,.073,trim,M,a)
  if(feed==="twin")p(.125,-.127,.074,.156,.044,trim,M,.18,-.054)
 }
 // Forend shells, muzzle brakes and barrel spines.
 const mid=(fore+.132)*.5,span=fore-.132
 p((end+.136)*.5,.008,end-.136,.039,.037,gunmetal)
 p(mid,-.002,span,.102,deep?.119:.1,paint,main)
 p(mid,-.038,span+.017,.038,.097,rubber,R)
 p(mid,.049,span-.021,.017,.078,trim)
 for(let j=0;j<Math.floor(span/.042);j++){
   const x=.153+.042*j
   both(x,.013,.021,.039,.011,(j===1||j===3)&&main!==W?light:black,j===1||j===3?G:R,-.23,deep?.062:.051)
   if(!long&&main!==W)p(x,.063,.024,.014,.078,gunmetal)
 }
 p(fore,.004,.046,.115,.11,black);p(fore+.019,.005,.016,.112,.119,trim)
 const open=end-fore
 if(tube==="thin"){
  p(fore+.08,.008,.15,.059,.057,edge)
  p(end-.077,.008,.154,.059,.062,rubber)
  for(let j=0;j<3;j++)p(end-.011-.028*j,.008,.011,.067,.069,j===2?trim:edge)
 }else if(tube==="suppress"){
  const l=Math.min(.38,open*.8)
  p(end-l*.5,.008,l,.091,.092,paint)
  p(end-l+.058,.008,.103,.096,.097,black)
  for(let j=0;j<5;j++)p(end-.015-j*.023,.008,.009,.096,.098,j===4?trim:gunmetal)
  both(end-l*.53,.008,l*.64,.021,.009,black,R,0,.046)
 }else if(tube==="coil"||tube==="stack"){
  p(end-open*.5,.008,open,.063,.06,tube==="coil"?light:trim,tube==="coil"?L:M)
  for(let i=0;i<7;i++){
   const w=tube==="coil"?.093+.039*Math.sin(i*.53):.16-.013*i
   p(fore+.054+i*(open-.095)/6,.008,open*(tube==="coil"?.071:.106),w,w,i%2?paint:gunmetal)
  }
 }else if(tube==="fork"||tube==="shard"){
  const shard=tube==="shard"
  for(let j=0;j<(shard?4:2);j++){
   const a=j*(shard?Math.PI/2:Math.PI),x=Math.cos(a),y=Math.sin(a)
   const l=open*(shard?.87:1)
   p(fore+l*.5,.008+y*.052,l,.069,.036,paint,M,0,x*.055,a)
   p(fore+l*.48,.008+y*.074,l*.89,.016,.041,light,L,0,x*.069,a)
   p(fore+l*.88,.008+y*.052,l*.19,.085,.043,trim,M,0,x*.055,a)
  }
  p(fore+open*.55,.008,open*.9,.032,.03,light,L)
 }else{
  const vent=tube==="vent",l=vent?open*.68:.161
  p(end-l*.5,.008,l,.096,vent?.079:.112,gunmetal)
  for(let j=0;j<(vent?6:3);j++)p(end-.021-(l-.033)*j/(vent?5:2),.008,.017,.11,vent?.091:.132,j===0?trim:black)
  p(fore+open*.21,.008,open*.37,.054,.051,edge)
 }
 p(end,.008,.014,.049,.051,black,R)
 p(end+.009,.008,.006,.024,.024,light,G)

 // Hand-authored signature parts are visible from the side and from the shoulder.
 const fins=(start:number,num:number,delta:number,k:number,col=trim)=>{
  for(let i=0;i<num;i++){
   const h=.116-i*.009
   both(start+delta*i,.045,.039,h,.024,i%2?paint:col,M,k,.068,.19)
   both(start+delta*i-h*Math.sin(k)*.47,.045+h*Math.cos(k)*.49,.044,.019,.027,light,L,k,.076,.19)
  }
 }
 const support=(t:number,l:number,roll:number)=>{
  both(t,-.038,.079,.087,.021,edge,M,0,.068)
  both(t+.038,-.045-l*.44,.027,l,.031,rubber,R,-.26,.092,roll)
  both(t+.073,-.04-l*.86,.067,.034,.05,trim,M,0,.095+l*.23)
 }
 switch(id){
  case "awm":
   p(.428,-.02,.216,.063,.078,paint,W,.11);both(.324,-.016,.226,.007,.006,trim,M,0,.053)
   p(-.086,.092,.127,.027,.059,rubber);p(-.086,.108,.096,.008,.017,light,G);break
  case "falcon":fins(.193,4,.064,-.92);p(.28,-.103,.039,.123,.068,gunmetal,M,-.42);break
  case "drake":
   fins(.126,7,.077,-.63,"#ff6d28")
   for(let j=0;j<4;j++)both(.81+j*.077,.013,.148,.047,.044,j%2?trim:paint,M,.37,.09,.19)
   both(-.036,.051,.23,.055,.022,trim,M,-.19,.058);both(.027,.058,.094,.021,.029,light,L,-.26,.064);break
  case "tundra":
   support(.526,.248,.42)
   for(let i=0;i<4;i++){p(.18+.094*i,.047,.067,.069,.118,paint);both(.183+i*.093,.021,.049,.034,.012,trim,M,.32,.061)}
   p(.073,.092,.135,.04,.081,paint);break
  case "atlas":
   p(.345,-.019,.49,.036,.106,trim);both(.189,.036,.159,.059,.022,paint,M,-.24,.058)
   both(.198,.04,.084,.013,.023,light,L,-.24,.059);support(.412,.134,.62);break
  case "seer":
   for(let i=-1;i<=1;i++){p(.255,.108,.214,.025,.02,trim,M,0,i*.036);p(.199,.09,.027,.055,.015,gunmetal,M,0,i*.036)}
   p(.338,.086,.041,.046,.078,gunmetal);p(-.126,.083,.045,.023,.039,light,L);break
  case "sirocco":
   both(.374,.042,.326,.047,.031,paint,W,-.082,.054)
   for(let i=0;i<7;i++)p(.284+.028*i,-.003,.015,.132,.136,"#584332",R,-.18)
   p(.726,.009,.166,.064,.064,trim,W);break
  case "reef":
   p(.285,-.092,.31,.069,.081,paint);both(.295,-.115,.234,.016,.018,light,G,0,.041)
   for(const a of [.208,.356])p(a,-.045,.031,.087,.123,trim)
   both(.51,.012,.27,.034,.024,trim,M,.14,.059);break
  case "cinder":fins(.169,4,.058,.21);p(.33,.004,.161,.152,.147,paint)
   for(let i=0;i<3;i++)p(.28+.044*i,.011,.016,.156,.154,light,L);break
  case "prism":
   for(let j=0;j<5;j++)p(.135+j*.061,.012,.037,.134,.134,j%2?trim:paint,G,0,0,.22+j*.165)
   both(.034,.033,.104,.057,.044,trim,G,.55,.067);break
  case "snowfall":
   both(.298,.039,.431,.071,.032,paint,M,-.08,.054)
   for(let j=0;j<8;j++)both(.133+j*.047,.01,.024+j%2*.017,.036,.014,j%3?trim:edge,M,.08,.07)
   p(.679,.007,.102,.107,.101,trim);break
  case "rukh":
   for(const y of [-1,1])p(.401,y*.051,.44,.03,.107,trim,M,.056*y)
   for(let i=0;i<3;i++)p(.212+i*.143,.076,.07,.061,.071,paint)
   support(.47,.208,.28);break
  case "lotusx":fins(.167,5,.051,.65,"#ff8cb4");fins(.486,3,.07,-.82)
   for(let i=0;i<3;i++)both(.177+.074*i,-.077,.052,.129-i*.029,.032,trim,M,.6,.052,-.15);break
  case "harrier":
   p(.243,.133,.261,.027,.085,trim);for(const t of [.135,.352])p(t,.093,.025,.102,.056,paint,M,t>.3?.44:-.44)
   p(.45,.007,.194,.071,.075,paint);break
  case "comet":
   both(.476,.031,.62,.049,.032,trim,M,.089,.059)
   both(.465,.029,.532,.021,.036,light,L,.089,.064)
   p(.859,.018,.213,.066,.059,trim);fins(.12,3,.054,-.94);break
  case "dynamo":
   for(const x of [.21,.344])for(const a of [0,.785]){
    both(x,.026,.097,.097,.039,trim,M,a,.062)
    both(x,.026,.069,.069,.044,paint,M,a,.072)
    both(x,.026,.042,.042,.05,light,L,a,.076)
   }
   p(.277,.101,.226,.026,.052,edge);break
  case "umbra":
   for(let i=0;i<5;i++)p(.18+i*.102,.019,.121,.133-i*.012,.141-i*.011,i%2?gunmetal:paint,M,.17,0,.49)
   both(.346,.046,.46,.017,.024,light,L,.02,.073);break
  case "zenith":
   for(let i=0;i<7;i++){const a=i*.39+.38;p(.306-.175*Math.cos(a),.035+.109*Math.sin(a),.085,.024,.044,paint,M,.72*Math.cos(a))}
   p(.306,.097,.057,.057,.04,light,L,.785);p(.756,.012,.229,.077,.081,trim);break
  case "surge":
   for(const y of [-1,1]) {
    const h=y*.104
    p(.534,h,.603,.033,.066,paint);p(.582,h,.39,.01,.073,light,L)
    for(const i of [-1,1])p(.524+i*.266,h*.67,.143,.029,.062,trim,M,-i*y*.57)
   }
   p(.901,.012,.038,.16,.18,black,M,0,0,.785);p(.942,.012,.023,.151,.151,light,L,0,0,.785);break
  case "lynx":
   for(let i=0;i<4;i++)both(.033+i*.086,.036,.051,.075,.024,i%2?trim:paint,M,-.49,.051)
   p(.39,-.066,.13,.076,.112,trim,M,.3);both(.531,.009,.246,.042,.028,paint,M,0,.049);break
  case "solstice":
   for(let i=0;i<5;i++)both(.236+i*.066,-.036,.032,.107,.021,trim,M,.49,.054)
   both(.316,.053,.346,.043,.031,trim,M,0,.051)
   support(.556,.213,.53);p(.138,.083,.095,.044,.093,paint,W);break
  case "rail":
   both(.631,-.028,.77,.033,.025,light,L,0,.072)
   p(.211,.112,.29,.03,.072,gunmetal);for(let i=0;i<5;i++)p(.124+.051*i,.083,.017,.077,.05,trim,M,-.22)
   both(.951,.024,.218,.088,.035,edge,M,-.08,.083);break
  case "heavy":
   support(.586,.283,.51)
   for(let i=0;i<10;i++)p(.199+.048*i,.01,.026,.144,.139,i%3?paint:trim)
   p(.441,-.069,.571,.041,.096,edge)
   p(.295,.121,.43,.036,.065,paint);for(const x of [.112,.472])p(x,.084,.048,.083,.061,gunmetal)
   break
  case "viper":fins(.207,5,.046,.56);both(.306,-.043,.292,.039,.037,trim,M,-.17,.063)
   both(.472,-.061,.052,.131,.039,silver,M,.38,.068);break
  case "nova":
   for(let j=0;j<3;j++){p(.174+.142*j,.0,.085,.131,.127,paint,M,0,0,.7854);p(.212+.142*j,0,.02,.143,.131,light,L,0,0,.7854)}
   p(.296,-.106,.227,.032,.065,trim);break
  case "titan":
   both(.275,.008,.378,.15,.046,paint,M,0,.063)
   for(let j=0;j<4;j++)both(.144+.081*j,.015,.036,.093,.014,black,R,-.34,.087)
   p(.313,.112,.456,.039,.099,trim);p(.393,.085,.216,.066,.092,gunmetal)
   support(.48,.16,.39);break
  case "ghost":
   for(let j=0;j<13;j++){const h=.045+j%4*.019;both(.109+.037*j,.038-h*.25,.048,h,.035,[paint,trim,"#95804d"][j%3],0,-.52,.053,.27)}
   for(let i=0;i<6;i++)p(.804+i*.041,.004,.022,.107,.104,i%2?trim:paint,0,.16)
   break
 }
 return b
}
export function sculptRifle(id:string,fp=false){
 const group=new T.Group(),muzzle=new T.Object3D()
 group.name=id
 group.add(details(id,fp).mesh("rifle."+id,!fp))
 muzzle.position.set(0,.008,-(frames[id]||frames.awm)[3]-.022)
 group.add(muzzle)
 return {group,muzzle}
}
