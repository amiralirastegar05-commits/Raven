import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar, Btn } from "./common";
import { Icon } from "./icons";
import { useLang } from "./i18n";
import { sfx } from "./audio";
import { friendList, inviteFriend, inviteOnline, invitesIn, inviteSeen, type FriendRow, type RoomInvite } from "./cloud";
import { CreatorBadge, useCreatorSet } from "./badges";
import { getSkin, RARITY_COLOR } from "./skins";

/* ------------------------------------------------------------------ */
/* incoming invites                                                    */
/* ------------------------------------------------------------------ */
/** polls the invite table while the app is visible and keeps the newest one */
export function useRoomInvites(active: boolean) {
  const [list, setList] = useState<RoomInvite[]>([]);
  const busy = useRef(false);

  const pull = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    void invitesIn()
      .then((rows) => setList(rows))
      .finally(() => {
        busy.current = false;
      });
  }, []);

  useEffect(() => {
    if (!active) return;
    pull();
    const timer = window.setInterval(pull, 20000);
    const wake = () => {
      if (document.visibilityState === "visible") pull();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", pull);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", pull);
    };
  }, [active, pull]);

  const drop = useCallback((id: number) => {
    setList((l) => l.filter((i) => i.id !== id));
    void inviteSeen(id);
  }, []);

  return { list, drop, pull };
}

/** the toast a player sees when a friend opens a room and invites them */
export function InviteBanner({ invite, onJoin, onSkip }: { invite: RoomInvite; onJoin: () => void; onSkip: () => void }) {
  const fa = useLang() === "fa";
  const creators = useCreatorSet();
  const skin = getSkin(invite.from_avatar || "rookie");
  return (
    <div className="anim-pop pointer-events-auto absolute inset-x-0 top-1 z-[85] mx-auto flex w-[min(92%,420px)] items-center gap-2 rounded-2xl border border-[#22d3ee]/60 bg-[#0b1224]/90 px-2 py-1.5 shadow-[0_10px_30px_rgba(0,0,0,.6)] backdrop-blur-md">
      <Avatar skinId={skin.id} size={34} ring={RARITY_COLOR[skin.rarity]} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 text-[11px] font-black text-white">
          <span className="truncate">{fa ? `${invite.from_name} تو را به روم دعوت کرد` : `${invite.from_name} invited you to a room`}</span>
          {creators.has((invite.from_name || "").trim().toLowerCase()) && <CreatorBadge />}
        </div>
        <div className="flex items-center gap-1 text-[9px] font-bold text-white/50">
          <span className="font-display tracking-[0.25em] text-[#ffe9a0]">{invite.code}</span>
          {invite.map && <span>· {invite.map}</span>}
          {invite.mode && <span>· {invite.mode.toUpperCase()}</span>}
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          sfx.click();
          onJoin();
        }}
        className="rounded-lg bg-gradient-to-b from-[#4ade80] to-[#15803d] px-2.5 py-1 text-[11px] font-black text-[#06240f] active:scale-95"
        style={{ touchAction: "manipulation" }}
      >
        {fa ? "بپیوند" : "Join"}
      </button>
      <button
        type="button"
        onClick={() => {
          sfx.click();
          onSkip();
        }}
        className="grid h-6 w-6 place-items-center rounded-md bg-white/10 text-white/70 active:scale-90"
        style={{ touchAction: "manipulation" }}
        aria-label="dismiss"
      >
        <Icon name="cross" size={12} color="#e5e7eb" stroke={2.6} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* friend picker used from the room lobby                              */
/* ------------------------------------------------------------------ */
export function InviteSheet({
  open,
  code,
  map,
  mode,
  onClose,
}: {
  open: boolean;
  code: string;
  map: string;
  mode: string;
  onClose: () => void;
}) {
  const fa = useLang() === "fa";
  const [rows, setRows] = useState<FriendRow[] | null>(null);
  const [sent, setSent] = useState<Record<string, "ok" | "no">>({});
  const [all, setAll] = useState("");

  useEffect(() => {
    if (!open) return;
    setSent({});
    setAll("");
    setRows(null);
    void friendList().then(setRows);
  }, [open]);

  if (!open) return null;

  const send = (target: string) => {
    sfx.click();
    void inviteFriend(code, map, mode, target).then((r) => {
      setSent((s) => ({ ...s, [target]: r.ok ? "ok" : "no" }));
      if (r.ok) sfx.buy();
      else sfx.error();
    });
  };

  const sendAll = () => {
    sfx.click();
    void inviteOnline(code, map, mode).then((n) => {
      setAll(n > 0 ? (fa ? `${n} نفر دعوت شد` : `${n} invited`) : fa ? "کسی آنلاین نیست" : "nobody online");
      if (n > 0) sfx.buy();
    });
  };

  return (
    <div className="absolute inset-0 z-[95] grid place-items-center p-3 anim-fade" style={{ background: "rgba(3,6,14,.8)" }} onClick={onClose}>
      <div
        className="pn pn-edge anim-pop flex max-h-[86%] w-[min(94%,460px)] flex-col gap-2 overflow-hidden rounded-[14px]"
        onClick={(e) => e.stopPropagation()}
        style={{ borderColor: "rgba(34,211,238,.55)" }}
      >
        <div className="pn-head flex items-center gap-2 px-2.5 py-[7px]">
          <span className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-[6px]" style={{ background: "linear-gradient(180deg,#67e8f9,#0e7490)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(34,211,238,.55)" }}>
            <Icon name="friends" size={12} color="#04212b" />
          </span>
          <span className="flex-1 truncate text-[13px] font-black text-white">{fa ? "دعوت دوستان به روم" : "Invite friends"}</span>
          <span className="pill shrink-0 px-1.5 py-[1px] font-display text-[10px] tracking-[0.22em] text-[#ffe9a0]" dir="ltr">{code}</span>
          <button type="button" onClick={onClose} className="pn pn-edge grid h-6 w-6 shrink-0 place-items-center rounded-[7px]" style={{ touchAction: "manipulation" }} aria-label="close">
            <Icon name="cross" size={12} stroke={2.6} color="#cfe0ff" />
          </button>
        </div>



        <div className="scroll-y min-h-0 flex-1 space-y-1 overflow-y-auto px-2">
          {rows === null && <div className="py-4 text-center text-[11px] font-bold text-white/45">{fa ? "در حال گرفتن دوستان…" : "loading friends…"}</div>}
          {rows !== null && rows.length === 0 && (
            <div className="py-4 text-center text-[11px] font-bold text-white/45">
              {fa ? "هنوز دوستی نداری — از بخش دوستان کد اضافه کن" : "no friends yet — add a code in Friends"}
            </div>
          )}
          {(rows ?? []).map((f) => {
            const st = sent[f.name];
            return (
              <div key={f.name} className="pn flex items-center gap-2 rounded-[10px] px-1.5 py-1" style={{ borderColor: f.online ? "rgba(52,211,153,.4)" : "rgba(126,164,255,.22)" }}>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: f.online ? "#4ade80" : "#64748b" }} />
                <Avatar skinId={getSkin((f.avatar as string) || "rookie").id} size={26} />
                <span className="min-w-0 flex-1 truncate text-[12px] font-extrabold text-white">{f.name}</span>
                <button
                  type="button"
                  onClick={() => send(f.name)}
                  disabled={st === "ok"}
                  className="rounded-lg px-2 py-1 text-[10px] font-black active:scale-95"
                  style={{
                    touchAction: "manipulation",
                    background: st === "ok" ? "rgba(74,222,128,.25)" : st === "no" ? "rgba(248,113,113,.25)" : "rgba(34,211,238,.2)",
                    color: st === "ok" ? "#86efac" : st === "no" ? "#fca5a5" : "#a5f3fc",
                  }}
                >
                  {st === "ok" ? (fa ? "فرستاده شد" : "sent") : st === "no" ? (fa ? "نشد" : "failed") : fa ? "دعوت" : "invite"}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 px-2 pb-2">
          <Btn variant="dark" className="flex-1 py-1.5 text-[11px]" onClick={sendAll}>
            {fa ? "همه‌ی آنلاین‌ها" : "everyone online"}
          </Btn>
          {all && <span className="text-[10px] font-bold text-[#a5f3fc]">{all}</span>}
        </div>
      </div>
    </div>
  );
}
