import { useRef, useState } from "react";
import { Check, Star } from "lucide-react";
import { sfx } from "./audio";
import { Coin, Gem } from "./common";
import { useLang, useT } from "./i18n";
import { inShell, openStore, RATE_REWARD } from "./rating";
import { addCoins, addGems, updateSave, useSave, type StormData } from "./storage";

/**
 * Myket asks apps to get the player's permission before firing the rating intent, so nothing here
 * opens the store on its own: the lobby asks once, and the button is always a second, explicit tap.
 * The thank-you reward is paid once, at the moment the review page is opened.
 */
function stamp(storm: StormData, rated: boolean) {
  const next: StormData = { ...storm };
  if (rated) next.rated = Date.now();
  else next.rateAsk = Date.now();
  updateSave({ storm: next });
}

/** keeps the coins and gems out of the once-only stamp so a double tap cannot pay twice */
function payOnce(storm: StormData): boolean {
  if (storm.rated) return false;
  stamp(storm, true);
  addCoins(RATE_REWARD.coins);
  addGems(RATE_REWARD.gems);
  return true;
}

function Money({ plus = false }: { plus?: boolean }) {
  const sign = plus ? "+" : "";
  return (
    <div className={"rv-rate-reward" + (plus ? " is-paid" : "")}>
      <span><Coin />{sign}{RATE_REWARD.coins.toLocaleString("en-US")}</span>
      <span><Gem />{sign}{RATE_REWARD.gems.toLocaleString("en-US")}</span>
    </div>
  );
}

/** one-shot lobby prompt — appears once, after a few finished matches */
export function RatePrompt({ onClose }: { onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const [done, setDone] = useState(false);
  const [paid, setPaid] = useState(false);
  const busy = useRef(false);
  const fa = lang === "fa";

  const [armed, setArmed] = useState(false);
  /* first tap opens the review form and says "come back and tap again";
     only the second tap pays the reward, so a mis-tap cannot collect it */
  const open = () => {
    if (busy.current) return;
    sfx.click();
    if (!armed) {
      setArmed(true);
      openStore();
      return;
    }
    busy.current = true;
    const reward = payOnce(save.storm);
    if (reward) {
      setPaid(true);
      sfx.buy();
    }
    setDone(true);
  };
  const skip = () => {
    sfx.click();
    stamp(save.storm, false);
    onClose();
  };

  return (
    <div className="rv-rate" dir={fa ? "rtl" : "ltr"} role="dialog" aria-modal="true" aria-label={t("rate.title")}>
      <div className="rv-rate-card">
        <span className="rv-rate-mark">{done ? <Check /> : <Star />}</span>
        <h3>{done ? t("rate.thanks") : t("rate.title")}</h3>
        {!done && <p>{inShell() ? t("rate.body") : t("rate.bodyWeb")}</p>}
        {!done && <span className="rv-rate-cap">{t("rate.reward")}</span>}
        {!done && armed && <p>{fa ? "حالا برگرد و دوباره بزن تا سکه و الماس بریزه." : "come back and tap again to collect the coins and gems."}</p>}
        {!done ? <Money /> : paid && <Money plus />}
        <div className="rv-rate-actions">
          {done ? (
            <button type="button" className="rv-rate-go" onClick={() => { sfx.click(); onClose(); }}>{t("rate.ok")}</button>
          ) : (
            <>
              <button type="button" className="rv-rate-go" onClick={open}>{armed ? (fa ? "نظرمو ثبت کردم · جایزه" : "reviewed · claim") : t("rate.open")}</button>
              <button type="button" className="pill" onClick={skip}>{t("rate.later")}</button>
            </>
          )}
        </div>
        {done && paid && <small className="rv-rate-paid">{t("rate.got")}</small>}
        {!done && <button type="button" className="rv-rate-never" onClick={skip}>{t("rate.never")}</button>}
        <small>Myket · com.webapp.raven</small>
      </div>
    </div>
  );
}

/** the permanent home for the rating page: a two-step row in the account settings */
export function RateRow() {
  const t = useT();
  const save = useSave();
  const [sure, setSure] = useState(false);
  const busy = useRef(false);
  const rated = !!save.storm.rated;

  const open = () => {
    if (busy.current) return;
    busy.current = true;
    sfx.click();
    if (payOnce(save.storm)) sfx.buy();
    openStore();
    setSure(false);
  };

  if (rated) return <span className="rv-rate-done" title={t("rate.thanks")}><Check /></span>;

  if (sure)
    return (
      <div className="rv-rate-confirm">
        <button type="button" onClick={open}>{t("rate.open")}</button>
        <button type="button" onClick={() => { sfx.click(); setSure(false); }}>{t("set.no")}</button>
      </div>
    );

  return (
    <button type="button" className="rv-rate-row" onClick={() => { sfx.click(); setSure(true); }}>
      <Star />{t("rate.open")}
    </button>
  );
}
