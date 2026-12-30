import {useState} from "react";
import {ArrowRight,Swords,Radio,Copy,Shield,Check,BadgeCheck,Gift} from "lucide-react";
import {useSave,updateSave,unlockWeapon,levelInfo,addCoins,addGems} from "./storage";
import {copyText as copyReliable} from "./common";
import {modify} from "./StormHQ";
import {posters} from "./StormArt";
import {getWeapon,WEAPONS,REACH,isMelee,MARKSMEN} from "./weapons";
import {DEFAULT_ATTACH} from "./attachments";
import WeaponArt from "./WeaponArt";
import GunPreview from "./GunPreview";
import {sfx} from "./audio";
import "./after.css";
/** the creator channels; joining one pays once (see storm.channels) */
export const CHANNELS:[string,string,string][]=[
 ["علی گراف","Ali Graph","https://eitaa.com/Ali_Grapph"],
 ["لایت گراف","Light Graph","https://eitaa.com/light_graph_Es"],
 ["پارسانو | هوش مصنوعی","Parsanoo AI","https://eitaa.com/parsanoo_ai"],
];
/** the people who played this build before anyone else */
export const TESTERS=["علیرضا داورزنی","امیرعباس پاک دامن","دکتر پلاس","لایت گراف","شبگرد","محمد","رهگذر"];
export function AfterHub({start,close}:{start:string;close:()=>void}){
 const s=useSave(),st=s.storm,fa=s.lang==="fa",t=(a:string,b:string)=>fa?a:b;
 const [tab,go]=useState(start),[focus,select]=useState(s.secondary),[msg,show]=useState("");
 const [ownOnly,setOwnOnly]=useState(false);
 const w=getWeapon(focus),owned=s.weapons.includes(w.id),level=levelInfo(s.xp).level,prestige=st.prestige||0;
 const today=Math.floor((Date.now()+12600000)/86400000),d=String(today),got=st.checkin===d,streak=(Number(st.checkin)===today-1?(st.days||0)%7:0)+1;
 const deal=getWeapon(MARKSMEN[1+today%14]),off=Math.floor(deal.price*.6);
 const tasks=[[t("دیده‌بان","Spotter"),s.stats.headshots,15],[t("جان‌سخت","Veteran"),s.stats.matches,30],[t("تک‌تیرانداز","Sniper"),s.stats.kills,100],[t("فاتح","Victor"),st.wins||0,5]] as const;
 const buy=(item:string,cost:number)=>{if(!unlockWeapon(item,cost)){show(t("ری‌کوین کافی نیست","Need more RayCoins"));return false}show("");sfx.coin();return true};
 const members=[s.name,"Shadow","Nika","Ramin"];
 const [armed,setArmed]=useState("");
 const claim=(url:string)=>{
  if(st.channels?.[url])return;
  // first tap only says "join first"; the reward waits for the second tap
  if(armed!==url){setArmed(url);sfx.click();show(t("اول توی ایتا عضو شو، بعد دوباره بزن تا جایزه بگیره","join inside Eitaa first, then tap again for the reward"));return}
  setArmed("");
  addCoins(400);addGems(2);
  updateSave({storm:{...st,channels:{...(st.channels||{}),[url]:1}}});
  sfx.coin();show(t("جایزه اضافه شد: ۴۰۰ ری‌کوین و ۲ جم","reward added: 400 RayCoins + 2 gems"));
 };
 const copyText=async(url:string)=>{
  const ok=await copyReliable(url);
  show(ok?t("کپی شد","copied"):t("آدرس را لمس و کپی کن","select & copy"));
 };
 return <section className="s-hq as-hub" dir={fa?"rtl":"ltr"}>
 <header><button aria-label="back" onClick={close}><ArrowRight/></button><h2>{t("پایگاه غراب","Raven base")}</h2><span dir="ltr">XL / CASPIAN</span><strong>◈ {s.coins.toLocaleString()}</strong></header>
 <nav>{[["blades",t("سلاح سرد","Melee"),<Swords/>],["club",t("باشگاه","Club"),<Shield/>],["rewards",t("فروشگاه روز","Daily"),<BadgeCheck/>],["channel",t("توسعه‌دهندگان","Developers"),<Radio/>]].map(([k,l,ic])=><button key={String(k)} data-tab={k} aria-pressed={tab===k} onClick={()=>{go(String(k));show("");sfx.click()}}>{ic}{l}</button>)}</nav>
 {tab==="blades"?<div className="as-blades">
 <div className="as-shelfwrap">
 <button type="button" className="rv-owned as-owned" aria-pressed={ownOnly} onClick={()=>{setOwnOnly(v=>!v);sfx.click();}}>
  <span>{ownOnly&&<Check/>}</span>{fa?"فقط خریداری‌شده":"Owned only"}
 </button>
 <section className="as-shelf scroll-y">
 {WEAPONS.filter(v=>isMelee(v.id)&&(!ownOnly||s.weapons.includes(v.id))).sort((a,b)=>a.price-b.price).map(v=><button key={v.id} data-item={v.id} data-tier={v.rarity} onClick={()=>{select(v.id);show("");sfx.click()}} aria-pressed={v===w}>
 <WeaponArt id={v.id} className="as-icon"/><b>{fa?v.fa:v.name}</b><small>{v.id===s.secondary?<Check/>:s.weapons.includes(v.id)?t("خریداری‌شده","Owned"):"◈ "+v.price.toLocaleString()}</small></button>)}</section>
 </div>
 <div className="as-weapon" data-tier={w.rarity}><div className="as-preview"><GunPreview id={w.id} at={DEFAULT_ATTACH} level={1}/><em>{w.rarity.toUpperCase()}</em></div>
 <strong>{fa?w.fa:w.name}</strong><div className="as-stats">
 <span>{t("برد","Range")} <bdi>{REACH[w.id]} m</bdi></span><span>{t("قدرت","Damage")} {w.damage||108}</span><span>{t("فاصله ضربه","Cycle")} <bdi>{w.cooldown}s</bdi></span></div>
 <button className="s-gold" data-buy={w.id} disabled={w.id===s.secondary} onClick={()=>{if(owned||buy(w.id,w.price)){updateSave({secondary:w.id});sfx.armor()}}}>{msg||(owned?w.id===s.secondary?t("مجهز","Equipped"):t("مجهز کن","Equip"):t("خرید و تجهیز","Buy & equip")+"    ◈ "+w.price.toLocaleString())}</button></div>
 </div>:<div className="s-hqcontent">
 <div className="s-card"><img alt="" src={tab==="channel"?posters.gulfdock:tab==="club"?posters.extraction:posters.oneshot}/>
 <small>{tab==="channel"?"RAVEN  /  EITAA":tab==="club"?"RAVEN  /  CLUB":"RAVEN  /  OFFLINE"}</small>
 <h1>{tab==="channel"?t("توسعه‌دهندگان","DEVELOPERS"):tab==="club"?st.clan||t("گروه شب","Night patrol"):t("جایزهٔ ورود","Check-in")}</h1>
 <b>{tab==="channel"?CHANNELS.map(c=>fa?c[0]:c[1]).join("  ·  "):tab==="club"?members.join("  ·  "):t("روز ","Day ")+(got?st.days:streak)+" / 7"}</b></div>
 <section className="as-panel scroll-y">
 {tab==="rewards"?<>
 <h3>{t("هفت روز پیاپی","7-day streak")}</h3>
 <button className="s-gold" disabled={got} onClick={()=>{updateSave({coins:s.coins+200*streak,storm:{...st,days:streak,checkin:d}});sfx.coin()}}>{got?t("امروز گرفتی","Claimed"):t("دریافت ری‌کوین","Claim RayCoins")+" +"+200*streak}</button>
 <h3>{t("پیشنهاد امروز","Daily rifle")} · 40% <bdi>{deal.name}</bdi></h3>
 <WeaponArt id={deal.id} className="as-deal"/><button disabled={s.weapons.includes(deal.id)} onClick={()=>buy(deal.id,off)}>{s.weapons.includes(deal.id)?t("خریداری‌شده","Owned"):msg||t("خرید","Buy")+"    ◈ "+off.toLocaleString()}</button></>:tab==="club"?<>
 <h3>{t("کلن آفلاین با سه بات","Clan with three bots")}</h3>
 <div>{(fa?["گروه شب","یگان پارس","توفان"]:["Night patrol","Pars","Tempest"]).map((n,i)=><button key={n} aria-pressed={st.clan===n||!st.clan&&i===0} onClick={()=>modify({clan:n})}>{n}</button>)}</div>
 <h3>{t("نشان‌های من","Badges")}</h3><div>{tasks.map(([label,score,goal])=><span key={label} data-unlocked={score>=goal}>{label}<br/>{score>=goal?"✓":score+" / "+goal}</span>)}</div>
 <button disabled={level<(prestige+1)*10} onClick={()=>{updateSave({storm:{...st,prestige:prestige+1},gems:s.gems+20});sfx.coin()}}>{t("پرستیژ","Prestige")} {prestige+1} · {t("سطح","Level")} {level}/{(prestige+1)*10} · +20 ◆</button>
 </>:<>
 <h3>{t("کانال‌های توسعه‌دهنده‌ها","Developer channels")}</h3>
 <div className="as-join">
  <b>{t("جایزهٔ عضویت","Join reward")}</b>
  <span>{t("هر کانال ۴۰۰ ری‌کوین و ۲ الماس، فقط یک بار","400 RayCoins + 2 gems per channel, once")}</span>
  <em>{CHANNELS.filter(([,,u])=>st.channels?.[u]).length} / {CHANNELS.length} · ◈ {(CHANNELS.filter(([,,u])=>st.channels?.[u]).length*400).toLocaleString()} + {CHANNELS.filter(([,,u])=>st.channels?.[u]).length*2} ◆</em>
 </div>
 {[[CHANNELS,t("کانال‌های توسعه‌دهنده‌ها","Developer channels")]].map(([list,title],block)=>
  <div key={String(block)} className="as-sect">
   <h4>{title as string}</h4>
   {(list as [string,string,string][]).map(([faName,enName,url])=>{
     const joined=!!st.channels?.[url];
     return <div key={url} className="as-channel">
       <b>{fa?faName:enName}</b>
       <div>
        <button className={joined?"":"s-gold"} disabled={joined} onClick={()=>claim(url)}>
          {joined?<><Check/>{t("جایزه گرفته شد","reward claimed")}</>
            :armed===url?<><Gift/>{t("الان بزن، جایزه بگیر","tap again to collect")}</>
            :<><Gift/>{t("عضو شدم · دریافت جایزه","joined · claim reward")}</>}
        </button>
        <button aria-label={t("باز کردن","open")} onClick={()=>{try{window.open(url,"_blank","noopener,noreferrer")}catch{}show(t("در مرورگر باز شد","opened in browser"));sfx.click()}}><Radio/></button>
        <button aria-label={t("کپی","copy")} title={url} onClick={()=>void copyText(url)}><Copy/></button>
       </div>
     </div>
   })}
   {block===0&&<div className="as-testers">
     <b>{t("با همکاری","in collaboration with")}</b>
     <small>{TESTERS.join(" · ")}</small>
   </div>}
  </div>)}
 <p>{t("توی ایتا عضو شو، بعد این‌جا «عضو شدم» رو بزن تا ری‌کوین و الماس بگیری.","join inside Eitaa, then tap «joined» here to collect the RayCoins and gems.")}</p></>}
 </section></div>}
 </section>
}

