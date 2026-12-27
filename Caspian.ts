// Coordinates are in metres. The illustrative chart and the level share this reference.
export type Point={x:number,z:number}
export const HALF=1200, DURATION=480;
export const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export type Place=Point&{fa:string,en:string,short:string,risk:number,loot:number,tip:string,info:string}
const place=(x:number,z:number,fa:string,en:string,short:string,risk:number,loot:number,tip:string,info:string):Place=>({x,z,fa,en,short,risk,loot,tip,info})
export const sites=[
 place(-740,-932,"رصدخانهٔ برفی","Frost Radar","رادار",2,3,"پشت رادار سنگر بگیر. جادهٔ کوهستان به سد می‌رسد.","Follow the mountain road to the dam."),
 place(-42,-721,"سد شمال","North Dam","سد",3,4,"تاج سد راه میان‌بر به معدن است. از اتاق کنترل بالا برو.","Cross the spillway or climb the control post."),
 place(749,-848,"معدن مس","Copper Pit","معدن",4,5,"از شکاف حلقه‌های معدن به صندوق مرکزی برس.","Enter through the breaks in the copper terraces."),
 place(-877,-236,"فرودگاه غرب","West Airfield","فرودگاه",4,4,"آشیانه‌ها پوشش دارند. باند برای فرار سریع باز است.","Use the hangars for cover and the runway to escape."),
 place(-239,-208,"برج‌های غربی","West Towers","برج‌ها",5,5,"از راه‌پله به بام برو و پل‌ها را زیر نظر بگیر.","Take the stairs to the rooftop overlooking the bridges."),
 place(223,-201,"بازار شرقی","East Market","بازار",5,4,"بین غرفه‌ها از سلاح سرد کمک بگیر. قطار از جنوب می‌گذرد.","Use blades in the stalls. The train passes south."),
 place(916,-205,"نیروگاه ساحلی","East Reactor","نیروگاه",3,4,"بین دو برج خنک‌کننده دنبال صندوق طلایی بگرد.","Find a gold cache between the two cooling towers."),
 place(-825,378,"معبد جنگلی","Jungle Ruins","معبد",2,4,"از میان درخت‌ها به بندر برس. ستون‌ها پوشش خوبی هستند.","Slip through the forest to the container port."),
 place(-208,214,"اسکلهٔ آبی","Blue Marina","اسکله",3,3,"در انتهای اسکله سوار قایق شو و به ناو برس.","Board a boat for the carrier at the quay."),
 place(661,232,"گندمزار","Goldfields","مزرعه",1,3,"از پشت عدل‌های کاه به انبارها نزدیک شو.","Approach the barns behind the hay bales."),
 place(461,508,"فانوس دریایی","Beacon Isle","فانوس",2,4,"از پل باریک یا قایق برای برگشت به ساحل استفاده کن.","Return to shore by the narrow pier or a boat."),
 place(-807,786,"بندر کانتینر","Freight Port","بندر",4,4,"جرثقیل‌ها و ردیف کانتینرها مسیرهای کمین می‌سازند.","Use cranes and container lanes to flank."),
 place(-18,817,"ناو سپیده","Dawn Carrier","ناو",5,5,"بین جنگنده‌ها لوت کن. قایق‌های دو طرف عرشه راه خروج‌اند.","Loot between jets. Boats wait on both sides."),
 place(821,834,"دژ جزر و مد","Tide Fort","دژ",4,5,"با مد، پل شمالی زیر آب می‌رود. قبل از آن رد شو یا قایق بردار.","The north causeway floods at high tide. Cross early or use a boat.")
]
export const nearest=(p:Point)=>sites.reduce((a,b)=>dist(p,b)<dist(p,a)?b:a);
export const classes=[
 ["امدادگر","Medic","درمان خودت و یارهای نزدیک","Heal your squad within 26 m"],
 ["رادار","Scout","نمایش دشمن‌های نزدیک روی نقشه","Scan nearby enemies on your map"],
 ["دونده","Runner","ده ثانیه دویدن سریع","Ten seconds of sprint boost"],
 ["زره‌ساز","Armorer","بازسازی زره گروه نزدیک","Repair nearby squad armor"]
]
export const routes=[[-1110,-269,1080,225],[-938,-1064,887,1030],[962,-1030,-953,1030],[127,-1090,-84,1090],[-1075,569,1084,-535],[-1040,-824,1075,-375]].map(([x,z,a,b])=>({x,z,a,b}))
let planned=Math.floor(Math.random()*routes.length)
export const plan=()=>planned;
export const shuffle=()=>planned=(planned+1+Math.floor(Math.random()*(routes.length-1)))%routes.length;
export function projection(p:Point,r=routes[plan()]){
 const dx=r.a-r.x,dz=r.b-r.z,u=clamp(((p.x-r.x)*dx+(p.z-r.z)*dz)/(dx*dx+dz*dz),.015,.986)
 return {x:r.x+u*dx,z:r.z+u*dz,u}
}
export const FLIGHT=30
export const bridges=[-428,-253,-98,21]
export const roads:number[][]=[
 [-941,-560,-894,-321,-878,-122,-885,70,-779,215,-742,383,-795,666,-794,888],
 [-740,-985,-648,-855,-492,-732,-272,-712,65,-718,378,-709,567,-646,788,-598,944,-275,946,-169,761,4,782,273,795,484],
 [-723,-905,-596,-643,-742,-498,-544,-308,-426,-258],
 [-610,-440,-475,-265,-464,32,-278,175,-205,212],
 [377,-695,320,-415,462,-273,424,-11,310,174,580,280,680,402,791,490],
 [-883,-256,-411,-253,438,-253,693,-311,909,-255],
 [-892,-99,-550,-98,560,-98,927,-160],
 [-622,22,472,22,675,92,777,250],
 [-683,-426,433,-426,650,-596],
 [-796,683,-606,520,-468,284,-370,87],
 [311,-445,312,69,219,207],
 [-312,-436,-310,13,-217,123],
 [590,-638,602,-906,773,-1003,878,-863],
 [505,281,665,173,781,257],
 [-511,281,-827,332,-920,383]
]
export function lineDistance(x:number,z:number,s:number[]){
 let best=1e15
 for(let i=0;i<s.length-2;i+=2){
  const u=x-s[i],v=z-s[i+1],a=s[i+2]-s[i],b=s[i+3]-s[i+1],k=clamp((u*a+v*b)/(a*a+b*b),0,1)
  best=Math.min(best,(u-a*k)**2+(v-b*k)**2)
 }return Math.sqrt(best)
}
export const byRoad=(x:number,z:number,r=11)=>roads.some(s=>lineDistance(x,z,s)<r)
export const bridge=[765,446,821,725]
export const deck=[-217,869,177,765]
export const railZ=-98
const land=[
 [-1168,-810,-1021,-960,-814,-1168,-603,-1150,-421,-1107,-275,-995,-190,-932,-164,-728,-82,-667,-53,-536,-115,-417,-103,-200,-118,21,-143,132,-338,325,-210,470,-243,618,-419,661,-480,773,-419,897,-697,1014,-994,1090,-1150,907,-1188,532,-998,174,-1160,84,-1162,-487,-1054,-685],
 [-374,-907,-354,-1057,-79,-1178,109,-1179,32,-1098,-61,-1002,-142,-974,-179,-856],
 [44,-757,157,-930,272,-1103,521,-1184,850,-1150,1122,-1016,1174,-779,980,-629,1130,-367,1180,-192,1127,-26,1054,71,1169,189,1118,424,896,488,792,486,731,451,634,509,572,505,474,392,337,317,235,356,38,321,71,120,67,-113,75,-311,31,-528,2,-639],
 [638,874,720,747,821,684,987,706,1119,857,1025,982,869,1084,681,1024],
 [312,642,379,520,454,464,533,532,536,594,410,657],
 [-305,980,-259,1018,-356,1135,-432,1101],[-1062,-1065,-1031,-1118,-999,-1092,-1002,-1049],
 [1086,-537,1181,-582,1190,-479,1137,-470]
]
let waterMask:Uint8ClampedArray|undefined
export function landPaths(c:CanvasRenderingContext2D){
 const stroke=(l:number[],w:number)=>{c.lineWidth=w;c.beginPath();c.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)c.lineTo(l[i],l[i+1]);c.stroke()}
 for(const l of land){c.beginPath();c.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)c.lineTo(l[i],l[i+1]);c.closePath();c.fill()}
 for (const z of bridges)stroke([-205,z,179,z],z===railZ?34:22)
 stroke([-248,-720,133,-720],52);stroke([450,352,460,547],12)
 stroke([-296,214,-78,214],25);stroke(deck,98)
}
export function water(p:Point,flood=false){
 if(!waterMask){
  const cv=document.createElement("canvas");cv.width=cv.height=1200
  const c=cv.getContext("2d")!;c.scale(.5,.5);c.translate(HALF,HALF);landPaths(c)
  waterMask=c.getImageData(0,0,1200,1200).data
 }
 return !(waterMask[4*(Math.floor((p.x+1200)/2)+1200*Math.floor((p.z+1200)/2))+3]>127)&&
   (flood||p.x<740||p.z<421||p.z>739||lineDistance(p.x,p.z,bridge)>11)
}

