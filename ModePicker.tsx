import { MODES, type ModeDef } from "./modes";
import { updateSave, useSave } from "./storage";
import { ArrowLeft, Check } from "lucide-react";
import {modeArt} from "./StormArt";
import { sfx } from "./audio";
import { useLang, useT } from "./i18n";
import { Icon } from "./icons";

export default function ModePicker({ onClose }: { onClose: () => void }) {
  const t = useT();
  const fa = useLang() === "fa";
  const save = useSave();

  const choose = (m: ModeDef) => {
    if (!m.live) {
      sfx.error();
      return;
    }
    sfx.click();
    // picking a mode also points you at a map that suits it
    updateSave(m.map ? { mode: m.id as never, map: m.map } : { mode: m.id as never });
    onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={t("setup.modes")} className="rv-picker">
      <div className="rv-atlas-head">
        <button type="button" className="rv-back" aria-label={t("nav.back")} onClick={()=>{sfx.back();onClose();}}><ArrowLeft/></button>
        <h2>{t("setup.modes")}</h2>
      </div>
      <div className="scroll-y rv-mode-scroll">
        <div className="rv-mode-grid">
          {MODES.map(m=><button key={m.id} data-mode={m.id} disabled={!m.live} aria-pressed={save.mode===m.id} onClick={()=>choose(m)}>
            <div><img alt="" src={modeArt(m.id)}/>
              <span><Icon name={m.icon} size={22} color={m.color}/></span>
              {m.id===save.mode&&<span className="rv-tick"><Check/></span>}
            </div>
            <b>{fa?m.fa:m.name}</b>
            <p>{fa?m.faDesc:m.desc}</p>
          </button>)}
        </div>
      </div>
    </div>
  );
}
