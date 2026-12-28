import { useState } from "react";
import { Check, Star } from "lucide-react";
import { sfx } from "./audio";
import { useLang, useT } from "./i18n";
import { inShell, openStore } from "./rating";
import { updateSave, useSave, type StormData } from "./storage";

/**
 * Myket asks apps to get the player's permission before firing the rating intent, so nothing here
 * opens the store on its own: the lobby asks once, and the button is always a second, explicit tap.
 */
function stamp(storm: StormData, rated: boolean) {
  const next: StormData = { ...storm };
  if (rated) next.rated = Date.now();
  else next.rateAsk = Date.now();
  updateSave({ storm: next });
}

/** one-shot lobby prompt — appears once, after a few finished matches */
export function RatePrompt({ onClose }: { onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const [done, setDone] = useState(false);
  const fa = lang === "fa";

  const open = () => {
    sfx.click();
    stamp(save.storm, true);
    openStore();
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
        <div className="rv-rate-actions">
          {done ? (
            <button type="button" className="rv-rate-go" onClick={() => { sfx.click(); onClose(); }}>{t("rate.ok")}</button>
          ) : (
            <>
              <button type="button" className="rv-rate-go" onClick={open}>{t("rate.open")}</button>
              <button type="button" className="pill" onClick={skip}>{t("rate.later")}</button>
            </>
          )}
        </div>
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
  const rated = !!save.storm.rated;

  const open = () => {
    sfx.click();
    stamp(save.storm, true);
    openStore();
    setSure(false);
  };

  if (sure)
    return (
      <div className="rv-rate-confirm">
        <button type="button" onClick={open}>{t("rate.open")}</button>
        <button type="button" onClick={() => { sfx.click(); setSure(false); }}>{t("set.no")}</button>
      </div>
    );

  if (rated) return <span className="rv-rate-done" title={t("rate.thanks")}><Check /></span>;

  return (
    <button type="button" className="rv-rate-row" onClick={() => { sfx.click(); setSure(true); }}>
      <Star />{t("rate.open")}
    </button>
  );
}
