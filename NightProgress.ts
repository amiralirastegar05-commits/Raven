import {getSave, updateSave, type SaveData} from "./storage";
import {passActive} from "./progress";

/**
 * A case is earned every three matches (plus whatever the pass and the weekly
 * board hand out). The counter is *derived* from `matches`, `bonus` and
 * `opened`, so nothing can ever hand the same case back: opening one only
 * bumps `opened`, which can never go down again.
 */
export const nightRaw=(s:SaveData):NonNullable<SaveData["night"]>=>({tiers:[],crates:0,opened:0,music:true,rating:0,lastPoints:0,...s.night});
export const nightState=(s:SaveData):NonNullable<SaveData["night"]>=>{
 const n=nightRaw(s),earned=Math.floor((s.stats?.matches||0)/3);
 if(n.bonus===undefined){
  /* a save from before the derived counter: keep exactly the cases it had and
     move its history to the matching point, then never look at `crates` again */
  const keep=Math.max(0,n.crates||0);
  return {...n,bonus:0,opened:Math.max(0,earned-keep),crates:keep};
 }
 return {...n,crates:Math.max(0,earned+n.bonus-Math.max(0,n.opened||0))};
};
export const ranks=[0,120,320,660,1120,1740,2560];
export function division(points:number,fa:boolean){
 const i=ranks.filter(n=>points>=n).length-1;
 const name=(fa?["آهن","برنز","نقره","طلا","پلاتین","الماس","غراب"]:["Iron","Bronze","Silver","Gold","Platinum","Diamond","Raven"])[i];
 return {i,name,next:ranks[i+1],progress:i===6?100:(100*(points-ranks[i])/(ranks[i+1]-ranks[i]))};
}
export function week(){
 const s=getSave().storm,id=String(Math.floor((Date.now()+3*86400000)/604800000));
 return s.week===id?s:{...s,week:id,claims:[],wins:0,kills:0,runs:0,blackout:0};
}
export function completeRound(won:boolean,kills:number,rank:number,royale:boolean){
 const save=getSave(), n=nightState(save);
 const pts=6+Math.min(20,kills)*2+(won?35:0)+(royale?Math.floor(Math.max(0,100-rank)/4):0);
 const w=week();
 updateSave({storm:{...w,runs:(w.runs||0)+1,kills:(w.kills||0)+kills,wins:(w.wins||0)+Number(won),blackout:(w.blackout||0)+Number(save.mode==="blackout")},night:{...n,lastPoints:pts,rating:n.rating+pts,opened:n.opened||0}});
}
export const levels=[0,75,160,270,400,550,720,920,1150,1420,1750,2150,...Array.from({length:88},(_,i)=>2520+370*i+5*i*i)];
export function prize(i:number,fa:boolean){
 if(i===99)return fa?"اسکین یخچال":"Serac";
 if(i>=12)return i===49?(fa?"اسکین شفق قطبی":"Aurora"):i===34?(fa?"تفنگ دریک":"Drake"):i%5===4?(fa?"۳ صندوق":"3 crates"):i%3===0?(fa?"۱۵ الماس":"15 gems"):(500+i*20)+(fa?" ری‌کوین":" RayCoins");
 const n=[200,1,350,4,2,1,500,8,2,850,12,1][i];
 const unit=i===5?(fa?"اسکین شعله‌بال":"Ember skin"):i===11?(fa?"تفنگ خورشید":"Solstice rifle"):[3,7,10].includes(i)?(fa?"الماس":"gems"):[1,4,8].includes(i)?(fa?"صندوق":"cases"):(fa?"ری‌کوین":"RayCoins");
 return (i===5||i===11?"":n+" ")+unit;
}
export function claim(i:number){
 const s=getSave(),n=nightState(s);
 if(n.tiers.includes(i)||!(s.xp>=levels[i]))return;
 const bonus=passActive()?100:0;
 if(i>=12){
  const id=i===99?"serac":"aurora",skin=i===49||i===99,gun=i===34,dup=skin&&s.unlocked.includes(id)||gun&&s.weapons.includes("drake");
  const crates=!skin&&!gun&&i%5===4,gems=!skin&&!gun&&!crates&&i%3===0;
  updateSave({night:{...n,tiers:[...n.tiers,i],bonus:(n.bonus||0)+(crates?3:0)},coins:s.coins+bonus+(dup?1200:skin||gun||gems||crates?0:500+i*20),gems:s.gems+(gems?15:0),unlocked:skin&&!dup?[...s.unlocked,id]:s.unlocked,weapons:gun&&!dup?[...s.weapons,"drake"]:s.weapons});
  return;
 }
 const duplicate=i===5?s.unlocked.includes("flamewing"):i===11?s.weapons.includes("solstice"):false;
 updateSave({night:{...n,tiers:[...n.tiers,i],bonus:(n.bonus||0)+([1,4,8].includes(i)?i===1?1:2:0)},
   coins:s.coins+bonus+(duplicate?1200:([200,0,350,0,0,0,500,0,0,850,0,0][i])),
   gems:s.gems+([0,0,0,4,0,0,0,8,0,0,12,0][i]),
   unlocked:i===5&&!duplicate?[...s.unlocked,"flamewing"]:s.unlocked,
   weapons:i===11&&!duplicate?[...s.weapons,"solstice"]:s.weapons});
}
export function openCase(fa:boolean){
 const s=getSave(),n=nightState(s);
 if(n.crates<1)return "";
 const r=Math.random(), item=r<.055?"dusk":r<.15?"rukh":"";
 const got=item==="dusk"?!s.unlocked.includes(item):item==="rukh"&&!s.weapons.includes(item);
 const coins=item?(got?0:800):r<.35?0:r<.67?500:250;
 const gems=!item&&r<.35?6:0;
 updateSave({night:{...n,opened:(n.opened||0)+1},coins:s.coins+coins,gems:s.gems+gems,
  unlocked:got&&item==="dusk"?[...s.unlocked,item]:s.unlocked,weapons:got&&item==="rukh"?[...s.weapons,item]:s.weapons});
 return got?(item==="rukh"?"RUKH • 77":(fa?"اسکین شفق":"DUSK")):coins?coins+(fa?" ری‌کوین":" RayCoins"):gems+(fa?" الماس":" gems");
}
