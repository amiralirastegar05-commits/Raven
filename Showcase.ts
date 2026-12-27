import type {Character} from "./character"
import {type SkinDef,shade} from "./skins"
import {Blocks,FABRIC as F,METAL as M,LIGHT as L,GLASS as G,RUBBER as R} from "./Blockwork"

const tailored="arvand lilac thicket mono alpine nautilus salve maral yew plume darya dune toxin agate serac glacier flamewing novaops onyx mako solaris lotus forge striker pulse shale aurora dusk"
export const bespoke=new Set(tailored.split(" "))
const ink="#131c2c",bronze="#bb7332",gold="#ffc862",steel="#889ab1",ivory="#fff0d4",ice="#daf5ff"
const faces="lilac salve maral yew darya dune alpine novaops onyx mako solaris lotus striker pulse shale aurora dusk".split(" ")
const manes:Record<string,string>={lilac:"#412155",salve:"#3b2328",maral:"#462e22",yew:"#382d26",darya:"#1b203a",novaops:"#dbba7a",onyx:"#211b2b",mako:"#141f28",solaris:"#ffdc9a",lotus:"#301427",striker:"#3a2016",pulse:"#118295",shale:"#352c29",aurora:"#d0d7ff",dusk:"#301e47"}
const types:Record<string,string>={
 imperial:"arvand plume darya solaris king valkyrie ravenqueen frost",
 plated:"mono agate serac glacier flamewing novaops forge striker robot samurai legendir chief ironman",
 divers:"mako toxin nautilus astro",
 lined:"alpine maral aurora dune niko",
 shadow:"yew onyx lotus dusk ninja spectre scorpion kira nyx batman",
 civilian:"rookie salve lilac pulse lucia tracker zara mia sara franklin tommy trevor claude pishro",
 jacket:"michael wick joker",
 sport:"ronaldo messi cj marsh naruto spidey"
}
const shape=(id:string)=>Object.keys(types).find(k=>types[k].split(" ").includes(id))||"field"
const pair=[-1,1]
const codeOf=(id:string)=>Array.from(id).reduce((j,c)=>(j*33+c.charCodeAt(0))%65521,0)

/** Pixel portraits retain the local photo if the player selected a custom face. */
export function visage(ctx:CanvasRenderingContext2D,s:SkinDef){
 if(s.photo||s.id==="custom")return
 const id=s.id,n=codeOf(id),base=s.skin,h=manes[id]||s.hair
 const human=faces.includes(id)||["smile","beard","angry","cool","whiskers","king"].includes(s.face)&&!bespoke.has(id)
 if(!human)return
 ctx.save();ctx.scale(4,4)
 const r=(x:number,y:number,w:number,l:number,c:string)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,l)}
 r(0,0,32,32,base);r(0,0,32,6,shade(base,-.15));r(0,29,32,3,shade(base,-.16))
 for(let i=0;i<3;i++){r(i,4,1,27-i,shade(base,-.18+i*.052));r(31-i,4,1,27-i,shade(base,-.24+i*.068))}
 const brow=shade(h,-.48),soft=s.build==="female"||["lilac","salve","solaris","darya","pulse"].includes(id)
 const smile=["rookie","salve","sara","lucia","tommy","mia"].includes(id)
 const pupil=[ink,"#372634","#223955","#4d2e25"][n%4]
 for(const d of pair){
  const x=d<0?5:20
  r(x,14,7,5,shade(base,-.24));r(x,14,7,4,"#fff6ed")
  r(x+(d<0?3:0),14,4,4,pupil);r(x+(d<0?3:0),16,4,2,["pulse","novaops","aurora","darya"].includes(id)?s.accent:shade(pupil,.19))
  r(x+(d<0?4:1),14,2,4,ink);r(x+(d<0?5:2),14,1,1,ice)
  r(x,13,7,1,brow);r(x+(d<0?-1:3),smile?10:9,5,2,brow);r(x+(d<0?3:0),smile?10:10,4,2,brow)
  if(soft){r(x+(d<0?-1:6),12,2,2,brow);r(x+1,19,4,1,"#b64f5933")}
  if(["shale","maral","trevor"].includes(id)){r(x,20,5,2,"#361c2566");r(x+1,23,4,1,"#351d2a55")}
 }
 r(15,18,3,4,shade(base,-.09));r(14,21,3,1,shade(base,-.24))
 r(12,25,8,soft?2:1,soft?"#893348":"#583531");if(smile){r(11,24,2,1,"#783538");r(19,24,2,1,"#783538")}
 if(id==="maral"||s.face==="beard"){
  r(4,23,4,6,brow);r(24,23,4,6,brow);r(6,27,20,5,brow);r(9,23,14,2,brow)
  for(let i=0;i<8;i++)r(5+i*3,27+i%3,1,3,h)
 }
 if(id==="maral"||id==="onyx"){for(let j=0;j<4;j++)r(6+j,18+j*2,1,3,"#a34937")}
 if(s.face==="whiskers")for(const x of [3,24])for(let i=0;i<3;i++)r(x,20+2*i,5,1,brow)
 if(s.face==="cool"&&!bespoke.has(id)){r(2,12,28,2,ink);for(const x of [3,18]){r(x,13,11,6,ink);r(x+1,14,8,2,"#40546a");r(x+2,14,3,1,ice)}}
 ctx.restore()
}

export function attire(s:SkinDef){
 const id=s.id,code=codeOf(id),style=shape(id),c=s.accent,h=s.gearColor,t=s.shirt,a=shade(t,-.31),bright=shade(t,.19),hair=manes[id]||s.hair
 const head=new Blocks(),coat=new Blocks(),arms=[new Blocks(),new Blocks()],legs=[new Blocks(),new Blocks()]
 const p=head.add,b=coat.add
 const strip=(y:number,z:number,w:number,h:number,col:string,mat=F,x=0,tilt=0)=>p(x,y,z,w,h,.03,col,mat,0,tilt)
 function shell(col:string,y=.47){
  p(0,y+.024,0,.603,.183,.605,col,M);p(0,y+.123,.012,.51,.076,.503,shade(col,.18),M)
  p(0,y-.065,-.024,.626,.04,.635,ink,R)
  p(0,.27,.25,.562,.409,.126,a)
  for(const d of pair)p(.274*d,.316,.073,.102,.339,.432,col,M)
 }
 function visor(glow:string,cy=.282,z=-.305,w=.49,height=.136){
  p(0,cy,z+.056,w+.081,height+.062,.146,ink,M)
  strip(cy,z-.022,w,height,shade(glow,-.38),G)
  strip(cy+.011,z-.041,w-.032,height*.49,glow,L)
  strip(cy+height*.24,z-.058,w*.22,height*.115,"#f4fcff",L,-w*.22)
 }
 function veil(col:string,z=-.281){
  p(0,.09,z,.506,.207,.106,col,F)
  for(let i=0;i<3;i++)strip(.048+.058*i,z-.057,.456,.016,shade(col,i%2?-.21:.19),F,0,.05-i*.064)
 }
 function scarf(col:string,loose=false){
  for(let j=0;j<3;j++)b(0,.621+.052*j,-.015,.605+j*.01,.069,.459,j===1?shade(col,-.21):col,F,.01,(j-1)*.077)
  if(loose){b(.14,.41,-.207,.168,.52,.064,col,F,0,.23);b(.21,.194,-.244,.174,.034,.033,c,F,0,.23)}
 }
 function hood(col:string,rim:string){
  p(0,.31,.22,.631,.658,.245,a)
  p(0,.545,.015,.647,.18,.629,col)
  p(0,.635,.066,.401,.074,.43,shade(col,.14))
  for(const d of pair){p(.296*d,.256,.003,.121,.562,.584,col,F,0,-.08*d)
   strip(.288,-.302,.041,.434,rim,F,d*.267,-d*.044)
   strip(.518,-.311,.331,.056,rim,F,.135*d,-.294*d)
   for(let j=0;j<3;j++)strip(.455+j*.023,-.327,.037,.023,col,F,d*(.224-j*.068),-.32*d)}
 }
 function locks(len=.4,pigment=hair){
  p(0,.463,.028,.544,.148,.519,pigment)
  p(0,.434-len*.5,.241,.518,len+.154,.108,pigment)
  for(const d of pair)for(let i=0;i<4;i++){
   const height=len*(.65+(i%3)*.131)
   p((.26+.021*(i%2))*d,.493-height*.5,-.172+.109*i,.075,height,.132,i%2?shade(pigment,.09):pigment,F,-.12*i,-.041*d)
  }
  for(let i=0;i<5;i++)p(-.197+i*.087,.462-.018*i,-.245,.114,.105+.016*i,.072,i%2?shade(pigment,.075):pigment,F,0,-.32)
 }
 function fan(n:number,col:string,low=false){
  for(const d of pair)for(let i=0;i<n;i++){
   const x=d*(.253+i*.063),y=(low?.488:.662)+i*.049
   b(x,y,.247+i*.054,.136,.476-i*.022,.088,i%2?shade(col,-.29):col,M,.26,-d*.53)
   b(x+d*.076,y+.13,.231+i*.054,.129,.027,.093,shade(col,.25),M,.26,-d*.53)
  }
 }
 function crest(col:string,height:number){
  for(let j=0;j<10;j++){const v=j*.248-.78
   p(0,.508+height*Math.cos(v),.057+.36*Math.sin(v),.123,.191,.113,j%2?col:shade(col,-.18),F,v)
  }
 }
 function lens(x:number,y:number,z:number,size:number,rim:string,col:string){
  p(x,y,z,size,size,.088,rim,M);p(x,y,z-.048,size*.78,size*.78,.028,ink,R)
  p(x,y,z-.067,size*.59,size*.59,.022,col,G);p(x-size*.075,y+size*.088,z-.082,size*.27,size*.132,.009,ice,L)
 }
 function radio(y:number,x:number,col:string){
  p(x,y,.054,.06,.231,.226,ink,M)
  p(x*1.1,y,.05,.058,.164,.165,col,M,0,0,.785)
  p(x*1.13,y,.05,.051,.098,.105,ink,M)
  p(x*1.16,y,.05,.04,.055,.057,c,L)
 }
 function crystals(col:string,side:number,y:number,zin:number){
  for(let j=0;j<3;j++)p(side*(.24+j*.057),y+.08*j,zin+.043*j,.076,.226-.033*j,.135,j===1?ice:col,G,-.48,-side*(.33+j*.23))
 }
 function sword(x:number,y:number,col:string){
  b(x,y,.248,.082,.6,.078,ink,R,0,-.22)
  for(let j=0;j<5;j++)b(x+.015*j,y+.067*j,.245,.093,.027,.092,j===4?col:shade(col,-.34),M,0,-.22)
  b(x,y-.04,.25,.258,.047,.142,col,M,0,-.22)
 }

 switch(id){
  case "arvand":
   shell(bronze);crest("#087278",.291);fan(6,bronze)
   p(0,.179,-.221,.482,.343,.142,ink);visor("#32edd2",.306,-.288,.409,.046)
   strip(.425,-.351,.144,.146,gold,M,0,.785)
   strip(.422,-.37,.069,.073,c,G,0,.785)
   for(let j=-2;j<=2;j++)p(j*.063,.07,-.304,.061,.17-.028*Math.abs(j),.065,j%2?"#513327":"#251c22")
   for(const d of pair)p(.212*d,.223,-.242,.077,.398,.237,gold,M,0,.16*d)
   break
  case "lilac":
   locks(.51);lens(-.137,.26,-.304,.182,h,c)
   p(-.253,.269,-.075,.058,.103,.47,a,M)
   for(const d of pair){p(.258*d,.046,-.189,.048,.128,.069,steel,M);p(.258*d,-.026,-.189,.036,.061,.045,c,G)}
   b(-.191,.507,.249,.109,.527,.133,h);b(-.191,.855,.249,.023,.228,.029,c,L);break
  case "thicket":
   p(0,.269,-.229,.537,.501,.134,"#222c19")
   for(let i=0;i<59;i++){
    const th=i*2.399,rad=.11+.257*(i%13)/13
    p(Math.sin(th)*rad,.574-(i%13)*.028,Math.cos(th)*rad,.093,.198+i%4*.039,.098,["#3f522a","#798641","#334021","#9f9538","#596231"][i%5],F,-Math.cos(th)*.422,Math.sin(th)*.39)
   }
   for(let i=-4;i<=4;i++)p(i*.075,.43+Math.cos(i*.9)*.081,-.299,.085,.29,.118,i%2?h:"#4a5924",F,.26,i*.137)
   strip(.225,-.33,.38,.034,"#26341c",R)
   for(const d of pair)for(let i=0;i<6;i++)b(d*(.233+i*.051),.6-i*.041,.117,.123,.322,.34,i%2?h:t,F,.18,-.34*d)
   break
  case "mono":
   shell("#3e4659",.418)
   p(0,.221,-.254,.545,.46,.119,ink,M)
   strip(.276,-.328,.507,.091,"#531d27",G,0,-.071);strip(.278,-.346,.476,.037,"#ff3039",L,0,-.071)
   strip(.089,-.331,.339,.133,"#313748",M);radio(.268,.333,h)
   p(.35,.618,.04,.021,.5,.031,ink,M);p(.35,.876,.04,.028,.041,.045,c,G);break
  case "alpine":
   hood("#ca461d",ivory);visor("#ffb118",.274,-.298,.408,.113);veil("#813619",-.253)
   for(let i=0;i<15;i++){const a=i*.419;p(.327*Math.cos(a),.258+.328*Math.sin(a),-.21,.137,.134,.241,i%2?ivory:"#d3ceca",F,.036, i*.419)}
   b(.347,.631,.24,.055,.99,.058,steel,M,0,-.212);b(.446,1.103,.24,.32,.073,.105,ink,M,0,.06);scarf(t);break
  case "nautilus":
   shell("#705242",.414)
   p(0,.253,-.219,.599,.553,.202,"#845634",M)
   lens(0,.233,-.346,.441,h,"#126b7c")
   for(let j=-1;j<2;j++){p(j*.101,.234,-.426,.019,.338,.025,gold,M);p(0,.233+j*.101,-.43,.347,.019,.028,bronze,M)}
   for(const d of pair){radio(.248,d*.341,h);b(d*.177,.423,.318,.188,.671,.219,h,M)}
   b(0,.66,0,.706,.157,.602,h,M);break
  case "salve":
   locks(.61);p(0,.509,0,.604,.186,.586,ice);p(0,.429,-.302,.59,.049,.195,ivory)
   strip(.511,-.313,.127,.039,"#008d8b");strip(.51,-.319,.042,.127,"#008d8b")
   b(0,.392,.25,.437,.46,.17,ice)
   for(const [w,l] of [[.243,.06],[.06,.233]])b(0,.38,.347,w,l,.016,"#008d8b")
   break
  case "maral":
   locks(.211);p(0,.497,.031,.613,.185,.516,h);strip(.411,-.298,.602,.062,h)
   for(const d of pair)lens(.127*d,.49,-.277,.189,bronze,"#4f5c69")
   for(let i=-3;i<=3;i++)p(i*.06,.039+Math.abs(i)*.015,-.25,.066,.177-Math.abs(i)*.017,.087,i%2?"#372623":"#422e28")
   scarf("#cfc2a3");break
  case "yew":
   hood(t,gold);veil("#1c4639")
   for(let i=0;i<4;i++){b(.263+i*.041,.633+i*.022,.243,.023,.672,.036,"#785538",F,0,-.25);b(.338+i*.041,.938+i*.021,.24,.041,.119,.052,ivory,F,0,-.25)}
   b(.231,.44,.279,.22,.599,.168,"#643f2b",F,0,-.25)
   break
  case "plume":
   shell("#712733");crest(h,.366);visor("#ffa02e",.284,-.278,.456,.055)
   for(const d of pair){p(.126*d,.134,-.276,.216,.224,.103,steel,M,0,-.157*d);radio(.281,d*.327,h)}
   strip(.35,-.352,.058,.239,steel,M);break
  case "darya":
   locks(.894);strip(.413,-.298,.594,.047,gold,M)
   for(const d of pair){p(.313*d,.334,.152,.147,.372,.352,hair,F,0,-d*.13)
    p(.25*d,.034,-.226,.036,.183,.035,gold,M);p(.25*d,-.033,-.223,.066,.112,.058,c,G)}
   strip(.43,-.325,.135,.135,gold,M,0,.785);strip(.43,-.345,.087,.087,c,G,0,.785);break
  case "dune":
   for(let j=0;j<4;j++)p(0,.385+j*.061,.04,.633-.019*j,.108,.628,j%2?h:"#ceb18c",F,.093,Math.cos(j*2.26)*.12)
   for(const d of pair)p(d*.26,.222,.121,.113,.453,.38,h)
   strip(.255,-.27,.494,.115,ink,G);veil(h);scarf("#cfaa7f",true)
   b(-.29,.659,.196,.034,.833,.041,ink,M,0,.07);break
  case "toxin":
   shell("#fdba1b");visor("#ca862d",.298,-.274,.418,.083)
   p(0,.099,-.278,.382,.232,.203,ink,M)
   for(const d of pair){p(.233*d,.108,-.347,.131,.178,.192,h,M,0,-.36*d);lens(.238*d,.116,-.413,.119,ink,"#aa7228")}
   for(let i=-2;i<=2;i++)strip(.09,-.394,.017,.096,steel,M,i*.028)
   break
  case "agate":case "serac":
   shell(h);p(0,.228,-.268,.521,.431,.091,ink,M)
   for(const d of pair){
    crystals(c,d,.477,.047)
    p(.201*d,.208,-.321,.134,.354,.114,h,M,0,-d*.34)
    strip(.283,-.394,.157,.045,id==="serac"?"#35577c":c,id==="serac"?G:L,.108*d,d*.4)
    if(id==="serac")for(let j=0;j<4;j++)b(d*(.276+j*.059),.629-j*.038,.051,.172,.143,.408,j%2?ice:h,M,0,-d*.3)
   }
   strip(.14,-.357,.042,.251,c,G)
   if(id==="serac"){scarf("#406185",true);for(const d of pair)crystals(c,d,.651,.044)}else{p(0,.622,-.214,.143,.169,.221,h,M,0,.785);strip(.619,-.34,.101,.103,c,L,0,.785)}
   break
  case "glacier":case "flamewing":{
   const cold=id==="glacier",metal=cold?"#6f93ac":"#723028"
   shell(metal);visor(cold?"#13e7ff":"#ff9b0a",.287,-.297,.483,.121)
   p(0,.088,-.241,.45,.205,.211,ink)
   for(const d of pair){radio(.261,d*.329,metal)
    for(let i=0;i<3;i++)p(.091*d,.039+i*.044,-.339,.152,.027,.039,i===0?metal:h,M,0,.17*d)
    p(.214*d,.144,-.269,.093,.236,.146,metal,M,0,.21*d)
    for(let i=0;i<4;i++)p(d*(.07+i*.054),.578-i*.017,-.221,.04,.144,.214,i%2?h:ink,M,0,-d*.12)
    if(!cold)for(let i=0;i<5;i++)p(d*(.267+i*.048),.443+i*.048,.149+i*.075,.093,.135,.37,i%2?gold:h,M,-.42,-.57*d)
   }
   if(cold){
    p(0,.61,-.109,.28,.138,.32,ice,M);lens(.013,.546,-.326,.115,h,c);scarf("#375a79",true)
    for(let i=0;i<5;i++)b(.16,.328+i*.105,.258,.234,.112,.155,i%2?steel:ice)
   }else{fan(5,"#a93d19",true);scarf("#8d2023",true);sword(.26,.65,bronze)}
   break
  }
  case "novaops":
   locks(.352);strip(.447,-.299,.641,.116,"#1b2e59")
   for(let i=-1;i<=1;i++)lens(i*.159,.466,-.312,.137,h,"#049dff")
   for(const d of pair)for(let i=0;i<5;i++)b(.057*d*(i+1),.681-i*.021,-.177,.098,.125,.129,i%2?ivory:ice,F,0,-d*.27)
   break
  case "onyx":hood("#20202e","#4f3f49");veil("#191823");sword(.36,.773,c);scarf("#242131");break
  case "mako":
   shell("#092c3b");p(0,.262,-.255,.525,.26,.073,c,M)
   strip(.261,-.302,.444,.157,"#153f4d",G)
   for(const d of pair){strip(.259,-.325,.106,.039,ice,L,d*.117);radio(.255,d*.326,c);b(.178*d,.428,.315,.211,.672,.169,c,M)
    for(let j=0;j<6;j++)p(d*(.115+j*.034),.096-.021*j,-.295+j*.054,.073,.09,.092,j%2?ink:"#43525f",R)}
   p(0,.097,-.31,.27,.15,.142,ink,M);break
  case "solaris":
   locks(.622,"#e8dac7");strip(.444,-.292,.647,.077,gold,M)
   for(const d of pair)for(let i=0;i<4;i++)p(d*(.213+i*.064),.466+i*.046,.02+i*.054,.094,.056,.373,gold,M,-.404,-d*.62)
   strip(.459,-.31,.139,.174,h,M,0,.785);strip(.45,-.328,.099,.098,c,L,0,.785);fan(4,"#e9c077");break
  case "lotus":
   locks(.515);veil("#3c1521")
   for(const d of pair){
    for(let j=0;j<6;j++)p(d*(.24+.075*Math.cos(j*1.047)),.399+.075*Math.sin(j*1.047),-.265,.083,.086,.128,j%2?"#eb305e":"#a41839",F,0,.34*j)
    p(.237*d,.403,-.343,.088,.083,.058,"#760c31",F,0,.785)
   }
   sword(-.309,.557,c);break
  case "forge":
   shell("#474451");p(0,.239,-.302,.571,.493,.148,"#332f36")
   visor("#ff8423",.285,-.39,.391,.107)
   for(const d of pair){p(.319*d,.18,-.125,.129,.247,.397,h,M);radio(.323,d*.313,h)}
   for(let i=-2;i<=2;i++)strip(.097,-.384,.024,.074,ink,M,i*.06)
   break
  case "striker":
   shell("#e0e5eb");strip(.493,-.327,.071,.202,h);p(0,.608,-.059,.08,.049,.549,c)
   strip(.253,-.291,.531,.207,"#772639",G);strip(.305,-.308,.474,.032,"#ff634d",L)
   for(const d of pair){radio(.276,d*.327,ink);p(.205*d,.136,-.259,.1,.181,.121,t,M)}
   break
  case "pulse":
   locks(.286)
   for(const d of pair){radio(.249,d*.311,c);p(.289*d,.436,.034,.043,.194,.082,ink,M)}
   for(let i=-2;i<=2;i++)p(i*.106,.493,-.139,.123,.197,.327,i%2?hair:c,F,-.24,-.58)
   b(0,.659,-.062,.479,.106,.431,"#0b3145");break
  case "shale":
   p(0,.486,.007,.651,.194,.58,t)
   p(0,.394,0,.736,.045,.68,h)
   for(const d of pair)lens(d*.144,.477,-.271,.177,"#323428","#676c57")
   scarf("#5f5545",true);break
  case "aurora":case "dusk":
   locks(.52);hood(id==="aurora"?"#736bb2":t,id==="aurora"?ice:c)
   if(id==="dusk"){veil(t);sword(.264,.706,h)}else{
    for(const d of pair)for(let i=0;i<5;i++)p(d*(.053+.066*i),.568-.024*i,-.268,.079,.081,.176,i%2?ice:"#98a9de",F,0,d*.392)
    b(.216,.584,-.245,.117,.127,.031,ice,M,0,.785);scarf(t,true)
   }
   break
 }

 // Smaller details on the classic roster. Preserve each legacy face/flag.
 if(!bespoke.has(id)&&!s.photo&&id!=="custom"){
  if(s.gear.includes("helmet"))for(const d of pair)radio(.282,d*.331,h)
  if(s.gear.includes("crown"))for(let j=-1;j<2;j++)strip(.589+.052*(j===0?1:0),-.292,.086,.092,j===0?c:h,G,.155*j,.7854)
  if(s.hairStyle==="long"){
    const left=code%2?1:-1
    for(let i=0;i<5;i++)p(left*(.28+.027*(i%2)),.433-.125*i,.17+.018*i,.129-i*.011,.17,.164,i===3?h:s.hair,F,-.13,left*(i%2?.28:-.24))
    for(const d of pair)p(d*.26,.085,-.141,.053,.092,.063,c,M)
  }
  switch(id){
   case "rookie":
    for(const d of pair)radio(.269,d*.283,t)
    p(0,.534,.03,.572,.051,.097,ink,M);p(.224,.156,-.198,.037,.039,.334,ink,M,.32)
    break
   case "soldier":case "chief":case "ghostf":case "legendir":
    for(let i=-1;i<2;i++)strip(.506,-.319,.072,.113,i?h:c,M,i*.094)
    if(id==="soldier")for(const d of pair)lens(.128*d,.499,-.299,.133,ink,steel)
    if(id==="legendir"){visor("#f63953",.29,-.268,.461,.068);veil(ink)}
    if(id==="chief")visor("#e29a2e",.301,-.278,.456,.113)
    if(id==="ghostf")scarf("#363f4b",true)
    break
   case "samurai":case "valkyrie":case "ravenqueen":case "frost":
    if(id==="ravenqueen")fan(5,"#2f315a")
    if(id==="frost"){scarf("#a2e0eb");for(const d of pair)crystals(c,d,.39,.066)}
    if(id==="valkyrie")for(const d of pair)for(let i=0;i<3;i++)p(d*(.268+i*.052),.408+i*.054,.128,.074,.21,.17,gold,M,-.45,-d*.64)
    if(id==="samurai")for(const d of pair)for(let j=0;j<4;j++)p(d*(.277+j*.025),.308-.072*j,.108,.073,.103,.371,j%2?h:c,M,.08,.28*d)
    break
   case "zombie":
    for(const d of pair)p(.122*d,.26,-.266,.091,.046,.026,"#d1fc49",L)
    break
   case "pirate":strip(.421,-.268,.522,.061,"#b12428");b(.07,.557,-.156,.116,.372,.059,ivory);break
   case "robot":lens(.106,.226,-.243,.135,ink,c);break
   case "raider":scarf(h,true);for(const d of pair)lens(.112*d,.391,-.29,.168,ink,c);break
   case "ninja":case "scorpion":case "nyx":case "spectre":case "kira":
    if(id==="spectre")visor(c,.272,-.256,.43,.078)
    if(id==="nyx")scarf(t,true)
    if(id==="kira")radio(.29,.295,c)
    sword(id==="nyx"?-.284:.292,.654,h);break
   case "lara":case "tracker":case "zara":case "sara":
    b(-.185,.454,.287,.16,.51,.137,h);radio(.268,-.305,c);break
   case "astro":p(0,.113,-.128,.571,.093,.494,ice,M);radio(.255,.342,h);break
   case "king":b(0,.661,0,.61,.163,.418,ivory);break
   case "claude":case "franklin":case "niko":case "tommy":case "michael":case "trevor":
    for(let j=0;j<4;j++)p(-.158+j*.103,.503,-.14,.111,.094+(code+j)%4*.014,.213,j%3?s.hair:shade(s.hair,.13),F,.14,.12)
    break
  }
 }
 const trim=style==="imperial"?gold:style==="divers"?steel:c
 const w=s.build==="female"?.435:.509
 const back=bespoke.has(id)
 // Individual costume outlines for the earlier roster. The base outfit, face,
 // palette and equipped abilities remain tied to the original skin.
 switch(id){
  case "zara":
   p(0,.468,.016,.79,.081,.773,h,F,-.064)
   p(0,.568,.035,.583,.174,.47,bright)
   strip(.508,-.273,.58,.048,ivory)
   scarf("#f3c785",true)
   for(let j=0;j<5;j++)b(-.21+.068*j,.502-.064*j,-.228,.054,.096,.043,bronze,M,0,-.64)
   break
  case "tracker":
   p(-.312,.571,.095,.044,.426,.062,ink,M)
   p(-.312,.776,.095,.045,.054,.065,c,L)
   for(const d of pair)lens(.115*d,.476,-.365,.179,steel,c)
   b(.133,.385,-.18,.128,.213,.069,ink,R)
   for(let k=0;k<4;k++)b(.132,.319+k*.037,-.22,.089,.015,.023,k===3?c:steel,M)
   break
  case "sara":
   p(.201,.534,.28,.261,.191,.262,h);p(.202,.528,.399,.223,.519,.232,s.hair,F,-.42)
   for(let j=0;j<3;j++)p(.218,.451-j*.107,.452+j*.076,.186-j*.03,.179,.122,s.hair,F,-.42)
   scarf("#d6f1ee")
   b(0,.322,-.219,.071,.638,.051,ink,R,0,.604)
   b(.127,.131,-.258,.156,.155,.095,h,M)
   break
  case "kira":
   visor("#52faff",.268,-.294,.441,.104)
   for(const d of pair)for(let j=0;j<3;j++){
    const u=d*(.271+.038*j)
    p(u,.457-.065*j,.152,.053,.382,.115,j===1?ink:h,M,-.42,-.33*d)
    p(u+.043*d,.619-.065*j,.092,.055,.064,.082,c,L)
   }
   break
  case "nyx":
   for(const d of pair){
    p(.237*d,.522,.023,.163,.239,.323,a,F,.33,d*.37)
    p(.301*d,.677,.065,.09,.207,.17,t,F,.33,d*.41)
    strip(.501,-.29,.135,.071,c,G,.158*d,.28*d)
   }
   strip(.506,-.282,.092,.092,c,G,0,.785)
   break
  case "mia":
   for(const d of pair){
    p(.256*d,.515,.1,.233,.236,.227,s.hair,F,0,.273)
    p(.257*d,.45,.019,.24,.055,.152,c)
    p(.256*d,.207,.148,.154,.446,.173,s.hair,F,0,.312*d)
    radio(.249,.281*d,h)
   }
   b(0,.371,-.2,.217,.132,.072,ink,R)
   for(let j=-2;j<=2;j++)b(j*.034,.368,-.242,.022,.032+.03*(j%2?1:j===0?2:0),.014,c,L)
   break
  case "rookie":
   p(0,.541,.026,.555,.102,.592,"#203455")
   p(.04,.481,-.3,.532,.044,.285,"#273c66",F,.18,.04)
   strip(.508,-.276,.12,.08,ivory)
   for(const d of pair)b(.154*d,.61,-.053,.066,.094,.344,gold)
   break
  case "spectre":
   for(let j=0;j<5;j++)p(-.21+.105*j,.475,.006,.081,.125,.55,a,M,-.064,.06)
   for(const d of pair)b(.168*d,.452,.287,.123,.541,.178,bright,M)
   break
  case "raider":
   p(.002,.58,-.012,.464,.237,.458,h,F,0,.055)
   for(const d of pair)p(.292*d,.519,.049,.156,.066,.597,a,F,0,.438*d)
   for(let j=0;j<4;j++)b(.101,.139+.036*j,-.258,.122,.024,.048,bronze,M)
   break
  case "robot":
   for(const d of pair)for(let i=0;i<3;i++)p(.273*d,.082+i*.065,.05,.077,.034,.269,i===1?c:a,M)
   strip(.163,-.273,.189,.067,ink,M)
   for(let i=-1;i<2;i++)strip(.167,-.294,.024,.042,c,L,.05*i)
   break
  case "frost":
   for(const d of pair)for(let j=0;j<3;j++)b(d*(.211+.089*j),.65,.18,.106,.47-j*.055,.092,j===0?ice:"#98d4fa",G,0,-d*(.37+j*.18))
   break
  case "pirate":
   p(0,.509,.03,.7,.089,.582,"#392436")
   for(const d of pair)p(.316*d,.557,.024,.258,.081,.497,h,F,0,d*.51)
   strip(.517,-.279,.127,.097,ivory)
   break
  case "zombie":
   for(let j=0;j<5;j++)p(-.227+j*.082,.502,-.049,.101,.078+(4-j)*.023,.39,j%2?a:h,F,-.27,.14)
   for(let j=0;j<3;j++)b(.084+j*.054,.424,-.197,.033,.229,.02,"#8ac995",F,0,-.44)
   break
 }
 if(back&&s.gear.includes("cape")){
  for(let i=-3;i<=3;i++){
   const h=.83+(6-i*i)*.024
   b(i*.091,.705-h*.5,.204+.01*(i%2),.107,h,.067,i%2?t:a,F,-.13,.027*i)
   b(i*.091,.728-h,.299,.105,.041,.039,trim,M,0,i*.056)
  }
 }
 if(back&&s.gear.includes("backpack")&&style!=="divers"&&id!=="salve"){
  b(0,.355,.207,.456,.578,.213,a)
  b(0,.309,.32,.377,.235,.062,t)
  for(const d of pair){b(d*.131,.353,.35,.037,.445,.024,ink);b(d*.131,.427,.366,.058,.036,.03,c,M)}
 }
 b(0,.065,-.009,w+.024,.081,.303,ink,R)
 b(0,.068,-.165,.113,.066,.027,trim,M)
 b(0,.068,-.183,.075,.038,.017,a,M)
 if(style==="imperial"||style==="plated"){
  const ornate=style==="imperial"
  b(0,.415,0,w+.011,.447,.321,a,M)
  for(let i=0;i<3;i++){
   const y=.156+i*.081;b(0,y,-.154,w-.055+i*.018,.082,.08,i%2?t:bright,M)
   b(0,y+.031,-.197,w-.056+i*.016,.013,.024,ornate?gold:ink,M)
  }
  for(const d of pair){
   b(d*.115,.472,-.183,.238,.238,.118,bright,M,0,d*.19)
   b(d*.121,.455,-.246,.239,.038,.026,trim,M,0,d*.28)
   for(let j=0;j<3;j++)b(d*(.151+j*.032),.544,-.248,.015,.048,.03,ornate?bronze:ink,M,0,d*.31)
   b(d*.145,.607,.071,.085,.157,.487,a,M)
  }
  b(0,.489,-.255,.143,.143,.05,ornate?bronze:ink,M,0,Math.PI/4)
  b(0,.489,-.286,.084,.084,.027,c,G,0,Math.PI/4)
  if(ornate)for(let i=-2;i<=2;i++){b(i*.096,-.019,-.147,.088,.179,.045,t,M);b(i*.096,-.099,-.168,.088,.021,.027,gold,M)}
 }else if(style==="jacket"||style==="civilian"||style==="sport"){
  if(style==="jacket"){
   b(0,.435,-.133,.239,.471,.039,ivory);b(0,.443,-.168,.052,.428,.035,ink)
   for(const d of pair)b(.152*d,.41,-.169,.108,.558,.053,bright,F,0,-d*.35)
  }else if(id==="salve"){
   for(const d of pair)b(.149*d,.359,-.14,.071,.652,.048,a)
   b(0,.321,-.162,.332,.267,.066,ivory);b(0,.314,-.211,.136,.047,.021,c);b(0,.314,-.211,.047,.136,.021,c)
  }else{
   const v=(code%3)-1
   b(0,.643,0,w+.032,.086,.31,bright)
   if(style!=="sport")b(.064*v,.359,-.141,.028,.551,.023,a,M)
   for(let i=0;i<3;i++)b(.006,.161+i*.065,-.15,w-.047,.031,.023,i===1?trim:a,F,0,v*.11)
   if(style==="civilian"){
    b(-.126,.396,-.155,.135,.149,.032,bright);b(-.126,.43,-.175,.15,.044,.024,t);b(-.126,.426,-.19,.027,.02,.018,trim,M)
   }
  }
 }else if(style==="divers"){
  b(0,.366,0,.533,.487,.349,a,R)
  for(const d of pair){
   b(.183*d,.38,-.178,.082,.504,.068,ink,R)
   for(let j=0;j<5;j++)b(.14*d,.284+j*.065,-.216,.092,.036,.053,j%3?bright:c,M)
  }
  b(0,.386,-.213,.153,.143,.062,h,M);b(0,.386,-.249,.097,.097,.027,c,G)
 }else if(style==="shadow"){
  for(const d of pair)b(.094*d,.377,-.156,.087,.671,.061,bright,F,0,-.483*d)
  for(let j=0;j<3;j++)b(0,.128+j*.043,0,.526,.039,.388,j===1?trim:a,F,0,(j-1)*.059)
  b(.136,.028,-.16,.101,.317,.057,h,F,0,.231)
 }else {
  for(const d of pair){
   b(d*.184,.374,.013,.062,.589,.342,a)
   b(d*.188,.477,-.176,.068,.071,.039,steel,M)
   b(d*.154,.2,-.186,.161,.148,.093,bright)
   b(d*.154,.247,-.237,.159,.051,.021,a)
   b(d*.154,.217,-.245,.033,.031,.019,c,M)
  }
  if(style==="lined")b(0,.383,-.15,.049,.517,.049,h)
  else b(0,.474,-.17,.23,.09,.04,a,R)
 }
 for(const [i,d] of pair.entries()){
  const arm=arms[i].add,leg=legs[i].add
  const hard=style==="imperial"||style==="plated"||style==="divers"
  if(hard){
   const count=style==="imperial"?3:2
   for(let j=0;j<count;j++){
    const col=j===0?h:j===1?t:bright
    arm(d*(.028+j*.018),-.045-j*.083,.018,.303-j*.019,.112,.341-j*.022,col,M,0,d*.12)
    arm(d*(.18+j*.01),-.048-j*.083,.018,.022,.034,.249-j*.027,trim,M)
   }
   arm(0,-.401,0,.263,.141,.263,a,M)
   if(id==="glacier"||id==="serac")arm(.153*d,-.064,0,.071,.061,.274,c,G)
  }else if(style==="shadow"){
   for(let j=0;j<4;j++)arm(0,-.24-.072*j,0,.257,.048,.254,j===2?c:a,F,.081,.063)
  }else{
   arm(0,-.15,0,.251,.205,.251,bright)
   arm(.125*d,-.132,0,.025,.113,.125,style==="jacket"?a:trim,F)
   arm(.139*d,-.132,0,.01,.034,.107,a,F)
  }
  const band=hard?h:bright
  arm(0,-.506,0,.248,.082,.251,band,hard?M:F)
  arm(0,-.599,0,.23,.145,.234,ink,R)
  for(let j=0;j<3;j++)arm(d*.109,-.578-.04*j,-.015,.026,.031,.162,shade(t,-.12),R)
  if(i===0&&style!=="sport"){arm(-.122,-.49,0,.035,.092,.135,ink,M);arm(-.143,-.487,0,.016,.063,.099,c,G)}
  const lw=s.build==="female"?.215:.248
  const gait=style==="imperial"?"plate":style==="shadow"?"wrap":style==="divers"?"dive":style==="sport"?"sport":style==="civilian"?"street":style==="jacket"?"suit":style==="plated"?(code%2?"exo":"shell"):"field"
  if(gait==="plate"||gait==="shell"){
   leg(0,-.418,-.137,lw*.83,.297,.056,a,M)
   for(let j=0;j<3;j++){
    const y=-.315-.081*j
    leg(0,y,-.156,lw*(.97-j*.057),.094,.088,j===0?h:bright,M,.18)
    leg(0,y-.036,-.207,lw*.842,.017,.024,trim,M)
   }
   if(gait==="plate")leg(0,-.302,-.223,.083,.086,.038,trim,M,0,.785)
  }else if(gait==="wrap"){
   for(let j=0;j<4;j++)leg(0,-.302-j*.065,.006,lw+.018,.048,.282,j===3?h:a,F,0,d*.139)
   if(d<0)leg(-.14,-.146,0,.064,.207,.192,t,F)
  }else if(gait==="dive"){
   leg(0,-.331,.012,lw+.021,.246,.297,t,R)
   for(const j of [0,1])leg(0,-.29-j*.068,0,lw+.038,.039,.334,j?ink:c,M)
   leg(0,-.64,-.145,lw+.016,.093,.328,h,R,.099)
  }else if(gait==="exo"){
   leg(d*.127,-.348,0,.058,.41,.154,bright,M)
   leg(d*.146,-.346,-.025,.051,.157,.157,h,M,.785)
   leg(0,-.351,-.157,lw*.88,.131,.086,a,M)
   leg(0,-.349,-.201,.06,.076,.022,c,G,0,.787)
   leg(0,-.163,0,lw+.018,.06,.281,t)
  }else if(gait==="street"||gait==="sport"){
   leg(lw*.5*d,-.234,0,.029,.459,.113,gait==="street"?bright:c,F)
   leg(0,-.514,-.011,lw+.031,.111,.279,t,F)
   leg(0,-.579,-.022,lw+.024,.036,.311,ice)
  }else if(gait==="field"){
   leg(d*lw*.533,-.193,.012,.082,.199,.221,bright)
   leg(d*lw*.657,-.146,.012,.047,.051,.224,a)
   leg(0,-.339,-.127,lw*.87,.179,.062,a,R)
   leg(0,-.334,-.166,lw*.66,.103,.031,h,M)
   for(const j of [-1,1])leg(.047*j,-.334,-.187,.016,.063,.016,steel,M)
  }
  leg(0,-.667,-.026,lw+.018,.061,.326,gait==="sport"?ice:ink,R)
  if(gait!=="dive"&&gait!=="suit")for(let j=0;j<3;j++)leg(0,-.615+j*.032,-.175,.153,.015,.017,j===1?steel:band)
  if(style==="lined")leg(0,-.467,0,lw+.038,.084,.287,ivory)
 }
 return {head,coat,arms,legs}
}

export function dressMannequin(char:Character){
 const out=attire(char.skin)
 for(const [i,m] of [out.head,out.coat,...out.arms,...out.legs].entries()){
  if(!m.parts.length)continue
  const parent=[char.head,char.upper,char.armL,char.armR,char.legL,char.legR][i]
  parent.add(m.mesh("wardrobe."+char.skin.id+"."+i,true,i>=4))
 }
}
export function gloves(s:SkinDef,left: boolean){
 const gear=new Blocks(),b=gear.add,type=shape(s.id),tone=shade(s.shirt,-.32)
 const z=left?-.213:-.16
 b(0,0,z,.131,.131,.073,tone,R)
 for(let i=0;i<3;i++){
  const h=type==="imperial"?s.gearColor:i===1?s.accent:s.shirt
  b(0,.066,z+.072+i*.032,.118,.015,.027,h,type==="civilian"?F:M)
 }
 if(left){
  b(0,.079,z,.083,.029,.073,ink,M)
  b(0,.096,z,.063,.01,.059,tone,G)
  for(let j=0;j<4;j++)b(-.02+j*.013,.103,z,.008,.004,.014+.007*j,s.accent,L)
 }
 b(0,.027,z-.073,.114,.083,.098,tone,R)
 for(let j=0;j<4;j++)b(-.039+.026*j,.073,z-.08,.022,.022,.052,j===0?s.gearColor:s.shoes,R)
 return gear.mesh("sleeve."+s.id,false)
}

