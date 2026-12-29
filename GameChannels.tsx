import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Gift, Radio, X } from "lucide-react";
import { addCoins, addGems, getSave, updateSave, useSave } from "./storage";
import { copyText as copyReliable } from "./common";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import "./after.css";

/** the game's own channel and group: reachable from the lobby header */
export const GAME_LINKS: [string, string, string][] = [
  ["گروه بازی", "Game group", "https://eitaa.com/joinchat/1780156284Ce4aeeac5cb"],
  ["کانال بازی", "Game channel", "https://eitaa.com/Raven_Game"],
];

/** joining pays once per link; the same ledger the developer page used */
export function claimChannel(url: string): boolean {
  const s = getSave();
  if (s.storm.channels?.[url]) return false;
  addCoins(400);
  addGems(2);
  updateSave({ storm: { ...s.storm, channels: { ...(s.storm.channels || {}), [url]: 1 } } });
  sfx.coin();
  return true;
}

export function GameChannels({ onClose }: { onClose: () => void }) {
  const save = useSave();
  const fa = useLang() === "fa";
  const [msg, setMsg] = useState("");
  /* two taps: the first one only reminds the player to join inside Eitaa, the
     second one pays — so a stray tap can never collect the reward */
  const [armed, setArmed] = useState("");
  const claimed = (url: string) => !!save.storm.channels?.[url];
  const claim = (url: string) => {
    sfx.click();
    if (armed !== url) {
      setArmed(url);
      setMsg(fa ? "اول توی ایتا عضو شو، بعد دوباره بزن تا جایزه بگیره" : "join inside Eitaa first, then tap again for the reward");
      return;
    }
    setArmed("");
    const paid = claimChannel(url);
    if (paid) {
      sfx.buy();
      setMsg(fa ? "۴۰۰ ری‌کوین و ۲ الماس اضافه شد" : "400 RayCoins + 2 gems added");
    } else setMsg("");
  };
  const copy = async (url: string) => {
    const ok = await copyReliable(url);
    setMsg(ok ? (fa ? "کپی شد" : "copied") : fa ? "خودت انتخاب کن و کپی کن" : "select & copy");
  };
  return (
    <div className="rv-links-wrap" role="dialog" aria-modal="true" dir={fa ? "rtl" : "ltr"}>
      <div className="rv-links-scrim" onClick={onClose} />
      <section className="rv-links">
        <header>
          <b><Radio size={15} />{fa ? "کانال و گروه بازی" : "Game channel & group"}</b>
          <button type="button" aria-label={fa ? "بستن" : "close"} onClick={onClose}><X size={16} /></button>
        </header>
        <p>{fa ? "خبرهای آپدیت، جایزه و مسابقه‌ها این‌جاست. عضو شو و جایزه‌اش را همین‌جا بگیر." : "Updates, prizes and events live here. Join, then collect the reward right here."}</p>
        {GAME_LINKS.map(([faName, enName, url]) => {
          const joined = claimed(url);
          return (
            <div key={url} className="rv-links-row">
              <b>{fa ? faName : enName}</b>
              <code dir="ltr">{url}</code>
              <div>
                <button type="button" className="is-gold" disabled={joined} onClick={() => claim(url)}>
                  {joined ? <><Check size={13} />{fa ? "جایزه گرفتی" : "claimed"}</> : <><Gift size={13} />{fa ? "عضو شدم · جایزه" : "joined · reward"}</>}
                </button>
                <button type="button" onClick={() => { try { window.open(url, "_blank", "noopener,noreferrer"); } catch { /* the webview may block it */ } }}>
                  <ExternalLink size={13} />{fa ? "باز کن" : "open"}
                </button>
                <button type="button" aria-label={fa ? "کپی" : "copy"} onClick={() => void copy(url)}><Copy size={13} /></button>
              </div>
            </div>
          );
        })}
        {msg && <strong className="rv-links-msg">{msg}</strong>}
      </section>
    </div>
  );
}

/** how often the floating card may come back (the "not now" path) */
export const NUDGE_GAP = 20 * 60 * 60 * 1000;

/**
 * The Myket-style floating nudge: every so often the lobby drops a small card
 * telling the player that gift codes and updates go out on the game's channel
 * and group first. It never blocks the lobby, and «دیگه نشونم نده» is final.
 */
export function JoinNudge({ onJoin, onClose }: { onJoin: () => void; onClose: (never?: boolean) => void }) {
  const fa = useLang() === "fa";
  /* never a wall: the card takes itself down if it is ignored */
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const id = setTimeout(() => closeRef.current(), 22000);
    return () => clearTimeout(id);
  }, []);
  return (
    <aside className="rv-nudge" dir={fa ? "rtl" : "ltr"} role="dialog" aria-label={fa ? "کانال و گروه بازی" : "Game channel & group"}>
      <button type="button" className="rv-nudge-x" aria-label={fa ? "بستن" : "close"} onClick={() => { sfx.back(); onClose(); }}>
        <X size={14} />
      </button>
      <span className="rv-nudge-mark"><Gift size={18} /></span>
      <div className="rv-nudge-body">
        <b>{fa ? "عضو کانال و گروه بازی شو" : "Join the game channel & group"}</b>
        <p>
          {fa
            ? "کدهای هدیه، خبر آپدیت‌ها و جایزه‌ها اول اونجا گذاشته می‌شه؛ اگه عضو نباشی از دستشون می‌دی."
            : "Gift codes, update news and prizes land there first — don't miss them."}
        </p>
        <div className="rv-nudge-actions">
          <button type="button" className="is-gold" onClick={() => { sfx.coin(); onJoin(); }}>
            <Radio size={13} />{fa ? "بریم عضو شیم" : "Join now"}
          </button>
          <button type="button" className="rv-nudge-never" onClick={() => { sfx.click(); onClose(true); }}>
            {fa ? "دیگه نشونم نده" : "Don't show again"}
          </button>
        </div>
      </div>
    </aside>
  );
}
